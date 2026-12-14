const { existsSync, statSync, realpathSync } = require('node:fs');
const { join, dirname, basename, delimiter, relative, isAbsolute } = require('node:path');

function configureGitRuntime(environment = process.env, platform = process.platform) {
  if (platform !== 'win32') return undefined;
  const key = Object.keys(environment).find(name => name.toUpperCase() === 'PATH');
  if (!key) return undefined;
  try {
  for (const segment of environment[key].split(delimiter)) {
    const entry = segment.replace(/^"|"$/g, '');
    const executable = join(entry, 'git.exe');
    if (!entry || !existsSync(executable)) continue;
    const directory = dirname(realpathSync(executable));
    // Respetar el primer Git del usuario; optimizar solo la distribución estándar de Git for Windows.
    if (!['cmd', 'bin'].includes(basename(directory).toLowerCase())) return undefined;
    const root = dirname(directory);
    const native = join(root, 'mingw64', 'bin', 'git.exe');
    if (!existsSync(native) || !statSync(native).isFile()) return undefined;
    const within = relative(realpathSync(root), realpathSync(native));
    if (within.startsWith('..') || isAbsolute(within)) return undefined;
    environment[key] = `${dirname(native)}${delimiter}${environment[key]}`;
    return native;
  }
  } catch { return undefined; } // Mantener la resolución original ante cambios o errores de acceso al disco.
  return undefined;
}

configureGitRuntime();
module.exports = { configureGitRuntime };
