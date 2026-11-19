import type { Promo, Pricing } from "@workspace/db";

export type FareInput = {
  distanceKm: number;
  waitingMinutes?: number;
  category: "economy" | "comfort" | "vip" | "taxi";
  promoCode?: string | null;
};

export class ApiDomainError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
  ) {
    super(message);
    this.name = "ApiDomainError";
  }
}

export function isPromoUsable(
  promo: Promo | undefined,
  today = new Date().toISOString().slice(0, 10),
): promo is Promo {
  if (!promo || !promo.active) return false;
  if (promo.expiresOn && promo.expiresOn < today) return false;
  if (promo.maxUses !== null && promo.uses >= promo.maxUses) return false;
  if (promo.discountType === "percent" && promo.discountValue > 100) return false;
  return promo.discountValue > 0;
}

export function calculateFare(
  pricing: Pricing,
  input: FareInput,
  promo?: Promo,
) {
  const multiplierByCategory = {
    economy: pricing.economyMultiplier,
    comfort: pricing.comfortMultiplier,
    vip: pricing.vipMultiplier,
    taxi: pricing.taxiMultiplier,
  };
  const multiplier = multiplierByCategory[input.category];
  const baseFare = Math.round(pricing.baseFare * multiplier);
  const distanceFare = Math.round(
    Number(input.distanceKm) * pricing.pricePerKm * multiplier,
  );
  const waitingFare = Math.round(
    Math.max(0, input.waitingMinutes ?? 0) *
      pricing.waitingPerMinute *
      multiplier,
  );
  const subtotal = baseFare + distanceFare + waitingFare;
  const discountAmount = promo
    ? promo.discountType === "percent"
      ? Math.min(subtotal, Math.round((subtotal * promo.discountValue) / 100))
      : Math.min(subtotal, promo.discountValue)
    : 0;

  return {
    baseFare,
    distanceFare,
    waitingFare,
    subtotal,
    discountAmount,
    totalFare: Math.max(0, subtotal - discountAmount),
    etaMinutes: Math.max(3, Math.ceil(4 + input.distanceKm * 3.5)),
    currency: pricing.currency,
    appliedPromoCode: promo?.code ?? null,
  };
}
