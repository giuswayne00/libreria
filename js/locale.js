/* Archivio sul dispositivo: stessa interfaccia usata dalla libreria, ma i dati restano in IndexedDB. Ciò che si aggiunge qui non viene inviato in rete. */
{
const apri=new Promise((ok,no)=>{const r=indexedDB.open("libreria-personale",1);r.onupgradeneeded=()=>r.result.createObjectStore("items");r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
apri.catch(()=>{});
const errore=e=>Object.assign(new Error(String(e?.message||e)),{code:e?.name==="QuotaExceededError"?"quota_exceeded":"unavailable"});
const fai=(modo,f)=>apri.then(d=>new Promise((ok,no)=>{const t=d.transaction("items",modo),r=f(t.objectStore("items"));t.oncomplete=()=>ok(r?.result);t.onerror=t.onabort=()=>no(t.error)})).catch(e=>{throw errore(e)});
/* Libri inclusi nell'app (dati/raccolta.json): entrano da soli al primo avvio. Agli aggiornamenti arrivano solo le novità:
   ciò che è stato modificato o eliminato sul dispositivo non viene toccato. */
const CHI="libreria-inclusi";
const semina=apri.then(async d=>{
 const r=await fetch("dati/raccolta.json");if(!r.ok)return;const{date,items}=await r.json();
 let v={};try{v=JSON.parse(localStorage.getItem(CHI))||{}}catch{}
 if(v.date===date)return;const visti=v.visti||{};
 await new Promise((ok,no)=>{const t=d.transaction("items","readwrite"),s=t.objectStore("items");
  for(const x of items){const q=s.get(x.id);q.onsuccess=()=>{const io=q.result,prima=visti[x.id];
   if(io?prima&&io.updated===prima&&prima!==x.updated:!prima)s.put(x,x.id);
   visti[x.id]=!io||io.updated===prima?x.updated:prima||x.updated}}
  t.oncomplete=ok;t.onerror=t.onabort=()=>no(t.error)});
 localStorage.setItem(CHI,JSON.stringify({date,visti}));
}).catch(e=>console.warn("raccolta",e));
const snap=(id,d)=>({id,exists:d!==undefined,data:()=>d,metadata:{fromCache:false,hasPendingWrites:false}});
const ascolti=new Set(),canale="BroadcastChannel"in self?new BroadcastChannel("libreria"):null;
const tutti=()=>apri.then(d=>new Promise((ok,no)=>{const t=d.transaction("items"),s=t.objectStore("items"),k=s.getAllKeys(),v=s.getAll();t.oncomplete=()=>ok(k.result.map((id,n)=>[id,v.result[n]]));t.onerror=()=>no(t.error)})).catch(e=>{throw errore(e)});
let timer=0;
const avvisa=()=>{clearTimeout(timer);timer=setTimeout(async()=>{try{const s=lista(await tutti());ascolti.forEach(a=>a.ok(s))}catch(e){ascolti.forEach(a=>a.no?.(e))}},30)};
const lista=r=>({docs:r.map(([i,d])=>snap(i,d)),size:r.length,empty:!r.length,metadata:{fromCache:false,hasPendingWrites:false}});
if(canale)canale.onmessage=avvisa;
const scritto=()=>{avvisa();canale?.postMessage(1)};
const doc=id=>({id,get:async()=>snap(id,await fai("readonly",s=>s.get(id))),set:async d=>{await fai("readwrite",s=>s.put(structuredClone(d),id));scritto()},delete:async()=>{await fai("readwrite",s=>s.delete(id));scritto()}});
const query=(da="",max=1/0)=>({where:(c,o,v)=>query(o===">"?v:da,max),orderBy:()=>query(da,max),limit:n=>query(da,n),
 get:async()=>lista((await tutti()).filter(([i])=>i>da).slice(0,max)),
 onSnapshot:(ok,no)=>{const a={ok,no};ascolti.add(a);tutti().then(r=>ascolti.has(a)&&ok(lista(r)),e=>no?.(e));return()=>ascolti.delete(a)},doc});
const FOTO="libreria-foto",via=id=>new URL("_blob/"+id,document.baseURI).href;
const assets={upload:async(b,{type})=>{const id="f"+Array.from(crypto.getRandomValues(new Uint8Array(10)),x=>x.toString(16).padStart(2,"0")).join("");await(await caches.open(FOTO)).put(via(id),new Response(b,{headers:{"content-type":type}}));return{id}},delete:async id=>{await(await caches.open(FOTO)).delete(via(id))}};
const downloads={save:async({filename,data})=>{const f=new File([data],filename,{type:"application/json"});
 if(matchMedia("(pointer:coarse)").matches&&navigator.canShare?.({files:[f]})){try{return await navigator.share({files:[f]})}catch(e){if(e.name==="AbortError")throw{code:"declined"}}}
 const a=document.createElement("a");a.href=URL.createObjectURL(f);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)}};
window.claude={use:async n=>n==="db"?(await apri,await semina,{collection:()=>query(),doc:p=>doc(p.split("/").pop())}):n==="assets"&&"caches"in self?assets:n==="downloads"?downloads:null};
navigator.storage?.persist?.().catch(()=>{});
if("serviceWorker"in navigator){
 // nuova versione appena scaricata: si ricarica subito, ma solo all'avvio e se non è aperto nulla
 const c=navigator.serviceWorker.controller,t0=performance.now();
 navigator.serviceWorker.addEventListener("controllerchange",()=>{if(c&&performance.now()-t0<15e3&&!document.querySelector("dialog[open],#book:not([hidden])")&&!document.getElementById("q").value)location.reload()});
 addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(e=>console.warn(e)));
}
}
