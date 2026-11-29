import test from 'node:test';
import assert from 'node:assert/strict';
import {createHandler,sessionUtilisateur} from '../worker/handler.mjs';
const assets={'/index.html':{type:'text/html',body:btoa('<h1>Accueil</h1>')},'/account/index.html':{type:'text/html',body:btoa('Compte')},'/404.html':{type:'text/html',body:btoa('Absent')}};
test('la session requiert une identité serveur complète et ne se met pas en cache',async()=>{
 const app=createHandler(assets);let r=await app.fetch(new Request('https://site.test/api/session'));assert.equal(r.status,401);assert.equal(r.headers.get('Cache-Control'),'private, no-store');
 r=await app.fetch(new Request('https://site.test/api/session',{headers:{'oai-authenticated-user-id':'A','oai-authenticated-user-email':'exemple@example.test','oai-authenticated-user-full-name':'Pr%C3%A9nom','oai-authenticated-user-full-name-encoding':'percent-encoded-utf-8'}}));assert.equal(r.status,200);assert.equal((await r.json()).user.name,'Prénom');
 assert.equal(sessionUtilisateur(new Request('https://site.test/',{headers:{'oai-authenticated-user-id':'A'}})),null);
 assert.equal((await app.fetch(new Request('https://site.test/api/session',{method:'POST'}))).status,405);
});
test('les ressources exactes, redirections et erreurs sont servies sans fallback trompeur',async()=>{
 const app=createHandler(assets);assert.equal(await (await app.fetch(new Request('https://site.test/'))).text(),'<h1>Accueil</h1>');
 const redirect=await app.fetch(new Request('https://site.test/account'));assert.equal(redirect.status,308);assert.equal(redirect.headers.get('location'),'https://site.test/account/');
 assert.equal((await app.fetch(new Request('https://site.test/absent'))).status,404);assert.equal((await app.fetch(new Request('https://site.test/account/',{method:'HEAD'}))).body,null);assert.equal((await app.fetch(new Request('https://site.test/api/assistant'))).status,503);
});

test('le CDN peut conserver un bundle existant mais doit revérifier un bundle absent', async () => {
  const bundle = '/_next/static/chunks/app-123.js';
  const app = createHandler({...assets, [bundle]: {type: 'application/javascript', body: btoa('test')}});
  const read = path => app.fetch(new Request('https://site.test' + path));
  const found = await read(bundle);
  assert.equal(await found.text(), 'test');
  assert.match(found.headers.get('Cache-Control'), /immutable/);
  const missing = await read('/_next/static/chunks/missing.js');
  assert.equal(missing.status, 404);
  assert.doesNotMatch(missing.headers.get('Cache-Control'), /public|immutable/);
});

test('le Worker refuse les deux formats de clé administrative Supabase', async () => {
  const legacy = 'header.' + btoa(JSON.stringify({role:'service_role'})) + '.signature';
  for (const key of ['sb_secret_example', legacy]) {
    const response = await createHandler({}).fetch(new Request('https://site.test/api/auth/config'), {
      DIABIA_SUPABASE_URL:'https://example.test', DIABIA_SUPABASE_KEY:key
    });
    assert.equal((await response.json()).available, false);
  }
});
