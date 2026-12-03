import { createStorage, internalOnly, log, startSubgraph } from '@newzello/shared';
import { PublicationModel, type Publication } from './model/publication-model.js';
import { typeDefs } from './view/schema.js';
import { createResolvers } from './controller/resolvers.js';

const SERVICE = 'catalog-service';

async function main() {
  const storage = await createStorage('newzello_catalog');
  const model = new PublicationModel(storage.repository<Publication>('publications'));
  await model.seed();

  await startSubgraph({
    name: SERVICE,
    port: Number(process.env.PORT ?? 4002),
    typeDefs,
    resolvers: createResolvers(model),
    configure(app) {
      // Внутренний контракт для subscription-service: цена и периодичность издания
      app.get('/internal/publications/:id', internalOnly, async (req, res) => {
        const publication = await model.get(req.params.id);
        if (!publication) {
          res.status(404).json({ error: 'not_found' });
          return;
        }
        res.json(publication);
      });
    },
  });
  log(SERVICE, 'info', 'ready', { storage: storage.kind });
}

main().catch((error) => {
  log(SERVICE, 'error', 'startup failed', { error: String(error) });
  process.exit(1);
});
