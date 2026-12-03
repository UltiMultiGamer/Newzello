import { badInput, notFound, type AuthUser, type Repository } from '@newzello/shared';
import type { CatalogPort } from './catalog-client.js';
import { ALLOWED_MONTHS, quote } from './pricing.js';
import { addMonths, formatDate, parseDate } from './schedule.js';
import type { DeliveryType, Subscription } from './types.js';

export interface CreateSubscriptionCommand {
  publicationId: string;
  months: number;
  startDate: string;
  deliveryType: DeliveryType;
  deliveryAddress?: string | null;
}

/**
 * Сторона команд (CQRS): все операции, которые меняют состояние подписки.
 * Каждая команда проверяет инварианты агрегата «Подписка».
 */
export class SubscriptionCommands {
  constructor(
    private readonly repo: Repository<Subscription>,
    private readonly catalog: CatalogPort,
    private readonly today: () => string = () => formatDate(new Date()),
  ) {}

  async create(user: AuthUser, cmd: CreateSubscriptionCommand): Promise<Subscription> {
    if (!ALLOWED_MONTHS.includes(cmd.months as (typeof ALLOWED_MONTHS)[number])) {
      throw badInput('Срок подписки: 1, 3, 6 или 12 месяцев');
    }
    let start: Date;
    try {
      start = parseDate(cmd.startDate);
    } catch {
      throw badInput('Дата начала указывается в формате ГГГГ-ММ-ДД');
    }
    if (cmd.startDate < this.today()) throw badInput('Дата начала не может быть в прошлом');
    if (cmd.startDate > formatDate(addMonths(parseDate(this.today()), 3))) {
      throw badInput('Оформить подписку можно не позднее чем за 3 месяца до начала');
    }
    const address = cmd.deliveryAddress?.trim() || null;
    if (cmd.deliveryType !== 'DIGITAL' && (!address || address.length < 10)) {
      throw badInput('Для печатной доставки укажите полный адрес');
    }

    const publication = await this.catalog.getPublication(cmd.publicationId);
    if (!publication) throw notFound('Издание не найдено');
    if (!publication.active) throw badInput('Издание снято с подписки');

    const duplicate = (await this.repo.findMany({ userId: user.id, publicationId: publication.id })).find(
      (s) => (s.status === 'ACTIVE' || s.status === 'PENDING_PAYMENT') && s.endDate > cmd.startDate,
    );
    if (duplicate) throw badInput('На это издание уже есть подписка, которая пересекается по датам');

    const now = new Date().toISOString();
    return this.repo.insert({
      userId: user.id,
      publicationId: publication.id,
      publicationTitle: publication.title,
      periodicity: publication.periodicity,
      startDate: cmd.startDate,
      endDate: formatDate(addMonths(start, cmd.months)),
      months: cmd.months,
      deliveryType: cmd.deliveryType,
      deliveryAddress: cmd.deliveryType === 'DIGITAL' ? null : address,
      status: 'PENDING_PAYMENT',
      totalPrice: quote(publication.pricePerMonth, cmd.months, cmd.deliveryType).total,
      paymentId: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  async cancel(user: AuthUser, id: string): Promise<Subscription> {
    const sub = await this.repo.findById(id);
    if (!sub || (sub.userId !== user.id && user.role !== 'ADMIN')) throw notFound('Подписка не найдена');
    if (sub.status === 'CANCELLED') return sub;
    if (sub.status === 'ACTIVE' && sub.startDate <= this.today()) {
      throw badInput('Действующую подписку нельзя отменить после начала доставки');
    }
    return (await this.repo.update(id, { status: 'CANCELLED', updatedAt: new Date().toISOString() })) as Subscription;
  }

  /** Вызывается billing-service после успешной оплаты (шаг саги). */
  async activate(id: string, paymentId: string): Promise<Subscription> {
    const sub = await this.repo.findById(id);
    if (!sub) throw notFound('Подписка не найдена');
    if (sub.status !== 'PENDING_PAYMENT') throw badInput(`Подписка в статусе ${sub.status} не ожидает оплаты`);
    return (await this.repo.update(id, {
      status: 'ACTIVE',
      paymentId,
      updatedAt: new Date().toISOString(),
    })) as Subscription;
  }
}
