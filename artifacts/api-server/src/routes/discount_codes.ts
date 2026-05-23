import { Router } from "express";
import { db } from "@workspace/db";
import { discountCodesTable, salesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

async function getCodeStats(codeId: number, commissionPct: number) {
  const allSales = await db
    .select({ status: salesTable.status, finalPrice: salesTable.finalPrice, netProfit: salesTable.netProfit })
    .from(salesTable)
    .where(eq(salesTable.discountCodeId, codeId));

  const completedSales = allSales.filter((s) => s.status === "completed");
  const totalRevenue = completedSales.reduce((a, s) => a + parseFloat(s.finalPrice as string), 0);
  const totalProfit = completedSales.reduce((a, s) => a + parseFloat((parseFloat(s.finalPrice as string) * commissionPct / 100).toFixed(2)), 0);

  return {
    totalSales: allSales.length,
    completedSales: completedSales.length,
    cancelledSales: allSales.filter((s) => s.status === "cancelled").length,
    pendingSales: allSales.filter((s) => s.status === "pending").length,
    totalRevenue: parseFloat(totalRevenue.toFixed(2)),
    totalProfit: parseFloat(totalProfit.toFixed(2)),
  };
}

function formatCode(code: typeof discountCodesTable.$inferSelect, stats: ReturnType<typeof getCodeStats> extends Promise<infer T> ? T : never) {
  return {
    id: code.id,
    code: code.code,
    walletNumber: code.walletNumber,
    email: code.email ?? null,
    discountPercent: parseFloat(code.discountPercent as string),
    commissionPercent: parseFloat(code.commissionPercent as string),
    affiliateName: code.affiliateName,
    createdAt: code.createdAt.toISOString(),
    ...stats,
  };
}

router.get("/discount-codes", async (_req, res) => {
  const codes = await db.select().from(discountCodesTable).orderBy(discountCodesTable.id);
  const result = await Promise.all(
    codes.map(async (c) => {
      const stats = await getCodeStats(c.id, parseFloat(c.commissionPercent as string));
      return formatCode(c, stats);
    })
  );
  res.json(result);
});

router.post("/discount-codes", async (req, res): Promise<void> => {
  const body = req.body as {
    code: string;
    walletNumber?: string;
    email?: string;
    discountPercent: number;
    commissionPercent: number;
    affiliateName: string;
  };
  if (!body.code || body.discountPercent === undefined || body.commissionPercent === undefined || !body.affiliateName) {
    res.status(400).json({ error: "code, discountPercent, commissionPercent, affiliateName required" }); return;
  }
  const walletNumber = body.walletNumber || Math.floor(10000000 + Math.random() * 90000000).toString();
  const [code] = await db.insert(discountCodesTable).values({
    code: body.code.toUpperCase().slice(0, 4),
    walletNumber,
    email: body.email ?? null,
    discountPercent: String(body.discountPercent),
    commissionPercent: String(body.commissionPercent),
    affiliateName: body.affiliateName,
  }).returning();
  const stats = await getCodeStats(code.id, parseFloat(code.commissionPercent as string));
  res.status(201).json(formatCode(code, stats));
});

router.get("/discount-codes/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  const [code] = await db.select().from(discountCodesTable).where(eq(discountCodesTable.id, id));
  if (!code) { res.status(404).json({ error: "Not found" }); return; }
  const stats = await getCodeStats(code.id, parseFloat(code.commissionPercent as string));
  res.json(formatCode(code, stats));
});

router.patch("/discount-codes/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  const body = req.body as Partial<{
    code: string;
    discountPercent: number;
    commissionPercent: number;
    affiliateName: string;
  }>;
  const updates: Record<string, unknown> = {};
  if (body.code !== undefined) updates.code = body.code.toUpperCase().slice(0, 4);
  if (body.discountPercent !== undefined) updates.discountPercent = String(body.discountPercent);
  if (body.commissionPercent !== undefined) updates.commissionPercent = String(body.commissionPercent);
  if (body.affiliateName !== undefined) updates.affiliateName = body.affiliateName;

  const [code] = await db.update(discountCodesTable).set(updates).where(eq(discountCodesTable.id, id)).returning();
  if (!code) { res.status(404).json({ error: "Not found" }); return; }
  const stats = await getCodeStats(code.id, parseFloat(code.commissionPercent as string));
  res.json(formatCode(code, stats));
});

router.delete("/discount-codes/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.delete(discountCodesTable).where(eq(discountCodesTable.id, id));
  res.status(204).end();
});

export default router;
