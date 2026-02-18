import { getFormByCode, getFormById, getModelSchema } from '@/lib/api'
import { DynamicForm } from './DynamicForm'
import { ModelDrivenForm } from './ModelDrivenForm'

interface FormBlockProps {
  props: Record<string, unknown>
}

export async function FormBlock({ props }: FormBlockProps) {
  const formCode = props.formCode as string | undefined
  const formId = props.formId as string | undefined
  const title = props.title as string | undefined
  const subtitle = props.subtitle as string | undefined

  // Direct model mode — no WebForm needed, just target a model directly
  const directModel = props.targetModel as string | undefined
  const directVisibleFields = props.visibleFields as string[] | undefined
  const directHiddenDefaults = props.hiddenDefaults as Record<string, unknown> | undefined
  const directLabelOverrides = props.labelOverrides as Record<string, string> | undefined

  // Mode 1: Direct model binding (no WebForm record needed)
  // Usage: { blockType: "form", props: { targetModel: "crm_leads", visibleFields: ["name", "email", "phone"] } }
  if (directModel) {
    const schema = await getModelSchema(directModel)
    if (!schema) {
      return (
        <section className="px-6 py-16">
          <div className="mx-auto max-w-2xl text-center text-gray-400">
            Model &quot;{directModel}&quot; not found. Check the model name.
          </div>
        </section>
      )
    }

    return (
      <section className="px-6 py-20">
        <div className="mx-auto max-w-2xl">
          {title && (
            <div className="mb-8 text-center">
              <h2 className="text-3xl font-bold text-gray-900">{title}</h2>
              {subtitle && <p className="mt-3 text-lg text-gray-600">{subtitle}</p>}
            </div>
          )}
          <ModelDrivenForm
            targetModel={schema.model}
            fields={schema.fields}
            referenceOptions={schema.referenceOptions}
            visibleFields={directVisibleFields}
            hiddenDefaults={directHiddenDefaults}
            labelOverrides={directLabelOverrides}
            buttonText={(props.buttonText as string) || 'Submit'}
            successMessage={(props.successMessage as string) || 'Thank you!'}
            successRedirect={props.successRedirect as string}
          />
        </div>
      </section>
    )
  }

  // Mode 2: WebForm record (from ERP database)
  const form = formCode
    ? await getFormByCode(formCode)
    : formId
      ? await getFormById(formId)
      : null

  if (!form) {
    return (
      <section className="px-6 py-16">
        <div className="mx-auto max-w-2xl text-center text-gray-400">
          Form not found. Please check the form code in your page configuration.
        </div>
      </section>
    )
  }

  // Mode 2a: WebForm with targetModel — model-driven form
  if (form.targetModel) {
    const schema = await getModelSchema(form.targetModel)
    if (!schema) {
      return (
        <section className="px-6 py-16">
          <div className="mx-auto max-w-2xl text-center text-gray-400">
            Target model &quot;{form.targetModel}&quot; not found.
          </div>
        </section>
      )
    }

    return (
      <section className="px-6 py-20">
        <div className="mx-auto max-w-2xl">
          {(title || form.name) && (
            <div className="mb-8 text-center">
              <h2 className="text-3xl font-bold text-gray-900">{title || form.name}</h2>
              {(subtitle || form.description) && (
                <p className="mt-3 text-lg text-gray-600">{subtitle || form.description}</p>
              )}
            </div>
          )}
          <ModelDrivenForm
            targetModel={schema.model}
            fields={schema.fields}
            referenceOptions={schema.referenceOptions}
            visibleFields={form.visibleFields || undefined}
            fieldMapping={form.fieldMapping || undefined}
            hiddenDefaults={form.hiddenDefaults || undefined}
            buttonText={form.buttonText || 'Submit'}
            successMessage={form.successMessage || 'Thank you!'}
            successRedirect={form.successRedirect}
          />
        </div>
      </section>
    )
  }

  // Mode 2b: WebForm with custom fields — static form (original behavior)
  return (
    <section className="px-6 py-20">
      <div className="mx-auto max-w-2xl">
        {(title || form.name) && (
          <div className="mb-8 text-center">
            <h2 className="text-3xl font-bold text-gray-900">{title || form.name}</h2>
            {(subtitle || form.description) && (
              <p className="mt-3 text-lg text-gray-600">{subtitle || form.description}</p>
            )}
          </div>
        )}
        <DynamicForm
          formId={form.id}
          fields={form.fields || []}
          buttonText={form.buttonText || 'Submit'}
          successMessage={form.successMessage || 'Thank you!'}
          companyId={form.companyId}
        />
      </div>
    </section>
  )
}
