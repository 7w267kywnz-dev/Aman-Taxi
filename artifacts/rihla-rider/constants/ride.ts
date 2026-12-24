import type {
  PaymentMethod,
  RideCategory,
  RideStatus,
} from '@workspace/api-client-react';

export type Locale = 'ar' | 'en';

export const CITY_LOCATIONS = [
  { id: 'mezzeh', ar: 'المزة · ساحة الهدى', en: 'Mezzeh · Al Huda Square', address: 'المزة · ساحة الهدى' },
  { id: 'hamra', ar: 'الحمرا · شارع العابد', en: 'Al Hamra · Al Abed Street', address: 'الحمرا · شارع العابد' },
  { id: 'maliki', ar: 'المالكي · دوار كيوان', en: 'Al Maliki · Kiwani Roundabout', address: 'المالكي · دوار كيوان' },
  { id: 'bab-touma', ar: 'باب توما · الساحة', en: 'Bab Touma · Main Square', address: 'باب توما · الساحة' },
  { id: 'abu-rummaneh', ar: 'أبو رمانة · حديقة المدفع', en: 'Abu Rummaneh · Al Madfaa Garden', address: 'أبو رمانة · حديقة المدفع' },
  { id: 'baramkeh', ar: 'البرامكة · جامعة دمشق', en: 'Baramkeh · Damascus University', address: 'البرامكة · جامعة دمشق' },
  { id: 'umayyad', ar: 'ساحة الأمويين', en: 'Umayyad Square', address: 'ساحة الأمويين' },
  { id: 'baghdad', ar: 'شارع بغداد · مشفى الهلال', en: 'Baghdad Street · Al Hilal Hospital', address: 'شارع بغداد · مشفى الهلال' },
] as const;

export const RIDE_CATEGORIES: RideCategory[] = [
  'economy',
  'comfort',
  'vip',
  'taxi',
];

export const PAYMENT_METHODS: PaymentMethod[] = ['cash', 'sham_cash'];

export function categoryName(category: RideCategory, locale: Locale): string {
  const labels: Record<RideCategory, [string, string]> = {
    economy: ['اقتصادية', 'Economy'],
    comfort: ['راحة', 'Comfort'],
    vip: ['VIP', 'VIP'],
    taxi: ['تكسي عادي', 'Taxi'],
  };
  return labels[category][locale === 'ar' ? 0 : 1];
}

export function categoryDescription(category: RideCategory, locale: Locale): string {
  const labels: Record<RideCategory, [string, string]> = {
    economy: ['لمشاويرك اليومية', 'For everyday rides'],
    comfort: ['راحة ومساحة أكثر', 'Extra room and comfort'],
    vip: ['تجربة مميزة', 'A more premium ride'],
    taxi: ['تكسي المدينة', 'A familiar city taxi'],
  };
  return labels[category][locale === 'ar' ? 0 : 1];
}

export function approximateDistanceKm(pickup: string, destination: string): number {
  if (!pickup || !destination || pickup === destination) return 0;
  const from = CITY_LOCATIONS.findIndex((location) => location.address === pickup);
  const to = CITY_LOCATIONS.findIndex((location) => location.address === destination);
  if (from < 0 || to < 0) return 4.5;
  return Math.round((2.4 + Math.abs(from - to) * 1.45) * 10) / 10;
}

export function rideStatusName(status: RideStatus, locale: Locale): string {
  const labels: Record<RideStatus, [string, string]> = {
    requested: ['بانتظار سائق', 'Finding a driver'],
    accepted: ['تم قبول الAMAN TAXI', 'Driver assigned'],
    arrived: ['السائق وصل', 'Driver arrived'],
    in_progress: ['الAMAN TAXI جارية', 'On the way'],
    completed: ['مكتملة', 'Completed'],
    cancelled: ['ملغاة', 'Cancelled'],
    rejected: ['لم تُقبل', 'Not accepted'],
  };
  return labels[status][locale === 'ar' ? 0 : 1];
}

export function paymentName(method: PaymentMethod, locale: Locale): string {
  return method === 'cash'
    ? locale === 'ar' ? 'نقداً' : 'Cash'
    : 'Sham Cash';
}

export function formatMoney(value: number, locale: Locale): string {
  const amount = new Intl.NumberFormat(locale === 'ar' ? 'ar-SY' : 'en-US').format(value);
  return locale === 'ar' ? `${amount} ل.س` : `${amount} SYP`;
}

export function formatDate(value: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SY' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}

export function statusColor(status: RideStatus): 'success' | 'warning' | 'muted' | 'accent' {
  if (status === 'completed') return 'success';
  if (status === 'requested' || status === 'accepted' || status === 'arrived' || status === 'in_progress') return 'warning';
  if (status === 'cancelled' || status === 'rejected') return 'accent';
  return 'muted';
}
