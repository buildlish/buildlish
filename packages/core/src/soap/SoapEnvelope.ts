import { XMLParser, XMLBuilder } from 'fast-xml-parser'
import type { SoapFault } from './types'

const SOAP_NS = 'http://schemas.xmlsoap.org/soap/envelope/'

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  allowBooleanAttributes: true,
  parseAttributeValue: false,
  parseTagValue: false,
  trimValues: true,
})

const builder = new XMLBuilder({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  format: true,
  suppressEmptyNode: false,
})

export interface ParsedSoapRequest {
  operation: string
  body: Record<string, any>
}

/**
 * Parse a SOAP 1.1 envelope. Strips the `soap:` / `soapenv:` namespace
 * prefix so callers see clean `{ operation, body }`.
 */
export function parseSoapEnvelope(xml: string): ParsedSoapRequest {
  const doc = parser.parse(xml)
  const envelope = doc.Envelope || doc['soap:Envelope'] || doc['soapenv:Envelope']
  if (!envelope) throw new Error('Missing SOAP Envelope')
  const body = envelope.Body || envelope['soap:Body'] || envelope['soapenv:Body']
  if (!body) throw new Error('Missing SOAP Body')

  // Body contains exactly one child element — the operation invocation.
  for (const [key, value] of Object.entries(body)) {
    if (key.startsWith('@_') || key === '#text') continue
    return { operation: key, body: (value as any) ?? {} }
  }
  throw new Error('Empty SOAP Body')
}

/**
 * Wrap an operation response payload in a `<soap:Envelope>`.
 *
 *   buildSoapResponse('ListInvoicesResponse', { records: [...] })
 */
export function buildSoapResponse(operation: string, payload: any): string {
  const envelope = {
    'soap:Envelope': {
      '@_xmlns:soap': SOAP_NS,
      'soap:Body': {
        [operation]: payload,
      },
    },
  }
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + builder.build(envelope)
}

/** Build a SOAP fault envelope (used for any handler error). */
export function buildSoapFault(fault: SoapFault): string {
  const envelope = {
    'soap:Envelope': {
      '@_xmlns:soap': SOAP_NS,
      'soap:Body': {
        'soap:Fault': {
          faultcode: fault.faultcode,
          faultstring: fault.faultstring,
          ...(fault.detail ? { detail: fault.detail } : {}),
        },
      },
    },
  }
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + builder.build(envelope)
}
