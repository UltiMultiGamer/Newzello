import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryRepository, type AuthUser } from '@newzello/shared';
import { quote } from './pricing.js';
import { buildSchedule } from './schedule.js';
import { SubscriptionCommands } from './commands.js';
import { SubscriptionQueries } from './queries.js';
import type { PublicationSnapshot, Subscription } from './types.js';

const reader: AuthUser = { id: 'u1', email: 'reader@test.ru', role: 'READER' };
const magazine: PublicationSnapshot = { id: 'p1', title: 'Тестовый журнал', periodicity: 'MONTHLY', pricePerMonth: 400, active: true };
const catalog = { getPublication: async (id: string) => (id === magazine.id ? magazine : null) };

test('стоимость учитывает доставку и скидку за срок', () => {
  assert.deepEqual(quote(400, 12, 'COURIER'), { basePrice: 4800, deliveryFactor: 1.25, discountPercent: 10, total: 5400 });
  assert.equal(quote(400, 3, 'DIGITAL').total, 960);
  assert.equal(quote(400, 6, 'POST').total, 2280);
});

test('ежедневная газета не выходит по воскресеньям', () => {
  const issues = buildSchedule('DAILY', '2026-12-01', '2026-12-08');
  assert.equal(issues.length, 6);
  assert.ok(!issues.some((i) => i.date === '2026-12-06'));
});

test('ежемесячный журнал на 12 месяцев дает 12 номеров, ежеквартальный 4', () => {
  assert.equal(buildSchedule('MONTHLY', '2027-01-31', '2028-01-31').length, 12);
  assert.equal(buildSchedule('QUARTERLY', '2027-01-01', '2028-01-01').length, 4);
});

test('оформление, активация и пересчет статуса', async () => {
  const repo = new MemoryRepository<Subscription>();
  let today = '2026-12-01';
  const commands = new SubscriptionCommands(repo, catalog, () => today);
  const queries = new SubscriptionQueries(repo, () => today);

  const sub = await commands.create(reader, {
    publicationId: 'p1',
    months: 3,
    startDate: '2026-12-10',
    deliveryType: 'POST',
    deliveryAddress: 'г. Москва, пр-т Вернадского, д. 78',
  });
  assert.equal(sub.status, 'PENDING_PAYMENT');
  assert.equal(sub.endDate, '2027-03-10');
  assert.equal(sub.totalPrice, 1200);

  await assert.rejects(
    commands.create(reader, { publicationId: 'p1', months: 1, startDate: '2027-01-10', deliveryType: 'DIGITAL' }),
    /пересекается/,
  );

  const active = await commands.activate(sub.id, 'pay-1');
  assert.equal(active.status, 'ACTIVE');
  await assert.rejects(commands.activate(sub.id, 'pay-2'), /не ожидает оплаты/);

  today = '2027-03-10';
  assert.equal((await queries.byId(sub.id))?.status, 'EXPIRED');
});

test('проверка входных данных', async () => {
  const commands = new SubscriptionCommands(new MemoryRepository<Subscription>(), catalog, () => '2026-12-01');
  const base = { publicationId: 'p1', months: 1, startDate: '2026-12-05', deliveryType: 'POST' as const, deliveryAddress: 'ул. Ленина, 1, кв. 2' };
  await assert.rejects(commands.create(reader, { ...base, months: 2 }), /1, 3, 6 или 12/);
  await assert.rejects(commands.create(reader, { ...base, startDate: '2026-11-30' }), /прошлом/);
  await assert.rejects(commands.create(reader, { ...base, deliveryAddress: '' }), /адрес/);
  await assert.rejects(commands.create(reader, { ...base, publicationId: 'nope' }), /не найдено/);
});
