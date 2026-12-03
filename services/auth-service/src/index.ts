import { createStorage, startSubgraph, log } from '@newzello/shared';
import { UserModel, type User } from './model/user-model.js';
import { typeDefs } from './view/schema.js';
import { createResolvers } from './controller/resolvers.js';

const SERVICE = 'auth-service';

async function main() {
  const storage = await createStorage('newzello_auth');
  const users = storage.repository<User>('users');
  const model = new UserModel(users);
  await model.seedAdmin();

  await startSubgraph({
    name: SERVICE,
    port: Number(process.env.PORT ?? 4001),
    typeDefs,
    resolvers: createResolvers(model),
  });
  log(SERVICE, 'info', 'ready', { storage: storage.kind });
}

main().catch((error) => {
  log(SERVICE, 'error', 'startup failed', { error: String(error) });
  process.exit(1);
});
