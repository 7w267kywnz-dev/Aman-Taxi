import { and, eq, ilike, or } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  CreateRiderBody,
  CreateRiderResponse,
  GetRiderParams,
  GetRiderResponse,
  ListRidersQueryParams,
  ListRidersResponse,
  ReplaceRiderSavedPlacesBody,
  ReplaceRiderSavedPlacesParams,
  ReplaceRiderSavedPlacesResponse,
} from "@workspace/api-zod";
import { db, ridersTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/riders", async (req, res): Promise<void> => {
  const parsed = ListRidersQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const search = parsed.data.search?.trim();
  const where = search
    ? or(ilike(ridersTable.name, `%${search}%`), ilike(ridersTable.phone, `%${search}%`))
    : undefined;
  const riders = await db
    .select()
    .from(ridersTable)
    .where(where)
    .orderBy(ridersTable.createdAt);
  res.json(ListRidersResponse.parse(riders));
});

router.post("/riders", async (req, res): Promise<void> => {
  const parsed = CreateRiderBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  try {
    const [rider] = await db
      .insert(ridersTable)
      .values({
        name: parsed.data.name.trim(),
        phone: parsed.data.phone.trim(),
        email: parsed.data.email?.trim() || null,
      })
      .returning();
    res.status(201).json(CreateRiderResponse.parse(rider));
  } catch (error) {
    if (isUniqueViolation(error)) {
      res.status(409).json({ error: "A rider with this phone already exists" });
      return;
    }
    throw error;
  }
});

router.get("/riders/:id", async (req, res): Promise<void> => {
  const params = GetRiderParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [rider] = await db
    .select()
    .from(ridersTable)
    .where(eq(ridersTable.id, params.data.id))
    .limit(1);
  if (!rider) {
    res.status(404).json({ error: "Rider not found" });
    return;
  }
  res.json(GetRiderResponse.parse(rider));
});

router.put("/riders/:id/saved-places", async (req, res): Promise<void> => {
  const params = ReplaceRiderSavedPlacesParams.safeParse(req.params);
  const body = ReplaceRiderSavedPlacesBody.safeParse(req.body);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [rider] = await db
    .update(ridersTable)
    .set({ savedPlaces: body.data.savedPlaces })
    .where(eq(ridersTable.id, params.data.id))
    .returning();
  if (!rider) {
    res.status(404).json({ error: "Rider not found" });
    return;
  }
  res.json(ReplaceRiderSavedPlacesResponse.parse(rider));
});

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  );
}

export default router;
