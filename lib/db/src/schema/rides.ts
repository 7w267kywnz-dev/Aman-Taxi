import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  real,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export type SavedPlace = { label: string; address: string };

export const ridersTable = pgTable("riders", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull().unique(),
  email: text("email"),
  rating: real("rating").notNull().default(5),
  tripCount: integer("trip_count").notNull().default(0),
  cancellationCount: integer("cancellation_count").notNull().default(0),
  savedPlaces: jsonb("saved_places")
    .$type<SavedPlace[]>()
    .notNull()
    .default([]),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertRiderSchema = createInsertSchema(ridersTable).omit({
  id: true,
  rating: true,
  tripCount: true,
  cancellationCount: true,
  savedPlaces: true,
  createdAt: true,
});
export type InsertRider = z.infer<typeof insertRiderSchema>;
export type Rider = typeof ridersTable.$inferSelect;

export const driversTable = pgTable("drivers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull().unique(),
  rating: real("rating").notNull().default(5),
  availability: text("availability").notNull().default("offline"),
  verificationStatus: text("verification_status")
    .notNull()
    .default("pending"),
  rejectionReason: text("rejection_reason"),
  vehicleType: text("vehicle_type").notNull(),
  vehicleColor: text("vehicle_color").notNull(),
  plate: text("plate").notNull(),
  walletBalance: integer("wallet_balance").notNull().default(0),
  completedTrips: integer("completed_trips").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertDriverSchema = createInsertSchema(driversTable).omit({
  id: true,
  rating: true,
  availability: true,
  verificationStatus: true,
  rejectionReason: true,
  walletBalance: true,
  completedTrips: true,
  createdAt: true,
});
export type InsertDriver = z.infer<typeof insertDriverSchema>;
export type Driver = typeof driversTable.$inferSelect;

export const pricingTable = pgTable("ride_pricing", {
  key: text("key").primaryKey().default("default"),
  baseFare: integer("base_fare").notNull().default(7000),
  pricePerKm: integer("price_per_km").notNull().default(3200),
  waitingPerMinute: integer("waiting_per_minute").notNull().default(350),
  economyMultiplier: real("economy_multiplier").notNull().default(1),
  comfortMultiplier: real("comfort_multiplier").notNull().default(1.2),
  vipMultiplier: real("vip_multiplier").notNull().default(1.8),
  taxiMultiplier: real("taxi_multiplier").notNull().default(1.1),
  currency: text("currency").notNull().default("SYP"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertPricingSchema = createInsertSchema(pricingTable).omit({
  updatedAt: true,
});
export type InsertPricing = z.infer<typeof insertPricingSchema>;
export type Pricing = typeof pricingTable.$inferSelect;

export const promosTable = pgTable("promos", {
  code: text("code").primaryKey(),
  discountType: text("discount_type").notNull(),
  discountValue: integer("discount_value").notNull(),
  expiresOn: date("expires_on", { mode: "string" }),
  maxUses: integer("max_uses"),
  uses: integer("uses").notNull().default(0),
  active: boolean("active").notNull().default(true),
});

export const insertPromoSchema = createInsertSchema(promosTable).omit({
  uses: true,
});
export type InsertPromo = z.infer<typeof insertPromoSchema>;
export type Promo = typeof promosTable.$inferSelect;

export const ridesTable = pgTable(
  "rides",
  {
    id: serial("id").primaryKey(),
    referenceCode: text("reference_code").notNull().unique(),
    riderId: integer("rider_id")
      .notNull()
      .references(() => ridersTable.id),
    driverId: integer("driver_id").references(() => driversTable.id),
    pickup: text("pickup").notNull(),
    destination: text("destination").notNull(),
    distanceKm: numeric("distance_km", {
      precision: 8,
      scale: 2,
    }).notNull(),
    category: text("category").notNull(),
    paymentMethod: text("payment_method").notNull(),
    promoCode: text("promo_code").references(() => promosTable.code),
    baseFare: integer("base_fare").notNull(),
    subtotal: integer("subtotal").notNull(),
    discountAmount: integer("discount_amount").notNull().default(0),
    totalFare: integer("total_fare").notNull(),
    etaMinutes: integer("eta_minutes").notNull(),
    status: text("status").notNull().default("requested"),
    cancellationReason: text("cancellation_reason"),
    driverRating: integer("driver_rating"),
    riderRating: integer("rider_rating"),
    driverRatingTags: jsonb("rating_tags")
      .$type<string[]>()
      .notNull()
      .default([]),
    driverRatingNote: text("rating_note"),
    riderRatingTags: jsonb("rider_rating_tags")
      .$type<string[]>()
      .notNull()
      .default([]),
    riderRatingNote: text("rider_rating_note"),
    tipSyp: integer("tip_syp").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("rides_status_created_at_idx").on(table.status, table.createdAt),
    index("rides_rider_created_at_idx").on(table.riderId, table.createdAt),
    index("rides_driver_created_at_idx").on(table.driverId, table.createdAt),
  ],
);

export const insertRideSchema = createInsertSchema(ridesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertRide = z.infer<typeof insertRideSchema>;
export type Ride = typeof ridesTable.$inferSelect;

export const supportTicketsTable = pgTable(
  "support_tickets",
  {
    id: serial("id").primaryKey(),
    customerRole: text("customer_role").notNull(),
    customerId: integer("customer_id").notNull(),
    subject: text("subject").notNull(),
    category: text("category").notNull(),
    description: text("description").notNull(),
    status: text("status").notNull().default("open"),
    resolutionNotes: text("resolution_notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("support_tickets_status_created_at_idx").on(
      table.status,
      table.createdAt,
    ),
  ],
);

export const insertSupportTicketSchema = createInsertSchema(
  supportTicketsTable,
).omit({
  id: true,
  status: true,
  resolutionNotes: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertSupportTicket = z.infer<typeof insertSupportTicketSchema>;
export type SupportTicket = typeof supportTicketsTable.$inferSelect;
