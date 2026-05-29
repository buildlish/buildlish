import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * onboarding.resolve_localization — turn a country code into the full
 * defaults the consultant uses for downstream decisions.
 *
 * Cheap, read-only, no approval. The consultant should call this the
 * moment the user mentions a country so subsequent turns can talk in
 * the right currency / language / calendar without asking again.
 *
 * Returned object is the row from `data/localizations.ts` with any
 * runtime overlays applied (via LocalizationRegistry.register).
 */
export default class ResolveLocalizationSkill extends BaseSkill {
  readonly name = 'onboarding.resolve_localization'
  readonly description =
    'Look up country localization defaults (currency, VAT, calendar, locale, e-invoicing scheme, payroll engine). Call as soon as the user mentions a country. No side effects.'
  readonly inputSchema = {
    type: 'object',
    required: ['countryCode'],
    properties: {
      countryCode: {
        type: 'string',
        description: 'ISO 3166-1 alpha-2 country code (e.g. "SA", "AE", "US"). Case-insensitive.',
      },
    },
  }

  async execute(input: Record<string, any>, _ctx: SkillContext): Promise<SkillResult> {
    const { LocalizationRegistry } = await import('../../services/LocalizationRegistry.js')
    const country = LocalizationRegistry.get(input.countryCode)
    if (!country) {
      const supported = LocalizationRegistry.list().map((l: any) => l.countryCode)
      return {
        success: false,
        error: `Unknown country "${input.countryCode}"`,
        output: {
          requested: input.countryCode,
          supported,
          hint: 'Pick from the supported list or ask the user to confirm we should set up a generic profile.',
        },
      }
    }
    return {
      success: true,
      output: country,
      message: `${country.countryName} — ${country.currency}, ${country.locale}, VAT ${(country.vatRate * 100).toFixed(0)}%${
        country.einvoicingScheme ? `, e-invoicing via ${country.einvoicingScheme}` : ''
      }`,
    }
  }
}
