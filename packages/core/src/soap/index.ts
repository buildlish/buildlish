/**
 * SOAP 1.1 server — auto-generated CRUD service per registered model.
 *
 *   mountSoapServer(app, { basePath: '/soap' })
 *
 * Endpoints per model:
 *   GET  /soap/{table}?wsdl   →  WSDL document
 *   POST /soap/{table}        →  SOAP envelope, operation in Body
 *
 * Operations: List, Get, Create, Update, Delete, Count.
 *
 * Mount behind the same auth middleware as the REST API. Auto-discovers
 * every model in `ModelRegistry` and emits a per-model WSDL on demand.
 */
export { mountSoapServer } from './SoapServer'
export { parseSoapEnvelope, buildSoapResponse, buildSoapFault } from './SoapEnvelope'
export type { ParsedSoapRequest } from './SoapEnvelope'
export { generateWsdl } from './WsdlGenerator'
export type { WsdlGenOptions } from './WsdlGenerator'
export type { SoapServerOptions, SoapOperation, SoapFault } from './types'
export { ALL_OPERATIONS } from './types'
