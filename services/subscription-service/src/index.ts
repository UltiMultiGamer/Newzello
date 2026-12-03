import { GraphQLError } from 'graphql';
import { createStorage, internalOnly, log, startSubgraph } from '@newzello/shared';
import { HttpCatalogClient } from './model/catalog-client.js';
import { SubscriptionCommands } from './model/commands.js';
import { SubscriptionQueries } from './model/queries.js';
import type { Subscription } from './model/types.js';
import { typeDefs } from './view/schema.js';
import { createResolvers } from './controller/resolvers.js';

const SERVICE = 'subscription-service';

async function main() {
  const storage = await createStorage('newzello_subscriptions');
  const repo = storage.repository<Subscription>('subscriptions');
  const catalog = new HttpCatalogClient(process.env.CATALOG_URL ?? 'http://localhost:4002');
  const commands = new SubscriptionCommands(repo, catalog);
  const queries = new SubscriptionQueries(repo);

  await startSubgraph({
    name: SERVICE,
    port: Number(process.env.PORT ?? 4003),
    typeDefs,
    resolvers: createResolvers(commands, queries, catalog),
    configure(app) {
      app.get('/internal/subscriptions/:id', internalOnly, async (req, res) => {
        const sub = await queries.byId(req.params.id);
        if (!sub) {
          res.status(404).json({ error: 'not_found' });
          return;
        }
        res.json(sub);
      });

      app.post('/internal/subscriptions/:id/activate', internalOnly, async (req, res) => {
        try {
          const sub = await commands.activate(req.params.id, String(req.body?.paymentId ?? ''));
          log(SERVICE, 'info', 'subscription activated', { id: sub.id, paymentId: sub.paymentId });
          res.json(sub);
        } catch (error) {
          const code = error instanceof GraphQLError ? error.extensions.code : 'INTERNAL';
          res.status(code === 'NOT_FOUND' ? 404 : 409).json({ error: String((error as Error).message) });
        }
      });
    },
  });
  log(SERVICE, 'info', 'ready', { storage: storage.kind });
}

main().catch((error) => {
  log(SERVICE, 'error', 'startup failed', { error: String(error) });
  process.exit(1);
});
