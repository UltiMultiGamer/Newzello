import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryRepository, verifyToken, signToken } from '@newzello/shared';
import { UserModel, type User } from './user-model.js';

test('регистрация, вход и проверка токена', async () => {
  const model = new UserModel(new MemoryRepository<User>());
  const user = await model.register('Reader@Example.ru', 'secret1', 'Читатель');
  assert.equal(user.email, 'reader@example.ru');
  assert.equal(user.role, 'READER');
  assert.ok(!('passwordHash' in user));

  const logged = await model.authenticate('reader@example.ru', 'secret1');
  assert.equal(logged.id, user.id);
  await assert.rejects(model.authenticate('reader@example.ru', 'wrong'), /Неверная почта или пароль/);

  const token = signToken({ id: user.id, email: user.email, role: user.role });
  assert.deepEqual(verifyToken(`Bearer ${token}`), { id: user.id, email: user.email, role: 'READER' });
  assert.equal(verifyToken(`Bearer ${token}x`), null);
});

test('валидация и уникальность почты', async () => {
  const model = new UserModel(new MemoryRepository<User>());
  await assert.rejects(model.register('bad-email', 'secret1', 'Имя'), /почты/);
  await assert.rejects(model.register('a@b.ru', '123', 'Имя'), /не менее 6/);
  await model.register('a@b.ru', 'secret1', 'Имя');
  await assert.rejects(model.register('A@B.ru', 'secret1', 'Имя'), /уже зарегистрирован/);
});
