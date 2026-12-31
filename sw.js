// Déchiffre l'application sur l'appareil. Sans le code, les fichiers du dossier d/ sont illisibles.
const B=new URL('./',self.location).pathname,BLOCS='sm-blocs',enc=new TextEncoder;
const idb=(m,f)=>new Promise((ok,non)=>{const o=indexedDB.open('sm-cle',1);o.onupgradeneeded=()=>o.result.createObjectStore('c');o.onerror=()=>non(o.error);o.onsuccess=()=>{const t=o.result.transaction('c',m),r=f(t.objectStore('c'));t.oncomplete=()=>{ok(r.result);o.result.close()};t.onerror=()=>non(t.error)}});
let cle=null,index=null;
const deriver=async code=>crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:enc.encode('safe-move-portable-v1'),iterations:600000},await crypto.subtle.importKey('raw',enc.encode(code),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['decrypt']);
const ouvrir=async(b,k)=>{const u=new Uint8Array(b);return crypto.subtle.decrypt({name:'AES-GCM',iv:u.subarray(0,12)},k,u.subarray(12))};
async function bloc(n){const c=await caches.open(BLOCS),u=B+'d/'+n;const a=await c.match(u);if(a)return a.arrayBuffer();let r;for(let i=0;i<3;i++){r=await fetch(u,i?{cache:'reload'}:{}).catch(()=>null);if(r?.ok||r?.status===404)break;await new Promise(x=>setTimeout(x,400*(i+1)))}
if(!r?.ok)throw Error('absent');const b=await r.arrayBuffer();await c.put(u,new Response(b)).catch(()=>{});return b}
async function lireIndex(k,neuf){const c=await caches.open(BLOCS),u=B+'d/index.bin';let b;if(!neuf){const a=await c.match(u);if(a)b=await a.arrayBuffer()}
if(!b){const r=await fetch(u,{cache:'no-store'});if(!r.ok)throw Error('absent');b=await r.clone().arrayBuffer();const x=JSON.parse(new TextDecoder().decode(await ouvrir(b,k)));await c.put(u,r);return x}
return JSON.parse(new TextDecoder().decode(await ouvrir(b,k)))}
async function pret(){cle??=await idb('readonly',s=>s.get('k'));if(!cle)return false;index??=await lireIndex(cle,false);return true}
// Mise à jour : tout est téléchargé avant de remplacer l'ancienne version, qui reste utilisable sans réseau.
let enCours=null;const rafraichir=()=>enCours??=(async()=>{try{const u=B+'d/index.bin',r=await fetch(u,{cache:'no-store'});if(!r.ok)return;const b=await r.clone().arrayBuffer(),n=JSON.parse(new TextDecoder().decode(await ouvrir(b,cle)));
await emporter(n);if(JSON.stringify(n)!==JSON.stringify(index))await(await caches.open(BLOCS)).put(SUIVANT,r)}catch{}finally{enCours=null}})();
// La nouvelle version attend la prochaine ouverture : la page ouverte garde tous ses fichiers.
const SUIVANT=B+'d/suivant.bin';
async function promouvoir(){const c=await caches.open(BLOCS),a=await c.match(SUIVANT);if(!a)return false;const b=await a.arrayBuffer();index=JSON.parse(new TextDecoder().decode(await ouvrir(b,cle)));await c.put(B+'d/index.bin',new Response(b));await c.delete(SUIVANT);return true}
async function nettoyer(){const c=await caches.open(BLOCS),g=new Set(Object.values(index).flatMap(f=>f.b).map(n=>B+'d/'+n));g.add(B+'d/index.bin');for(const q of await c.keys())if(!g.has(new URL(q.url).pathname))await c.delete(q)}
// Tout sauf la reconnaissance photo, chargée à la première photo.
async function emporter(x){const l=Object.entries(x).filter(([p])=>!p.startsWith('/essai-photo/')).flatMap(([,f])=>f.b);await Promise.all([1,2,3,4].map(async()=>{while(l.length)await bloc(l.shift())}))}
// Un morceau de l'ancienne version a pu disparaître du site : on passe alors à la nouvelle.
async function servir(p,encore=true){const f=index[p];if(!f)return null;const l=[...f.b];let un;try{un=new Uint8Array(await ouvrir(await bloc(l.shift()),cle))}catch(x){if(!encore)throw x;index=await lireIndex(cle,true);return servir(p,false)}
if(!l.length)return new Response(un,{headers:{'content-type':f.t,'content-length':String(f.n),'cache-control':'no-store'}});const flux=new ReadableStream({start(c){c.enqueue(un)},async pull(c){const n=l.shift();if(!n)return c.close();c.enqueue(new Uint8Array(await ouvrir(await bloc(n),cle)))}});return new Response(flux,{headers:{'content-type':f.t,'content-length':String(f.n),'cache-control':'no-store'}})}
self.addEventListener('install',e=>e.waitUntil(caches.open('sm-coquille').then(c=>c.addAll([B,B+'app.webmanifest',B+'icone-180.png'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim().then(()=>pret()).then(x=>x&&emporter(index)).catch(()=>{})));
self.addEventListener('message',e=>{const r=x=>e.ports[0].postMessage(x);e.waitUntil((async()=>{if(e.data.test)return r(await pret()?'ok':'non');
let k;try{k=await deriver(e.data.code);index=await lireIndex(k,true)}catch(x){if(x.name==='OperationError')return r('code');if(await pret().catch(()=>false))return r('ok');return r('reseau')}
cle=k;await idb('readwrite',s=>s.put(k,'k'));r('ok');await emporter(index).then(nettoyer).catch(()=>{})})().catch(()=>r('reseau')))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.origin!==self.location.origin||e.request.method!=='GET'||u.pathname.startsWith(B+'d/'))return;
e.respondWith((async()=>{const reste=u.pathname.startsWith(B)?'/'+u.pathname.slice(B.length):u.pathname;
if(e.request.mode==='navigate'){if(reste!=='/'&&await pret().catch(()=>false)){const neuve=await promouvoir().catch(()=>false);
// Le ménage ne se fait qu'au changement de version : sinon il effacerait un téléchargement interrompu.
e.waitUntil((neuve?nettoyer().catch(()=>{}):Promise.resolve()).then(rafraichir));return servir('/index.html')}
if(reste!=='/')return Response.redirect(B,302);return fetch(e.request).then(r=>{if(r.ok){const k=r.clone();caches.open('sm-coquille').then(c=>c.put(B,k))}return r}).catch(()=>caches.match(B))}
if(await pret().catch(()=>false)){const r=await servir(reste)??await servir(u.pathname);if(r)return r;
// Page d'une version remplacée : son fichier n'existe plus, elle se recharge (une fois par minute au plus).
if(/^\/assets\/.*\.js$/.test(reste))return new Response("const t=+sessionStorage.getItem('sm-recharge')||0;if(Date.now()-t>6e4){sessionStorage.setItem('sm-recharge',Date.now());location.reload()}export default null;",{headers:{'content-type':'text/javascript','cache-control':'no-store'}})}
return fetch(e.request).catch(async()=>await caches.match(e.request)??Response.error())})())});
