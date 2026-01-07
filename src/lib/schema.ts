import {
  pgTable,
  text,
  timestamp,
  boolean,
  index,
  integer,
  jsonb,
  uuid,
  pgEnum,
} from "drizzle-orm/pg-core";

// IMPORTANT! ID fields should ALWAYS use UUID types, EXCEPT the BetterAuth tables.


export const user = pgTable(
  "user",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").default(false).notNull(),
    image: text("image"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [index("user_email_idx").on(table.email)]
);

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    index("session_user_id_idx").on(table.userId),
    index("session_token_idx").on(table.token),
  ]
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    index("account_user_id_idx").on(table.userId),
    index("account_provider_account_idx").on(table.providerId, table.accountId),
  ]
);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => /* @__PURE__ */ new Date())
    .notNull(),
});

// ========== AI-Readiness Scanner Tables ==========

// Scan status enum
export const scanStatusEnum = pgEnum("scan_status", [
  "pending",
  "processing",
  "completed",
  "failed",
]);

// Tier enum
export const tierEnum = pgEnum("tier", ["free", "logged_in", "paid"]);

// Core scan tracking
export const scan = pgTable(
  "scan",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    url: text("url").notNull(),
    normalizedUrl: text("normalized_url").notNull(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    tier: tierEnum("tier").notNull().default("free"),
    status: scanStatusEnum("status").notNull().default("pending"),
    overallScore: integer("overall_score"),
    metadata: jsonb("metadata"), // { title, description, etc. }
    createdAt: timestamp("created_at").defaultNow().notNull(),
    completedAt: timestamp("completed_at"),
  },
  (table) => [
    index("scan_user_id_idx").on(table.userId),
    index("scan_normalized_url_idx").on(table.normalizedUrl),
    index("scan_status_idx").on(table.status),
  ]
);

// Individual check results
export const scanResult = pgTable(
  "scan_result",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    scanId: uuid("scan_id")
      .references(() => scan.id, { onDelete: "cascade" })
      .notNull(),
    checkId: text("check_id").notNull(), // "heading-structure", "readability", etc.
    score: integer("score").notNull(), // 0-100
    weight: integer("weight").notNull(), // Multiplied by 10 (14 = 1.4x)
    status: text("status").notNull(), // "pass", "warning", "fail"
    details: jsonb("details"), // Check-specific details
    recommendations: jsonb("recommendations"), // Array of strings
  },
  (table) => [index("scan_result_scan_id_idx").on(table.scanId)]
);

// AI analysis (paid tier)
export const aiAnalysis = pgTable("ai_analysis", {
  id: uuid("id").defaultRandom().primaryKey(),
  scanId: uuid("scan_id")
    .references(() => scan.id, { onDelete: "cascade" })
    .notNull()
    .unique(),
  overallInsight: text("overall_insight"),
  topPriorities: jsonb("top_priorities"), // Array of { priority: string, impact: string }
  llmsTxtSuggestion: text("llms_txt_suggestion"),
  structuredDataSuggestion: jsonb("structured_data_suggestion"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Generated files (paid tier)
export const generatedFile = pgTable(
  "generated_file",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    scanId: uuid("scan_id")
      .references(() => scan.id, { onDelete: "cascade" })
      .notNull(),
    userId: text("user_id")
      .references(() => user.id, { onDelete: "cascade" })
      .notNull(),
    fileType: text("file_type").notNull(), // "llms-txt", "structured-data"
    content: text("content").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("generated_file_scan_id_idx").on(table.scanId),
    index("generated_file_user_id_idx").on(table.userId),
  ]
);
