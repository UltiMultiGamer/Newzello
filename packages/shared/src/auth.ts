import jwt from 'jsonwebtoken';
import { GraphQLError } from 'graphql';
import type { IncomingHttpHeaders } from 'node:http';

export type Role = 'READER' | 'ADMIN';

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}

export interface RequestContext {
  user: AuthUser | null;
}

const secret = () => process.env.JWT_SECRET ?? 'dev-secret-change-me';

export function signToken(user: AuthUser): string {
  return jwt.sign({ sub: user.id, email: user.email, role: user.role }, secret(), {
    expiresIn: '12h',
    issuer: 'newzello-auth',
  });
}

/** Проверка токена выполняется только в API Gateway. */
export function verifyToken(header: string | undefined): AuthUser | null {
  if (!header?.startsWith('Bearer ')) return null;
  try {
    const payload = jwt.verify(header.slice(7), secret(), { issuer: 'newzello-auth' }) as jwt.JwtPayload;
    return { id: String(payload.sub), email: String(payload.email), role: payload.role as Role };
  } catch {
    return null;
  }
}

/**
 * Внутренние сервисы доверяют заголовкам, которые выставил шлюз.
 * Снаружи кластера сервисы недоступны (ClusterIP + NetworkPolicy).
 */
export function userFromHeaders(headers: IncomingHttpHeaders): AuthUser | null {
  const id = headers['x-user-id'];
  const email = headers['x-user-email'];
  const role = headers['x-user-role'];
  if (typeof id !== 'string' || typeof role !== 'string') return null;
  return { id, email: typeof email === 'string' ? email : '', role: role as Role };
}

export function requireUser(ctx: RequestContext): AuthUser {
  if (!ctx.user) {
    throw new GraphQLError('Требуется вход в систему', { extensions: { code: 'UNAUTHENTICATED' } });
  }
  return ctx.user;
}

export function requireRole(ctx: RequestContext, role: Role): AuthUser {
  const user = requireUser(ctx);
  if (user.role !== role) {
    throw new GraphQLError('Недостаточно прав', { extensions: { code: 'FORBIDDEN' } });
  }
  return user;
}

export function badInput(message: string): GraphQLError {
  return new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT' } });
}

export function notFound(message: string): GraphQLError {
  return new GraphQLError(message, { extensions: { code: 'NOT_FOUND' } });
}
