import {execFile} from 'node:child_process';
import {mkdir, readdir, stat} from 'node:fs/promises';
import {homedir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';

const run = promisify(execFile);
const cloudDir = fileURLToPath(new URL('../../../../cloud/', import.meta.url));
const localDir = new URL('.local/', import.meta.url);

async function findWrangler() {
  if (process.env.WRANGLER_JS) return path.resolve(process.env.WRANGLER_JS);
  const executable = path.join('node_modules', 'wrangler', 'bin', 'wrangler.js');
  const installed = path.join(cloudDir, executable);
  if ((await stat(installed).catch(() => null))?.isFile()) return installed;

  const cache = process.env.npm_config_cache ??
    (process.platform === 'win32' && process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'npm-cache') : path.join(homedir(), '.npm'));
  const temporaryInstalls = path.join(cache, '_npx');
  const entries = await readdir(temporaryInstalls, {withFileTypes: true}).catch(() => []);
  const versions = await Promise.all(entries.filter(entry => entry.isDirectory()).map(async entry => {
    const file = path.join(temporaryInstalls, entry.name, executable);
    const info = await stat(file).catch(() => null);
    return info?.isFile() ? {file, modified: info.mtimeMs} : null;
  }));
  return versions.filter(Boolean).sort((a, b) => b.modified - a.modified)[0]?.file;
}

export function makeD1Executor(remote) {
  let wrangler;
  return async query => {
    // --command uses the query endpoint. Remote --file would use a database import.
    const args = ['d1', 'execute', 'DB', remote ? '--remote' : '--local', '--json', '--command', query];
    const npxArgs = ['--offline', '--no-install', 'wrangler', ...args];
    const options = {
      cwd: cloudDir, windowsHide: true, timeout: 60_000, maxBuffer: 32 * 1024 * 1024,
      env: {...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_LOG_PATH: fileURLToPath(new URL('wrangler.log', localDir))},
    };
    try {
      await mkdir(localDir, {recursive: true});
      const cli = await (wrangler ??= findWrangler());
      const {stdout} = cli
        ? await run(process.execPath, [cli, ...args], options)
        : process.platform === 'win32'
          ? await run(process.execPath, [path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npx-cli.js'), ...npxArgs], options)
          : await run('npx', npxArgs, options);
      const response = JSON.parse(stdout);
      if (!Array.isArray(response) || response.some(item => !item.success)) throw new Error('D1 query failed');
      return response.flatMap(item => item.results ?? []);
    } catch {
      throw new Error('D1 に接続できません。Wrangler のインストール・ログインと接続先を確認してください。');
    }
  };
}
