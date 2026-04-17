import { ComponentType } from 'react'
import { ViewDefinition, ViewType } from '../types/view.types'
import { ComponentRegistry } from './ComponentRegistry'

interface RegisteredView {
  definition: ViewDefinition
  component: ComponentType<any>
}

/**
 * ViewRegistry — Manages view definitions and their component mappings.
 *
 * Now delegates component resolution to ComponentRegistry for unified
 * override/extend/slot support. Use ComponentRegistry directly for
 * component overrides. Use ViewRegistry for view definition management.
 */
export class ViewRegistry {
  private static views = new Map<string, RegisteredView>()

  /**
   * Register a view definition with an optional component override.
   * If no component is provided, resolves from ComponentRegistry or throws.
   */
  static registerView(definition: ViewDefinition, component?: ComponentType<any>): void {
    const viewComponent =
      component ||
      ComponentRegistry.resolve(`view.${definition.type}`, { model: definition.model }) ||
      ComponentRegistry.resolve(`view.${definition.type}`)

    if (!viewComponent) {
      throw new Error(`No component found for view type: ${definition.type}`)
    }

    this.views.set(definition.id, {
      definition,
      component: viewComponent,
    })
  }

  /**
   * Register a default component for a view type.
   * Delegates to ComponentRegistry.registerDefault.
   */
  static registerDefaultComponent(type: ViewType, component: ComponentType<any>): void {
    ComponentRegistry.registerDefault(`view.${type}`, component)
  }

  /**
   * Register a component override for a view type.
   * Delegates to ComponentRegistry.override.
   */
  static registerComponent(
    type: ViewType,
    component: ComponentType<any>,
    priority = 0,
  ): void {
    ComponentRegistry.override(`view.${type}`, component, { priority })
  }

  static getView(id: string): RegisteredView | undefined {
    return this.views.get(id)
  }

  static getViewsByModel(model: string): RegisteredView[] {
    const views: RegisteredView[] = []
    for (const view of this.views.values()) {
      if (view.definition.model === model) {
        views.push(view)
      }
    }
    return views.sort(
      (a, b) => (b.definition.priority || 0) - (a.definition.priority || 0),
    )
  }

  static getViewsByType(type: ViewType): RegisteredView[] {
    const views: RegisteredView[] = []
    for (const view of this.views.values()) {
      if (view.definition.type === type) {
        views.push(view)
      }
    }
    return views
  }

  /**
   * Resolve a component for a view type. Delegates to ComponentRegistry.
   */
  static getComponent(type: ViewType, model?: string): ComponentType<any> | undefined {
    return ComponentRegistry.resolve(`view.${type}`, model ? { model } : undefined)
  }

  static getDefaultComponent(type: ViewType): ComponentType<any> | undefined {
    return ComponentRegistry.resolve(`view.${type}`)
  }

  static getAllViews(): RegisteredView[] {
    return Array.from(this.views.values())
  }

  static clearViews(): void {
    this.views.clear()
  }

  static createView(
    type: ViewType,
    model: string,
    name: string,
    options: Partial<ViewDefinition> = {},
  ): ViewDefinition {
    const id = `${model}.${type}.${name.toLowerCase().replace(/\s+/g, '_')}`
    return { id, name, type, model, ...options }
  }

  static async loadViewsFromModule(moduleName: string): Promise<void> {
    try {
      const module = await import(`../views/${moduleName}`)
      if (module.views && Array.isArray(module.views)) {
        for (const view of module.views) {
          this.registerView(view)
        }
      }
    } catch (error) {
      console.error(`Failed to load views from module: ${moduleName}`, error)
    }
  }
}
