import { ComponentType } from 'react'
import { ViewDefinition, ViewType } from '../types/view.types'

interface ViewComponent {
  type: ViewType
  component: ComponentType<any>
  priority?: number
}

interface RegisteredView {
  definition: ViewDefinition
  component: ComponentType<any>
}

export class ViewRegistry {
  private static views = new Map<string, RegisteredView>()
  private static components = new Map<ViewType, ViewComponent[]>()
  private static defaultComponents = new Map<ViewType, ComponentType<any>>()

  static registerView(definition: ViewDefinition, component?: ComponentType<any>): void {
    const viewComponent = component || this.getDefaultComponent(definition.type)

    if (!viewComponent) {
      throw new Error(`No component found for view type: ${definition.type}`)
    }

    this.views.set(definition.id, {
      definition,
      component: viewComponent
    })
  }

  static registerComponent(
    type: ViewType,
    component: ComponentType<any>,
    priority = 0
  ): void {
    if (!this.components.has(type)) {
      this.components.set(type, [])
    }

    const components = this.components.get(type)!
    components.push({ type, component, priority })
    components.sort((a, b) => (b.priority || 0) - (a.priority || 0))
  }

  static registerDefaultComponent(type: ViewType, component: ComponentType<any>): void {
    this.defaultComponents.set(type, component)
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

    return views.sort((a, b) =>
      (b.definition.priority || 0) - (a.definition.priority || 0)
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

  static getComponent(type: ViewType, priority = 0): ComponentType<any> | undefined {
    const components = this.components.get(type)

    if (components && components.length > 0) {
      const component = components.find(c => (c.priority || 0) >= priority)
      return component?.component || components[0].component
    }

    return this.defaultComponents.get(type)
  }

  static getDefaultComponent(type: ViewType): ComponentType<any> | undefined {
    return this.defaultComponents.get(type)
  }

  static getAllViews(): RegisteredView[] {
    return Array.from(this.views.values())
  }

  static clearViews(): void {
    this.views.clear()
  }

  static clearComponents(): void {
    this.components.clear()
    this.defaultComponents.clear()
  }

  static createView(
    type: ViewType,
    model: string,
    name: string,
    options: Partial<ViewDefinition> = {}
  ): ViewDefinition {
    const id = `${model}.${type}.${name.toLowerCase().replace(/\s+/g, '_')}`

    return {
      id,
      name,
      type,
      model,
      ...options
    }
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