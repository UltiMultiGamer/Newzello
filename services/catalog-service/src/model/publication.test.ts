import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryRepository } from '@newzello/shared';
import { PublicationModel, type Publication } from './publication-model.js';

test('наполнение каталога, поиск и фильтры', async () => {
  const model = new PublicationModel(new MemoryRepository<Publication>());
  await model.seed();
  await model.seed();
  const all = await model.list();
  assert.equal(all.length, 8);
  assert.equal((await model.list({ type: 'NEWSPAPER' })).length, 3);
  assert.equal((await model.list({ search: 'агроном' }))[0].title, 'Сад и огород');
  assert.ok((await model.categories()).includes('Наука и техника'));
});

test('архивное издание скрыто из каталога', async () => {
  const model = new PublicationModel(new MemoryRepository<Publication>());
  await model.seed();
  const [first] = await model.list();
  await model.setActive(first.id, false);
  assert.equal((await model.list()).length, 7);
  assert.equal((await model.list({ includeInactive: true })).length, 8);
});

test('правила предметной области при создании издания', async () => {
  const model = new PublicationModel(new MemoryRepository<Publication>());
  const base = {
    title: 'Новый журнал',
    type: 'MAGAZINE' as const,
    publisher: 'Издатель',
    category: 'Разное',
    periodicity: 'MONTHLY' as const,
    pricePerMonth: 100,
  };
  await assert.rejects(model.create({ ...base, pricePerMonth: 0 }), /Цена/);
  await assert.rejects(model.create({ ...base, issn: '12345678' }), /ISSN/);
  await assert.rejects(model.create({ ...base, type: 'NEWSPAPER', periodicity: 'QUARTERLY' }), /квартал/);
  const created = await model.create({ ...base, issn: '1234-567X' });
  assert.equal(created.active, true);
});
