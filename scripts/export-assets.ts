import { buildSync } from 'esbuild';
import type { Plugin } from 'vite';

// Compile modules to classic scripts so file:// exports need no module server.
// Embed fonts in their stylesheet so it can also be used as a single data URL.
const entries: Record<string, string[]> = {
  'material.js': ['@material/web/all.js'],
  'icons-css': ['material-icons/iconfont/filled.css'],
  'symbols-css': ['material-symbols/outlined.css'],
  'roboto-css': [400, 500, 700].map(weight => '@fontsource/roboto/' + weight + '.css'),
};

export function exportAssets(): Plugin {
  const prefix = 'virtual:export/';
  return {
    name: 'standalone-export-assets',
    resolveId(id) {
      if (id.startsWith(prefix) && Object.hasOwn(entries, id.slice(prefix.length))) return '\0' + id;
    },
    load(id) {
      if (!id.startsWith('\0' + prefix)) return;
      const name = id.slice(prefix.length + 1);
      const css = name.endsWith('-css');
      const result = buildSync({
        stdin: {
          contents: entries[name].map(file => (css ? '@import ' : 'import ') + JSON.stringify(file) + ';').join('\n'),
          resolveDir: process.cwd(), loader: css ? 'css' : 'js',
        },
        loader: { '.woff': 'dataurl', '.woff2': 'dataurl' },
        bundle: true, minify: true, format: 'iife', write: false,
      });
      return 'export default ' + JSON.stringify(result.outputFiles[0].text);
    },
  };
}
