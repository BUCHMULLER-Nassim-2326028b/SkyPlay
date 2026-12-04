/* Build an installed synchronous add-on from the audited workspace sources. */
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const destination = path.join(root, 'artifacts/addons/anime-sama');
fs.mkdirSync(destination, {recursive: true});
function compile(relative) {
  const file = path.join(root, relative);
  const transformer = (context) => {
    const visit = (node) => {
      if (ts.isAwaitExpression(node))
        return ts.visitNode(node.expression, visit);
      if (node.kind === ts.SyntaxKind.AsyncKeyword) return undefined;
      if (
        ts.isNewExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === 'URL'
      ) {
        return context.factory.createCallExpression(
          context.factory.createPropertyAccessExpression(
            context.factory.createIdentifier('skyplay'),
            'url',
          ),
          undefined,
          node.arguments?.map((value) => ts.visitNode(value, visit)) ?? [],
        );
      }
      return ts.visitEachChild(node, visit, context);
    };
    return (node) => ts.visitNode(node, visit);
  };
  return ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: {
      target: ts.ScriptTarget.ES5,
      module: ts.ModuleKind.CommonJS,
      downlevelIteration: true,
    },
    transformers: {before: [transformer]},
  }).outputText;
}
const resolverSource = fs.readFileSync(
  path.join(root, 'plugins/development/anime-sama/src/resolvers.ts'),
  'utf8',
);
const domains = Array.from(
  resolverSource
    .match(/PLAYER_DOMAINS\s*=\s*\[([^\]]+)\]/)[1]
    .matchAll(/'([^']+)'/g),
  (match) => match[1],
);
const bootstrap = `
// GPL-3.0-only. Built from the SkyPlay Anime-Sama provider; no remote code is loaded.
if (!String.prototype.matchAll) String.prototype.matchAll=function(pattern){var flags='g'+(pattern.ignoreCase?'i':'')+(pattern.multiline?'m':'');var regex=new RegExp(pattern.source,flags),result=[],match;while((match=regex.exec(String(this)))!==null){result.push(match);if(!match[0])regex.lastIndex++;}return result;};
var identitySchema={parse:function(value){return value;}};
var sdk={CatalogQuerySchema:identitySchema,RemoteMediaSchema:identitySchema,RemoteCatalogPageSchema:identitySchema,HttpsUrlSchema:{parse:function(value){var url=skyplay.url(value);if(url.protocol!=='https:'||url.username||url.password)throw Error('HTTPS required');return url.href;},safeParse:function(value){try{return {success:true,data:this.parse(value)};}catch(error){return {success:false};}}}};
var modules={};
function require(name){if(name==='@skyplay/plugin-sdk')return sdk;if(name==='./resolvers')return modules.resolvers;if(name==='./catalogue')return modules.catalogue;throw Error('Module unavailable');}
modules.resolvers=(function(){var exports={};\n${compile(
  'plugins/development/anime-sama/src/resolvers.ts',
)}\nreturn exports;})();
modules.catalogue=(function(){var exports={};\n${compile('plugins/development/anime-sama/src/catalogue.ts')}\nreturn exports;})();
modules.provider=(function(){var exports={};\n${compile(
  'plugins/development/anime-sama/src/index.ts',
)}\nreturn exports;})();
var provider=new modules.provider.AnimeSamaPlugin();
var context={signal:{aborted:false},locale:'fr'};
provider.initialize({signal:context.signal,locale:'fr',instanceId:'org.skyplay.anime-sama',settings:skyplay.settings,http:{getText:function(url,signal,options){return skyplay.http.get(url,options);}}});
var addon={catalogBuild:function(args){return provider.getCatalogPage(context,args.cursor,{sort:'ajout'});},filters:function(){return provider.getFilters(context);},catalog:function(args){return provider.getCatalogPage(context,args.cursor,args.query);},search:function(args){return provider.search(context,args.query,args.cursor);},details:function(args){return provider.getDetails(context,args.mediaId);},episodes:function(args){return provider.getEpisodes(context,args.mediaId,args.cursor,args.selection);},sources:function(args){return provider.resolveSources(context,args.mediaId,args.episodeId);}};
`;
fs.writeFileSync(path.join(destination, 'index.js'), bootstrap);
fs.writeFileSync(
  path.join(destination, 'manifest.json'),
  JSON.stringify(
    {
      id: 'org.skyplay.anime-sama',
      apiVersion: 1,
      name: 'Anime-Sama',
      version: '0.7.0',
      category: 'video',
      settings: [{id: 'catalogue', title: 'Catalogue du service', fields: [{id: 'include_others', type: 'boolean', label: 'Inclure Autres', description: 'Ajouter les cartoons, dramas et autres contenus vidéo. Scans et Webtoon restent exclus.', default: true}, {id: 'catalogue_refresh', type: 'select', label: 'Actualisation du catalogue', description: 'Le catalogue reste disponible pendant sa reconstruction.', default: '24', options: [{value: '0', label: 'Manuellement'}, {value: '6', label: 'Toutes les 6 heures'}, {value: '12', label: 'Toutes les 12 heures'}, {value: '24', label: 'Chaque jour'}, {value: '168', label: 'Chaque semaine'}]}]}],
      catalogueSnapshot: {refreshSetting: 'catalogue_refresh', defaultHours: 24, contentSettings: ['include_others'], sorts: ['ajout', 'titre']},
      catalogQuery: true,
      globalGenres: ['Anime'],
      scopedGenres: true,
      episodeSelection: true,
      license: 'GPL-3.0-only',
      domains: ['anime-sama.to', ...domains],
      dependencies: [],
    },
    null,
    2,
  ),
);
fs.copyFileSync(
  path.join(root, 'plugins/development/anime-sama/LICENSE'),
  path.join(destination, 'LICENSE'),
);
process.stdout.write(destination + '\n');
