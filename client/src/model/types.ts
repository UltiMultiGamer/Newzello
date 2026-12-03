export type Role = 'READER' | 'ADMIN';
export type PublicationType = 'MAGAZINE' | 'NEWSPAPER';
export type Periodicity = 'DAILY' | 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY' | 'QUARTERLY';
export type DeliveryType = 'DIGITAL' | 'POST' | 'COURIER';
export type SubscriptionStatus = 'PENDING_PAYMENT' | 'ACTIVE' | 'CANCELLED' | 'EXPIRED';
export type PaymentStatus = 'SUCCEEDED' | 'FAILED' | 'REFUNDED';

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export interface Publication {
  id: string;
  title: string;
  type: PublicationType;
  issn: string | null;
  publisher: string;
  category: string;
  periodicity: Periodicity;
  issuesPerMonth: number;
  pricePerMonth: number;
  description: string;
  active: boolean;
}

export interface PriceQuote {
  basePrice: number;
  deliveryFactor: number;
  discountPercent: number;
  total: number;
}

export interface Payment {
  id: string;
  amount: number;
  status: PaymentStatus;
  cardLast4: string;
  failureReason: string | null;
  createdAt: string;
}

export interface Subscription {
  id: string;
  publicationTitle: string;
  publication: Pick<Publication, 'id' | 'title' | 'type' | 'periodicity' | 'publisher'>;
  startDate: string;
  endDate: string;
  months: number;
  deliveryType: DeliveryType;
  deliveryAddress: string | null;
  status: SubscriptionStatus;
  totalPrice: number;
  createdAt: string;
  issues: { number: number; date: string }[];
  payments: Payment[];
}

export interface CatalogFilter {
  type?: PublicationType;
  category?: string;
  search?: string;
}

export type Route =
  | { name: 'catalog' }
  | { name: 'publication'; id: string }
  | { name: 'subscriptions' }
  | { name: 'login' }
  | { name: 'register' }
  | { name: 'admin' };

export interface Notice {
  kind: 'error' | 'success';
  text: string;
}
