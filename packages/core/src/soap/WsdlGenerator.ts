import type { SoapOperation } from './types'

const XSD = 'http://www.w3.org/2001/XMLSchema'

function fieldToXsdType(fieldType: string): string {
  switch (fieldType) {
    case 'integer':
    case 'bigint':
    case 'smallint':
    case 'serial':
    case 'bigserial':
    case 'number':
      return 'xsd:int'
    case 'decimal':
    case 'numeric':
    case 'real':
    case 'float':
    case 'double':
    case 'money':
      return 'xsd:decimal'
    case 'boolean':
      return 'xsd:boolean'
    case 'date':
      return 'xsd:date'
    case 'datetime':
    case 'timestamp':
    case 'timestamptz':
      return 'xsd:dateTime'
    case 'uuid':
    case 'relation':
    case 'string':
    case 'text':
    case 'password':
    case 'enum':
    case 'json':
    case 'jsonb':
    default:
      return 'xsd:string'
  }
}

function pascalCase(s: string): string {
  return s
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join('')
}

export interface WsdlGenOptions {
  tableName: string
  className: string
  schema: Record<string, any>
  serviceUrl: string
  namespace: string
  operations: SoapOperation[]
}

/**
 * Emit a SOAP 1.1 WSDL document describing the model's CRUD service.
 *
 * Generated parts:
 *   - <xsd:schema>          record type + per-op request/response complex types
 *   - <message>             one request + one response per operation
 *   - <portType>            operation declarations
 *   - <binding>             rpc/literal SOAP 1.1
 *   - <service>             single port pointing at `serviceUrl`
 */
export function generateWsdl(opts: WsdlGenOptions): string {
  const { className, schema, serviceUrl, namespace, operations } = opts
  const recordType = `${className}Record`
  const ns = namespace

  // Field elements for the record type
  const fieldElements: string[] = []
  fieldElements.push(`            <xsd:element name="id" type="xsd:string" minOccurs="0"/>`)
  for (const [name, def] of Object.entries(schema)) {
    if (name === 'id') continue
    const xsdType = fieldToXsdType((def as any).type)
    fieldElements.push(`            <xsd:element name="${name}" type="${xsdType}" minOccurs="0"/>`)
  }

  // Operation request/response types
  const operationTypes: string[] = []
  const messages: string[] = []
  const portOps: string[] = []
  const bindOps: string[] = []

  const addOp = (
    name: string,
    requestParts: string,
    responseParts: string,
  ) => {
    operationTypes.push(`    <xsd:element name="${name}Request"><xsd:complexType><xsd:sequence>${requestParts}</xsd:sequence></xsd:complexType></xsd:element>`)
    operationTypes.push(`    <xsd:element name="${name}Response"><xsd:complexType><xsd:sequence>${responseParts}</xsd:sequence></xsd:complexType></xsd:element>`)

    messages.push(`  <message name="${name}RequestMessage"><part name="parameters" element="tns:${name}Request"/></message>`)
    messages.push(`  <message name="${name}ResponseMessage"><part name="parameters" element="tns:${name}Response"/></message>`)

    portOps.push(`    <operation name="${name}">
      <input message="tns:${name}RequestMessage"/>
      <output message="tns:${name}ResponseMessage"/>
    </operation>`)

    bindOps.push(`    <operation name="${name}">
      <soap:operation soapAction="${ns}#${name}"/>
      <input><soap:body use="literal"/></input>
      <output><soap:body use="literal"/></output>
    </operation>`)
  }

  if (operations.includes('list')) {
    addOp(
      `List${className}`,
      `<xsd:element name="limit" type="xsd:int" minOccurs="0"/><xsd:element name="offset" type="xsd:int" minOccurs="0"/>`,
      `<xsd:element name="records" type="tns:${recordType}" minOccurs="0" maxOccurs="unbounded"/>`,
    )
  }
  if (operations.includes('getById')) {
    addOp(
      `Get${className}`,
      `<xsd:element name="id" type="xsd:string"/>`,
      `<xsd:element name="record" type="tns:${recordType}" minOccurs="0"/>`,
    )
  }
  if (operations.includes('create')) {
    addOp(
      `Create${className}`,
      `<xsd:element name="record" type="tns:${recordType}"/>`,
      `<xsd:element name="record" type="tns:${recordType}"/>`,
    )
  }
  if (operations.includes('update')) {
    addOp(
      `Update${className}`,
      `<xsd:element name="id" type="xsd:string"/><xsd:element name="record" type="tns:${recordType}"/>`,
      `<xsd:element name="record" type="tns:${recordType}"/>`,
    )
  }
  if (operations.includes('delete')) {
    addOp(
      `Delete${className}`,
      `<xsd:element name="id" type="xsd:string"/>`,
      `<xsd:element name="deleted" type="xsd:boolean"/>`,
    )
  }
  if (operations.includes('count')) {
    addOp(
      `Count${className}`,
      ``,
      `<xsd:element name="count" type="xsd:int"/>`,
    )
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<definitions
    name="${className}Service"
    targetNamespace="${ns}"
    xmlns:tns="${ns}"
    xmlns:xsd="${XSD}"
    xmlns:soap="http://schemas.xmlsoap.org/wsdl/soap/"
    xmlns="http://schemas.xmlsoap.org/wsdl/">

  <types>
    <xsd:schema targetNamespace="${ns}" xmlns:tns="${ns}">
      <xsd:complexType name="${recordType}">
        <xsd:sequence>
${fieldElements.join('\n')}
        </xsd:sequence>
      </xsd:complexType>
${operationTypes.join('\n')}
    </xsd:schema>
  </types>

${messages.join('\n')}

  <portType name="${className}PortType">
${portOps.join('\n')}
  </portType>

  <binding name="${className}Binding" type="tns:${className}PortType">
    <soap:binding style="document" transport="http://schemas.xmlsoap.org/soap/http"/>
${bindOps.join('\n')}
  </binding>

  <service name="${className}Service">
    <port name="${className}Port" binding="tns:${className}Binding">
      <soap:address location="${serviceUrl}"/>
    </port>
  </service>
</definitions>`
}

export { pascalCase as soapPascalCase }
