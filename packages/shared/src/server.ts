import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@as-integrations/express4';
import { buildSubgraphSchema } from '@apollo/subgraph';
import type { DocumentNode } from 'graphql';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ResolverMap = Record<string, any>;
import { userFromHeaders, type RequestContext } from './auth.js';
import { log } from './logger.js';

export interface SubgraphOptions {
  name: string;
  port: number;
  typeDefs: DocumentNode;
  resolvers: ResolverMap;
  /** Регистрация внутренних REST-маршрутов (/internal/...) */
  configure?: (app: Express) => void;
}

const internalToken = () => process.env.INTERNAL_TOKEN ?? 'dev-internal-token';

/** Промежуточный обработчик: пускает к /internal только соседние сервисы. */
export function internalOnly(req: Request, res: Response, next: NextFunction): void {
  if (req.header('x-internal-token') !== internalToken()) {
    res.status(403).json({ error: 'forbidden' });
    return;
  }
  next();
}

/** Вызов внутреннего REST API другого сервиса. */
export async function internalFetch<T>(url: string, init: RequestInit = {}): Promise<{ status: number; body: T | null }> {
  const response = await fetch(url, {
    ...init,
    headers: {
      'content-type': 'application/json',
      'x-internal-token': internalToken(),
      ...(init.headers ?? {}),
    },
    signal: AbortSignal.timeout(3000),
  });
  const text = await response.text();
  return { status: response.status, body: text ? (JSON.parse(text) as T) : null };
}

export async function startSubgraph(options: SubgraphOptions): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/healthz', (_req, res) => {
    res.json({ service: options.name, status: 'ok' });
  });

  options.configure?.(app);

  const server = new ApolloServer<RequestContext>({
    schema: buildSubgraphSchema([{ typeDefs: options.typeDefs, resolvers: options.resolvers }]),
  });
  await server.start();

  app.use(
    '/graphql',
    expressMiddleware(server, {
      context: async ({ req }) => ({ user: userFromHeaders(req.headers) }),
    }),
  );

  await new Promise<void>((resolve) => app.listen(options.port, resolve));
  log(options.name, 'info', `subgraph started on port ${options.port}`);
}
