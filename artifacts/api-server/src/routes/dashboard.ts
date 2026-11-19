import { count, eq, or, sql } from "drizzle-orm";
import { Router, type IRouter } from "express";
import { GetDashboardSummaryResponse } from "@workspace/api-zod";
import {
  db,
  driversTable,
  ridersTable,
  ridesTable,
  supportTicketsTable,
} from "@workspace/db";

const router: IRouter = Router();

router.get("/dashboard/summary", async (_req, res): Promise<void> => {
  const [rideMetrics] = await db
    .select({
      totalRides: count(ridesTable.id),
      completedRides: sql<number>`count(*) filter (where ${ridesTable.status} = 'completed')`.mapWith(
        Number,
      ),
      cancelledRides: sql<number>`count(*) filter (where ${ridesTable.status} = 'cancelled')`.mapWith(
        Number,
      ),
      activeRides: sql<number>`count(*) filter (where ${ridesTable.status} in ('requested', 'accepted', 'arrived', 'in_progress'))`.mapWith(
        Number,
      ),
      totalRevenueSyp: sql<number>`coalesce(sum(${ridesTable.totalFare}) filter (where ${ridesTable.status} = 'completed'), 0)`.mapWith(
        Number,
      ),
      cashRevenueSyp: sql<number>`coalesce(sum(${ridesTable.totalFare}) filter (where ${ridesTable.status} = 'completed' and ${ridesTable.paymentMethod} = 'cash'), 0)`.mapWith(
        Number,
      ),
      shamCashRevenueSyp: sql<number>`coalesce(sum(${ridesTable.totalFare}) filter (where ${ridesTable.status} = 'completed' and ${ridesTable.paymentMethod} = 'sham_cash'), 0)`.mapWith(
        Number,
      ),
    })
    .from(ridesTable);

  const [
    onlineDrivers,
    driversOnTrip,
    pendingDrivers,
    totalRiders,
    openSupportTickets,
  ] = await Promise.all([
    countWhere(driversTable, eq(driversTable.availability, "online")),
    countWhere(driversTable, eq(driversTable.availability, "on_trip")),
    countWhere(
      driversTable,
      eq(driversTable.verificationStatus, "pending"),
    ),
    countWhere(ridersTable),
    countWhere(
      supportTicketsTable,
      or(
        eq(supportTicketsTable.status, "open"),
        eq(supportTicketsTable.status, "in_progress"),
      ),
    ),
  ]);

  res.json(
    GetDashboardSummaryResponse.parse({
      ...rideMetrics,
      onlineDrivers,
      driversOnTrip,
      pendingDrivers,
      totalRiders,
      openSupportTickets,
    }),
  );
});

async function countWhere(
  table: typeof driversTable | typeof ridersTable | typeof supportTicketsTable,
  condition?: ReturnType<typeof eq> | ReturnType<typeof or>,
): Promise<number> {
  const [result] = await db
    .select({ value: count() })
    .from(table)
    .where(condition);
  return result.value;
}

export default router;
