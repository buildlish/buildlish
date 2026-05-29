import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'user_preferences',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false,
})
export class UserPreference extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    userId: {
      type: 'uuid',
      required: true,
      unique: true,
      reference: { table: 'users', field: 'id', onDelete: 'CASCADE' }
    },

    // Theme
    theme: {
      type: 'enum',
      enumName: 'user_pref_theme_enum',
      enum: ['light', 'dark', 'system'],
      default: 'light'
    },
    primaryColor: { type: 'string', length: 50, default: '221.2 83.2% 53.3%' },
    radius: { type: 'string', length: 10, default: '0.5rem' },

    // Locale
    locale: { type: 'string', length: 10, default: 'en_US' },
    direction: {
      type: 'enum',
      enumName: 'user_pref_direction_enum',
      enum: ['ltr', 'rtl'],
      default: 'ltr'
    },
    languageId: { type: 'uuid', reference: { table: 'languages', field: 'id', onDelete: 'SET NULL' } },

    // UI state
    sidebarCollapsed: { type: 'boolean', default: false },

    // Rail (CategoryAppRail) prefs — set from the Customise dialog.
    // `railMode` toggles between 'icons' (compact 56px) and 'labels'
    // (76px wide with text under each icon). `railHiddenApps` is an
    // array of app codes the user has hidden from the rail.
    railMode: {
      type: 'enum',
      enumName: 'user_pref_rail_mode_enum',
      enum: ['labels', 'icons'],
      default: 'labels',
    },
    railHiddenApps: { type: 'jsonb', default: '[]' },
  }

  /**
   * Get preferences for a user, creating defaults if none exist
   */
  static async getForUser(userId: string): Promise<any> {
    const existing = await this.findOne<any>({ userid: userId })
    if (existing) return existing

    // Return defaults without persisting (created on first save)
    return {
      userId,
      theme: 'light',
      primaryColor: '221.2 83.2% 53.3%',
      radius: '0.5rem',
      locale: 'en_US',
      direction: 'ltr',
      languageId: null,
      sidebarCollapsed: false,
      railMode: 'labels',
      railHiddenApps: [],
    }
  }

  /**
   * Upsert preferences for a user
   */
  static async saveForUser(userId: string, prefs: Record<string, any>): Promise<any> {
    const existing = await this.findOne<any>({ userid: userId })

    // Only allow known preference fields
    const allowed = [
      'theme', 'primaryColor', 'radius', 'locale', 'direction', 'languageId',
      'sidebarCollapsed',
      // Rail-customise dialog writes these. Anything else from the
      // client is silently dropped so the API stays a closed schema.
      'railMode', 'railHiddenApps',
    ]
    const data: Record<string, any> = {}
    for (const key of allowed) {
      if (prefs[key] !== undefined) {
        data[key] = prefs[key]
      }
    }

    if (existing) {
      return await this.update<any>(existing.id, data)
    } else {
      return await this.create<any>({ userId, ...data })
    }
  }
}
