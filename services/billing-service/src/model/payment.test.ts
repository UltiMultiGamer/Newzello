import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryRepository, type AuthUser } from '@newzello/shared';
import { luhnValid, PaymentModel, type Payment, type SubscriptionPort } from './payment-model.js';

const user: AuthUser = { id: 'u1', email: 'u1@test.ru', role: 'READER' };

function fakeSubscriptions(activateResult: boolean): SubscriptionPort & { status: string } {
  return {
    status: 'PENDING_PAYMENT',
    async get(id) {
      return id === 's1' ? { id, userId: 'u1', status: this.status, totalPrice: 1200 } : null;
    },
    async activate() {
      if (activateResult) this.status = 'ACTIVE';
      return activateResult;
    },
  };
}

test('алгоритм Луна', () => {
  assert.ok(luhnValid('4111111111111111'));
  assert.ok(!luhnValid('4111111111111112'));
  assert.ok(!luhnValid('411111111111'));
});

test('успешная оплата активирует подписку', async () => {
  const subs = fakeSubscriptions(true);
  const model = new PaymentModel(new MemoryRepository<Payment>(), subs);
  const payment = await model.pay(user, 's1', '4111 1111 1111 1111');
  assert.equal(payment.status, 'SUCCEEDED');
  assert.equal(payment.amount, 1200);
  assert.equal(subs.status, 'ACTIVE');
  await assert.rejects(model.pay(user, 's1', '4111111111111111'), /не ожидает оплаты/);
});

test('отказ банка не меняет статус подписки', async () => {
  const subs = fakeSubscriptions(true);
  const model = new PaymentModel(new MemoryRepository<Payment>(), subs);
  const payment = await model.pay(user, 's1', '4000000000000002');
  assert.equal(payment.status, 'FAILED');
  assert.equal(subs.status, 'PENDING_PAYMENT');
});

test('сбой активации приводит к компенсации (возврату)', async () => {
  const model = new PaymentModel(new MemoryRepository<Payment>(), fakeSubscriptions(false));
  const payment = await model.pay(user, 's1', '4111111111111111');
  assert.equal(payment.status, 'REFUNDED');
});

test('чужую подписку оплатить нельзя', async () => {
  const model = new PaymentModel(new MemoryRepository<Payment>(), fakeSubscriptions(true));
  await assert.rejects(model.pay({ ...user, id: 'u2' }, 's1', '4111111111111111'), /не найдена/);
});
