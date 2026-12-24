import {
  db,
  driversTable,
  promosTable,
  pricingTable,
  ridersTable,
  ridesTable,
  supportTicketsTable,
} from "@workspace/db";
import { eq } from "drizzle-orm";

const demoRiders = [
  {
    name: "سارة حمدان",
    phone: "+963000000101",
    email: "sara.demo@example.test",
    rating: 4.9,
    tripCount: 8,
    cancellationCount: 0,
    savedPlaces: [
      { label: "المنزل", address: "المزة · ساحة الهدى" },
      { label: "العمل", address: "الحمرا · شارع العابد" },
    ],
  },
  {
    name: "علاء عيسى",
    phone: "+963000000102",
    email: "alaa.demo@example.test",
    rating: 4.6,
    tripCount: 4,
    cancellationCount: 1,
    savedPlaces: [{ label: "المنزل", address: "الميدان · باب مصلى" }],
  },
];

const demoDrivers = [
  {
    name: "مازن الخطيب",
    phone: "+963000000201",
    rating: 4.9,
    availability: "online",
    verificationStatus: "approved",
    vehicleType: "Hyundai Accent",
    vehicleColor: "فضي",
    plate: "دمشق 4218",
    walletBalance: 486000,
    completedTrips: 38,
  },
  {
    name: "ليث شامي",
    phone: "+963000000202",
    rating: 4.8,
    availability: "on_trip",
    verificationStatus: "approved",
    vehicleType: "Kia Rio",
    vehicleColor: "أبيض",
    plate: "دمشق 8063",
    walletBalance: 312000,
    completedTrips: 24,
  },
  {
    name: "نور الدين علي",
    phone: "+963000000203",
    rating: 5,
    availability: "offline",
    verificationStatus: "pending",
    vehicleType: "Toyota Corolla",
    vehicleColor: "أسود",
    plate: "ريف دمشق 1932",
    walletBalance: 0,
    completedTrips: 0,
  },
];

export async function seedDemoData(): Promise<void> {
  if (process.env.NODE_ENV !== "development") return;

  await db
    .insert(pricingTable)
    .values({
      key: "default",
      baseFare: 7000,
      pricePerKm: 3200,
      waitingPerMinute: 350,
      economyMultiplier: 1,
      comfortMultiplier: 1.2,
      vipMultiplier: 1.8,
      taxiMultiplier: 1.1,
      currency: "SYP",
    })
    .onConflictDoNothing();

  await db.insert(ridersTable).values(demoRiders).onConflictDoNothing();
  await db.insert(driversTable).values(demoDrivers).onConflictDoNothing();

  const [riderOne, riderTwo] = await Promise.all([
    db
      .select({ id: ridersTable.id })
      .from(ridersTable)
      .where(eq(ridersTable.phone, demoRiders[0].phone))
      .then((rows) => rows[0]),
    db
      .select({ id: ridersTable.id })
      .from(ridersTable)
      .where(eq(ridersTable.phone, demoRiders[1].phone))
      .then((rows) => rows[0]),
  ]);
  const [driverOne, driverTwo] = await Promise.all([
    db
      .select({ id: driversTable.id })
      .from(driversTable)
      .where(eq(driversTable.phone, demoDrivers[0].phone))
      .then((rows) => rows[0]),
    db
      .select({ id: driversTable.id })
      .from(driversTable)
      .where(eq(driversTable.phone, demoDrivers[1].phone))
      .then((rows) => rows[0]),
  ]);

  if (!riderOne || !riderTwo || !driverOne || !driverTwo) {
    throw new Error("Failed to load Aman Taxi demo profiles");
  }

  await db
    .insert(promosTable)
    .values([
      {
        code: "WELCOME10",
        discountType: "percent",
        discountValue: 10,
        expiresOn: null,
        maxUses: 500,
        active: true,
      },
      {
        code: "RIDE2000",
        discountType: "fixed",
        discountValue: 2000,
        expiresOn: null,
        maxUses: 250,
        active: true,
      },
    ])
    .onConflictDoNothing();

  const now = Date.now();
  await db
    .insert(ridesTable)
    .values([
      {
        referenceCode: "R-21001",
        riderId: riderOne.id,
        pickup: "المزة · ساحة الهدى",
        destination: "الحمرا · شارع العابد",
        distanceKm: "6.40",
        category: "economy",
        paymentMethod: "cash",
        baseFare: 7000,
        subtotal: 27480,
        discountAmount: 0,
        totalFare: 27480,
        etaMinutes: 22,
        status: "requested",
        createdAt: new Date(now - 4 * 60_000),
        updatedAt: new Date(now - 4 * 60_000),
      },
      {
        referenceCode: "R-21002",
        riderId: riderTwo.id,
        driverId: driverTwo.id,
        pickup: "الميدان · باب مصلى",
        destination: "أبو رمانة · شارع الجلاء",
        distanceKm: "4.80",
        category: "comfort",
        paymentMethod: "sham_cash",
        baseFare: 8400,
        subtotal: 26832,
        discountAmount: 0,
        totalFare: 26832,
        etaMinutes: 19,
        status: "accepted",
        createdAt: new Date(now - 12 * 60_000),
        updatedAt: new Date(now - 8 * 60_000),
      },
      {
        referenceCode: "R-21003",
        riderId: riderOne.id,
        driverId: driverOne.id,
        pickup: "الشعلان · ساحة النجمة",
        destination: "المزة · فيلات غربية",
        distanceKm: "3.20",
        category: "economy",
        paymentMethod: "cash",
        baseFare: 7000,
        subtotal: 17240,
        discountAmount: 0,
        totalFare: 17240,
        etaMinutes: 16,
        status: "completed",
        driverRating: 5,
        driverRatingTags: ["قيادة آمنة", "محترم"],
        createdAt: new Date(now - 2 * 60 * 60_000),
        updatedAt: new Date(now - 90 * 60_000),
      },
      {
        referenceCode: "R-21004",
        riderId: riderTwo.id,
        driverId: driverOne.id,
        pickup: "القصاع · ساحة العباسيين",
        destination: "المالكي · شارع العابد",
        distanceKm: "5.10",
        category: "taxi",
        paymentMethod: "cash",
        baseFare: 7700,
        subtotal: 25772,
        discountAmount: 0,
        totalFare: 25772,
        etaMinutes: 21,
        status: "cancelled",
        cancellationReason: "تغيرت خطتي",
        createdAt: new Date(now - 8 * 60 * 60_000),
        updatedAt: new Date(now - 7 * 60 * 60_000),
      },
    ])
    .onConflictDoNothing();

  const ticketExists = await db
    .select({ id: supportTicketsTable.id })
    .from(supportTicketsTable)
    .where(eq(supportTicketsTable.subject, "مفقودات الAMAN TAXI R-21003"))
    .then((rows) => rows.length > 0);
  if (!ticketExists) {
    await db.insert(supportTicketsTable).values({
      customerRole: "rider",
      customerId: riderOne.id,
      subject: "مفقودات الAMAN TAXI R-21003",
      category: "lost_item",
      description: "تم نسيان حقيبة صغيرة في السيارة.",
      status: "open",
    });
  }
}
