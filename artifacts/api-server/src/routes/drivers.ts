import { and, eq, ilike, or } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  CreateDriverBody,
  CreateDriverResponse,
  GetDriverParams,
  GetDriverResponse,
  ListDriversQueryParams,
  ListDriversResponse,
  ReviewDriverVerificationBody,
  ReviewDriverVerificationParams,
  ReviewDriverVerificationResponse,
  SetDriverAvailabilityBody,
  SetDriverAvailabilityParams,
  SetDriverAvailabilityResponse,
} from "@workspace/api-zod";
import { db, driversTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/drivers", async (req, res): Promise<void> => {
  const parsed = ListDriversQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const filters = [];
  if (parsed.data.availability) {
    filters.push(eq(driversTable.availability, parsed.data.availability));
  }
  if (parsed.data.verificationStatus) {
    filters.push(
      eq(driversTable.verificationStatus, parsed.data.verificationStatus),
    );
  }
  const search = parsed.data.search?.trim();
  if (search) {
    filters.push(
      or(
        ilike(driversTable.name, `%${search}%`),
        ilike(driversTable.phone, `%${search}%`),
        ilike(driversTable.plate, `%${search}%`),
      )!,
    );
  }

  const drivers = await db
    .select()
    .from(driversTable)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(driversTable.createdAt);
  res.json(ListDriversResponse.parse(drivers));
});

router.post("/drivers", async (req, res): Promise<void> => {
  const parsed = CreateDriverBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  try {
    const [driver] = await db
      .insert(driversTable)
      .values({
        name: parsed.data.name.trim(),
        phone: parsed.data.phone.trim(),
        vehicleType: parsed.data.vehicleType.trim(),
        vehicleColor: parsed.data.vehicleColor.trim(),
        plate: parsed.data.plate.trim(),
      })
      .returning();
    res.status(201).json(CreateDriverResponse.parse(driver));
  } catch (error) {
    if (isUniqueViolation(error)) {
      res.status(409).json({ error: "A driver with this phone already exists" });
      return;
    }
    throw error;
  }
});

router.get("/drivers/:id", async (req, res): Promise<void> => {
  const params = GetDriverParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [driver] = await db
    .select()
    .from(driversTable)
    .where(eq(driversTable.id, params.data.id))
    .limit(1);
  if (!driver) {
    res.status(404).json({ error: "Driver not found" });
    return;
  }
  res.json(GetDriverResponse.parse(driver));
});

router.patch("/drivers/:id/availability", async (req, res): Promise<void> => {
  const params = SetDriverAvailabilityParams.safeParse(req.params);
  const body = SetDriverAvailabilityBody.safeParse(req.body);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [existing] = await db
    .select()
    .from(driversTable)
    .where(eq(driversTable.id, params.data.id))
    .limit(1);
  if (!existing) {
    res.status(404).json({ error: "Driver not found" });
    return;
  }
  if (body.data.availability === "online") {
    if (existing.verificationStatus !== "approved") {
      res.status(409).json({ error: "Driver must be approved before going online" });
      return;
    }
    if (existing.availability === "on_trip") {
      res.status(409).json({ error: "Driver already has an active trip" });
      return;
    }
  } else if (existing.availability === "on_trip") {
    res.status(409).json({ error: "Driver cannot go offline during an active trip" });
    return;
  }

  const [driver] = await db
    .update(driversTable)
    .set({ availability: body.data.availability })
    .where(eq(driversTable.id, params.data.id))
    .returning();
  res.json(SetDriverAvailabilityResponse.parse(driver));
});

router.patch("/drivers/:id/verification", async (req, res): Promise<void> => {
  const params = ReviewDriverVerificationParams.safeParse(req.params);
  const body = ReviewDriverVerificationBody.safeParse(req.body);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  if (
    body.data.verificationStatus === "rejected" &&
    !body.data.rejectionReason?.trim()
  ) {
    res.status(400).json({ error: "A rejection reason is required" });
    return;
  }

  const [existing] = await db
    .select()
    .from(driversTable)
    .where(eq(driversTable.id, params.data.id))
    .limit(1);
  if (!existing) {
    res.status(404).json({ error: "Driver not found" });
    return;
  }
  if (existing.availability === "on_trip") {
    res.status(409).json({ error: "Cannot review verification during an active trip" });
    return;
  }

  const [driver] = await db
    .update(driversTable)
    .set({
      verificationStatus: body.data.verificationStatus,
      rejectionReason:
        body.data.verificationStatus === "rejected"
          ? body.data.rejectionReason!.trim()
          : null,
      availability: "offline",
    })
    .where(eq(driversTable.id, params.data.id))
    .returning();
  res.json(ReviewDriverVerificationResponse.parse(driver));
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
