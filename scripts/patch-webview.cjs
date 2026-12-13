const { spawnSync } = require('node:child_process');
const { join } = require('node:path');

const root = join(__dirname, '..');
const dependency = 'node_modules/react-native-webview';
const expectedVersion = '14.0.1';
const { version } = require(join(root, dependency, 'package.json'));

if (version !== expectedVersion) {
  throw new Error(`The native WebView patch requires ${expectedVersion}; installed ${version}.`);
}

function apply(patch, ...options) {
  const result = spawnSync('git', ['apply', `--directory=${dependency}`, ...options, patch], {
    cwd: root,
    encoding: 'utf8',
  });
  if (result.error) throw result.error;
  return result;
}

for (const suffix of ['', '-ios']) {
  const patch = join(root, 'patches', `react-native-webview-${expectedVersion}${suffix}.patch`);
  if (apply(patch, '--check', '--reverse').status === 0) continue;

  const result = apply(patch);
  if (result.status !== 0) throw new Error(result.stderr || `Could not apply ${patch}.`);
}
