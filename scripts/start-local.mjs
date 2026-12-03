// Локальный запуск всех сервисов без Docker и MongoDB (STORAGE=memory).
// Перед запуском: npm install && npm run build
import { spawn } from 'node:child_process';

const common = { ...process.env, STORAGE: process.env.STORAGE ?? 'memory' };
const processes = [
  { name: 'auth', cwd: 'services/auth-service', env: { PORT: '4001' } },
  { name: 'catalog', cwd: 'services/catalog-service', env: { PORT: '4002' } },
  { name: 'subscription', cwd: 'services/subscription-service', env: { PORT: '4003', CATALOG_URL: 'http://localhost:4002' } },
  { name: 'billing', cwd: 'services/billing-service', env: { PORT: '4004', SUBSCRIPTION_URL: 'http://localhost:4003' } },
  { name: 'gateway', cwd: 'gateway', env: { PORT: '4000' } },
];

const children = processes.map(({ name, cwd, env }) => {
  const child = spawn('node', ['dist/index.js'], { cwd, env: { ...common, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  const prefix = (chunk) =>
    chunk
      .toString()
      .split('\n')
      .filter(Boolean)
      .forEach((line) => console.log(`[${name}] ${line}`));
  child.stdout.on('data', prefix);
  child.stderr.on('data', prefix);
  return child;
});

if (process.argv.includes('--with-client')) {
  const client = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1'], { cwd: 'client', stdio: 'inherit' });
  children.push(client);
}

const stop = () => {
  children.forEach((c) => c.kill());
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
