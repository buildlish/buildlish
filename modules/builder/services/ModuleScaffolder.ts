import { logger } from '@buildlish/core'
import fs from 'fs/promises'
import path from 'path'
import { BuilderProject } from '../models/BuilderProject.model'
import { BuilderArtifact } from '../models/BuilderArtifact.model'
import { BuilderDeployment } from '../models/BuilderDeployment.model'
import { CodeGenerator } from './CodeGenerator'
import type { AgentContext } from '../skills/BaseSkill'

export class ModuleScaffolder {

  /**
   * Write all artifacts for a project to disk and optionally hot-load the module.
   */
  static async deploy(projectId: string, deployedBy?: string): Promise<{
    success: boolean
    deployment: any
    filesWritten: string[]
    error?: string
  }> {
    const project = await BuilderProject.findById(projectId) as any
    if (!project) throw new Error('Project not found')

    // Create deployment record
    const deployment = await BuilderDeployment.create({
      projectId,
      status: 'pending',
      startedAt: new Date().toISOString(),
      deployedBy,
    }) as any

    try {
      // Update project status
      await BuilderProject.update(projectId, { status: 'deploying' })
      await BuilderDeployment.update(deployment.id, { status: 'writing_files' })

      // Get all artifacts
      const artifacts = await BuilderArtifact.findAll({
        where: { projectId },
      }) as any[]

      if (!artifacts.length) {
        throw new Error('No artifacts to deploy')
      }

      // Determine output directory — use ModuleLoader's configured path (not process.cwd())
      const { ModuleLoader } = await import('@buildlish/core')
      const loader = ModuleLoader.getInstance()
      const modulesDir = (loader as any).options?.modulesPath || path.join(process.cwd(), 'modules')
      const moduleDir = path.join(modulesDir, project.code)
      const outputPath = `modules/${project.code}`

      // Generate index files from context
      const context: AgentContext = this.buildContextFromArtifacts(project, artifacts)
      const indexArtifacts = this.generateIndexFiles(context)

      // Merge user artifacts + index artifacts
      const allArtifacts = [...artifacts, ...indexArtifacts]

      // Validate artifacts before writing
      const validationErrors = this.validateArtifacts(allArtifacts)
      if (validationErrors.length) {
        logger.warn(`Artifact validation warnings for ${project.code}:`, validationErrors)
        // Filter out fatally broken artifacts (e.g., model files with numeric keys)
        const fatalErrors = validationErrors.filter(e => e.fatal)
        if (fatalErrors.length) {
          throw new Error(`Artifact validation failed:\n${fatalErrors.map(e => e.message).join('\n')}`)
        }
      }

      // Write files
      const filesWritten: string[] = []
      for (const artifact of allArtifacts) {
        const filePath = path.join(moduleDir, artifact.filePath)
        const dir = path.dirname(filePath)

        await fs.mkdir(dir, { recursive: true })
        const content = artifact.content
        await fs.writeFile(filePath, content, 'utf-8')
        filesWritten.push(artifact.filePath)

        // Mark artifact as written (only DB artifacts)
        if (artifact.id) {
          await BuilderArtifact.update(artifact.id, {
            isWritten: true,
            writtenAt: new Date().toISOString(),
          })
        }
      }

      // Create symlink for @buildlish/core so the module can import it.
      // NOTE: We avoid `pnpm install` here because it modifies pnpm-lock.yaml
      // which triggers `tsx watch` to restart the server mid-request, crashing the deploy.
      const nodeModulesDir = path.join(moduleDir, 'node_modules', '@buildlish')
      await fs.mkdir(nodeModulesDir, { recursive: true })
      const corePath = path.resolve(modulesDir, '..', 'packages', 'core')
      const coreSymlink = path.join(nodeModulesDir, 'core')
      try {
        // Remove existing symlink if it points to the wrong place
        const existing = await fs.readlink(coreSymlink).catch(() => null)
        if (existing && existing !== corePath) {
          await fs.unlink(coreSymlink)
        }
        if (!existing) {
          await fs.symlink(corePath, coreSymlink)
        }
        logger.info(`Symlink created: ${coreSymlink} → ${corePath}`)
      } catch { /* already exists */ }

      // Update deployment
      await BuilderDeployment.update(deployment.id, {
        status: 'registering',
        artifactCount: filesWritten.length,
        filesWritten,
      })

      // Hot-load via ModuleLoader
      try {
        const { ModuleLoader } = await import('@buildlish/core')
        const loader = ModuleLoader.getInstance()
        await loader.installModule(project.code)

        await BuilderDeployment.update(deployment.id, {
          status: 'success',
          deployMethod: 'hot_load',
          completedAt: new Date().toISOString(),
        })
      } catch (loadError: any) {
        logger.warn(`Hot-load failed for ${project.code}, restart required: ${loadError.message}`)
        await BuilderDeployment.update(deployment.id, {
          status: 'success',
          deployMethod: 'restart_required',
          completedAt: new Date().toISOString(),
          errorDetails: { hotLoadError: loadError.message },
        })
      }

      // Update project
      await BuilderProject.update(projectId, {
        status: 'deployed',
        outputPath,
        lastDeployedAt: new Date().toISOString(),
        summary: {
          models: context.models.map(m => m.className),
          views: context.views.length,
          menus: context.menus.length,
          files: filesWritten.length,
        },
      })

      logger.info(`Module ${project.code} deployed successfully (${filesWritten.length} files)`)

      return {
        success: true,
        deployment: await BuilderDeployment.findById(deployment.id),
        filesWritten,
      }
    } catch (error: any) {
      logger.error(`Deployment failed for project ${project.code}`, error)

      await BuilderDeployment.update(deployment.id, {
        status: 'failed',
        error: error.message,
        errorDetails: { stack: error.stack },
        completedAt: new Date().toISOString(),
      })

      await BuilderProject.update(projectId, { status: 'failed' })

      return {
        success: false,
        deployment: await BuilderDeployment.findById(deployment.id),
        filesWritten: [],
        error: error.message,
      }
    }
  }

  /**
   * Rollback a deployment by removing files.
   */
  static async rollback(deploymentId: string): Promise<{ success: boolean; error?: string }> {
    const deployment = await BuilderDeployment.findById(deploymentId) as any
    if (!deployment) throw new Error('Deployment not found')

    const project = await BuilderProject.findById(deployment.projectId) as any
    if (!project) throw new Error('Project not found')

    try {
      const { ModuleLoader } = await import('@buildlish/core')
      const loader = ModuleLoader.getInstance()
      const modulesDir = (loader as any).options?.modulesPath || path.join(process.cwd(), 'modules')
      const moduleDir = path.join(modulesDir, project.code)

      // Remove the module directory
      await fs.rm(moduleDir, { recursive: true, force: true })

      await BuilderDeployment.update(deploymentId, { status: 'rolled_back' })
      await BuilderProject.update(project.id, { status: 'generated' })

      logger.info(`Rolled back deployment for ${project.code}`)
      return { success: true }
    } catch (error: any) {
      logger.error(`Rollback failed`, error)
      return { success: false, error: error.message }
    }
  }

  // ─── Helpers ────────────────────────────────────────────────

  private static buildContextFromArtifacts(project: any, artifacts: any[]): AgentContext {
    const context: AgentContext = {
      projectCode: project.code,
      models: [],
      views: [],
      menus: [],
      decisions: [],
      existingModules: [],
      existingModels: [],
    }

    // Extract model info from model artifacts (basic parsing)
    for (const a of artifacts) {
      if (a.artifactType === 'model') {
        const classMatch = a.content.match(/export class (\w+)/)
        const tableMatch = a.content.match(/tableName:\s*'([^']+)'/)
        if (classMatch && tableMatch) {
          context.models.push({
            className: classMatch[1],
            tableName: tableMatch[1],
            fields: {},
          })
        }
      }
      if (a.artifactType === 'view') {
        // Views exist as artifacts, no need to parse
        context.views.push({ id: a.name, name: a.name, model: '', type: '', module: project.code, is_default: true, definition: {} })
      }
      if (a.artifactType === 'menu') {
        context.menus.push({ name: 'menu', code: 'menu', sequence: 1 })
      }
    }

    return context
  }

  private static generateIndexFiles(context: AgentContext): Array<{ filePath: string; content: string }> {
    const files: Array<{ filePath: string; content: string }> = []

    if (context.models.length) {
      files.push({
        filePath: 'models/index.ts',
        content: CodeGenerator.generateModelsIndex(context),
      })
    }

    if (context.views.length) {
      files.push({
        filePath: 'views/index.ts',
        content: CodeGenerator.generateViewsIndex(context),
      })
    }

    files.push({
      filePath: 'index.ts',
      content: CodeGenerator.generateModuleIndex(context),
    })

    files.push({
      filePath: 'package.json',
      content: CodeGenerator.generatePackageJson(context),
    })

    return files
  }

  private static validateArtifacts(artifacts: any[]): Array<{ message: string; fatal: boolean }> {
    const errors: Array<{ message: string; fatal: boolean }> = []
    for (const artifact of artifacts) {
      if (!artifact.content || typeof artifact.content !== 'string') {
        errors.push({ message: `Artifact "${artifact.filePath}" has no content`, fatal: true })
        continue
      }

      // Validate model files: check for numeric keys or undefined types in schema
      if (artifact.filePath?.endsWith('.model.ts') || artifact.artifactType === 'model') {
        // Check for numeric field keys (0: { type: ... }) — hallucinated array-to-object
        const numericKeyMatch = artifact.content.match(/^\s+(\d+):\s*\{/m)
        if (numericKeyMatch) {
          errors.push({
            message: `Model "${artifact.filePath}" has numeric field keys (e.g., "${numericKeyMatch[1]}") — corrupted schema`,
            fatal: true,
          })
        }

        // Check for undefined type
        if (artifact.content.includes("type: 'undefined'")) {
          errors.push({
            message: `Model "${artifact.filePath}" has fields with type 'undefined' — corrupted schema`,
            fatal: true,
          })
        }

        // Ensure it has BaseModel import and @Model decorator
        if (!artifact.content.includes('extends BaseModel')) {
          errors.push({
            message: `Model "${artifact.filePath}" doesn't extend BaseModel`,
            fatal: true,
          })
        }
        if (!artifact.content.includes('@Model(')) {
          errors.push({
            message: `Model "${artifact.filePath}" missing @Model decorator`,
            fatal: true,
          })
        }
      }

      // Validate TypeScript files: basic syntax check
      if (artifact.filePath?.endsWith('.ts')) {
        // Check for unmatched braces (rough check)
        const opens = (artifact.content.match(/\{/g) || []).length
        const closes = (artifact.content.match(/\}/g) || []).length
        if (Math.abs(opens - closes) > 1) {
          errors.push({
            message: `File "${artifact.filePath}" has mismatched braces (${opens} open, ${closes} close)`,
            fatal: false,
          })
        }
      }
    }

    return errors
  }
}
