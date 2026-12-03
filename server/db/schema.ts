
import {
  pgTable,
  uuid,
  varchar,
  text,
  numeric,
  timestamp,
  primaryKey,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

import { authUsers } from "drizzle-orm/supabase";

// 1. PROFILES
// Stores user information.
// Each profile corresponds to a Supabase Auth user.

export const profiles = pgTable("profiles", {
  id: uuid("id")
    .primaryKey()
    .references(() => authUsers.id, { onDelete: "cascade" }),

  name: varchar("name", { length: 100 }).notNull(),

  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// 2. LISTINGS
// Users can create multiple marketplace listings.
// One user -> many listings.

export const listings = pgTable(
  "listings",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    sellerId: uuid("seller_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),

    title: varchar("title", { length: 150 }).notNull(),

    description: text("description"),

    price: numeric("price", {
      precision: 10,
      scale: 2,
    }).notNull(),

    category: varchar("category", { length: 50 }).notNull(),

    condition: varchar("condition", { length: 30 }).notNull(),

    status: varchar("status", { length: 20 })
      .notNull()
      .default("available"),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("listings_seller_idx").on(table.sellerId),
  ]
);

// 3. LISTING IMAGES
// Each listing can have multiple photos.
// Actual files are stored in Supabase Storage.

export const listingImages = pgTable("listing_images", {
  id: uuid("id").primaryKey().defaultRandom(),

  listingId: uuid("listing_id")
    .notNull()
    .references(() => listings.id, { onDelete: "cascade" }),

  storagePath: text("storage_path").notNull(),
});

// 4. FAVORITES
// Many-to-many relationship between users and listings.
// Users can save multiple listings.
// Listings can be saved by multiple users.

export const favorites = pgTable(
  "favorites",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),

    listingId: uuid("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({
      columns: [table.userId, table.listingId],
    }),
  ]
);

// 5. CONVERSATIONS
// Connects a buyer and seller regarding a listing.

export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    listingId: uuid("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),

    buyerId: uuid("buyer_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),

    sellerId: uuid("seller_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("conversations_listing_buyer_idx").on(
      table.listingId,
      table.buyerId
    ),
  ]
);

// 6. MESSAGES
// Stores individual messages in conversations.

export const messages = pgTable("messages", {
  id: uuid("id").primaryKey().defaultRandom(),

  conversationId: uuid("conversation_id")
    .notNull()
    .references(() => conversations.id, { onDelete: "cascade" }),

  senderId: uuid("sender_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),

  content: text("content").notNull(),

  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
