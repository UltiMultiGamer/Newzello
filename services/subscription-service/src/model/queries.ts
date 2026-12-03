import type { Repository } from '@newzello/shared';
import { formatDate } from './schedule.js';
import type { Subscription, SubscriptionStatus } from './types.js';

/**
 * Сторона запросов (CQRS): только чтение. Статус EXPIRED вычисляется
 * при чтении, поэтому фоновое задание для смены статуса не нужно.
 */
export class SubscriptionQueries {
  constructor(
    private readonly repo: Repository<Subscription>,
    private readonly today: () => string = () => formatDate(new Date()),
  ) {}

  private withActualStatus(sub: Subscription): Subscription {
    if (sub.status === 'ACTIVE' && sub.endDate <= this.today()) return { ...sub, status: 'EXPIRED' };
    return sub;
  }

  private sort(items: Subscription[]): Subscription[] {
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async byUser(userId: string): Promise<Subscription[]> {
    return this.sort((await this.repo.findMany({ userId })).map((s) => this.withActualStatus(s)));
  }

  async byId(id: string): Promise<Subscription | null> {
    const sub = await this.repo.findById(id);
    return sub ? this.withActualStatus(sub) : null;
  }

  async all(status?: SubscriptionStatus): Promise<Subscription[]> {
    const items = (await this.repo.findMany()).map((s) => this.withActualStatus(s));
    return this.sort(status ? items.filter((s) => s.status === status) : items);
  }
}
