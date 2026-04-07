import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const rooms = sqliteTable("rooms", {
  id: text("id").primaryKey(),
  pin: text("pin").notNull().unique(),          // 4-digit string
  lessonTitle: text("lesson_title").notNull(),
  lessonJson: text("lesson_json").notNull(),
  publishedAt: integer("published_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
});

export const students = sqliteTable("students", {
  id: text("id").primaryKey(),
  roomId: text("room_id").notNull().references(() => rooms.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  group: text("group").notNull().default(""),   // class/group field
  currentIndex: integer("current_index").notNull().default(0),
  scores: text("scores").notNull().default("{}"),
  joinedAt: integer("joined_at").notNull(),
  lastSeenAt: integer("last_seen_at").notNull(),
  finished: integer("finished", { mode: "boolean" }).notNull().default(false),
});
