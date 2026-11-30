import {cloudRoute,proxyConfigure} from './diabia-cloud.mjs';
const JSON_HEADERS = {"Content-Type":"application/json;charset=utf-8","Cache-Control":"private, no-store","Vary":"Cookie","X-Content-Type-Options":"nosniff"};
/** Ce module est réservé à l'entrée Sites : l'identité est injectée par son proxy authentifié. */
export async function sessionUtilisateur(request, env = {}) {
  const secret = env.DIABIA_PROXY_SECRET;
  const presented = request.headers.get("X-Diabia-Proxy-Secret");
  if (!proxyConfigure(env) || !presented || presented.length !== secret.length) return null;
  const digest = value => crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  const [expected, received] = await Promise.all([digest(secret), digest(presented)]);
  const actual = new Uint8Array(received);
  let difference = 0;
  new Uint8Array(expected).forEach((byte, i) => { difference |= byte ^ actual[i]; });
  if (difference !== 0) return null;
  const id=request.headers.get("oai-authenticated-user-id"),email=request.headers.get("oai-authenticated-user-email");
  if(!id||!email||id.length>256||email.length>512)return null;
  let name=request.headers.get("oai-authenticated-user-full-name")||"";
  if(request.headers.get("oai-authenticated-user-full-name-encoding")==="percent-encoded-utf-8")try{name=decodeURIComponent(name);}catch{name="";}
  return {id,email,name:name.slice(0,200)||email};
}
export function createHandler(assets) {
 // Seules les pages HTML embarquées sont mises en cache. Les réponses de session restent privées.
 const pages = new WeakMap();
 function assetBytes(entry) {
  const cached = pages.get(entry);
  if (cached) return cached;
  const bytes = Uint8Array.fromBase64 ? Uint8Array.fromBase64(entry.body) : Uint8Array.from(atob(entry.body), c => c.charCodeAt(0));
  if (entry.type.startsWith("text/html")) pages.set(entry, bytes);
  return bytes;
 }
 return {async fetch(request,env={}) {
  const url=new URL(request.url);
  if(url.protocol!=="https:"){
   // Ne jamais traiter un appel API ou un formulaire reçu en clair.
   if(url.pathname.startsWith("/api/")||!["GET","HEAD"].includes(request.method))return new Response("HTTPS requis",{status:400});
   url.protocol="https:";
   return new Response(null,{status:308,headers:{Location:url.href,"Cache-Control":"no-store"}});
  }
  const response=await serve(request,url,env);
  const secured=new Response(response.body,response);
  secured.headers.set("Strict-Transport-Security","max-age=31536000");
  secured.headers.set("X-Robots-Tag","noindex, nofollow");
  secured.headers.set("X-Frame-Options","DENY");
  secured.headers.set("Referrer-Policy","no-referrer");
  return secured;
 }};
 async function serve(request,url,env){
  const external=await cloudRoute(request,env);if(external)return external;
  if(url.pathname==="/api/session"){
   if(request.method!=="GET")return new Response(JSON.stringify({error:"Méthode non autorisée"}),{status:405,headers:{...JSON_HEADERS,Allow:"GET"}});
   const user=await sessionUtilisateur(request,env);
   return new Response(JSON.stringify(user?{authenticated:true,user,provider:"chatgpt",storage:"local"}:{authenticated:false,provider:"chatgpt"}),{status:user?200:401,headers:JSON_HEADERS});
  }
  if(url.pathname.startsWith("/api/"))return new Response(JSON.stringify({error:"Ce service n’est pas encore configuré sur la démonstration."}),{status:503,headers:JSON_HEADERS});
  if(request.method!=="GET"&&request.method!=="HEAD")return new Response("Méthode non autorisée",{status:405,headers:{Allow:"GET, HEAD"}});
  let path;try{path=decodeURIComponent(url.pathname);}catch{return new Response("Adresse invalide",{status:400});}
  if(path==="/glycemie"||path==="/glycemie/"){
   url.pathname="/add-measure/";
   return Response.redirect(url.href,308);
  }
  if(!path.endsWith("/")&&assets[`${path}/index.html`]){url.pathname+="/";return Response.redirect(url.toString(),308);}
  const route=path.endsWith("/")?`${path}index.html`:path;
  const entry=assets[route]||assets["/404.html"]||assets["/404/index.html"];
  if(!entry)return new Response("Page introuvable",{status:404});
  const bytes=request.method==="HEAD" ? null : assetBytes(entry);
  return new Response(bytes,{status:assets[route]?200:404,headers:{"Content-Type":entry.type,"Cache-Control":assets[route]&&route.startsWith("/_next/static/")?"public, max-age=31536000, immutable":"private, max-age=0, must-revalidate","X-Content-Type-Options":"nosniff","Referrer-Policy":"strict-origin-when-cross-origin","Permissions-Policy":"camera=(), microphone=(), geolocation=()","Content-Security-Policy":`default-src 'self'; script-src 'self' ${(entry.scriptHashes || []).join(" ")}; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`}});
 }
}
