export interface SoapServerOptions {
  /** Base URL path. Defaults to `/soap`. Each model becomes `/soap/{table}`. */
  basePath?: string
  /** External base URL used in the WSDL `<soap:address>`. Defaults to the request host. */
  publicUrl?: string
  /** Target namespace prefix. Defaults to `https://buildlish.dev/soap/`. */
  namespacePrefix?: string
  /** Restrict to a subset of model table names. Default: all registered models. */
  models?: string[]
  /** Disable an operation across all models. */
  disabledOperations?: SoapOperation[]
}

export type SoapOperation = 'list' | 'getById' | 'create' | 'update' | 'delete' | 'count'

export interface SoapFault {
  faultcode: string
  faultstring: string
  detail?: any
}

export const ALL_OPERATIONS: SoapOperation[] = ['list', 'getById', 'create', 'update', 'delete', 'count']
