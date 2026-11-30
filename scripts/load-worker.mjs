// Banc HTTP local sans secrets. Le parent pilote une copie du Worker exporté.
import { randomUUID } from 'node:crypto';
import http from 'node:http';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';

if (process.argv[2] === 'serve') {
  const { default: app } = await import('../dist/server/index.js');
  const secret = randomUUID();
  const server = http.createServer(async (req, res) => {
    try {
      const user = req.headers["x-synthetic-user"];
      if (typeof user !== "string" || !/^synthetic-[0-9]+$/.test(user)) { res.writeHead(400).end(); return; }
      const response = await app.fetch(new Request('https://localhost' + req.url, {
        headers: {'X-Diabia-Proxy-Secret':secret,'oai-authenticated-user-id':user, 'oai-authenticated-user-email':user+'@example.test'}
      }), {DIABIA_PROXY_SECRET:secret});
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch { res.writeHead(500).end(); }
  });
  server.listen(0, '127.0.0.1', () => process.send(server.address().port));
  process.on('message', () => process.send(process.resourceUsage()));
} else {
  const staggered = process.argv.includes('--progressif');
  const child = fork(fileURLToPath(import.meta.url), ['serve'], {env:{}, silent:false});
  try {
    const [port] = await once(child,'message');
    async function usage() {
      const result = once(child,'message');
      child.send('measure');
      return (await result)[0];
    }
    for (const users of [10,100,1000,10000]) {
      const agent = new http.Agent({keepAlive:true, maxSockets:users});
      const times = [];
      let errors = 0;
      const before = await usage();
      const start = performance.now();
      try {
        await Promise.all(Array.from({length:users}, async (_,index) => {
          if (staggered) await new Promise(resolve => setTimeout(resolve, index * 2));
          for (const path of ['/api/session', index % 2 ? '/account/' : '/']) {
            const t = performance.now();
            try {
              await new Promise((resolve,reject) => {
                const request = http.get({host:'127.0.0.1', port, path, agent, headers:{"x-synthetic-user":"synthetic-"+index}, signal:AbortSignal.timeout(30000)}, response => {
                  response.on('error',reject).on('end', () => response.statusCode === 200 ? resolve() : reject(Error())).resume();
                });
                request.on('error',reject);
              });
            } catch { errors++; }
            times.push(performance.now() - t);
          }
        }));
      } finally { agent.destroy(); }
      const elapsed = performance.now()-start;
      const after = await usage();
      times.sort((a,b)=>a-b);
      const quantile = q => Number(times[Math.ceil(times.length*q)-1].toFixed(1));
      console.log(JSON.stringify({profile:staggered?'progressif':'rafale',users,requests:times.length,errors,seconds:+(elapsed/1000).toFixed(2),
        p50ms:quantile(.5),p95ms:quantile(.95),p99ms:quantile(.99),
        serverCpuPercent:Math.round((after.userCPUTime-before.userCPUTime+after.systemCPUTime-before.systemCPUTime)/(elapsed*10)),
        serverPeakMiB:Math.round(after.maxRSS/1024)}));
      if (errors) {process.exitCode=1;break;}
    }
  } finally {child.kill();}
}
