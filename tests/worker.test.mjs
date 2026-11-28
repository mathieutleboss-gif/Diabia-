import test from 'node:test';
import assert from 'node:assert/strict';
import {createHandler,sessionUtilisateur} from '../worker/handler.mjs';
const assets={'/index.html':{type:'text/html',body:btoa('<h1>Accueil</h1>')},'/account/index.html':{type:'text/html',body:btoa('Compte')},'/404.html':{type:'text/html',body:btoa('Absent')}};
test('la session requiert une identité serveur complète et ne se met pas en cache',async()=>{
 const app=createHandler(assets);let r=await app.fetch(new Request('https://site.test/api/session'));assert.equal(r.status,401);assert.equal(r.headers.get('Cache-Control'),'private, no-store');
 const env={DIABIA_PROXY_SECRET:'secret-fictif-uniquement-pour-le-test'};
 const headers={'oai-authenticated-user-id':'A','oai-authenticated-user-email':'exemple@example.test','oai-authenticated-user-full-name':'Pr%C3%A9nom','oai-authenticated-user-full-name-encoding':'percent-encoded-utf-8'};
 const session=(headers,env)=>app.fetch(new Request('https://site.test/api/session',{headers}),env);
 assert.equal((await session(headers,env)).status,401);
 headers['X-Diabia-Proxy-Secret']=env.DIABIA_PROXY_SECRET;
 assert.equal((await session(headers,{})).status,401);
 assert.equal((await session(headers,{DIABIA_PROXY_SECRET:'x'.repeat(env.DIABIA_PROXY_SECRET.length)})).status,401);
 r=await session(headers,env);assert.equal(r.status,200);assert.equal((await r.json()).user.name,'Prénom');
 assert.equal(await sessionUtilisateur(new Request('https://site.test/',{headers:{'oai-authenticated-user-id':'A','X-Diabia-Proxy-Secret':env.DIABIA_PROXY_SECRET}}),env),null);
 assert.equal((await app.fetch(new Request('https://site.test/api/session',{method:'POST'}))).status,405);
});
test('les ressources exactes, redirections et erreurs sont servies sans fallback trompeur',async()=>{
 const app=createHandler(assets);assert.equal(await (await app.fetch(new Request('https://site.test/'))).text(),'<h1>Accueil</h1>');
 const redirect=await app.fetch(new Request('https://site.test/account'));assert.equal(redirect.status,308);assert.equal(redirect.headers.get('location'),'https://site.test/account/');
 assert.equal((await app.fetch(new Request('https://site.test/absent'))).status,404);assert.equal((await app.fetch(new Request('https://site.test/account/',{method:'HEAD'}))).body,null);assert.equal((await app.fetch(new Request('https://site.test/api/assistant'))).status,503);
});

test('HTTPS avant traitement et isolation des pages privées', async () => {
 const app = createHandler(assets);
 const redirect = await app.fetch(new Request('http://site.test/account'));
 assert.equal(redirect.status, 308);
 assert.equal(redirect.headers.get('location'), 'https://site.test/account');
 const refused = await app.fetch(new Request('http://site.test/api/auth/login', {method:'POST'}));
 assert.equal(refused.status, 400);
 const page = await app.fetch(new Request('https://site.test/account/'));
 assert.match(page.headers.get('Strict-Transport-Security'), /max-age=31536000/);
 assert.equal(page.headers.get('X-Robots-Tag'), 'noindex, nofollow');
 assert.match(page.headers.get('Content-Security-Policy'), /frame-ancestors 'none'/);
 assert.equal((await app.fetch(new Request('https://site.test/glycemie'))).headers.get('location'), 'https://site.test/add-measure/');
});
