import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

/* ---------- Better Auth core tables ---------- */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: text("role").notNull().default("reader"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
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
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/* ---------- Site content ---------- */

export const category = pgTable("category", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  parentId: integer("parent_id"),
});

export const tag = pgTable("tag", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
});

export const post = pgTable(
  "post",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    excerpt: text("excerpt"),
    /** Sanitized HTML body */
    content: text("content").notNull().default(""),
    featuredImage: text("featured_image"),
    /** "post" | "page" */
    type: text("type").notNull().default("post"),
    /** "draft" | "pending" | "published" | "private" | "trash" */
    status: text("status").notNull().default("draft"),
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    /** Rank Math style focus keywords, comma separated. The first one is scored. */
    focusKeyword: text("focus_keyword"),
    /** Last computed SEO score (0-100), stored for the list table and dashboard. */
    seoScore: integer("seo_score"),
    featuredImageAlt: text("featured_image_alt"),
    canonicalUrl: text("canonical_url"),
    /** Robots meta, e.g. "index,follow" or "noindex,follow". */
    robots: text("robots"),
    ogTitle: text("og_title"),
    ogDescription: text("og_description"),
    ogImage: text("og_image"),
    /** "Article" | "BlogPosting" | "NewsArticle" | "WebPage" | "none" */
    schemaType: text("schema_type"),
    /** Show an auto-generated table of contents above the article. */
    showToc: boolean("show_toc").notNull().default(true),
    commentStatus: text("comment_status").notNull().default("open"),
    authorId: text("author_id"),
    /** Status a trashed post goes back to when restored. */
    trashedFrom: text("trashed_from"),
    /** Original WordPress post ID, kept so re-imports update instead of duplicating */
    wpId: integer("wp_id").unique(),
    authorName: text("author_name"),
    publishedAt: timestamp("published_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("post_status_published_idx").on(t.status, t.publishedAt)],
);

export const postCategory = pgTable(
  "post_category",
  {
    postId: integer("post_id")
      .notNull()
      .references(() => post.id, { onDelete: "cascade" }),
    categoryId: integer("category_id")
      .notNull()
      .references(() => category.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.postId, t.categoryId] })],
);

export const postTag = pgTable(
  "post_tag",
  {
    postId: integer("post_id")
      .notNull()
      .references(() => post.id, { onDelete: "cascade" }),
    tagId: integer("tag_id")
      .notNull()
      .references(() => tag.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.postId, t.tagId] })],
);

/** Media library. Files either live in /public (url only) or in `data`. */
export const media = pgTable("media", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  url: text("url").notNull().unique(),
  filename: text("filename").notNull(),
  mimeType: text("mime_type").notNull(),
  size: integer("size"),
  width: integer("width"),
  height: integer("height"),
  title: text("title"),
  alt: text("alt"),
  caption: text("caption"),
  data: bytea("data"),
  uploadedBy: text("uploaded_by"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const comment = pgTable(
  "comment",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    postId: integer("post_id")
      .notNull()
      .references(() => post.id, { onDelete: "cascade" }),
    parentId: integer("parent_id"),
    authorName: text("author_name").notNull(),
    authorEmail: text("author_email").notNull(),
    authorUrl: text("author_url"),
    content: text("content").notNull(),
    /** "pending" | "approved" | "spam" | "trash" */
    status: text("status").notNull().default("pending"),
    ip: text("ip"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("comment_post_idx").on(t.postId, t.status)],
);

/** Site options (like wp_options). */
export const setting = pgTable("setting", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** Rank Math style redirections. */
export const redirect = pgTable("redirect", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  source: text("source").notNull().unique(),
  destination: text("destination").notNull(),
  statusCode: integer("status_code").notNull().default(301),
  hits: integer("hits").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Saved versions of a post. One autosave row per post+user is kept up to date. */
export const revision = pgTable(
  "revision",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    postId: integer("post_id")
      .notNull()
      .references(() => post.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    content: text("content").notNull(),
    excerpt: text("excerpt"),
    authorId: text("author_id"),
    authorName: text("author_name"),
    autosave: boolean("autosave").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("revision_post_idx").on(t.postId, t.createdAt)],
);

/** Pieces of a large upload, joined when the last piece arrives. */
export const uploadChunk = pgTable(
  "upload_chunk",
  {
    uploadId: text("upload_id").notNull(),
    idx: integer("idx").notNull(),
    data: bytea("data").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.uploadId, t.idx] })],
);

export type Post = typeof post.$inferSelect;
export type Revision = typeof revision.$inferSelect;
export type Category = typeof category.$inferSelect;
export type Tag = typeof tag.$inferSelect;
export type Media = typeof media.$inferSelect;
export type Comment = typeof comment.$inferSelect;
