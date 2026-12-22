import { defineConfig } from 'vitest/config';
import path from 'node:path';
export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  // the calculator tests take seconds and share the machine with the browser test: 5 s (the default) is too close
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30_000 },
});
