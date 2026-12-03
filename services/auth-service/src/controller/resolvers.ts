import { signToken, type RequestContext } from '@newzello/shared';
import type { PublicUser, UserModel } from '../model/user-model.js';

/** Контроллер: принимает запрос GraphQL, вызывает модель, отдает результат представлению. */
export function createResolvers(model: UserModel) {
  const payload = (user: PublicUser) => ({
    token: signToken({ id: user.id, email: user.email, role: user.role }),
    user,
  });

  return {
    Query: {
      me: (_: unknown, __: unknown, ctx: RequestContext) => (ctx.user ? model.findById(ctx.user.id) : null),
    },
    Mutation: {
      register: async (_: unknown, args: { email: string; password: string; name: string }) =>
        payload(await model.register(args.email, args.password, args.name)),
      login: async (_: unknown, args: { email: string; password: string }) =>
        payload(await model.authenticate(args.email, args.password)),
    },
    User: {
      __resolveReference: (ref: { id: string }) => model.findById(ref.id),
    },
  };
}
