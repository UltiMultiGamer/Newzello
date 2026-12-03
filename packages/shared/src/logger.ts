export type Level = 'info' | 'warn' | 'error';

/** Структурированный журнал в формате JSON (одна запись на строку). */
export function log(service: string, level: Level, message: string, extra: Record<string, unknown> = {}): void {
  const record = { ts: new Date().toISOString(), service, level, message, ...extra };
  const line = JSON.stringify(record);
  if (level === 'error') console.error(line);
  else console.log(line);
}
