const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {spawnSync} = require('node:child_process');

const tvRoot = path.resolve(__dirname, '../apps/tv');
const javaExecutable = process.platform === 'win32' ? 'java.exe' : 'java';
const candidates = [process.env.SKYPLAY_JAVA_HOME, process.env.JAVA_HOME];
const roots = [path.join(os.homedir(), '.jdks'), '/usr/lib/jvm'];
if (process.env.ProgramFiles) {
  roots.push(
    ...['Java', 'Microsoft', 'Eclipse Adoptium'].map((name) =>
      path.join(process.env.ProgramFiles, name),
    ),
  );
}
for (const root of roots) {
  if (!fs.existsSync(root)) {
    continue;
  }
  for (const entry of fs.readdirSync(root, {withFileTypes: true})) {
    if (entry.isDirectory()) {
      candidates.push(path.join(root, entry.name));
    }
  }
}

function versionOf(home) {
  if (!home) {
    return null;
  }
  const result = spawnSync(
    path.join(home, 'bin', javaExecutable),
    ['-version'],
    {encoding: 'utf8', windowsHide: true},
  );
  return result.status === 0
    ? /version "(\d+)/.exec(`${result.stdout}${result.stderr}`)?.[1]
    : null;
}

if (
  process.env.SKYPLAY_JAVA_HOME &&
  versionOf(process.env.SKYPLAY_JAVA_HOME) !== '17'
) {
  console.error('SKYPLAY_JAVA_HOME doit désigner un JDK 17 valide.');
  process.exit(1);
}
const javaHome = candidates.find((candidate) => versionOf(candidate) === '17');
if (!javaHome) {
  console.error(
    'SkyPlay nécessite un JDK 17 pour Android. Installez-le puis définissez JAVA_HOME ou SKYPLAY_JAVA_HOME vers son dossier (sans /bin). Les dossiers ~/.jdks et Program Files/Java, Microsoft, Eclipse Adoptium sont également détectés.',
  );
  process.exit(1);
}

const env = {...process.env, JAVA_HOME: javaHome};
const pathKey =
  Object.keys(env).find((key) => key.toLowerCase() === 'path') ?? 'PATH';
env[pathKey] = `${path.join(javaHome, 'bin')}${path.delimiter}${
  env[pathKey] ?? ''
}`;
const args = process.argv.slice(2);
const result =
  args[0] === '--check-java'
    ? spawnSync(path.join(javaHome, 'bin', javaExecutable), ['-version'], {
        stdio: 'inherit',
        env,
      })
    : spawnSync(
        process.execPath,
        [
          require.resolve('react-native/cli.js', {paths: [tvRoot]}),
          'run-android',
          ...args,
        ],
        {cwd: tvRoot, stdio: 'inherit', env},
      );
if (result.error) {
  console.error(result.error.message);
}
process.exit(result.status ?? 1);
