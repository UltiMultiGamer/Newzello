// Сквозной сценарий через API Gateway. Запуск: npm run e2e (стек должен работать).
import assert from 'node:assert/strict';

const GATEWAY = process.env.GATEWAY_URL ?? 'http://localhost:4000/graphql';

async function gql(query, variables = {}, token, extraHeaders = {}) {
  const res = await fetch(GATEWAY, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...extraHeaders },
    body: JSON.stringify({ query, variables }),
  });
  return res.json();
}

async function waitForGateway() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await gql('{ __typename }');
      if (r.data) return;
    } catch {
      /* шлюз еще не поднялся */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('gateway is not available');
}

const step = (name) => console.log(`ok  ${name}`);
const inDays = (n) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

await waitForGateway();

const email = `reader${Date.now()}@example.ru`;
const reg = await gql(
  `mutation($e: String!) { register(email: $e, password: "secret1", name: "Читатель") { token user { id role } } }`,
  { e: email },
);
assert.equal(reg.data.register.user.role, 'READER');
const token = reg.data.register.token;
step('регистрация читателя (auth-service)');

const dup = await gql(`mutation($e: String!) { register(email: $e, password: "secret1", name: "Дубль") { token } }`, { e: email });
assert.equal(dup.errors[0].extensions.code, 'BAD_USER_INPUT');
step('повторная регистрация отклонена');

const catalog = await gql(`{ publications(filter: { type: MAGAZINE }) { id title periodicity pricePerMonth } categories }`);
assert.ok(catalog.data.publications.length >= 3);
const magazine = catalog.data.publications.find((p) => p.periodicity === 'MONTHLY');
step(`каталог: ${catalog.data.publications.length} журналов, ${catalog.data.categories.length} рубрик (catalog-service)`);

const quote = await gql(
  `query($id: ID!) { quote(publicationId: $id, months: 12, deliveryType: COURIER) { basePrice discountPercent total } }`,
  { id: magazine.id },
);
assert.equal(quote.data.quote.total, Math.round(magazine.pricePerMonth * 12 * 1.25 * 0.9 * 100) / 100);
step(`расчет стоимости: ${quote.data.quote.total} руб. (subscription-service -> catalog-service)`);

const anon = await gql(`{ mySubscriptions { id } }`);
assert.equal(anon.errors[0].extensions.code, 'UNAUTHENTICATED');
step('запрос без токена отклонен');

const spoof = await gql(`{ mySubscriptions { id } }`, {}, undefined, { 'x-user-id': 'hacker', 'x-user-role': 'ADMIN' });
assert.equal(spoof.errors[0].extensions.code, 'UNAUTHENTICATED');
step('подмена заголовков x-user-* не проходит через шлюз');

const created = await gql(
  `mutation($input: SubscriptionInput!) { createSubscription(input: $input) { id status totalPrice endDate } }`,
  {
    input: {
      publicationId: magazine.id,
      months: 3,
      startDate: inDays(2),
      deliveryType: 'POST',
      deliveryAddress: '119454, г. Москва, пр-т Вернадского, д. 78',
    },
  },
  token,
);
const sub = created.data.createSubscription;
assert.equal(sub.status, 'PENDING_PAYMENT');
step(`подписка оформлена, сумма ${sub.totalPrice} руб., статус PENDING_PAYMENT`);

const declined = await gql(
  `mutation($id: ID!) { paySubscription(subscriptionId: $id, cardNumber: "4000 0000 0000 0002") { status failureReason } }`,
  { id: sub.id },
  token,
);
assert.equal(declined.data.paySubscription.status, 'FAILED');
step('отказ банка: платеж FAILED, подписка ждет оплаты (billing-service)');

const paid = await gql(
  `mutation($id: ID!) { paySubscription(subscriptionId: $id, cardNumber: "4111 1111 1111 1111") { status amount } }`,
  { id: sub.id },
  token,
);
assert.equal(paid.data.paySubscription.status, 'SUCCEEDED');
step('успешная оплата (billing-service -> subscription-service)');

const mine = await gql(
  `{ mySubscriptions { id status publication { title publisher } issues { number date } payments { status amount } } }`,
  {},
  token,
);
const mineSub = mine.data.mySubscriptions[0];
assert.equal(mineSub.status, 'ACTIVE');
assert.equal(mineSub.publication.title, magazine.title);
assert.equal(mineSub.issues.length, 3);
assert.deepEqual(mineSub.payments.map((p) => p.status).sort(), ['FAILED', 'SUCCEEDED']);
step('федеративный запрос: подписка + издание из каталога + платежи из billing');

const forbidden = await gql(`{ allSubscriptions { id } }`, {}, token);
assert.equal(forbidden.errors[0].extensions.code, 'FORBIDDEN');
step('читатель не видит административные данные');

const admin = await gql(`mutation { login(email: "admin@newzello.local", password: "admin123") { token } }`);
const adminToken = admin.data.login.token;
const newPub = await gql(
  `mutation($input: PublicationInput!) { createPublication(input: $input) { id title active } }`,
  {
    input: {
      title: 'Архитектура программных систем',
      type: 'MAGAZINE',
      issn: '2311-0004',
      publisher: 'ИД «Инженер»',
      category: 'Наука и техника',
      periodicity: 'MONTHLY',
      pricePerMonth: 450,
      description: 'Журнал для разработчиков и архитекторов.',
    },
  },
  adminToken,
);
assert.equal(newPub.data.createPublication.active, true);
const all = await gql(`{ allSubscriptions { id status } }`, {}, adminToken);
assert.ok(all.data.allSubscriptions.some((s) => s.id === sub.id));
step('администратор добавил издание и видит все подписки');

console.log('\nВсе проверки пройдены');
