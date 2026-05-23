import { Router } from "express";
import { db } from "@workspace/db";
import { productsTable, categoriesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  CreateProductBody,
  UpdateProductBody,
  GetProductParams,
  UpdateProductParams,
  DeleteProductParams,
  ListProductsQueryParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/products", async (req, res) => {
  const params = ListProductsQueryParams.parse({
    categoryId: req.query.categoryId ? parseInt(req.query.categoryId as string) : undefined,
  });

  const rows = await db
    .select({
      id: productsTable.id,
      name: productsTable.name,
      description: productsTable.description,
      price: productsTable.price,
      netProfit: productsTable.netProfit,
      categoryId: productsTable.categoryId,
      categoryName: categoriesTable.name,
      createdAt: productsTable.createdAt,
    })
    .from(productsTable)
    .leftJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id));

  const products = rows
    .filter((r) => {
      if (params.categoryId !== undefined && params.categoryId !== null) {
        return r.categoryId === params.categoryId;
      }
      return true;
    })
    .map((r) => ({
      ...r,
      price: parseFloat(r.price as string),
      netProfit: parseFloat(r.netProfit as string),
      createdAt: r.createdAt?.toISOString(),
    }));

  res.json(products);
});

router.post("/products", async (req, res) => {
  const body = CreateProductBody.parse(req.body);
  const [product] = await db.insert(productsTable).values({
    name: body.name,
    description: body.description ?? null,
    price: String(body.price),
    netProfit: String(body.netProfit),
    categoryId: body.categoryId ?? null,
  }).returning();

  const categoryName = product.categoryId
    ? (await db.select({ name: categoriesTable.name }).from(categoriesTable).where(eq(categoriesTable.id, product.categoryId)))[0]?.name ?? null
    : null;

  res.status(201).json({
    ...product,
    price: parseFloat(product.price as string),
    netProfit: parseFloat(product.netProfit as string),
    categoryName,
    createdAt: product.createdAt.toISOString(),
  });
});

router.get("/products/:id", async (req, res): Promise<void> => {
  const { id } = GetProductParams.parse({ id: parseInt(req.params.id) });
  const rows = await db
    .select({
      id: productsTable.id,
      name: productsTable.name,
      description: productsTable.description,
      price: productsTable.price,
      netProfit: productsTable.netProfit,
      categoryId: productsTable.categoryId,
      categoryName: categoriesTable.name,
      createdAt: productsTable.createdAt,
    })
    .from(productsTable)
    .leftJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
    .where(eq(productsTable.id, id));

  if (!rows[0]) { res.status(404).json({ error: "Not found" }); return; }
  const r = rows[0];
  res.json({
    ...r,
    price: parseFloat(r.price as string),
    netProfit: parseFloat(r.netProfit as string),
    createdAt: r.createdAt?.toISOString(),
  });
});

router.patch("/products/:id", async (req, res): Promise<void> => {
  const { id } = UpdateProductParams.parse({ id: parseInt(req.params.id) });
  const body = UpdateProductBody.parse(req.body);
  const updates: Partial<typeof productsTable.$inferInsert> = {};
  if (body.name !== undefined) updates.name = body.name;
  if (body.description !== undefined) updates.description = body.description;
  if (body.price !== undefined) updates.price = String(body.price);
  if (body.netProfit !== undefined) updates.netProfit = String(body.netProfit);
  if (body.categoryId !== undefined) updates.categoryId = body.categoryId;

  const [product] = await db.update(productsTable).set(updates).where(eq(productsTable.id, id)).returning();
  if (!product) { res.status(404).json({ error: "Not found" }); return; }

  const categoryName = product.categoryId
    ? (await db.select({ name: categoriesTable.name }).from(categoriesTable).where(eq(categoriesTable.id, product.categoryId)))[0]?.name ?? null
    : null;

  res.json({
    ...product,
    price: parseFloat(product.price as string),
    netProfit: parseFloat(product.netProfit as string),
    categoryName,
    createdAt: product.createdAt.toISOString(),
  });
});

router.delete("/products/:id", async (req, res) => {
  const { id } = DeleteProductParams.parse({ id: parseInt(req.params.id) });
  await db.delete(productsTable).where(eq(productsTable.id, id));
  res.status(204).end();
});

export default router;
