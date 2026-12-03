// Проверка нефункциональных требований через API Gateway.
// Запуск: node scripts/loadtest.mjs <сценарий>
//   catalog  : чтение каталога с постоянной интенсивностью (НФТ-01)
//   order    : оформление и оплата подписки параллельными клиентами (НФТ-02)
//   ratelimit: всплеск запросов с одного адреса (НФТ-07)
const GATEWAY = process.env.GATEWAY_URL ?? 'http://localhost:4000/graphql';

async function gql(query, variables = {}, token) {
  const started = performance.now();
  const res = await fetch(GATEWAY, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ query, variables }),
  });
  const body = await res.json().catch(() => null);
  return { status: res.status, body, ms: performance.now() - started };
}

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
}

function report(name, latencies, errors, seconds) {
  const fmt = (x) => x.toFixed(1);
  console.log(
    JSON.stringify({
      scenario: name,
      requests: latencies.length,
      errors,
      rps: +(latencies.length / seconds).toFixed(1),
      p50_ms: +fmt(percentile(latencies, 50)),
      p95_ms: +fmt(percentile(latencies, 95)),
      p99_ms: +fmt(percentile(latencies, 99)),
      max_ms: +fmt(Math.max(...latencies)),
    }),
  );
}

const CATALOG = `query { publications(filter: { search: "" }) { id title type periodicity pricePerMonth issuesPerMonth } categories }`;

async function catalog() {
  const rate = Number(process.env.RATE ?? 100);
  const seconds = Number(process.env.SECONDS ?? 30);
  const latencies = [];
  let errors = 0;
  const pending = [];
  const start = performance.now();
  for (let i = 0; i < rate * seconds; i++) {
    const due = start + (i * 1000) / rate;
    const wait = due - performance.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    pending.push(
      gql(CATALOG).then((r) => {
        if (r.status !== 200 || r.body?.errors) errors++;
        latencies.push(r.ms);
      }),
    );
  }
  await Promise.all(pending);
  report(`catalog ${rate} rps`, latencies, errors, (performance.now() - start) / 1000);
}

async function order() {
  const clients = Number(process.env.CLIENTS ?? 20);
  const rounds = Number(process.env.ROUNDS ?? 5);
  const pubs = (await gql(CATALOG)).body.data.publications;
  const start = new Date();
  start.setUTCDate(start.getUTCDate() + 1);
  const latencies = [];
  let errors = 0;
  const t0 = performance.now();
  await Promise.all(
    Array.from({ length: clients }, async (_, c) => {
      const reg = await gql(
        `mutation($e: String!) { register(email: $e, password: "secret1", name: "Нагрузка") { token } }`,
        { e: `load${Date.now()}_${c}@example.ru` },
      );
      const token = reg.body.data.register.token;
      for (let r = 0; r < rounds; r++) {
        const pub = pubs[(c + r) % pubs.length];
        const created = await gql(
          `mutation($input: SubscriptionInput!) { createSubscription(input: $input) { id } }`,
          {
            input: {
              publicationId: pub.id,
              months: 1,
              startDate: start.toISOString().slice(0, 10),
              deliveryType: 'DIGITAL',
            },
          },
          token,
        );
        if (created.body?.errors) {
          errors++;
          continue;
        }
        latencies.push(created.ms);
        const paid = await gql(
          `mutation($id: ID!) { paySubscription(subscriptionId: $id, cardNumber: "4111111111111111") { status } }`,
          { id: created.body.data.createSubscription.id },
          token,
        );
        if (paid.body?.data?.paySubscription?.status !== 'SUCCEEDED') errors++;
        latencies.push(paid.ms);
      }
    }),
  );
  report(`order+pay, ${clients} clients`, latencies, errors, (performance.now() - t0) / 1000);
}

async function ratelimit() {
  const burst = Number(process.env.BURST ?? 100);
  const results = await Promise.all(Array.from({ length: burst }, () => gql('{ __typename }')));
  const limited = results.filter((r) => r.status === 429).length;
  console.log(JSON.stringify({ scenario: 'ratelimit burst', sent: burst, ok: burst - limited, rejected_429: limited }));
}

const scenarios = { catalog, order, ratelimit };
const name = process.argv[2];
if (!scenarios[name]) {
  console.error(`Укажите сценарий: ${Object.keys(scenarios).join(', ')}`);
  process.exit(1);
}
await scenarios[name]();
