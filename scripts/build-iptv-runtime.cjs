/* Optional live-TV provider. Provider code never enters the app bundle. */
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const source = path.join(root, 'packages/iptv');
const destination = path.join(root, 'apps/tv/android/app/src/main/assets/iptv');
fs.mkdirSync(destination, {recursive: true});
const compiled = ts.transpileModule(fs.readFileSync(path.join(source, 'src/index.ts'), 'utf8'), {
  compilerOptions: {target: ts.ScriptTarget.ES5, module: ts.ModuleKind.CommonJS, downlevelIteration: true},
}).outputText;
const personal = ts.transpileModule(fs.readFileSync(path.join(source, 'src/personal.ts'), 'utf8'), {compilerOptions: {target: ts.ScriptTarget.ES5, module: ts.ModuleKind.CommonJS, downlevelIteration: true}}).outputText;
fs.writeFileSync(path.join(destination, 'index.js'), `// MIT. IPTV live-TV provider.\nvar personal=(function(){var exports={};\n${personal}\nreturn exports;})();\nfunction require(name){if(name==='./personal')return personal;throw Error('Module unavailable');}\nvar addon=(function(){var exports={};\n${compiled}\nreturn exports.createIptvAddon(skyplay);})();\n`);
fs.copyFileSync(path.join(source, 'LICENSE'), path.join(destination, 'LICENSE'));
fs.writeFileSync(path.join(destination, 'manifest.json'), JSON.stringify({id:'org.skyplay.iptv',apiVersion:1,name:'SkyPlay TV',version:'1.0.0',license:'MIT',category:'live-tv',iptvSources:true,domains:['iptv-org.github.io','broadcastatlas.com']}));
process.stdout.write(destination + '\n');
