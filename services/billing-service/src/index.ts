import { createStorage, log, startSubgraph } from '@newzello/shared';
import { HttpSubscriptionClient, PaymentModel, type Payment } from './model/payment-model.js';
import { typeDefs } from './view/schema.js';
import { createResolvers } from './controller/resolvers.js';

const SERVICE = 'billing-service';

async function main() {
  const storage = await createStorage('newzello_billing');
  const model = new PaymentModel(
    storage.repository<Payment>('payments'),
    new HttpSubscriptionClient(process.env.SUBSCRIPTION_URL ?? 'http://localhost:4003'),
  );

  await startSubgraph({
    name: SERVICE,
    port: Number(process.env.PORT ?? 4004),
    typeDefs,
    resolvers: createResolvers(model),
  });
  log(SERVICE, 'info', 'ready', { storage: storage.kind });
}

main().catch((error) => {
  log(SERVICE, 'error', 'startup failed', { error: String(error) });
  process.exit(1);
});
