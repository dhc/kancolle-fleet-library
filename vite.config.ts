import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/kancolle-fleet-library/',
  plugins: [react()],
  build: { rolldownOptions: { output: { codeSplitting: { groups: [
    { name: 'game-master', test: /src[\\/]data[\\/]master\.json/ },
    { name: 'supabase', test: /node_modules[\\/]@supabase/ },
  ] } } } },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
