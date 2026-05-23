import { Router } from "express";
import { db } from "@workspace/db";
import { salesTable, productsTable, discountCodesTable } from "@workspace/db";
import { gte } from "drizzle-orm";

const router = Router();

router.get("/stats", async (_req, res) => {
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [allSales, totalProducts, totalCodes, newAffiliatesRows] = await Promise.all([
    db.select({ status: salesTable.status, finalPrice: salesTable.finalPrice, netProfit: salesTable.netProfit }).from(salesTable),
    db.select({ id: productsTable.id }).from(productsTable),
    db.select({ id: discountCodesTable.id }).from(discountCodesTable),
    db.select({ id: discountCodesTable.id }).from(discountCodesTable).where(gte(discountCodesTable.createdAt, yesterday)),
  ]);

  const completedSales = allSales.filter((s) => s.status === "completed");
  const totalRevenue = completedSales.reduce((a, s) => a + parseFloat(s.finalPrice as string), 0);
  const totalProfit = completedSales.reduce((a, s) => a + parseFloat(s.netProfit as string), 0);

  res.json({
    totalSales: allSales.length,
    completedSales: completedSales.length,
    cancelledSales: allSales.filter((s) => s.status === "cancelled").length,
    pendingSales: allSales.filter((s) => s.status === "pending").length,
    totalRevenue: parseFloat(totalRevenue.toFixed(2)),
    totalProfit: parseFloat(totalProfit.toFixed(2)),
    totalProducts: totalProducts.length,
    totalDiscountCodes: totalCodes.length,
    newAffiliates: newAffiliatesRows.length,
  });
});

export default router;
