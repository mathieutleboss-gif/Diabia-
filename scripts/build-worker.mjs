import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
const root=process.cwd(),assets={};
const types={'.xml':'application/xml;charset=utf-8','.md':'text/markdown;charset=utf-8','.csv':'text/csv;charset=utf-8','.html':'text/html;charset=utf-8','.js':'application/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.json':'application/json;charset=utf-8','.txt':'text/plain;charset=utf-8','.svg':'image/svg+xml','.ico':'image/x-icon','.png':'image/png','.woff2':'font/woff2','.jpg':'image/jpeg','.webp':'image/webp'};
async function walk(dir){for(const f of await readdir(dir,{withFileTypes:true})){const file=path.join(dir,f.name);if(f.isDirectory())await walk(file);else{const key='/'+path.relative(path.join(root,'out'),file).split(path.sep).join('/');const bytes=await readFile(file);
 const scriptHashes=[];
 if(key.endsWith('.html')){
   const html=bytes.toString('utf8').replace(/\r\n?/g,'\n');
   for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
     if(!/\ssrc\s*=/i.test(match[1]) && match[2]) scriptHashes.push("'sha256-"+createHash('sha256').update(match[2]).digest('base64')+"'");
   }
 }
 assets[key]={...(scriptHashes.length?{scriptHashes:[...new Set(scriptHashes)]}:{}),type:types[path.extname(file)]||'application/octet-stream',body:bytes.toString('base64')};}}}
await walk(path.join(root,'out'));
if(!assets['/index.html']||!assets['/account/index.html'])throw new Error('Export statique incomplet');
const manifest=JSON.parse(await readFile('.openai/hosting.json','utf8'));
if(manifest.static)throw new Error('La publication avec session doit utiliser le Worker, sans static.directory');
await mkdir('dist/server',{recursive:true});
await writeFile('dist/server/package.json', JSON.stringify({type:'module'}));
const reponsesDemo=JSON.parse(await readFile('lib/ia/reponses-demo.json','utf8'));
const fournisseurs=JSON.parse(await readFile('lib/ia/fournisseurs.json','utf8'));
const politique=JSON.parse(await readFile('lib/ia/politique.json','utf8'));
const cloud=(await readFile('worker/diabia-cloud.mjs','utf8')).replace("import politique from '../lib/ia/politique.json' with {type:'json'};", 'const politique='+JSON.stringify(politique)+';').replace("import fournisseurs from '../lib/ia/fournisseurs.json' with {type:'json'};", 'const fournisseurs='+JSON.stringify(fournisseurs)+';').replace("import reponsesDemo from '../lib/ia/reponses-demo.json' with {type:'json'};", 'const reponsesDemo='+JSON.stringify(reponsesDemo)+';');
const handler=(await readFile('worker/handler.mjs','utf8')).replace("import {cloudRoute,proxyConfigure} from './diabia-cloud.mjs';\n",'');
await writeFile('dist/server/index.js',`${cloud}\n${handler}\nconst embeddedAssets=${JSON.stringify(assets)};\nexport default createHandler(embeddedAssets);\n`);
console.log(`Worker généré : ${Object.keys(assets).length} ressources, identité fournie par Sites.`);
