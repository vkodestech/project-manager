// TypeScript 7 (native) tidak didukung typescript-eslint. Muat TypeScript 6
// khusus untuk paket lint (typescript-eslint/eslint-config-next) agar ESLint
// dapat berjalan berdampingan tanpa menurunkan versi `typescript` proyek.
import { createRequire, registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const ts6 = pathToFileURL(require.resolve('typescript6')).href;
const pemakaiTs6 = /node_modules[/\\](@typescript-eslint|typescript-eslint|eslint-config-next|ts-api-utils)[/\\]/;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'typescript' && context.parentURL && pemakaiTs6.test(context.parentURL)) {
      return { url: ts6, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
