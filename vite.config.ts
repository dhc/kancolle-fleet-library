import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/kancolle-fleet-library/',
  plugins: [react()],
  test: { include: ['tests/unit/**/*.test.ts'] },
});
