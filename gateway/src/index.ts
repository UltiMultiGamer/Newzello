import express from 'express';
import cors from 'cors';
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@as-integrations/express4';
import {
  ApolloGateway,
  IntrospectAndCompose,
  RemoteGraphQLDataSource,
  type GraphQLDataSourceProcessOptions,
} from '@apollo/gateway';
import { log, verifyToken, type RequestContext } from '@newzello/shared';
import { TokenBucketLimiter } from './rate-limit.js';
import { maskInternalErrors } from './errors.js';

const SERVICE = 'gateway';

const subgraphs = [
  { name: 'auth', url: `${process.env.AUTH_URL ?? 'http://localhost:4001'}/graphql` },
  { name: 'catalog', url: `${process.env.CATALOG_URL ?? 'http://localhost:4002'}/graphql` },
  { name: 'subscription', url: `${process.env.SUBSCRIPTION_URL ?? 'http://localhost:4003'}/graphql` },
  { name: 'billing', url: `${process.env.BILLING_URL ?? 'http://localhost:4004'}/graphql` },
];

/**
 * Шлюз передает в сервисы только проверенные данные пользователя.
 * Заголовки x-user-* из внешнего запроса не пробрасываются: шлюз
 * формирует запрос к подграфу заново.
 */
class AuthenticatedDataSource extends RemoteGraphQLDataSource<RequestContext> {
  override willSendRequest({ request, context }: GraphQLDataSourceProcessOptions<RequestContext>) {
    if (context.user) {
      request.http?.headers.set('x-user-id', context.user.id);
      request.http?.headers.set('x-user-email', context.user.email);
      request.http?.headers.set('x-user-role', context.user.role);
    }
  }
}

async function startApollo(): Promise<ApolloServer<RequestContext>> {
  // Подграфы могут стартовать позже шлюза, поэтому композиция повторяется
  for (let attempt = 1; ; attempt++) {
    const gateway = new ApolloGateway({
      supergraphSdl: new IntrospectAndCompose({ subgraphs, pollIntervalInMs: 30000 }),
      buildService: ({ url }) => new AuthenticatedDataSource({ url }),
    });
    const server = new ApolloServer<RequestContext>({ gateway, introspection: true, formatError: maskInternalErrors });
    try {
      await server.start();
      return server;
    } catch (error) {
      log(SERVICE, 'warn', 'supergraph composition failed, retrying', { attempt, error: String(error) });
      await new Promise((r) => setTimeout(r, Math.min(1000 * attempt, 5000)));
    }
  }
}

async function main() {
  const app = express();
  app.set('trust proxy', 1);
  app.get('/healthz', (_req, res) => res.json({ service: SERVICE, status: 'ok' }));

  const server = await startApollo();
  const limiter = new TokenBucketLimiter(Number(process.env.RATE_CAPACITY ?? 60), Number(process.env.RATE_REFILL ?? 10));

  app.use(
    '/graphql',
    cors({ origin: process.env.CORS_ORIGIN?.split(',') ?? true }),
    limiter.middleware(),
    express.json({ limit: '128kb' }),
    expressMiddleware(server, {
      context: async ({ req }) => ({ user: verifyToken(req.headers.authorization) }),
    }),
  );

  const port = Number(process.env.PORT ?? 4000);
  app.listen(port, () => log(SERVICE, 'info', `gateway listening on ${port}`, { subgraphs: subgraphs.map((s) => s.name) }));
}

main().catch((error) => {
  log(SERVICE, 'error', 'startup failed', { error: String(error) });
  process.exit(1);
});
