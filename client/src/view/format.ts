import type { DeliveryType, PaymentStatus, Periodicity, PublicationType, SubscriptionStatus } from '../model/types';

export function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 2 });
export const rub = (value: number) => money.format(value);

const dateFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const date = (iso: string) => dateFmt.format(new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso));

export const TYPE_LABEL: Record<PublicationType, string> = { MAGAZINE: 'Журнал', NEWSPAPER: 'Газета' };

export const PERIODICITY_LABEL: Record<Periodicity, string> = {
  DAILY: 'ежедневно',
  WEEKLY: 'раз в неделю',
  BIWEEKLY: 'раз в две недели',
  MONTHLY: 'раз в месяц',
  QUARTERLY: 'раз в квартал',
};

export const DELIVERY_LABEL: Record<DeliveryType, string> = {
  DIGITAL: 'Электронная версия',
  POST: 'Почтой',
  COURIER: 'Курьером',
};

export const STATUS_LABEL: Record<SubscriptionStatus, string> = {
  PENDING_PAYMENT: 'Ожидает оплаты',
  ACTIVE: 'Активна',
  CANCELLED: 'Отменена',
  EXPIRED: 'Завершена',
};

export const PAYMENT_LABEL: Record<PaymentStatus, string> = {
  SUCCEEDED: 'Оплачено',
  FAILED: 'Отклонено',
  REFUNDED: 'Возврат',
};

export function months(n: number): string {
  if (n === 1) return '1 месяц';
  if (n < 5) return `${n} месяца`;
  return `${n} месяцев`;
}

export function isoTomorrow(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
