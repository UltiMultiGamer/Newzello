import { requireRole, type RequestContext } from '@newzello/shared';
import {
  ISSUES_PER_MONTH,
  type Publication,
  type PublicationFilter,
  type PublicationInput,
  type PublicationModel,
} from '../model/publication-model.js';

export function createResolvers(model: PublicationModel) {
  return {
    Query: {
      publications: (_: unknown, args: { filter?: PublicationFilter }, ctx: RequestContext) => {
        const filter = { ...args.filter };
        // Архивные издания видит только администратор
        if (filter.includeInactive && ctx.user?.role !== 'ADMIN') filter.includeInactive = false;
        return model.list(filter);
      },
      publication: (_: unknown, args: { id: string }) => model.get(args.id),
      categories: () => model.categories(),
    },
    Mutation: {
      createPublication: (_: unknown, args: { input: PublicationInput }, ctx: RequestContext) => {
        requireRole(ctx, 'ADMIN');
        return model.create(args.input);
      },
      updatePublication: (_: unknown, args: { id: string; input: PublicationInput }, ctx: RequestContext) => {
        requireRole(ctx, 'ADMIN');
        return model.update(args.id, args.input);
      },
      setPublicationActive: (_: unknown, args: { id: string; active: boolean }, ctx: RequestContext) => {
        requireRole(ctx, 'ADMIN');
        return model.setActive(args.id, args.active);
      },
    },
    Publication: {
      __resolveReference: (ref: { id: string }) => model.get(ref.id),
      issuesPerMonth: (p: Publication) => ISSUES_PER_MONTH[p.periodicity],
    },
  };
}
