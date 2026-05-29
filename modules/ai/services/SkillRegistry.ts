import fs from 'fs'
import path from 'path'
import { BaseSkill } from './BaseSkill'
import { AiSkill } from '../models/AiSkill.model'
import { AiAgent } from '../models/AiAgent.model'
import { AiPolicy } from '../models/AiPolicy.model'

/**
 * SkillRegistry — discovers `ai/` subfolders inside every module and
 * registers what it finds.
 *
 * Convention any module can opt into:
 *
 *   modules/{code}/ai/
 *     ├── AGENTS.md         — domain prompt prepended for any agent
 *     │                        that operates on this module's data
 *     ├── skills/*.ts       — BaseSkill subclasses (file-system skills)
 *     ├── agents/*.ts       — agent definitions (config objects)
 *     ├── policies/*.ts     — declarative AiPolicy entries
 *     └── providers/*.ts    — LLM provider adapters (optional)
 *
 * At boot, AiModule.initialize() calls discoverAll(modulesPath). For
 * each module we read AGENTS.md, instantiate every skill class, and
 * upsert matching DB rows so the UI can show what's available even
 * without restarting.
 */

export interface DiscoveredSkill {
  sourceModule: string
  sourceFile: string
  instance: BaseSkill
}

export class SkillRegistry {
  private static skills = new Map<string, DiscoveredSkill>()
  private static domainPrompts = new Map<string, string>()

  /** Map of `{module}.{skill.name}` → discovered skill. */
  static get(code: string): DiscoveredSkill | undefined {
    return this.skills.get(code)
  }

  static list(): DiscoveredSkill[] {
    return Array.from(this.skills.values())
  }

  /** Domain prompt loaded from `modules/{code}/ai/AGENTS.md`, when present. */
  static getDomainPrompt(moduleCode: string): string | undefined {
    return this.domainPrompts.get(moduleCode)
  }

  /**
   * Walk every module under `modulesPath` and load its `ai/` artifacts.
   * Safe to call multiple times — re-loading replaces previous entries
   * (useful for the hot-reload path).
   */
  static async discoverAll(modulesPath: string): Promise<{
    modules: number
    skills: number
    agents: number
    policies: number
    errors: Array<{ module: string; file: string; error: string }>
  }> {
    this.skills.clear()
    this.domainPrompts.clear()
    const errors: Array<{ module: string; file: string; error: string }> = []
    let skillCount = 0
    let agentCount = 0
    let policyCount = 0
    let moduleCount = 0

    if (!fs.existsSync(modulesPath)) {
      return { modules: 0, skills: 0, agents: 0, policies: 0, errors }
    }

    const entries = fs.readdirSync(modulesPath, { withFileTypes: true })
    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      const moduleCode = entry.name
      const aiDir = path.join(modulesPath, moduleCode, 'ai')
      if (!fs.existsSync(aiDir)) continue
      moduleCount++

      // Domain prompt.
      const agentsMd = path.join(aiDir, 'AGENTS.md')
      if (fs.existsSync(agentsMd)) {
        try {
          this.domainPrompts.set(moduleCode, fs.readFileSync(agentsMd, 'utf8'))
        } catch (err: any) {
          errors.push({ module: moduleCode, file: 'AGENTS.md', error: err?.message || String(err) })
        }
      }

      // Skills.
      const skillsDir = path.join(aiDir, 'skills')
      if (fs.existsSync(skillsDir)) {
        for (const f of fs.readdirSync(skillsDir)) {
          if (!/\.(ts|js)$/.test(f) || f.startsWith('_') || f.endsWith('.d.ts')) continue
          const filePath = path.join(skillsDir, f)
          try {
            const mod = await this.freshImport(filePath)
            for (const exported of Object.values(mod)) {
              if (this.isSkillClass(exported)) {
                const instance = new (exported as any)() as BaseSkill
                const key = `${moduleCode}.${instance.name}`
                this.skills.set(key, { sourceModule: moduleCode, sourceFile: `ai/skills/${f}`, instance })
                await this.upsertSkillRow(moduleCode, `ai/skills/${f}`, instance)
                skillCount++
              }
            }
          } catch (err: any) {
            errors.push({ module: moduleCode, file: `ai/skills/${f}`, error: err?.message || String(err) })
          }
        }
      }

      // Agents — exported objects with `{ code, name, ... }`.
      const agentsDir = path.join(aiDir, 'agents')
      if (fs.existsSync(agentsDir)) {
        for (const f of fs.readdirSync(agentsDir)) {
          if (!/\.(ts|js)$/.test(f) || f.startsWith('_') || f.endsWith('.d.ts')) continue
          const filePath = path.join(agentsDir, f)
          try {
            const mod = await this.freshImport(filePath)
            for (const exported of Object.values(mod)) {
              if (this.isAgentDefinition(exported)) {
                await this.upsertAgentRow(moduleCode, `ai/agents/${f}`, exported as any)
                agentCount++
              }
            }
          } catch (err: any) {
            errors.push({ module: moduleCode, file: `ai/agents/${f}`, error: err?.message || String(err) })
          }
        }
      }

      // Starter prompts — `modules/{x}/ai/prompts.ts` exports an
      // array of `StarterPrompt`s that surface in the AssistantPanel
      // empty state. Replaces the hardcoded SECTIONS list that used
      // to live in WelcomeCard.tsx.
      const promptsFile = path.join(aiDir, 'prompts.ts')
      const promptsJs = path.join(aiDir, 'prompts.js')
      const promptsPath = fs.existsSync(promptsFile) ? promptsFile
        : (fs.existsSync(promptsJs) ? promptsJs : null)
      if (promptsPath) {
        try {
          const mod = await this.freshImport(promptsPath)
          const candidate = (mod as any).default ?? (mod as any).prompts
          if (Array.isArray(candidate) && candidate.length > 0) {
            const { StarterPromptRegistry } = await import('./StarterPromptRegistry.js')
            StarterPromptRegistry.registerPrompts(moduleCode, candidate)
          }
        } catch (err: any) {
          errors.push({ module: moduleCode, file: 'ai/prompts.ts', error: err?.message || String(err) })
        }
      }

      // Policies.
      // Services — `modules/{x}/ai/services.ts` exports an array of
      // AiServiceContext describing the module's non-CRUD capabilities
      // (workflows, integrations, scheduled jobs, etc.). The resolver
      // folds these into prompts so an agent operating on the module
      // sees what's available beyond raw record access.
      const servicesFile = path.join(aiDir, 'services.ts')
      const servicesJs = path.join(aiDir, 'services.js')
      const servicesPath = fs.existsSync(servicesFile) ? servicesFile
        : (fs.existsSync(servicesJs) ? servicesJs : null)
      if (servicesPath) {
        try {
          const mod = await this.freshImport(servicesPath)
          const candidate = (mod as any).default ?? (mod as any).services
          if (Array.isArray(candidate) && candidate.length > 0) {
            // Lazy import so SkillRegistry doesn't hard-depend on the
            // resolver (avoids a circular import).
            const { SkillContextResolver } = await import('./SkillContextResolver.js')
            SkillContextResolver.registerServices(moduleCode, candidate)
          }
        } catch (err: any) {
          errors.push({ module: moduleCode, file: 'ai/services.ts', error: err?.message || String(err) })
        }
      }

      const policiesDir = path.join(aiDir, 'policies')
      if (fs.existsSync(policiesDir)) {
        for (const f of fs.readdirSync(policiesDir)) {
          if (!/\.(ts|js)$/.test(f) || f.startsWith('_') || f.endsWith('.d.ts')) continue
          const filePath = path.join(policiesDir, f)
          try {
            const mod = await this.freshImport(filePath)
            for (const exported of Object.values(mod)) {
              if (this.isPolicyDefinition(exported)) {
                await this.upsertPolicyRow(moduleCode, `ai/policies/${f}`, exported as any)
                policyCount++
              }
            }
          } catch (err: any) {
            errors.push({ module: moduleCode, file: `ai/policies/${f}`, error: err?.message || String(err) })
          }
        }
      }
    }

    return { modules: moduleCount, skills: skillCount, agents: agentCount, policies: policyCount, errors }
  }

  // ── Type guards ──

  private static isSkillClass(x: any): boolean {
    if (typeof x !== 'function') return false
    try {
      // We can't invoke the constructor to check `instanceof BaseSkill`
      // (it may have side-effects), so we duck-type on the prototype.
      const proto = x.prototype
      return !!proto && typeof proto.execute === 'function'
    } catch { return false }
  }

  private static isAgentDefinition(x: any): boolean {
    return !!x && typeof x === 'object' && typeof x.code === 'string' && typeof x.name === 'string'
  }

  private static isPolicyDefinition(x: any): boolean {
    return !!x && typeof x === 'object' && typeof x.code === 'string' && typeof x.targetModel === 'string' && typeof x.event === 'string'
  }

  // ── DB upserts ──

  private static async upsertSkillRow(moduleCode: string, sourceFile: string, skill: BaseSkill): Promise<void> {
    try {
      const existing: any[] = await AiSkill.findAll({ where: { code: skill.name }, limit: 1 } as any)
      const payload: any = {
        code: skill.name,
        name: skill.name,
        description: skill.description,
        sourceModule: moduleCode,
        sourceFile,
        inputSchema: skill.inputSchema,
        tools: (skill as any).requiredTools || [],
        isActive: true,
      }
      if (Array.isArray(existing) && existing.length > 0) {
        await AiSkill.update(existing[0].id, payload)
      } else {
        await AiSkill.create(payload)
      }
    } catch { /* DB may not be ready during early boot — discovery still useful in-memory */ }
  }

  private static async upsertAgentRow(moduleCode: string, sourceFile: string, def: any): Promise<void> {
    try {
      const existing: any[] = await AiAgent.findAll({ where: { code: def.code }, limit: 1 } as any)
      const payload: any = {
        code: def.code,
        name: def.name,
        description: def.description || null,
        sourceModule: moduleCode,
        sourceFile,
        persona: def.persona || null,
        skills: def.skills || [],
        scope: def.scope || null,
        defaultBudget: def.defaultBudget || null,
        isActive: def.isActive !== false,
      }
      if (Array.isArray(existing) && existing.length > 0) {
        await AiAgent.update(existing[0].id, payload)
      } else {
        await AiAgent.create(payload)
      }
    } catch { /* tolerate boot ordering */ }
  }

  private static async upsertPolicyRow(moduleCode: string, sourceFile: string, def: any): Promise<void> {
    void moduleCode
    void sourceFile
    try {
      const existing: any[] = await AiPolicy.findAll({ where: { code: def.code }, limit: 1 } as any)
      const payload: any = {
        code: def.code,
        name: def.name || def.code,
        description: def.description || null,
        targetModel: def.targetModel,
        event: def.event,
        condition: def.condition || null,
        cronExpression: def.cronExpression || null,
        agentCode: def.agentCode,
        inputTemplate: def.inputTemplate || null,
        runAsUserId: def.runAsUserId || null,
        runAsExpression: def.runAsExpression || null,
        toolGrants: def.toolGrants || null,
        budget: def.budget || null,
        requireApproval: def.requireApproval === true,
        cooldownSeconds: def.cooldownSeconds || 0,
        maxFiresPerHour: def.maxFiresPerHour || null,
        isActive: def.isActive !== false,
      }
      if (Array.isArray(existing) && existing.length > 0) {
        await AiPolicy.update(existing[0].id, payload)
      } else {
        await AiPolicy.create(payload)
      }
    } catch { /* tolerate boot ordering */ }
  }

  private static async freshImport(filePath: string): Promise<any> {
    const absPath = path.resolve(filePath)
    try {
      const resolved = require.resolve(absPath)
      delete require.cache[resolved]
    } catch { /* not in require cache — fine */ }
    return import(/* @vite-ignore */ `${absPath}?t=${Date.now()}`)
  }
}
