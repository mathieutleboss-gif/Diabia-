// Adaptateur local pour tester les réponses du Worker généré avec Chromium.
import {createServer} from 'node:http';
import worker from '../dist/server/index.js';

const server=createServer(async (req,res)=>{
  try {
    const request=new Request(new URL(req.url,'https://recette.invalid'),{method:req.method});
    const response=await worker.fetch(request,{});
    res.writeHead(response.status,Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.writeHead(500);
    res.end();
  }
});
server.listen(0,'127.0.0.1',()=>console.log(server.address().port));
