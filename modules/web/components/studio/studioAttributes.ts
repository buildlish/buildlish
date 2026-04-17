/**
 * studioAttributes — Helper to add data attributes to DOM elements
 * so Studio Mode can identify and select them.
 *
 * Usage in any component:
 *   <div {...studioField('email', 'users', { type: 'email', required: true })}>
 *   <div {...studioSlot('form.header')}>
 *   <div {...studioView('user.form', 'form', 'users')}>
 */

export function studioField(
  fieldName: string,
  model?: string,
  config?: Record<string, any>
): Record<string, string> {
  return {
    'data-studio-id': `field:${fieldName}`,
    'data-studio-type': 'field',
    'data-field': fieldName,
    ...(model ? { 'data-model': model } : {}),
    ...(config ? { 'data-studio-config': JSON.stringify(config) } : {}),
  }
}

export function studioGroup(
  groupId: string,
  config?: Record<string, any>
): Record<string, string> {
  return {
    'data-studio-id': `group:${groupId}`,
    'data-studio-type': 'group',
    ...(config ? { 'data-studio-config': JSON.stringify(config) } : {}),
  }
}

export function studioTab(
  tabId: string,
  config?: Record<string, any>
): Record<string, string> {
  return {
    'data-studio-id': `tab:${tabId}`,
    'data-studio-type': 'tab',
    ...(config ? { 'data-studio-config': JSON.stringify(config) } : {}),
  }
}

export function studioSlot(slotKey: string): Record<string, string> {
  return {
    'data-studio-id': `slot:${slotKey}`,
    'data-studio-type': 'slot',
    'data-slot': slotKey,
  }
}

export function studioView(
  viewId: string,
  viewType: string,
  model: string,
  config?: Record<string, any>
): Record<string, string> {
  return {
    'data-studio-id': `view:${viewId}`,
    'data-studio-type': 'view',
    'data-view-id': viewId,
    'data-view-type': viewType,
    'data-model': model,
    ...(config ? { 'data-studio-config': JSON.stringify(config) } : {}),
  }
}

export function studioComponent(
  componentKey: string,
  config?: Record<string, any>
): Record<string, string> {
  return {
    'data-studio-id': `component:${componentKey}`,
    'data-studio-type': 'component',
    'data-component-key': componentKey,
    ...(config ? { 'data-studio-config': JSON.stringify(config) } : {}),
  }
}
