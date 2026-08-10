// bcryptjs is CJS-only; under ESM, named imports throw
// "does not provide an export named 'hash'". Default-import then
// destructure off the CJS namespace object.
import bcrypt from "bcryptjs";
const { hash } = bcrypt;
import { BaseModel, Model } from "@buildlish/core";

@Model({
  tableName: "oauth_clients",
  timestamps: true,
  acl: false,
  audit: true,
  multiTenant: false,
  softDelete: false,
})
export class OAuthClient extends BaseModel {
  static schema = {
    id: { type: "uuid", primary: true, default: "gen_random_uuid()" },

    name: { type: "string", required: true, length: 200 },
    clientId: { type: "string", required: true, unique: true, length: 100 },
    clientSecret: { type: "string", required: true, length: 255 },

    grantTypes: {
      type: "jsonb",
      required: true,
      default: ["authorization_code"],
    },
    redirectUris: { type: "jsonb", required: true, default: [] },
    scopes: { type: "jsonb", default: ["read"] },

    clientType: {
      type: "enum",
      enumName: "oauth_client_type_enum",
      enum: ["confidential", "public"],
      default: "confidential",
    },

    userId: { type: "uuid", reference: { table: "users", field: "id" } },

    isActive: { type: "boolean", default: true },
    description: { type: "text" },

    rateLimit: { type: "integer", default: 1000 },
    rateLimitWindow: { type: "integer", default: 3600 },

    lastUsedAt: { type: "timestamptz" },
    companyId: { type: "uuid" },

    createdAt: { type: "timestamptz", default: "CURRENT_TIMESTAMP" },
    updatedAt: { type: "timestamptz", default: "CURRENT_TIMESTAMP" },
    createdBy: { type: "uuid" },
  };

  static indexes = [
    { columns: ["clientId"] },
    { columns: ["userId"] },
    { columns: ["isActive"] },
  ];

  static relations = {
    user: { type: "belongsTo", model: "User", foreignKey: "userId" },
  };

  /** Auto-hash clientSecret on create */
  protected static async beforeCreate<T>(
    data: Partial<T>,
  ): Promise<Partial<T>> {
    const d = data as any;
    if (d.clientSecret && !d.clientSecret.startsWith("$2a$")) {
      d.clientSecret = await hash(d.clientSecret, 10);
    }
    return data;
  }

  /** Auto-hash clientSecret on update if changed */
  protected static async beforeUpdate<T>(
    _id: string,
    data: Partial<T>,
  ): Promise<Partial<T>> {
    const d = data as any;
    if (d.clientSecret && !d.clientSecret.startsWith("$2a$")) {
      d.clientSecret = await hash(d.clientSecret, 10);
    }
    return data;
  }
}
