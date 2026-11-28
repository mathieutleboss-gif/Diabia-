// Vérifie le HTML réellement produit par « next start » sur la boucle locale.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createInterface} from 'node:readline';

const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','0'],{stdio:['ignore','pipe','inherit']});
const stopped=once(server,'exit');
const timeout=setTimeout(()=>server.kill(),30000);
try {
  let origin;
  for await (const line of createInterface({input:server.stdout})){
    const match=line.match(/http:\/\/127\.0\.0\.1:\d+/);
    if(match)origin=match[0];
    if(origin && line.includes('Ready'))break;
  }
  assert.ok(origin,'serveur Next indisponible');
  let previous;
  for(let i=0;i<2;i++){
    const response=await fetch(origin+'/account/reset-password');
    assert.equal(response.status,200);
    const scripts=response.headers.get('content-security-policy')?.match(/(?:^|;)\s*script-src ([^;]+)/)?.[1];
    assert.ok(scripts && !scripts.includes("'unsafe-inline'"));
    const nonce=scripts.match(/'nonce-([^']+)'/)?.[1];
    assert.ok(nonce && nonce!==previous);
    const html=await response.text();
    const inline=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(([,attrs,body])=>body && !/\ssrc=/.test(attrs));
    assert.ok(inline.length>0);
    for(const [,attrs] of inline)assert.ok(attrs.includes('nonce="'+nonce+'"'));
    previous=nonce;
  }
  console.log('CSP Next et renouvellement du nonce validés.');
} finally {
  clearTimeout(timeout);
  server.kill();
  await stopped;
}
