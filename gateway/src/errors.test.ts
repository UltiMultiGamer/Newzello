import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maskInternalErrors } from './errors.js';

test('ошибки предметной области передаются клиенту без изменений', () => {
  const result = maskInternalErrors({ message: 'Подписка не найдена', extensions: { code: 'NOT_FOUND' } });
  assert.equal(result.message, 'Подписка не найдена');
  assert.equal(result.extensions?.code, 'NOT_FOUND');
});

test('внутренний сбой не раскрывает адреса сервисов', () => {
  const result = maskInternalErrors({ message: 'request to http://billing-service:4000/graphql failed, reason: ECONNREFUSED' });
  assert.equal(result.extensions?.code, 'SERVICE_UNAVAILABLE');
  assert.ok(!result.message.includes('http://'));
});
