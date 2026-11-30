// Exécuté par test-auth-local.sh dans le réseau isolé de la recette.
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {cloudRoute} from '../worker/diabia-cloud.mjs';

const endpoint='http://auth:9999';
const transport=globalThis.fetch;
for(let attempt=0;attempt<60;attempt++){
  if(await transport(endpoint+'/health').then(r=>r.ok,()=>false))break;
  await delay(500);
}
const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
const claims=encode({alg:'HS256',typ:'JWT'})+'.'+encode({role:'service_role',exp:Math.floor(Date.now()/1000)+120});
const admin=claims+'.'+createHmac('sha256',process.env.GOTRUE_JWT_SECRET).update(claims).digest('base64url');
async function post(path,body,token){
  return transport(endpoint+path,{method:'POST',headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
}
const email='recovery-fixture@example.invalid';
const original='ancien-mot-de-passe-fictif';
const password='nouveau-mot-de-passe-fictif';
const login=password=>post('/token?grant_type=password',{email,password});
assert.ok((await post('/admin/users',{email,password:original,email_confirm:true},admin)).ok);
const initial=await login(original);
assert.equal(initial.status,200);
const {refresh_token}=await initial.json();
const link=await post('/admin/generate_link',{type:'recovery',email},admin);
assert.equal(link.status,200);
const {hashed_token}=await link.json();
assert.ok(hashed_token);
const env={DIABIA_SUPABASE_URL:'https://auth.example.test',DIABIA_SUPABASE_KEY:'fixture'};
const origin='https://diabia.example.test';
// Le réseau interne remplace uniquement le transport HTTPS du frontal Supabase.
globalThis.fetch=(url,options)=>{
  const upstream=new URL(url);
  assert.equal(upstream.origin,env.DIABIA_SUPABASE_URL);
  assert.ok(upstream.pathname.startsWith('/auth/v1/'));
  return transport(endpoint+upstream.pathname.slice('/auth/v1'.length)+upstream.search,options);
};
function reset(){
  return cloudRoute(new Request(origin+'/api/auth/password',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({token_hash:hashed_token,password,confirmation:password})}),env);
}
const result=await reset();
assert.equal(result.status,200);
assert.deepEqual(await result.json(),{ok:true});
assert.equal((await reset()).status,400);
assert.equal((await login(original)).status,400);
assert.equal((await login(password)).status,200);
assert.equal((await post('/token?grant_type=refresh_token',{refresh_token})).status,400);
console.log('GoTrue local : changement, refus du rejeu, mots de passe et révocation validés.');
