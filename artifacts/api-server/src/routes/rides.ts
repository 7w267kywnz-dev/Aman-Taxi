import { randomUUID } from "node:crypto";
import {
  and,
  desc,
  eq,
  gt,
  gte,
  isNull,
  or,
  sql,
} from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  CreateRideBody,
  CreateRideResponse,
  GetRideParams,
  GetRideResponse,
  ListAvailableRidesResponse,
  ListRidesQueryParams,
  ListRidesResponse,
  RateRideBody,
  RateRideParams,
  RateRideResponse,
  UpdateRideStatusBody,
  UpdateRideStatusParams,
  UpdateRideStatusResponse,
} from "@workspace/api-zod";
import {
  db,
  driversTable,
  pricingTable,
  promosTable,
  ridersTable,
  ridesTable,
} from "@workspace/db";
import { ApiDomainError, calculateFare, isPromoUsable } from "../lib/fare";

const router: IRouter = Router();
const rideFields = {
  id: ridesTable.id,
  referenceCode: ridesTable.referenceCode,
  riderId: ridesTable.riderId,
  riderName: ridersTable.name,
  driverId: ridesTable.driverId,
  driverName: driversTable.name,
  pickup: ridesTable.pickup,
  destination: ridesTable.destination,
  distanceKm: ridesTable.distanceKm,
  category: ridesTable.category,
  paymentMethod: ridesTable.paymentMethod,
  promoCode: ridesTable.promoCode,
  baseFare: ridesTable.baseFare,
  subtotal: ridesTable.subtotal,
  discountAmount: ridesTable.discountAmount,
  totalFare: ridesTable.totalFare,
  etaMinutes: ridesTable.etaMinutes,
  status: ridesTable.status,
  cancellationReason: ridesTable.cancellationReason,
  driverRating: ridesTable.driverRating,
  riderRating: ridesTable.riderRating,
  driverRatingTags: ridesTable.driverRatingTags,
  driverRatingNote: ridesTable.driverRatingNote,
  riderRatingTags: ridesTable.riderRatingTags,
  riderRatingNote: ridesTable.riderRatingNote,
  tipSyp: ridesTable.tipSyp,
  createdAt: ridesTable.createdAt,
  updatedAt: ridesTable.updatedAt,
};

const allowedTransitions: Record<string, string[]> = {
  requested: ["accepted", "cancelled", "rejected"],
  accepted: ["arrived", "cancelled"],
  arrived: ["in_progress", "cancelled"],
  in_progress: ["completed"],
  completed: [],
  cancelled: [],
  rejected: [],
};

router.get("/rides/available", async (_req, res): Promise<void> => {
  const rows = await db
    .select(rideFields)
    .from(ridesTable)
    .innerJoin(ridersTable, eq(ridesTable.riderId, ridersTable.id))
    .leftJoin(driversTable, eq(ridesTable.driverId, driversTable.id))
    .where(and(eq(ridesTable.status, "requested"), isNull(ridesTable.driverId)))
    .orderBy(desc(ridesTable.createdAt));
  const rides = rows.map(mapRide);
  res.json(ListAvailableRidesResponse.parse(rides));
});

router.get("/rides", async (req, res): Promise<void> => {
  const parsed = ListRidesQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const filters = [];
  if (parsed.data.riderId) {
    filters.push(eq(ridesTable.riderId, parsed.data.riderId));
  }
  if (parsed.data.driverId) {
    filters.push(eq(ridesTable.driverId, parsed.data.driverId));
  }
  if (parsed.data.status) {
    filters.push(eq(ridesTable.status, parsed.data.status));
  }

  const rows = await db
    .select(rideFields)
    .from(ridesTable)
    .innerJoin(ridersTable, eq(ridesTable.riderId, ridersTable.id))
    .leftJoin(driversTable, eq(ridesTable.driverId, driversTable.id))
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(ridesTable.createdAt))
    .limit(parsed.data.limit ?? 100);
  res.json(ListRidesResponse.parse(rows.map(mapRide)));
});

router.post("/rides", async (req, res): Promise<void> => {
  const parsed = CreateRideBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const promoCode = parsed.data.promoCode?.trim().toUpperCase() || null;
  try {
    const rideId = await db.transaction(async (tx) => {
      const [rider] = await tx
        .select({ id: ridersTable.id })
        .from(ridersTable)
        .where(eq(ridersTable.id, parsed.data.riderId))
        .limit(1);
      if (!rider) {
        throw new ApiDomainError("Rider not found", 404);
      }

      const [pricing] = await tx
        .select()
        .from(pricingTable)
        .where(eq(pricingTable.key, "default"))
        .limit(1);
      if (!pricing) {
        throw new ApiDomainError("Pricing rules are not configured", 503);
      }

      let promo;
      if (promoCode) {
        [promo] = await tx
          .select()
          .from(promosTable)
          .where(eq(promosTable.code, promoCode))
          .for("update")
          .limit(1);
        if (!isPromoUsable(promo)) {
          throw new ApiDomainError("Promotion code is invalid or expired", 400);
        }
      }

      const fare = calculateFare(pricing, { ...parsed.data, promoCode }, promo);
      const [created] = await tx
        .insert(ridesTable)
        .values({
          referenceCode: `R-${randomUUID().slice(0, 8).toUpperCase()}`,
          riderId: rider.id,
          pickup: parsed.data.pickup.trim(),
          destination: parsed.data.destination.trim(),
          distanceKm: parsed.data.distanceKm.toFixed(2),
          category: parsed.data.category,
          paymentMethod: parsed.data.paymentMethod,
          promoCode,
          baseFare: fare.baseFare,
          subtotal: fare.subtotal,
          discountAmount: fare.discountAmount,
          totalFare: fare.totalFare,
          etaMinutes: fare.etaMinutes,
          status: "requested",
        })
        .returning({ id: ridesTable.id });

      if (promo) {
        await tx
          .update(promosTable)
          .set({ uses: sql`${promosTable.uses} + 1` })
          .where(
            and(
              eq(promosTable.code, promo.code),
              eq(promosTable.active, true),
              or(
                isNull(promosTable.maxUses),
                gt(promosTable.maxUses, promosTable.uses),
              ),
              or(
                isNull(promosTable.expiresOn),
                gte(promosTable.expiresOn, new Date().toISOString().slice(0, 10)),
              ),
            ),
          );
      }
      return created.id;
    });

    const ride = await findRideById(rideId);
    if (!ride) {
      res.status(500).json({ error: "Created ride could not be loaded" });
      return;
    }
    res.status(201).json(CreateRideResponse.parse(ride));
  } catch (error) {
    if (error instanceof ApiDomainError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    throw error;
  }
});

router.get("/rides/:id", async (req, res): Promise<void> => {
  const params = GetRideParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const ride = await findRideById(params.data.id);
  if (!ride) {
    res.status(404).json({ error: "Ride not found" });
    return;
  }
  res.json(GetRideResponse.parse(ride));
});

router.patch("/rides/:id/status", async (req, res): Promise<void> => {
  const params = UpdateRideStatusParams.safeParse(req.params);
  const body = UpdateRideStatusBody.safeParse(req.body);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  if (
    body.data.status === "cancelled" &&
    !body.data.cancellationReason?.trim()
  ) {
    res.status(400).json({ error: "A cancellation reason is required" });
    return;
  }

  try {
    await db.transaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(ridesTable)
        .where(eq(ridesTable.id, params.data.id))
        .for("update")
        .limit(1);
      if (!current) {
        throw new ApiDomainError("Ride not found", 404);
      }
      if (
        !allowedTransitions[current.status]?.includes(body.data.status)
      ) {
        throw new ApiDomainError(
          `Cannot change ride from ${current.status} to ${body.data.status}`,
          409,
        );
      }

      let assignedDriverId = current.driverId;
      if (body.data.status === "accepted") {
        if (!body.data.driverId) {
          throw new ApiDomainError("Driver ID is required to accept a ride", 400);
        }
        const [driver] = await tx
          .select()
          .from(driversTable)
          .where(eq(driversTable.id, body.data.driverId))
          .for("update")
          .limit(1);
        if (!driver) {
          throw new ApiDomainError("Driver not found", 404);
        }
        if (
          driver.verificationStatus !== "approved" ||
          driver.availability !== "online"
        ) {
          throw new ApiDomainError(
            "Driver must be approved and online to accept a ride",
            409,
          );
        }
        assignedDriverId = driver.id;
        await tx
          .update(driversTable)
          .set({ availability: "on_trip" })
          .where(eq(driversTable.id, driver.id));
      } else if (
        ["arrived", "in_progress", "completed"].includes(body.data.status)
      ) {
        if (
          !current.driverId ||
          body.data.driverId !== current.driverId
        ) {
          throw new ApiDomainError(
            "Only the assigned driver can advance this ride",
            409,
          );
        }
      }

      await tx
        .update(ridesTable)
        .set({
          status: body.data.status,
          driverId: assignedDriverId,
          cancellationReason:
            body.data.status === "cancelled"
              ? body.data.cancellationReason!.trim()
              : current.cancellationReason,
          updatedAt: new Date(),
        })
        .where(eq(ridesTable.id, current.id));

      if (body.data.status === "completed") {
        if (assignedDriverId) {
          await tx
            .update(driversTable)
            .set({
              availability: "online",
              walletBalance: sql`${driversTable.walletBalance} + ${current.totalFare}`,
              completedTrips: sql`${driversTable.completedTrips} + 1`,
            })
            .where(eq(driversTable.id, assignedDriverId));
        }
        await tx
          .update(ridersTable)
          .set({ tripCount: sql`${ridersTable.tripCount} + 1` })
          .where(eq(ridersTable.id, current.riderId));
      }
      if (body.data.status === "cancelled") {
        await tx
          .update(ridersTable)
          .set({
            cancellationCount: sql`${ridersTable.cancellationCount} + 1`,
          })
          .where(eq(ridersTable.id, current.riderId));
        if (current.driverId) {
          await tx
            .update(driversTable)
            .set({ availability: "online" })
            .where(
              and(
                eq(driversTable.id, current.driverId),
                eq(driversTable.availability, "on_trip"),
              ),
            );
        }
      }
    });

    const ride = await findRideById(params.data.id);
    if (!ride) {
      res.status(404).json({ error: "Ride not found" });
      return;
    }
    res.json(UpdateRideStatusResponse.parse(ride));
  } catch (error) {
    if (error instanceof ApiDomainError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    throw error;
  }
});

router.post("/rides/:id/ratings", async (req, res): Promise<void> => {
  const params = RateRideParams.safeParse(req.params);
  const body = RateRideBody.safeParse(req.body);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  try {
    await db.transaction(async (tx) => {
      const [ride] = await tx
        .select()
        .from(ridesTable)
        .where(eq(ridesTable.id, params.data.id))
        .for("update")
        .limit(1);
      if (!ride) {
        throw new ApiDomainError("Ride not found", 404);
      }
      if (ride.status !== "completed") {
        throw new ApiDomainError("Only completed rides can be rated", 409);
      }

      const tags = body.data.tags ?? [];
      const note = body.data.note?.trim() || null;
      if (body.data.ratedRole === "driver") {
        if (ride.driverRating !== null || !ride.driverId) {
          throw new ApiDomainError("This driver rating has already been submitted", 409);
        }
        const [driver] = await tx
          .select()
          .from(driversTable)
          .where(eq(driversTable.id, ride.driverId))
          .for("update")
          .limit(1);
        if (!driver) {
          throw new ApiDomainError("Driver not found", 404);
        }
        const nextTripCount = Math.max(1, driver.completedTrips);
        const nextRating =
          Math.round(
            ((driver.rating * (nextTripCount - 1) + body.data.score) /
              nextTripCount) *
              100,
          ) / 100;
        await tx
          .update(ridesTable)
          .set({
            driverRating: body.data.score,
            driverRatingTags: tags,
            driverRatingNote: note,
            tipSyp: body.data.tipSyp ?? 0,
            updatedAt: new Date(),
          })
          .where(eq(ridesTable.id, ride.id));
        await tx
          .update(driversTable)
          .set({
            rating: nextRating,
            walletBalance: sql`${driversTable.walletBalance} + ${body.data.tipSyp ?? 0}`,
          })
          .where(eq(driversTable.id, driver.id));
      } else {
        if (ride.riderRating !== null) {
          throw new ApiDomainError("This rider rating has already been submitted", 409);
        }
        const [rider] = await tx
          .select()
          .from(ridersTable)
          .where(eq(ridersTable.id, ride.riderId))
          .for("update")
          .limit(1);
        if (!rider) {
          throw new ApiDomainError("Rider not found", 404);
        }
        const nextTripCount = Math.max(1, rider.tripCount);
        const nextRating =
          Math.round(
            ((rider.rating * (nextTripCount - 1) + body.data.score) /
              nextTripCount) *
              100,
          ) / 100;
        await tx
          .update(ridesTable)
          .set({
            riderRating: body.data.score,
            riderRatingTags: tags,
            riderRatingNote: note,
            updatedAt: new Date(),
          })
          .where(eq(ridesTable.id, ride.id));
        await tx
          .update(ridersTable)
          .set({ rating: nextRating })
          .where(eq(ridersTable.id, rider.id));
      }
    });

    const ride = await findRideById(params.data.id);
    if (!ride) {
      res.status(404).json({ error: "Ride not found" });
      return;
    }
    res.json(RateRideResponse.parse(ride));
  } catch (error) {
    if (error instanceof ApiDomainError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    throw error;
  }
});

async function findRideById(id: number) {
  const [ride] = await db
    .select(rideFields)
    .from(ridesTable)
    .innerJoin(ridersTable, eq(ridesTable.riderId, ridersTable.id))
    .leftJoin(driversTable, eq(ridesTable.driverId, driversTable.id))
    .where(eq(ridesTable.id, id))
    .limit(1);
  return ride ? mapRide(ride) : null;
}

type JoinedRide = {
  id: number;
  referenceCode: string;
  riderId: number;
  riderName: string;
  driverId: number | null;
  driverName: string | null;
  pickup: string;
  destination: string;
  distanceKm: string | number;
  category: string;
  paymentMethod: string;
  promoCode: string | null;
  baseFare: number;
  subtotal: number;
  discountAmount: number;
  totalFare: number;
  etaMinutes: number;
  status: string;
  cancellationReason: string | null;
  driverRating: number | null;
  riderRating: number | null;
  driverRatingTags: string[];
  driverRatingNote: string | null;
  riderRatingTags: string[];
  riderRatingNote: string | null;
  tipSyp: number;
  createdAt: Date;
  updatedAt: Date;
};

function mapRide(ride: JoinedRide) {
  return {
    ...ride,
    distanceKm: Number(ride.distanceKm),
  };
}

export default router;
