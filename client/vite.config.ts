import { defineConfig } from 'vite';

const gateway = process.env.GATEWAY_URL ?? 'http://localhost:4000';

export default defineConfig({
  server: { port: 5173, proxy: { '/graphql': gateway } },
  preview: { port: 8080, proxy: { '/graphql': gateway } },
});
