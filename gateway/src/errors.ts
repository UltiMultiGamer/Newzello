import type { GraphQLFormattedError } from 'graphql';
import { log } from '@newzello/shared';

const SERVICE = 'gateway';

/** Коды ошибок, которые клиент получает как есть. Остальные ошибки скрываются. */
const PUBLIC_CODES = new Set([
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'BAD_USER_INPUT',
  'NOT_FOUND',
  'GRAPHQL_PARSE_FAILED',
  'GRAPHQL_VALIDATION_FAILED',
]);

/**
 * Внутренние сбои (недоступный сервис, ошибка сети) не должны раскрывать
 * клиенту адреса и устройство системы: шлюз пишет подробности в журнал,
 * а клиенту отдает нейтральное сообщение.
 */
export function maskInternalErrors(formatted: GraphQLFormattedError): GraphQLFormattedError {
  const code = String(formatted.extensions?.code ?? '');
  if (PUBLIC_CODES.has(code)) return { message: formatted.message, path: formatted.path, extensions: { code } };
  log(SERVICE, 'error', 'internal error masked', { message: formatted.message, path: formatted.path, code });
  return {
    message: 'Сервис временно недоступен, повторите попытку позже',
    path: formatted.path,
    extensions: { code: 'SERVICE_UNAVAILABLE' },
  };
}
