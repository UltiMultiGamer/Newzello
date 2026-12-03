import type { DeliveryType } from './types.js';

export const ALLOWED_MONTHS = [1, 3, 6, 12] as const;

/** Коэффициент способа доставки: электронная версия дешевле, курьер дороже. */
export const DELIVERY_FACTOR: Record<DeliveryType, number> = {
  DIGITAL: 0.8,
  POST: 1,
  COURIER: 1.25,
};

/** Скидка за длительный срок подписки, в процентах. */
export function discountPercent(months: number): number {
  if (months >= 12) return 10;
  if (months >= 6) return 5;
  return 0;
}

export interface PriceQuote {
  basePrice: number;
  deliveryFactor: number;
  discountPercent: number;
  total: number;
}

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Стоимость подписки:
 * total = pricePerMonth * months * deliveryFactor * (1 - discount / 100)
 */
export function quote(pricePerMonth: number, months: number, delivery: DeliveryType): PriceQuote {
  const basePrice = round2(pricePerMonth * months);
  const factor = DELIVERY_FACTOR[delivery];
  const discount = discountPercent(months);
  return {
    basePrice,
    deliveryFactor: factor,
    discountPercent: discount,
    total: round2(basePrice * factor * (1 - discount / 100)),
  };
}
