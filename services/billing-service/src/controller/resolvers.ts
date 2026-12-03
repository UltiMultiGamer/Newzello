import { requireUser, type RequestContext } from '@newzello/shared';
import type { Payment, PaymentModel } from '../model/payment-model.js';

export function createResolvers(model: PaymentModel) {
  return {
    Query: {
      myPayments: (_: unknown, __: unknown, ctx: RequestContext) => model.byUser(requireUser(ctx).id),
    },
    Mutation: {
      paySubscription: (_: unknown, args: { subscriptionId: string; cardNumber: string }, ctx: RequestContext) =>
        model.pay(requireUser(ctx), args.subscriptionId, args.cardNumber),
    },
    Payment: {
      subscription: (p: Payment) => ({ __typename: 'PressSubscription', id: p.subscriptionId }),
    },
    PressSubscription: {
      __resolveReference: (ref: { id: string }) => ({ id: ref.id }),
      payments: (sub: { id: string }) => model.bySubscription(sub.id),
    },
  };
}
