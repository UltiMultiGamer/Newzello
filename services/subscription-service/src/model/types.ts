export type DeliveryType = 'DIGITAL' | 'POST' | 'COURIER';
export type SubscriptionStatus = 'PENDING_PAYMENT' | 'ACTIVE' | 'CANCELLED' | 'EXPIRED';
export type Periodicity = 'DAILY' | 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY' | 'QUARTERLY';

export interface Subscription {
  id: string;
  userId: string;
  publicationId: string;
  /** Снимок данных издания на момент оформления */
  publicationTitle: string;
  periodicity: Periodicity;
  startDate: string;
  endDate: string;
  months: number;
  deliveryType: DeliveryType;
  deliveryAddress: string | null;
  status: SubscriptionStatus;
  totalPrice: number;
  paymentId: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Данные издания, которые отдает catalog-service по внутреннему API. */
export interface PublicationSnapshot {
  id: string;
  title: string;
  periodicity: Periodicity;
  pricePerMonth: number;
  active: boolean;
}
