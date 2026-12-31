import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Pola sinkronisasi state dari props/pathname/localStorage yang memang dipakai
      // di template ini; aturan React Compiler ini menandai pola tersebut sebagai galat.
      'react-hooks/set-state-in-effect': 'off',
      // Iterasi offset di dalam map SVG pada charts.tsx adalah false positive.
      'react-hooks/immutability': 'off',
    },
  },
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'node_modules/**',
    'next-env.d.ts',
    'playwright-report/**',
    'test-results/**',
    'verifikasi/**',
  ]),
]);
