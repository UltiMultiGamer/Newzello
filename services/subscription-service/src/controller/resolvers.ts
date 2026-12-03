import { badInput, notFound, requireRole, requireUser, type RequestContext } from '@newzello/shared';
import type { CatalogPort } from '../model/catalog-client.js';
import type { CreateSubscriptionCommand, SubscriptionCommands } from '../model/commands.js';
import { ALLOWED_MONTHS, quote } from '../model/pricing.js';
import type { SubscriptionQueries } from '../model/queries.js';
import { buildSchedule } from '../model/schedule.js';
import type { DeliveryType, Subscription, SubscriptionStatus } from '../model/types.js';

export function createResolvers(commands: SubscriptionCommands, queries: SubscriptionQueries, catalog: CatalogPort) {
  return {
    Query: {
      mySubscriptions: (_: unknown, __: unknown, ctx: RequestContext) => queries.byUser(requireUser(ctx).id),
      subscription: async (_: unknown, args: { id: string }, ctx: RequestContext) => {
        const user = requireUser(ctx);
        const sub = await queries.byId(args.id);
        if (!sub || (sub.userId !== user.id && user.role !== 'ADMIN')) return null;
        return sub;
      },
      allSubscriptions: (_: unknown, args: { status?: SubscriptionStatus }, ctx: RequestContext) => {
        requireRole(ctx, 'ADMIN');
        return queries.all(args.status);
      },
      quote: async (_: unknown, args: { publicationId: string; months: number; deliveryType: DeliveryType }) => {
        if (!ALLOWED_MONTHS.includes(args.months as (typeof ALLOWED_MONTHS)[number])) {
          throw badInput('Срок подписки: 1, 3, 6 или 12 месяцев');
        }
        const publication = await catalog.getPublication(args.publicationId);
        if (!publication) throw notFound('Издание не найдено');
        return quote(publication.pricePerMonth, args.months, args.deliveryType);
      },
    },
    Mutation: {
      createSubscription: (_: unknown, args: { input: CreateSubscriptionCommand }, ctx: RequestContext) =>
        commands.create(requireUser(ctx), args.input),
      cancelSubscription: (_: unknown, args: { id: string }, ctx: RequestContext) =>
        commands.cancel(requireUser(ctx), args.id),
    },
    PressSubscription: {
      __resolveReference: (ref: { id: string }) => queries.byId(ref.id),
      publication: (sub: Subscription) => ({ __typename: 'Publication', id: sub.publicationId }),
      issues: (sub: Subscription) => buildSchedule(sub.periodicity, sub.startDate, sub.endDate),
    },
  };
}
