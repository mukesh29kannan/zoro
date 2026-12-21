import { register } from 'node:module';

register(
  'data:text/javascript,' +
    encodeURIComponent(`
      import fs from 'node:fs';
      import { fileURLToPath, pathToFileURL } from 'node:url';
      import path from 'node:path';

      export async function resolve(specifier, context, nextResolve) {
        if ((specifier.startsWith('./') || specifier.startsWith('../')) && !path.extname(specifier) && context.parentURL) {
          const base = path.dirname(fileURLToPath(context.parentURL));
          for (const ext of ['.ts', '.tsx', '.mjs', '.js']) {
            const candidate = path.resolve(base, specifier + ext);
            if (fs.existsSync(candidate)) {
              return nextResolve(pathToFileURL(candidate).href, context);
            }
          }
        }
        return nextResolve(specifier, context);
      }
    `)
);
