import { Router, type IRouter } from "express";
import healthRouter from "./health";
import categoriesRouter from "./categories";
import productsRouter from "./products";
import discountCodesRouter from "./discount_codes";
import salesRouter from "./sales";
import statsRouter from "./stats";
import { adminAuth } from "../middlewares/admin-auth";
import { db } from "@workspace/db";
import { discountCodesTable, salesTable, productsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

router.use(healthRouter);

// ─── Helper: build affiliate stats response ───────────────────────────────

async function buildAffiliateStats(dc: typeof discountCodesTable.$inferSelect) {
  const commPct = parseFloat(dc.commissionPercent as string);
  const allSales = await db
    .select({ status: salesTable.status, finalPrice: salesTable.finalPrice })
    .from(salesTable)
    .where(eq(salesTable.discountCodeId, dc.id));

  const completed = allSales.filter((s) => s.status === "completed");
  const totalRevenue = completed.reduce((a, s) => a + parseFloat(s.finalPrice as string), 0);
  const totalProfit = completed.reduce((a, s) => a + parseFloat((parseFloat(s.finalPrice as string) * commPct / 100).toFixed(2)), 0);

  return {
    id: dc.id,
    code: dc.code,
    walletNumber: dc.walletNumber,
    email: dc.email ?? null,
    discountPercent: parseFloat(dc.discountPercent as string),
    commissionPercent: commPct,
    affiliateName: dc.affiliateName,
    totalSales: allSales.length,
    completedSales: completed.length,
    cancelledSales: allSales.filter((s) => s.status === "cancelled").length,
    pendingSales: allSales.filter((s) => s.status === "pending").length,
    totalRevenue: parseFloat(totalRevenue.toFixed(2)),
    totalProfit: parseFloat(totalProfit.toFixed(2)),
  };
}

// ─── Public: Affiliate Signup ─────────────────────────────────────────────

router.post("/affiliate/signup", async (req, res): Promise<void> => {
  const { email, affiliateName } = req.body as { email?: string; affiliateName?: string };
  if (!email || !affiliateName) { res.status(400).json({ error: "email and affiliateName required" }); return; }

  // Check email not already registered
  const existing = await db.select().from(discountCodesTable).where(eq(discountCodesTable.email, email));
  if (existing.length > 0) { res.status(409).json({ error: "البريد الإلكتروني مسجل بالفعل" }); return; }

  // Generate unique wallet number (8 digits) and 4-char code
  let walletNumber: string;
  let code: string;
  for (let attempts = 0; attempts < 20; attempts++) {
    walletNumber = Math.floor(10000000 + Math.random() * 90000000).toString();
    const wExists = await db.select({ id: discountCodesTable.id }).from(discountCodesTable).where(eq(discountCodesTable.walletNumber, walletNumber!));
    if (wExists.length === 0) break;
  }
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let attempts = 0; attempts < 30; attempts++) {
    code = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
    const cExists = await db.select({ id: discountCodesTable.id }).from(discountCodesTable).where(eq(discountCodesTable.code, code!));
    if (cExists.length === 0) break;
  }

  const [dc] = await db.insert(discountCodesTable).values({
    code: code!,
    walletNumber: walletNumber!,
    email,
    discountPercent: "10",
    commissionPercent: "5",
    affiliateName,
  }).returning();

  res.status(201).json({
    walletNumber: dc.walletNumber,
    code: dc.code,
    discountPercent: parseFloat(dc.discountPercent as string),
    commissionPercent: parseFloat(dc.commissionPercent as string),
    affiliateName: dc.affiliateName,
  });
});

// ─── Public: Affiliate Login (by wallet number) ───────────────────────────

router.post("/affiliate/login", async (req, res): Promise<void> => {
  const { walletNumber } = req.body as { walletNumber?: string };
  if (!walletNumber) { res.status(400).json({ error: "walletNumber required" }); return; }
  const [dc] = await db.select().from(discountCodesTable).where(eq(discountCodesTable.walletNumber, walletNumber));
  if (!dc) { res.status(404).json({ error: "رقم المحفظة غير صحيح" }); return; }
  res.json(await buildAffiliateStats(dc));
});

// ─── Public: Affiliate by code ────────────────────────────────────────────

router.get("/affiliate/:code", async (req, res): Promise<void> => {
  const code = req.params.code.toUpperCase();
  const [dc] = await db.select().from(discountCodesTable).where(eq(discountCodesTable.code, code));
  if (!dc) { res.status(404).json({ error: "Code not found" }); return; }
  res.json(await buildAffiliateStats(dc));
});

router.patch("/affiliate/:code", async (req, res): Promise<void> => {
  const code = req.params.code.toUpperCase();
  const { newCode } = req.body as { newCode?: string };
  if (!newCode || newCode.length < 2 || newCode.length > 4) { res.status(400).json({ error: "Code must be 2-4 characters" }); return; }
  const [dc] = await db.select().from(discountCodesTable).where(eq(discountCodesTable.code, code));
  if (!dc) { res.status(404).json({ error: "Code not found" }); return; }
  const [updated] = await db.update(discountCodesTable).set({ code: newCode.toUpperCase() }).where(eq(discountCodesTable.id, dc.id)).returning();
  res.json(await buildAffiliateStats(updated));
});

// ─── Public: Affiliate sales by code ─────────────────────────────────────

router.get("/affiliate/:code/sales", async (req, res): Promise<void> => {
  const code = req.params.code.toUpperCase();
  const [dc] = await db.select().from(discountCodesTable).where(eq(discountCodesTable.code, code));
  if (!dc) { res.status(404).json({ error: "Code not found" }); return; }
  const commPct = parseFloat(dc.commissionPercent as string);

  const rows = await db.select({
    id: salesTable.id,
    productId: salesTable.productId,
    productName: productsTable.name,
    discountCodeId: salesTable.discountCodeId,
    discountCode: discountCodesTable.code,
    discountPercent: discountCodesTable.discountPercent,
    originalPrice: salesTable.originalPrice,
    finalPrice: salesTable.finalPrice,
    netProfit: salesTable.netProfit,
    status: salesTable.status,
    ticketChannelId: salesTable.ticketChannelId,
    buyerDiscordId: salesTable.buyerDiscordId,
    buyerUsername: salesTable.buyerUsername,
    createdAt: salesTable.createdAt,
  }).from(salesTable)
    .leftJoin(productsTable, eq(salesTable.productId, productsTable.id))
    .leftJoin(discountCodesTable, eq(salesTable.discountCodeId, discountCodesTable.id))
    .where(eq(salesTable.discountCodeId, dc.id))
    .orderBy(salesTable.createdAt);

  res.json(rows.map((r) => {
    const fp = parseFloat(r.finalPrice as string);
    return {
      ...r,
      discountPercent: r.discountPercent ? parseFloat(r.discountPercent as string) : null,
      originalPrice: parseFloat(r.originalPrice as string),
      finalPrice: fp,
      netProfit: parseFloat(r.netProfit as string),
      affiliateCommission: parseFloat((fp * commPct / 100).toFixed(2)),
      createdAt: r.createdAt?.toISOString(),
    };
  }));
});

// ─── Public: Validate discount ────────────────────────────────────────────

router.post("/validate-discount", async (req, res): Promise<void> => {
  const { productId, code } = req.body as { productId?: number; code?: string };
  if (!productId) { res.status(400).json({ error: "productId required" }); return; }
  const [product] = await db.select().from(productsTable).where(eq(productsTable.id, productId));
  if (!product) { res.status(404).json({ error: "Product not found" }); return; }
  const originalPrice = parseFloat(product.price as string);
  if (!code) { res.json({ valid: false, originalPrice, finalPrice: originalPrice, discountPercent: null, discountCodeId: null, message: null }); return; }
  const [dc] = await db.select().from(discountCodesTable).where(eq(discountCodesTable.code, code.toUpperCase()));
  if (!dc) { res.json({ valid: false, originalPrice, finalPrice: originalPrice, discountPercent: null, discountCodeId: null, message: "كود الخصم غير صحيح" }); return; }
  const pct = parseFloat(dc.discountPercent as string);
  const finalPrice = parseFloat((originalPrice * (1 - pct / 100)).toFixed(2));
  res.json({ valid: true, originalPrice, finalPrice, discountPercent: pct, discountCodeId: dc.id, message: null });
});

// ─── Admin-protected routes ───────────────────────────────────────────────
router.use(adminAuth, categoriesRouter);
router.use(adminAuth, productsRouter);
router.use(adminAuth, discountCodesRouter);
router.use(adminAuth, salesRouter);
router.use(adminAuth, statsRouter);

export default router;
