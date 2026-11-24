import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const limit = 250;
const roots = ['crates', 'src-tauri', 'ui/src', 'scripts'];
const extensions = /\.(rs|ts|tsx|js|mjs|cjs|css|ps1|sql)$/;
const skippedDirectories = new Set(['node_modules', 'dist', 'target', 'gen']);

async function* sources(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory() && !skippedDirectories.has(entry.name)) {
      yield* sources(path);
    } else if (entry.isFile() && extensions.test(entry.name)) {
      yield path;
    }
  }
}

const failures = [];
let checked = 0;
for (const root of roots) {
  for await (const path of sources(root)) {
    const source = await readFile(path, 'utf8');
    const lines = source.replace(/\r?\n$/, '').split(/\r?\n/).length;
    if (lines > limit) failures.push(`${path}: ${lines} líneas`);
    checked += 1;
  }
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`${checked} archivos cumplen el límite de ${limit} líneas.`);
}
