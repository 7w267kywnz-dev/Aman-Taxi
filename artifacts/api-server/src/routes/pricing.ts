import { eq } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  CreatePromoBody,
  CreatePromoResponse,
  EstimateFareBody,
  EstimateFareResponse,
  GetPricingResponse,
  ListPromosResponse,
  UpdatePricingBody,
  UpdatePricingResponse,
  UpdatePromoBody,
  UpdatePromoParams,
  UpdatePromoResponse,
} from "@workspace/api-zod";
import { db, pricingTable, promosTable } from "@workspace/db";
import { ApiDomainError, calculateFare, isPromoUsable } from "../lib/fare";

const router: IRouter = Router();

router.post("/fares/estimate", async (req, res): Promise<void> => {
  const parsed = EstimateFareBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [pricing] = await db
    .select()
    .from(pricingTable)
    .where(eq(pricingTable.key, "default"))
    .limit(1);
  if (!pricing) {
    res.status(503).json({ error: "Pricing rules are not configured" });
    return;
  }

  const promoCode = parsed.data.promoCode?.trim().toUpperCase() || null;
  let promo;
  if (promoCode) {
    [promo] = await db
      .select()
      .from(promosTable)
      .where(eq(promosTable.code, promoCode))
      .limit(1);
    if (!isPromoUsable(promo)) {
      res.status(400).json({ error: "Promotion code is invalid or expired" });
      return;
    }
  }

  try {
    const estimate = calculateFare(
      pricing,
      { ...parsed.data, promoCode },
      promo,
    );
    res.json(EstimateFareResponse.parse(estimate));
  } catch (error) {
    if (error instanceof ApiDomainError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    throw error;
  }
});

router.get("/pricing", async (_req, res): Promise<void> => {
  const [pricing] = await db
    .select()
    .from(pricingTable)
    .where(eq(pricingTable.key, "default"))
    .limit(1);
  if (!pricing) {
    res.status(503).json({ error: "Pricing rules are not configured" });
    return;
  }
  res.json(GetPricingResponse.parse(pricing));
});

router.put("/pricing", async (req, res): Promise<void> => {
  const parsed = UpdatePricingBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [pricing] = await db
    .insert(pricingTable)
    .values({ key: "default", ...parsed.data, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: pricingTable.key,
      set: { ...parsed.data, updatedAt: new Date() },
    })
    .returning();
  res.json(UpdatePricingResponse.parse(pricing));
});

router.get("/promos", async (_req, res): Promise<void> => {
  const promos = await db.select().from(promosTable).orderBy(promosTable.code);
  const validated = ListPromosResponse.parse(promos);
  res.json(
    validated.map((promo, index) => ({
      ...promo,
      expiresOn: promos[index].expiresOn,
    })),
  );
});

router.post("/promos", async (req, res): Promise<void> => {
  const parsed = CreatePromoBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  if (
    parsed.data.discountType === "percent" &&
    parsed.data.discountValue > 100
  ) {
    res.status(400).json({ error: "Percentage discounts cannot exceed 100" });
    return;
  }

  try {
    const [promo] = await db
      .insert(promosTable)
      .values({
        ...parsed.data,
        code: parsed.data.code.trim().toUpperCase(),
        expiresOn: toDateOnly(parsed.data.expiresOn) ?? null,
        maxUses: parsed.data.maxUses ?? null,
      })
      .returning();
    const validated = CreatePromoResponse.parse(promo);
    res.status(201).json({ ...validated, expiresOn: promo.expiresOn });
  } catch (error) {
    if (isUniqueViolation(error)) {
      res.status(409).json({ error: "Promotion code already exists" });
      return;
    }
    throw error;
  }
});

router.patch("/promos/:code", async (req, res): Promise<void> => {
  const params = UpdatePromoParams.safeParse(req.params);
  const body = UpdatePromoBody.safeParse(req.body);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  if (Object.keys(body.data).length === 0) {
    res.status(400).json({ error: "At least one field must be updated" });
    return;
  }

  const code = params.data.code.trim().toUpperCase();
  const [existing] = await db
    .select()
    .from(promosTable)
    .where(eq(promosTable.code, code))
    .limit(1);
  if (!existing) {
    res.status(404).json({ error: "Promotion code not found" });
    return;
  }

  const nextType = body.data.discountType ?? existing.discountType;
  const nextValue = body.data.discountValue ?? existing.discountValue;
  if (nextType === "percent" && nextValue > 100) {
    res.status(400).json({ error: "Percentage discounts cannot exceed 100" });
    return;
  }

  const updateValues: Partial<typeof promosTable.$inferInsert> = {};
  if (body.data.discountType !== undefined) {
    updateValues.discountType = body.data.discountType;
  }
  if (body.data.discountValue !== undefined) {
    updateValues.discountValue = body.data.discountValue;
  }
  if (body.data.expiresOn !== undefined) {
    updateValues.expiresOn = toDateOnly(body.data.expiresOn) ?? null;
  }
  if (body.data.maxUses !== undefined) {
    updateValues.maxUses = body.data.maxUses;
  }
  if (body.data.active !== undefined) {
    updateValues.active = body.data.active;
  }

  const [promo] = await db
    .update(promosTable)
    .set(updateValues)
    .where(eq(promosTable.code, code))
    .returning();
  const validated = UpdatePromoResponse.parse(promo);
  res.json({ ...validated, expiresOn: promo.expiresOn });
});

function toDateOnly(
  value: Date | string | null | undefined,
): string | null | undefined {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return value;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  );
}

export default router;
