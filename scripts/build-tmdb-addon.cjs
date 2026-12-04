/* Build the optional installed TMDB extension. No TMDB implementation enters the app bundle. */
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const source = path.join(root, 'plugins/development/tmdb');
const destination = path.join(root, 'artifacts/addons/tmdb');
fs.mkdirSync(destination, {recursive: true});
const compiled = ts.transpileModule(fs.readFileSync(path.join(source, 'src/entrypoint.ts'), 'utf8'), {
  compilerOptions: {target: ts.ScriptTarget.ES5, module: ts.ModuleKind.CommonJS, downlevelIteration: true},
}).outputText;
fs.writeFileSync(path.join(destination, 'index.js'), `// MIT. Installed TMDB metadata provider.\nvar addon=(function(){var exports={};\n${compiled}\nreturn exports.createTmdbAddon(skyplay);})();\n`);
for (const name of ['manifest.json', 'LICENSE']) fs.copyFileSync(path.join(source, name), path.join(destination, name));
fs.cpSync(path.join(source, 'resources'), path.join(destination, 'resources'), {recursive: true});
process.stdout.write(destination + '\n');
