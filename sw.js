const V='masari-v77';
const SHELL=['index.html','style.css','wide.css','fonts/fonts.css','fonts/amiri-quran-arabic-400-normal.woff2','fonts/amiri-quran-latin-400-normal.woff2','fonts/amiri-quran-extra-400-normal.woff2','fonts/cairo-arabic-wght-normal.woff2','fonts/cairo-latin-wght-normal.woff2','fonts/cairo-extra-wght-normal.woff2','daily.js','app.js','dailyui.js','exporter.js','weak.js','weakui.js','wird.js','wirdui.js','merge.js','sync.js','syncui.js','wallui.js','wide.js','update.js','prog.js','gym.js','gymui.js','reco.js','recoui.js','studyui.js','careerui.js','icons.js','pinlock.js','fin.js','finui.js','tasks.js','tasksui.js','tgbotui.js','hifzui.js','prayer.js','prayerui.js','phoneui.js','ideas.js','locate.js','data.js','waqf.js','tajweed.js','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png'];
// Utiles hors ligne ; une absence n'empêche pas l'installation
const EXTRA=['lessons/bayquniyya.html','lessons/btl1.html','library/index.json','library/courses.json','library/bayquniyya.json','library/btl1-partie1.json','library/english-toeic.json','library/exemple-cours.json'];
/* L'application s'ouvre depuis le cache, d'une seule version à la fois. Les mises à jour arrivent par deux voies (update.js) :
   1. V change : la nouvelle version s'installe entière à côté, puis la page se recharge à un moment calme ;
   2. V oublié : le message « check » compare chaque fichier au serveur et remplace le lot d'un coup. */
const fresh=u=>new Request(u,{cache:'reload'});
self.addEventListener('install',e=>{e.waitUntil((async()=>{const c=await caches.open(V);await c.addAll(SHELL.map(fresh));await Promise.allSettled(EXTRA.map(u=>c.add(fresh(u))));if(!self.registration.active)await self.skipWaiting();})());});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('masari-v')&&k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
const LIVE=/\/(veille|library)\//; // données mises à jour sans changer de version : réseau d'abord
const base=u=>u.origin+u.pathname;
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const u=new URL(e.request.url); if(u.origin!==location.origin)return;
  const root=new URL('./',self.registration.scope).pathname, home=e.request.mode==='navigate'&&(u.pathname===root||u.pathname===root+'index.html');
  const key=home?new URL('index.html',self.registration.scope).href:base(u);
  e.respondWith((async()=>{
    const c=await caches.open(V), net=()=>fetch(home?key:e.request).then(r=>{if(r.ok&&r.status===200)c.put(key,r.clone());return r;});
    if(LIVE.test(u.pathname))return net().catch(async()=>(await c.match(key))||Response.error());
    return (await c.match(key))||net();
  })());
});
async function check(){
  const c=await caches.open(V), ks=(await c.keys()).filter(k=>!LIVE.test(k.url)), diff=[];
  for(let i=0;i<ks.length;i+=6)await Promise.all(ks.slice(i,i+6).map(async k=>{
    const r=await fetch(k.url,{cache:'no-cache'}); if(r.status===404)return; if(!r.ok)throw 0;
    const a=new Uint8Array(await r.clone().arrayBuffer()), b=new Uint8Array(await (await c.match(k)).arrayBuffer());
    if(a.length!==b.length||a.some((x,j)=>x!==b[j]))diff.push([k,r]);
  }));
  if(!diff.length)return; await Promise.all(diff.map(([k,r])=>c.put(k,r)));
  (await self.clients.matchAll()).forEach(x=>x.postMessage('updated'));
}
self.addEventListener('message',e=>{ if(e.data==='skip')self.skipWaiting(); else if(e.data==='check')e.waitUntil(check().catch(()=>{})); });
