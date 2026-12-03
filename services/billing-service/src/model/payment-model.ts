import { badInput, internalFetch, log, notFound, type AuthUser, type Repository } from '@newzello/shared';

export type PaymentStatus = 'SUCCEEDED' | 'FAILED' | 'REFUNDED';

export interface Payment {
  id: string;
  subscriptionId: string;
  userId: string;
  amount: number;
  status: PaymentStatus;
  cardLast4: string;
  failureReason: string | null;
  createdAt: string;
}

/** Сведения о подписке из внутреннего API subscription-service. */
interface SubscriptionInfo {
  id: string;
  userId: string;
  status: string;
  totalPrice: number;
}

export interface SubscriptionPort {
  get(id: string): Promise<SubscriptionInfo | null>;
  activate(id: string, paymentId: string): Promise<boolean>;
}

export class HttpSubscriptionClient implements SubscriptionPort {
  constructor(private readonly baseUrl: string) {}

  async get(id: string): Promise<SubscriptionInfo | null> {
    const { status, body } = await internalFetch<SubscriptionInfo>(`${this.baseUrl}/internal/subscriptions/${encodeURIComponent(id)}`);
    if (status === 404) return null;
    if (status !== 200) throw new Error(`subscription-service responded ${status}`);
    return body;
  }

  async activate(id: string, paymentId: string): Promise<boolean> {
    const { status } = await internalFetch(`${this.baseUrl}/internal/subscriptions/${encodeURIComponent(id)}/activate`, {
      method: 'POST',
      body: JSON.stringify({ paymentId }),
    });
    return status === 200;
  }
}

/** Проверка номера карты по алгоритму Луна. */
export function luhnValid(number: string): boolean {
  if (!/^\d{16}$/.test(number)) return false;
  let sum = 0;
  for (let i = 0; i < 16; i++) {
    let digit = Number(number[15 - i]);
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

/**
 * Имитация платежного шлюза: карты, оканчивающиеся на 0002,
 * банк отклоняет (так в прототипе проверяется ветка отказа).
 */
export interface PaymentGateway {
  charge(cardNumber: string, amount: number): Promise<{ ok: boolean; reason?: string }>;
}

export const fakeGateway: PaymentGateway = {
  async charge(cardNumber) {
    if (cardNumber.endsWith('0002')) return { ok: false, reason: 'Банк отклонил операцию' };
    return { ok: true };
  },
};

export class PaymentModel {
  constructor(
    private readonly repo: Repository<Payment>,
    private readonly subscriptions: SubscriptionPort,
    private readonly gateway: PaymentGateway = fakeGateway,
  ) {}

  /**
   * Сага оплаты:
   * 1) списание средств; 2) активация подписки;
   * 3) при сбое активации выполняется компенсация (возврат средств).
   */
  async pay(user: AuthUser, subscriptionId: string, rawCard: string): Promise<Payment> {
    const cardNumber = rawCard.replace(/\s+/g, '');
    if (!luhnValid(cardNumber)) throw badInput('Некорректный номер карты');

    const sub = await this.subscriptions.get(subscriptionId);
    if (!sub || sub.userId !== user.id) throw notFound('Подписка не найдена');
    if (sub.status !== 'PENDING_PAYMENT') throw badInput('Подписка не ожидает оплаты');

    const charge = await this.gateway.charge(cardNumber, sub.totalPrice);
    const payment = await this.repo.insert({
      subscriptionId,
      userId: user.id,
      amount: sub.totalPrice,
      status: charge.ok ? 'SUCCEEDED' : 'FAILED',
      cardLast4: cardNumber.slice(-4),
      failureReason: charge.ok ? null : (charge.reason ?? 'Отказ'),
      createdAt: new Date().toISOString(),
    });
    if (!charge.ok) return payment;

    const activated = await this.subscriptions.activate(subscriptionId, payment.id).catch(() => false);
    if (activated) return payment;

    log('billing-service', 'warn', 'activation failed, refunding', { paymentId: payment.id });
    return (await this.repo.update(payment.id, {
      status: 'REFUNDED',
      failureReason: 'Подписку не удалось активировать, средства возвращены',
    })) as Payment;
  }

  async byUser(userId: string): Promise<Payment[]> {
    return (await this.repo.findMany({ userId })).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async bySubscription(subscriptionId: string): Promise<Payment[]> {
    return this.repo.findMany({ subscriptionId });
  }
}
