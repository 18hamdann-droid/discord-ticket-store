import { Router } from "express";
import { db } from "@workspace/db";
import { salesTable, productsTable, discountCodesTable } from "@workspace/db";
import { eq, isNull } from "drizzle-orm";

const router = Router();

async function enrichSale(sale: typeof salesTable.$inferSelect) {
  const product = sale.productId
    ? (await db.select({ name: productsTable.name }).from(productsTable).where(eq(productsTable.id, sale.productId)))[0]
    : null;
  const discount = sale.discountCodeId
    ? (await db.select({ code: discountCodesTable.code, discountPercent: discountCodesTable.discountPercent, commissionPercent: discountCodesTable.commissionPercent }).from(discountCodesTable).where(eq(discountCodesTable.id, sale.discountCodeId)))[0]
    : null;

  const finalPrice = parseFloat(sale.finalPrice as string);
  const affiliateCommission = discount
    ? parseFloat((finalPrice * parseFloat(discount.commissionPercent as string) / 100).toFixed(2))
    : null;

  return {
    id: sale.id,
    productId: sale.productId ?? null,
    productName: product?.name ?? null,
    discountCodeId: sale.discountCodeId ?? null,
    discountCode: discount?.code ?? null,
    discountPercent: discount ? parseFloat(discount.discountPercent as string) : null,
    originalPrice: parseFloat(sale.originalPrice as string),
    finalPrice,
    netProfit: parseFloat(sale.netProfit as string),
    affiliateCommission,
    status: sale.status,
    ticketChannelId: sale.ticketChannelId ?? null,
    buyerDiscordId: sale.buyerDiscordId ?? null,
    buyerUsername: sale.buyerUsername ?? null,
    createdAt: sale.createdAt.toISOString(),
  };
}

router.get("/sales", async (req, res): Promise<void> => {
  const status = req.query.status as string | undefined;
  const rows = status && ["pending", "completed", "cancelled"].includes(status)
    ? await db.select().from(salesTable).where(eq(salesTable.status, status as "pending" | "completed" | "cancelled"))
    : await db.select().from(salesTable);
  const result = await Promise.all(rows.map(enrichSale));
  res.json(result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
});

router.post("/sales", async (req, res): Promise<void> => {
  const body = req.body as {
    productId?: number | null;
    discountCodeId?: number | null;
    originalPrice: number;
    finalPrice: number;
    netProfit: number;
    affiliateCommission?: number;
    status?: "pending" | "completed" | "cancelled";
    ticketChannelId?: string;
    buyerDiscordId?: string;
    buyerUsername?: string;
  };
  if (body.originalPrice === undefined || body.finalPrice === undefined) {
    res.status(400).json({ error: "originalPrice and finalPrice are required" }); return;
  }
  const [sale] = await db.insert(salesTable).values({
    productId: body.productId ?? undefined,
    discountCodeId: body.discountCodeId ?? undefined,
    originalPrice: String(body.originalPrice),
    finalPrice: String(body.finalPrice),
    netProfit: String(body.netProfit ?? 0),
    status: body.status ?? "completed",
    ticketChannelId: body.ticketChannelId ?? null,
    buyerDiscordId: body.buyerDiscordId ?? null,
    buyerUsername: body.buyerUsername ?? null,
  }).returning();
  res.status(201).json(await enrichSale(sale));
});

router.patch("/sales/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  const body = req.body as Partial<{
    productId: number | null;
    discountCodeId: number | null;
    originalPrice: number;
    finalPrice: number;
    netProfit: number;
    status: "pending" | "completed" | "cancelled";
    buyerUsername: string;
  }>;
  const updates: Record<string, unknown> = {};
  if (body.productId !== undefined) updates.productId = body.productId;
  if (body.discountCodeId !== undefined) updates.discountCodeId = body.discountCodeId;
  if (body.originalPrice !== undefined) updates.originalPrice = String(body.originalPrice);
  if (body.finalPrice !== undefined) updates.finalPrice = String(body.finalPrice);
  if (body.netProfit !== undefined) updates.netProfit = String(body.netProfit);
  if (body.status !== undefined) updates.status = body.status;
  if (body.buyerUsername !== undefined) updates.buyerUsername = body.buyerUsername;
  const [sale] = await db.update(salesTable).set(updates).where(eq(salesTable.id, id)).returning();
  if (!sale) { res.status(404).json({ error: "Not found" }); return; }
  res.json(await enrichSale(sale));
});

router.delete("/sales/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  await db.delete(salesTable).where(eq(salesTable.id, id));
  res.status(204).end();
});

router.patch("/sales/:id/complete", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  const [sale] = await db.update(salesTable).set({ status: "completed" }).where(eq(salesTable.id, id)).returning();
  if (!sale) { res.status(404).json({ error: "Not found" }); return; }
  res.json(await enrichSale(sale));
});

router.patch("/sales/:id/cancel", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  const [sale] = await db.update(salesTable).set({ status: "cancelled" }).where(eq(salesTable.id, id)).returning();
  if (!sale) { res.status(404).json({ error: "Not found" }); return; }
  res.json(await enrichSale(sale));
});

export default router;
