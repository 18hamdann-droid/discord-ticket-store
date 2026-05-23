import { Router } from "express";
import { db } from "@workspace/db";
import { categoriesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateCategoryBody, UpdateCategoryBody, GetCategoryParams, UpdateCategoryParams, DeleteCategoryParams } from "@workspace/api-zod";

const router = Router();

function buildTree(cats: typeof categoriesTable.$inferSelect[]): object[] {
  const map = new Map<number, object>();
  const roots: object[] = [];
  for (const c of cats) {
    map.set(c.id, { ...c, children: [] });
  }
  for (const c of cats) {
    const node = map.get(c.id) as { children: object[] };
    if (c.parentId && map.has(c.parentId)) {
      (map.get(c.parentId) as { children: object[] }).children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

router.get("/categories", async (_req, res) => {
  const cats = await db.select().from(categoriesTable).orderBy(categoriesTable.order, categoriesTable.id);
  res.json(buildTree(cats));
});

router.post("/categories", async (req, res) => {
  const body = CreateCategoryBody.parse(req.body);
  const [cat] = await db.insert(categoriesTable).values({
    name: body.name,
    parentId: body.parentId ?? null,
    order: body.order ?? 0,
  }).returning();
  res.status(201).json(cat);
});

router.get("/categories/:id", async (req, res): Promise<void> => {
  const { id } = GetCategoryParams.parse({ id: parseInt(req.params.id) });
  const [cat] = await db.select().from(categoriesTable).where(eq(categoriesTable.id, id));
  if (!cat) { res.status(404).json({ error: "Not found" }); return; }
  res.json(cat);
});

router.patch("/categories/:id", async (req, res): Promise<void> => {
  const { id } = UpdateCategoryParams.parse({ id: parseInt(req.params.id) });
  const body = UpdateCategoryBody.parse(req.body);
  const updates: Partial<typeof categoriesTable.$inferInsert> = {};
  if (body.name !== undefined) updates.name = body.name;
  if (body.parentId !== undefined) updates.parentId = body.parentId;
  if (body.order !== undefined) updates.order = body.order;
  const [cat] = await db.update(categoriesTable).set(updates).where(eq(categoriesTable.id, id)).returning();
  if (!cat) { res.status(404).json({ error: "Not found" }); return; }
  res.json(cat);
});

router.delete("/categories/:id", async (req, res) => {
  const { id } = DeleteCategoryParams.parse({ id: parseInt(req.params.id) });
  await db.delete(categoriesTable).where(eq(categoriesTable.id, id));
  res.status(204).end();
});

export default router;
