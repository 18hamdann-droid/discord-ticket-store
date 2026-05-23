import { pgTable, serial, integer, numeric, text, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const saleStatusEnum = pgEnum("sale_status", ["pending", "completed", "cancelled"]);

export const salesTable = pgTable("sales", {
  id: serial("id").primaryKey(),
  productId: integer("product_id"),
  discountCodeId: integer("discount_code_id"),
  originalPrice: numeric("original_price", { precision: 10, scale: 2 }).notNull(),
  finalPrice: numeric("final_price", { precision: 10, scale: 2 }).notNull(),
  netProfit: numeric("net_profit", { precision: 10, scale: 2 }).notNull().default("0"),
  status: saleStatusEnum("status").notNull().default("pending"),
  ticketChannelId: text("ticket_channel_id"),
  buyerDiscordId: text("buyer_discord_id"),
  buyerUsername: text("buyer_username"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertSaleSchema = createInsertSchema(salesTable).omit({ id: true, createdAt: true });
export type InsertSale = z.infer<typeof insertSaleSchema>;
export type Sale = typeof salesTable.$inferSelect;
