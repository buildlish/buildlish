# Tedred ERP vs Odoo - Field Types & Features Comparison

## Field Types Comparison

### Basic Fields

| Odoo Field | Odoo Description | Tedred ERP Equivalent | Tedred Advantages |
|------------|------------------|----------------------|-------------------|
| **Char** | String field (size limit) | `string`, `varchar` | - Multiple variants (char, varchar, string) <br> - Custom length specification <br> - Built-in validation |
| **Text** | Unlimited text | `text` | - Same functionality <br> - Optional length limits |
| **Integer** | Integer number | `integer`, `bigint`, `smallint` | - Multiple precision levels <br> - Auto-increment with `serial`/`bigserial` |
| **Float** | Floating point | `float`, `double`, `real`, `numeric`, `decimal` | - Multiple precision options <br> - Exact decimal for financial data |
| **Boolean** | True/False | `boolean` | - Same functionality |
| **Date** | Date only | `date` | - Same functionality |
| **Datetime** | Date and time | `timestamp`, `timestamptz` | - With/without timezone support |

### Advanced Fields

| Odoo Field | Odoo Description | Tedred ERP Equivalent | Tedred Advantages |
|------------|------------------|----------------------|-------------------|
| **Selection** | Dropdown choices | `enum` | - Database-level ENUM types <br> - Type safety <br> - Auto-validation |
| **Binary** | File/image storage | `bytea`, `blob` | - Direct binary storage <br> - Streaming support |
| **Html** | HTML content | `text` with validation | - XSS protection built-in <br> - Sanitization |
| **Monetary** | Currency amounts | `money`, `decimal` | - Native MONEY type <br> - Multi-currency support |
| **Many2one** | Foreign key | `relation` with reference | - Cascading options <br> - Multiple delete strategies |
| **One2many** | Reverse foreign key | Computed via `hasMany()` | - Lazy loading <br> - Eager loading options |
| **Many2many** | Junction table | `manyToMany()` method | - Automatic junction handling <br> - Through table support |
| **Reference** | Polymorphic relation | `jsonb` with validation | - Flexible references <br> - Type safety |

### Specialized Fields (Tedred Exclusive)

| Tedred Field | Description | Odoo Equivalent | Advantages |
|--------------|-------------|-----------------|------------|
| **uuid** | UUID primary keys | None (uses integer) | - Globally unique <br> - Better for distributed systems <br> - No sequence conflicts |
| **jsonb** | JSON with indexing | Limited JSON | - Full PostgreSQL JSONB <br> - Indexed queries <br> - Complex nested data |
| **array** | Array types | None | - Native array support <br> - Any type arrays |
| **point**, **polygon** | Geometric types | None | - GIS support <br> - Spatial queries |
| **inet**, **cidr** | Network addresses | None | - IP address validation <br> - Network calculations |
| **interval** | Time intervals | None | - Duration calculations <br> - Period arithmetic |
| **xml** | XML data | Text field | - Native XML operations <br> - XPath queries |
| **email** | Email validation | Char with regex | - Built-in validation <br> - Type safety |
| **url** | URL validation | Char with regex | - Built-in validation <br> - Protocol checking |
| **phone** | Phone validation | Char with regex | - International format <br> - Built-in validation |
| **password** | Hashed passwords | Char | - Auto-hashing <br> - Salt management |
| **slug** | URL-safe strings | Computed field | - Auto-generation <br> - SEO friendly |
| **color** | Hex color codes | Char | - Color validation <br> - Format checking |

## Feature Comparison

### Data Model Features

| Feature | Odoo | Tedred ERP | Winner |
|---------|------|------------|---------|
| **Auto Table Creation** | ✅ Via ORM | ✅ Automatic on model registration | Tie |
| **Multi-Tenancy** | ✅ Database-level | ✅ Row-level with auto-filtering | Tedred (more flexible) |
| **Soft Delete** | ✅ active field | ✅ deleted_at with restore | Tedred (timestamp tracking) |
| **Audit Trail** | ⚠️ Via modules | ✅ Built-in with every model | Tedred |
| **Caching** | ⚠️ Limited | ✅ Redis/Memory multi-level | Tedred |
| **Field Types** | ~20 types | 40+ types | Tedred |
| **SQL Generation** | ✅ | ✅ Direct SQL control | Tedred (more control) |

### Model Definition

#### Odoo Style:
```python
class Customer(models.Model):
    _name = 'res.customer'
    _description = 'Customer'

    name = fields.Char(required=True, size=100)
    email = fields.Char()
    type = fields.Selection([
        ('individual', 'Individual'),
        ('company', 'Company')
    ])
    credit_limit = fields.Float(digits=(10, 2))
    active = fields.Boolean(default=True)

    # Relationships require separate models
    orders = fields.One2many('sale.order', 'customer_id')
```

#### Tedred Style:
```typescript
@Model({
  tableName: 'customers',
  multiTenant: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  cache: true
})
export class Customer extends BaseModel {
  static schema = {
    name: { type: 'string', required: true, length: 100 },
    email: { type: 'email', unique: true },
    type: { type: 'enum', enum: ['individual', 'company'] },
    creditLimit: { type: 'decimal', precision: 10, scale: 2 },
    status: { type: 'enum', enum: ['active', 'inactive'] },

    // Advanced fields Odoo doesn't have
    metadata: { type: 'jsonb' },
    ipAddress: { type: 'inet' },
    location: { type: 'point' },
    tags: { type: 'array', array: true },
    searchVector: { type: 'tsvector' }
  }
}
```

### Advanced Features

| Feature | Odoo | Tedred ERP |
|---------|------|------------|
| **Computed Fields** | ✅ @api.depends | ✅ computed property |
| **Virtual Fields** | ✅ store=False | ✅ virtual: true |
| **Field Validation** | ✅ @api.constrains | ✅ Zod schemas + check constraints |
| **Default Values** | ✅ default= | ✅ default + functions |
| **Required Fields** | ✅ required=True | ✅ required: true |
| **Unique Constraints** | ✅ _sql_constraints | ✅ unique: true |
| **Indexes** | ⚠️ Manual | ✅ Auto-generated |
| **Check Constraints** | ⚠️ _sql_constraints | ✅ check property |
| **Triggers** | ❌ Manual SQL | ✅ triggers array |
| **Array Fields** | ❌ | ✅ Native support |
| **JSON Queries** | ⚠️ Limited | ✅ Full JSONB |

### Query Capabilities

| Query Type | Odoo | Tedred ERP |
|------------|------|------------|
| **Basic CRUD** | ✅ | ✅ |
| **Complex WHERE** | ✅ Domain syntax | ✅ Object + operators |
| **Raw SQL** | ✅ cr.execute | ✅ db.query |
| **Aggregations** | ✅ read_group | ✅ Native SQL |
| **Joins** | ⚠️ Via relations | ✅ Include + raw |
| **Transactions** | ✅ | ✅ |
| **Batch Operations** | ✅ | ✅ |
| **Cursor Pagination** | ❌ | ✅ |
| **Full-Text Search** | ⚠️ Via modules | ✅ tsvector built-in |

### Performance Features

| Feature | Odoo | Tedred ERP |
|---------|------|------------|
| **Query Cache** | ⚠️ Limited | ✅ Redis + Memory |
| **Connection Pooling** | ✅ | ✅ |
| **Lazy Loading** | ✅ | ✅ |
| **Eager Loading** | ⚠️ Manual | ✅ include option |
| **Query Optimization** | ⚠️ Manual | ✅ Auto-indexing |
| **Bulk Insert** | ✅ | ✅ |
| **Streaming Results** | ❌ | ✅ |

## Database Support

| Database | Odoo | Tedred ERP |
|----------|------|------------|
| PostgreSQL | ✅ Required | ✅ Optimized for |
| MySQL | ❌ | 🔄 Possible with adapter |
| MongoDB | ❌ | 🔄 Possible with adapter |
| SQLite | ❌ | 🔄 Possible with adapter |

## Developer Experience

| Aspect | Odoo | Tedred ERP |
|--------|------|------------|
| **Language** | Python | TypeScript |
| **Type Safety** | ❌ Runtime only | ✅ Compile-time + runtime |
| **IDE Support** | ⚠️ Limited | ✅ Full IntelliSense |
| **Hot Reload** | ⚠️ Restart needed | ✅ Hot module replacement |
| **Testing** | ✅ | ✅ |
| **Documentation** | ✅ | ✅ Auto-generated from types |

## Migration & Evolution

| Feature | Odoo | Tedred ERP |
|---------|------|------------|
| **Schema Migration** | ✅ Migration files | ✅ Auto-migration on start |
| **Data Migration** | ✅ | ✅ |
| **Version Control** | ⚠️ Complex | ✅ Git-friendly |
| **Rollback** | ⚠️ Manual | ✅ Transaction-based |

## Key Advantages of Tedred ERP

### 1. **More Field Types**
- 40+ field types vs Odoo's ~20
- Native PostgreSQL types (JSONB, Arrays, Geometric, Network)
- Specialized types (UUID, INET, POINT, etc.)

### 2. **Better Performance**
- Multi-level caching (Redis + Memory)
- Query result caching
- Connection pooling
- Optimized indexes

### 3. **Type Safety**
- Full TypeScript support
- Compile-time type checking
- Zod runtime validation
- Auto-completion in IDE

### 4. **Modern Architecture**
- Microservices ready
- Event-driven (EventBus)
- Real-time support
- GraphQL ready

### 5. **Developer Friendly**
- No XML files
- No restart for changes
- Better debugging
- Modern tooling

### 6. **Advanced PostgreSQL Features**
- Full JSONB support
- Array operations
- Full-text search
- GIS capabilities
- Network types

## Conclusion

Tedred ERP provides:
- ✅ **2x more field types** than Odoo
- ✅ **Type-safe** development
- ✅ **Better performance** with caching
- ✅ **Modern JavaScript/TypeScript** ecosystem
- ✅ **Advanced PostgreSQL** features
- ✅ **Simpler** model definition
- ✅ **Auto-table creation** without migrations
- ✅ **Built-in** audit, cache, multi-tenancy

While Odoo is mature and feature-rich, Tedred ERP offers a more modern, type-safe, and performant approach with significantly more field types and PostgreSQL-specific features that Odoo doesn't support.