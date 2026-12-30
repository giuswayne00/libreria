/* Modulo B: galleria 3D, parete, libro aperto, filtri e ricerca. */
{
const LIB=window.LIB=window.LIB||{},$=i=>document.getElementById(i),esc=s=>LIB.esc(s==null?"":String(s));
const calm=matchMedia("(prefers-reduced-motion:reduce)"),wide=matchMedia("(min-width:900px)");
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),STEP=96,BLOCK=30;
const SEC={tutti:"Tutti",articoli:"Articoli",sintesi:"Sintesi"};
const EMPTY={
tutti:["La mensola è vuota","Aggiungi il primo libro, oppure importa le note da Obsidian dal menu."],
 articoli:["Nessun articolo salvato","Raccogli qui gli articoli da ricordare, con il collegamento alla fonte."],
 sintesi:["Nessuna sintesi","Qui stanno le pagine che riassumono libri e citazioni."]};

let sec="tutti",wall=false,query="",list=[],ids="",loading=true,started=false;
let cur=-1,pos=0,vel=0,raf=0,last=0,W=200,half=300,T=[],P=[0];
let focusShelf=false,wallStart=0;
let mounted=new Map(),infoAt=0,infoTimer=0,sayTimer=0,wallN=0,wallIO=null;
let open=null,opener=null,endTimer=0,dragY=0,dragRaf=0,watcher=null,openSig="";

/* ---------- dati ---------- */
const norm=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[’`]/g,"'").trim();
const memo=f=>{const m=new WeakMap();return o=>{let v=m.get(o);if(v===undefined)m.set(o,v=f(o));return v}};
const look=memo(b=>LIB.look(b)),face=memo(b=>LIB.face(b)),vars=memo(b=>LIB.styleVars(b));
const count=memo(b=>b.notes&&LIB.countNotes?LIB.countNotes(b.notes)||0:0);
const hay=memo(b=>norm([b.title,b.author,b.source,b.year,b.quote,(b.tags||[]).join(" "),b.notes].join(" ")));
const hex=s=>/^#[0-9a-f]{6}$/i.test(s)?s:"#16161a";
const lum=c=>{c=hex(c);const f=i=>{const v=parseInt(c.substr(i,2),16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(1)+.7152*f(3)+.0722*f(5)};
const sigOf=b=>b.id+"|"+(b.updated||"")+"|"+b.status+"|"+b.title;
/* Le pagine di sintesi si riconoscono dalla fonte, che resta anche se la nota viene reimportata. */
const sint=b=>b.kind==="altro"&&/^sintesi/i.test(b.source||"");
const has=(b,s)=>s==="tutti"||(s==="articoli"?b.kind==="articolo":s==="sintesi"&&sint(b));
const items=()=>LIB.store.items()||[];
/* Autori uguali vicini, in ordine di cognome; chi non ha autore va in fondo, prima i libri. Gli esempi restano come sono. */
const abc=new Intl.Collator("it",{sensitivity:"base",numeric:true}),KIND=["libro","articolo","altro"];
const autore=memo(b=>{const a=String(b.author||"").split(/,|;|\s+(?:e|&|and|et al\.?)(?=\s|$)/)[0].replace(/\(.*?\)/g,"").trim(),w=a.split(/\s+/);return a?w[w.length-1]+" "+w.slice(0,-1).join(" "):""});
const sorted=a=>a.length&&!a[0].demo?a.sort((x,y)=>{const p=autore(x),q=autore(y);return!p-!q||abc.compare(p,q)||KIND.indexOf(x.kind)-KIND.indexOf(y.kind)||abc.compare(x.title,y.title)}):a;
const byId=id=>LIB.store.get(id)||items().find(b=>b.id===id)||null;
const label=b=>b.kind==="libro"?{letti:"Letto",ora:"In lettura",leggere:"Da leggere"}[b.status]
 :(b.kind==="articolo"?"Articolo":sint(b)?"Sintesi":"Nota")+({ora:" in lettura",leggere:" da leggere"}[b.status]||"");
const stars=b=>{const v=clamp(Math.round(+b.rating||0),0,5);return v?`<span class="stars" role="img" aria-label="Voto ${v} su 5">${"★".repeat(v)}${"☆".repeat(5-v)}</span>`:""};
const prog=b=>clamp(Math.round(+b.progress||0),0,100);
const pct=b=>b.status==="ora"?prog(b):0;
const by=b=>[b.author,b.kind==="libro"?"":b.source,b.year].filter(Boolean).join(", ");
const row=a=>a.filter(Boolean).map(x=>`<span class="nw">${x}</span>`).join("");

/* ---------- selezione ---------- */
/* keep: id da tenere al centro. Se manca, si resta alla stessa altezza della mensola. */
function draw({keep=null,index=null,force=false}={}){
 const all=sorted(items());loading=LIB.store.mode==="caricamento"&&!all.length;
 const next=all.filter(b=>has(b,sec)&&(!query||hay(b).includes(query))),sig=next.map(sigOf).join("\n");
 const same=sig===ids&&!force;
 list=next;ids=sig;
 document.body.classList.toggle("inwall",wall);document.body.classList.toggle("empty",!list.length);
 document.body.classList.toggle("loading",loading);
 for(const e of $("tabs").children)e.setAttribute("aria-pressed",e.dataset.s===sec);
 $("gal").hidden=wall;$("wall").hidden=!wall;$("wallbtn").textContent=wall?"Galleria":"Vedi tutti";
 const err=LIB.store.error?.message||"",wn=$("warn"),mute=!err||!list.length&&!query&&!LIB.store.isDemo?.();
 if(wn.textContent!==err)wn.textContent=err;wn.hidden=mute;
 const demo=!loading&&!!LIB.store.isDemo?.();$("demo").hidden=!demo;document.body.classList.toggle("nodemo",!demo);
 const k=keep==null?-1:list.findIndex(b=>b.id===keep);
 const at=clamp(k>=0?k:index??(query?0:Math.min(2,list.length>>1)),0,Math.max(0,list.length-1));
 if(wall){if(!same||!list.length||!$("wall").firstChild)drawWall();cur=at;return}
 if(same&&mounted.size&&at===cur){place();return}
 drawShelf(at);
}
function emptyHTML(){
 const bad=LIB.store.error?.message;
 if(loading)return `<h2>Apro la libreria…</h2>${bad?`<p>${esc(bad)}</p>`:""}`;
 if(bad&&!items().length)return `<h2>Libreria non raggiungibile</h2><p>${esc(bad)}</p>`;
 if(query)return `<h2>Nessun risultato</h2><p>Niente per “${esc($("q").value.trim())}”${sec==="tutti"?"":" in "+SEC[sec]}.</p><button class="pill go" data-act="clear">Cancella la ricerca</button>`;
 const [t,p]=EMPTY[sec];return `<h2>${t}</h2><p>${p}</p><button class="pill go" data-act="add">Aggiungi</button>`;
}

/* ---------- mensola ---------- */
function measure(){
 const f=$("flow"),w=f.clientWidth;if(!w)return false;
 half=w/2;W=parseFloat(getComputedStyle($("stage").querySelector(".halo")).width)/1.7||W;
 T=new Float64Array(list.length);P=new Float64Array(list.length+1);
 for(let i=0;i<list.length;i++){T[i]=(look(list[i]).spine||34)/220*W+3;P[i+1]=P[i]+T[i]}
 return true;
}
function drawShelf(at){
 const f=$("flow"),n=list.length,st=$("stage"),held=st.contains(document.activeElement);
 for(const e of mounted.values())e.remove();mounted.clear();st.querySelector(".ghosts")?.remove();
 $("track").style.width=`calc(100cqw + ${Math.max(0,n-1)*STEP}px)`;
 const sn=$("snaps");if(sn.childElementCount!==n){let h="";for(let i=0;i<n;i++)h+=`<i class="snap" style="left:${i*STEP}px"></i>`;sn.innerHTML=h}
 $("scrub").hidden=n<9;$("scr").max=Math.max(0,n-1);
 cur=-1;vel=0;clearTimeout(infoTimer);
 if(!n){
  st.insertAdjacentHTML("beforeend",`<div class="ghosts"><i style="height:82%"></i><i style="height:90%"></i><i style="height:76%"></i><b></b><i style="height:88%"></i><i style="height:80%"></i><i style="height:93%"></i></div>`);
  paint("#e9e9ee","#16161a");$("info").innerHTML=emptyHTML();return;
 }
 if(!measure())return;
 f.scrollLeft=at*STEP;
 pos=at;if(!started&&!calm.matches){pos=at-.6;started=true}
 place();kick();if(held)mounted.get(cur)?.focus({preventScroll:true});
}
/* Un segnalibro per ogni appunto, fino a 20: più sono, più diventano sottili e sporgenti.
   L'usura (strappi, pieghe, orecchie, colore sbiadito) nasce dall'id: ogni libro ha sempre la sua. */
const MARKS=20,WORN=[["#ee5a26","#f58a5f","#a83a12"],["#2a48e0","#6d83ee","#172a94"],["#f3eee2","#ffffff","#b9b09c"],["#34343c","#64646e","#141418"]];
const nmarks=b=>Math.min(MARKS,count(b)),far=b=>clamp((nmarks(b)-4)/16,0,1);
function marks(b){
 const n=nmarks(b);if(!n)return"";
 let z=7;for(const c of String(b.id))z=(z*31+c.charCodeAt(0))>>>0;
 const rnd=()=>{z=(z+0x6d2b79f5)>>>0;let t=Math.imul(z^z>>>15,1|z);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296},r=(a,c)=>a+rnd()*(c-a),q=v=>v.toFixed(1);
 const w=18+10*far(b),step=Math.min(39,258/n),h=Math.min(19,step*.74);let s="";
 for(let k=0;k<n;k++){
  const [c,hi,lo]=WORN[k%4],y=21+k*step+r(-.06,.06)*step,x=w-r(0,.24)*(w-6),t=r(-.13,.13)*h,B=y+h,m=6+(x-6)*r(.35,.7),ear=rnd()<.45?Math.min(h*.5,r(3.5,6)):0,up=rnd()<.5;
  /* bordo esterno consumato, con un'orecchia piegata su alcuni */
  const e=[[x-r(0,1.2),y+t],[x-r(.2,2),y+t+h*.3],[x-r(0,1),y+t+h*.55],[x-r(.4,2.2),y+t+h*.8],[x-r(0,1.4),B+t]];
  if(ear&&up)e.splice(0,2,[x-ear,y+t],[x-.4,y+t+ear]);else if(ear)e.splice(3,2,[x-.4,B+t-ear],[x-ear,B+t]);
  const p=a=>a.map(v=>v.map(q).join(" ")).join("L");
  s+=`<path fill="${c}" stroke="${lo}" stroke-width=".5" d="M0 ${q(y)}L${q(m)} ${q(y+t*.5+r(-.5,.5))}L${p(e)}L${q(m-r(0,3))} ${q(B+t*.5+r(-.5,.5))}L0 ${q(B)}Z"/>`
   +`<path stroke="${lo}" stroke-width=".7" opacity=".55" d="M${q(m)} ${q(y+t*.5+.4)}L${q(m-r(-1.5,1.5))} ${q(B+t*.5-.4)}"/><path stroke="${hi}" stroke-width=".9" opacity=".8" d="M${q(m+.9)} ${q(y+t*.5+.6)}L${q(m+.6)} ${q(B+t*.5-.6)}"/>`;
  if(ear)s+=`<path fill="${hi}" stroke="${lo}" stroke-width=".4" d="M${up?p([[x-ear,y+t],[x-.4,y+t+ear],[x-ear*.95,y+t+ear*.9]]):p([[x-ear,B+t],[x-.4,B+t-ear],[x-ear*.95,B+t-ear*.9]])}Z"/>`;
 }
 return `<svg class="tab" aria-hidden="true" viewBox="0 0 ${q(w)} 300" preserveAspectRatio="none" style="--far:${far(b).toFixed(2)}">${s}</svg>`;
}
function mount(i){
 const b=list[i],l=look(b),t=l.spine||34,wrap=false,e=document.createElement("div");
 e.className="bk";e.dataset.n=i;e.setAttribute("role","button");e.tabIndex=i===cur?0:-1;e.setAttribute("aria-label",[b.title,b.author].filter(Boolean).join(", "));
 e.style.cssText=`${vars(b)};--T:calc(var(--W)*${t/220});height:calc(var(--W)*${1.5*(l.h||.95)});z-index:${i+1}`;
 let h=`<div class="sp ${wrap?"kraft":""}"><b>${esc(b.title)}</b><i style="${wrap?"background:"+hex(l.bg):""}"></i></div>`;
 h+=marks(b);
 if(pct(b))h+=`<div class="rib" style="height:${clamp(pct(b),8,100)}%"></div>`;
 e.innerHTML=h;$("stage").append(e);mounted.set(i,e);return e;
}
/* La copertina, con il suo disegno, esiste solo per i titoli vicini al centro. */
/* mode: 0 niente, 1 copertina leggera mentre si corre, 2 copertina vera. */
function setFront(e,i,mode){
 const now=e._m||0;if(now===mode||(now===2&&mode===1))return;
 e._f?.remove();e._f=e._g=e._b=null;e._m=mode;if(!mode)return;
 const d=document.createElement("div");
 if(mode===1){d.className="front lite";d.textContent=list[i].title;e.append(d);e._f=d;return}
 d.className="front";d.innerHTML=face(list[i])+'<span class="gl"><i></i></span>';
 e.querySelector(".sp").after(d);e._f=d;e._g=d.lastChild.firstChild;e._b=d.querySelector(".foil .ti");
}
const ease=d=>{d=Math.max(0,1-Math.abs(d));return d*d*(3-2*d)};
function place(){
 const n=list.length;if(!n||T.length!==n)return;
 const a=clamp(Math.floor(pos),0,n-1),z=Math.min(n-1,a+1),oa=ease(a-pos),oz=z>a?ease(z-pos):0;
 const room=i=>W*1.24-T[i]+far(list[i])*30; // chi ha segnalibri lunghi scosta di più i vicini
 const ea=room(a)*oa,ez=z>a?room(z)*oz:0;
 const cx=i=>P[i]+T[i]/2+(i>a?ea:i===a?ea/2:0)+(z>a?(i>z?ez:i===z?ez/2:0):0);
 const ca=cx(a),m=ca+(cx(z)-ca)*clamp(pos-a,0,1)+(pos<0?pos*60:pos>n-1?(pos-n+1)*60:0),lean=clamp(vel*.9,-7,7),edge=half+40,quick=Math.abs(vel)>11;let made=0;
 let lo=a,hi=z;while(lo>0&&cx(lo-1)-m>-edge)lo--;while(hi<n-1&&cx(hi+1)-m<edge)hi++;
 for(const [i,e] of mounted)if(i<lo-2||i>hi+2){e.remove();mounted.delete(i)}
 for(let i=lo;i<=hi;i++){
  const e=mounted.get(i)||mount(i),d=i-pos,k=i===a?oa:i===z?oz:0,x=cx(i)-m,ad=Math.abs(d);
  if(quick?ad<1:ad<1.6){
   /* una sola copertina vera per fotogramma, salvo quella che si vede */
   if(quick)setFront(e,i,1);else if(e._m!==2&&(ad<.6||!made||!vel)){made++;setFront(e,i,2)}
  }else if(ad>3)setFront(e,i,0);
  const r=90-70*k-Math.atan(x/1300)*57.2958*(1-k),q=Math.sin(r*Math.PI/180);
  e.style.transform=`translate3d(${x.toFixed(1)}px,${(-10*k).toFixed(1)}px,${(70*k-W/2*q).toFixed(1)}px) rotateZ(${(lean*(1-k)*.6).toFixed(2)}deg) rotateY(${(r+lean*k*1.6).toFixed(2)}deg)`;
  if(k>0&&e._g){e._g.style.transform=`translateX(${(d*55).toFixed(1)}%)`;
   if(e._b){const g=(.5+d*.9).toFixed(2);if(e._bg!==g){e._bg=g;e._b.style.setProperty("--g",g)}}}
 }
 const y=clamp(Math.round(pos),0,n-1);if(y!==cur)pick(y);
}
function pick(y){
 const old=mounted.get(cur),e=mounted.get(y);if(old)old.tabIndex=-1;if(e)e.tabIndex=0;
 cur=y;if(focusShelf)e?.focus({preventScroll:true});clearTimeout(infoTimer);
 /* scorrendo veloce il testo sotto cambia al massimo ogni 150 ms */
 const wait=Math.abs(vel)>7?150-(performance.now()-infoAt):0;
 if(wait>0)infoTimer=setTimeout(info,wait);else info();
}
function paint(c,k){
 const s=[c,k,lum(c)>.7?(lum(k)>.7?"#16161a":k):c];
 for(const id of["floor","demo","warn"]){$(id).style.setProperty("--c",s[0]);$(id).style.setProperty("--k",s[1])}
 $("tabs").style.setProperty("--u",s[2]);
}
function info(){
 infoAt=performance.now();for(const id of["floor","demo","warn"])$(id).classList.toggle("fast",Math.abs(vel)>9);const b=list[cur];if(!b||wall)return;
 const l=look(b),bg=hex(l.bg),ink=hex(l.ink),flip=lum(bg)>.93;paint(flip?ink:bg,flip?bg:ink);
 const h=$("info").querySelector("h2");
 if(Math.abs(vel)>9&&h&&$("open")){/* di corsa basta il titolo; il resto arriva quando si rallenta */
  h.textContent=b.title;h.style.setProperty("--f",l.font);$("open").dataset.b=b.id;$("num").textContent=`${cur+1} / ${list.length}`;$("scr").value=cur;
  infoTimer=setTimeout(info,170);return}
 const n=count(b),p=pct(b),wrap=b.status==="leggere",len=b.title.length;
 const extra=p?`Sei al ${p}%`:wrap&&!n?"":n?`${n} ${n===1?"appunto":"appunti"}`:"Nessuna nota ancora";
 const hs=len>70?"clamp(19px,3.6vw,32px)":len>34?"clamp(25px,4.8vw,42px)":"";
 const held=document.activeElement?.id==="open";
 $("info").innerHTML=`<h2 style="--f:${l.font.replace(/"/g,"'")};${hs?"--hs:"+hs:""}">${esc(b.title)}</h2>${by(b)?`<p class="by">${esc(by(b))}</p>`:""}<p>${row([label(b),stars(b),extra])}</p><button id="open" class="pill" data-b="${esc(b.id)}">${n?"Apri le note":"Apri"}</button>`;
 if(held)$("open").focus({preventScroll:true});
 $("prev").setAttribute("aria-disabled",cur===0);$("next").setAttribute("aria-disabled",cur===list.length-1);
 if(!$("scrub").hidden){if(+$("scr").value!==cur)$("scr").value=cur;$("num").textContent=`${cur+1} / ${list.length}`;$("scr").setAttribute("aria-valuetext",`${b.title}, ${cur+1} di ${list.length}`)}
 clearTimeout(sayTimer);sayTimer=setTimeout(()=>{if($("flow").contains(document.activeElement)||["prev","next"].includes(document.activeElement?.id))$("say").textContent=[b.title,b.author].filter(Boolean).join(", ")},600);
}
function kick(){if(!raf&&!wall){last=performance.now();raf=requestAnimationFrame(tick)}}
/* Una molla insegue lo scorrimento: ogni nuovo gesto la riprende con la velocità che ha. */
function tick(t){
 raf=0;if(wall||!list.length)return;
 const g=$("flow").scrollLeft/STEP,dt=clamp((t-last)/1000,.004,.034);last=t;
 if(calm.matches){pos=g;vel=0}
 else{if(Math.abs(g-pos)>7){pos=g-Math.sign(g-pos)*7;vel=clamp(vel,-60,60)}
  for(let j=0;j<4;j++){vel+=((g-pos)*210-vel*21)*dt/4;pos+=vel*dt/4}}
 if(Math.abs(g-pos)<.0008&&Math.abs(vel)<.004){pos=g;vel=0;place();focusShelf=false}else{place();raf=requestAnimationFrame(tick)}
}
/* Lo scorrimento salta subito alla meta: il movimento visibile è solo quello della molla. */
let aim=-1,aimTimer=0;
function go(n){n=clamp(n,0,list.length-1);aim=n;clearTimeout(aimTimer);aimTimer=setTimeout(()=>aim=-1,400);$("flow").scrollLeft=n*STEP;kick()}
const step=d=>go((aim>=0?aim:cur)+d);

/* ---------- parete ---------- */
const cell=b=>`<button class="it" data-b="${esc(b.id)}"><div class="fr" aria-hidden="true">${marks(b)}${face(b)}</div><p>${esc(b.title)}</p>${b.author?`<span class="sub">${esc(b.author)}</span>`:""}<span class="sub">${row([label(b),stars(b)])}</span></button>`;
function drawWall(){
 const w=$("wall");wallIO?.disconnect();
 if(!wallN||wallStart>=list.length)wallStart=0;
 const n=Math.max(wallStart+BLOCK,wallN);
 if(!list.length){wallN=0;w.innerHTML=`<div class="blank">${emptyHTML()}</div>`;return}
 wallN=Math.min(n,list.length);w.innerHTML=(wallStart?'<button class="pill soft" data-act="earlier">Titoli precedenti</button>':"")+list.slice(wallStart,wallN).map(cell).join("");
 const more=()=>{
  if(wallN>=list.length)return;const s=document.createElement("i");w.append(s);
  wallIO=new IntersectionObserver(e=>{if(!wall||!s.isConnected||!e.some(x=>x.isIntersecting))return;wallIO.disconnect();
   s.insertAdjacentHTML("beforebegin",list.slice(wallN,wallN+BLOCK).map(cell).join(""));s.remove();wallN=Math.min(list.length,wallN+BLOCK);more()},{rootMargin:"900px"});
  wallIO.observe(s)};
 more();
}
const wallCell=id=>[...$("wall").children].find(e=>e.dataset.b===id);

/* ---------- libro aperto ---------- */
function pageHTML(b){
 const l=look(b),p=pct(b),u=/^https:\/\//i.test(b.url||"")?b.url:"";let host="";try{host=u&&new URL(u).hostname.replace(/^www\./,"")}catch{}
 const notes=b.notes&&b.notes.trim()?LIB.renderNotes(b.notes):`<h3>${b.status==="leggere"?"Ancora da leggere":"Nessuna nota ancora"}</h3><p>${b.demo?"Le tue note di Obsidian compariranno su questa pagina.":"Scrivila con Modifica, oppure importala da Obsidian."}</p>`;
 return `<h2 id="dt">${esc(b.title)}</h2>${by(b)?`<p class="by">${esc(by(b))}</p>`:""}<p class="st">${row([label(b),stars(b),b.pages?`${esc(b.pages)} pagine`:""])}</p>`
 +(p?`<p>Sei al ${p}%${+b.pages?`, circa a pagina ${Math.round(b.pages*p/100)}`:""}</p><div class="bar" role="progressbar" aria-label="Avanzamento" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}"><i style="width:${p}%"></i></div>`:"")
 +(host?`<p><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">Leggi su ${esc(host)}</a></p>`:"")
 +(b.quote?`<p class="mine">${esc(b.quote)}</p>`:"")
 +`<div class="notes">${notes}</div>`
 +((b.tags||[]).length?`<p class="tags">${b.tags.map(t=>`<span>${esc(String(t).replace(/^#/,""))}</span>`).join("")}</p>`:"")
 +(b.path?`<p class="path">Nota in Obsidian: ${esc(b.path)}</p>`:"");
}
function inside(b){
 const q=b.quote||"",s=q.length>220?20:q.length>120?25:34;
 return `<q style="--qs:${s}px">${esc(q||"Qui andrà la tua frase preferita.")}</q><span>${q?"La tua frase":"Ancora da scegliere"}</span>`;
}
let saver=null;
/* Scarica il libro aperto come nota .md, da mettere nella cartella di Obsidian. */
async function noteFile(id){
 const b=byId(id),d=await saver,B=$("md");if(!b||!d||B.disabled)return;B.disabled=true;
 try{await d.save({filename:LIB.noteName(b),data:LIB.toMarkdown(b)});LIB.toast("Nota pronta: mettila nella cartella dei libri di Obsidian.")}
 catch(e){if(e?.code!=="declined")LIB.toast("Da qui non riesco a scaricare la nota. Riprova dal browser o dal computer.")}
 finally{B.disabled=false}
}
function fill(b){
 const D=$("book");D.style.cssText=vars(b);
 if(!D.firstChild)D.innerHTML=`<div class="bg" data-act="shut"></div><div class="desk"><div class="vol"><div class="page" tabindex="0"></div><div class="lid" aria-hidden="true"><div class="cap"></div><div class="in"></div></div></div></div><div class="bars"><button class="pill" id="md" hidden>Scarica nota</button><button class="pill" id="edit">Modifica</button><button class="pill" id="shut">Chiudi</button></div>`;
 const e=s=>D.querySelector(s);e(".bg").innerHTML=LIB.scene(b);e(".page").innerHTML=pageHTML(b);e(".cap").innerHTML=LIB.cover(b);e(".in").innerHTML=inside(b);
 $("edit").hidden=!!b.demo;$("edit").dataset.id=b.id;$("md").dataset.id=b.id;
 if(!saver)saver=(async()=>{try{return await window.claude?.use?.("downloads")||null}catch{return null}})();
 saver.then(d=>{$("md").hidden=!d||!!b.demo});openSig=JSON.stringify(b);
}
const shell=()=>[$("head"),$("gal"),$("wall"),$("demo"),$("warn")];
/* Posa di partenza e di arrivo: il libro sulla mensola, o la sua copertina sulla parete. */
function pose(id){
 const D=$("book"),v=D.querySelector(".vol"),i=list.findIndex(b=>b.id===id);
 const src=wall?wallCell(id)?.querySelector(".fr"):mounted.get(i)?._f,r=src?.getBoundingClientRect(),s=v.style;
 if(!r||!r.width||r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth){for(const k of["--x","--y","--sx","--sy","--r"])s.removeProperty(k);return}
 /* offset* non risente delle trasformazioni in corso */
 const w=v.offsetWidth,h=v.offsetHeight,turn=wall?0:20,c=Math.cos(turn*Math.PI/180);
 s.setProperty("--x",(r.left+r.width/2-v.offsetLeft-w/2).toFixed(1)+"px");s.setProperty("--y",(r.top+r.height/2-v.offsetTop-h/2).toFixed(1)+"px");
 s.setProperty("--sx",(r.width/c/w).toFixed(4));s.setProperty("--sy",(r.height/h).toFixed(4));s.setProperty("--r",turn+"deg");
}
const shelfBook=id=>mounted.get(list.findIndex(b=>b.id===id));
const present=on=>{for(const e of mounted.values())e.classList.remove("away");if(on)shelfBook(on)?.classList.add("away")};
function openBook(id){
 const b=byId(id);if(!b)return false;const D=$("book"),was=open;
 if(was===id)return true;
 clearTimeout(endTimer);
 const back=!was&&!D.hidden&&D.dataset.id===id;/* si stava chiudendo: torna indietro da dov'è */
 if(!was)opener=document.activeElement;
 open=id;D.dataset.id=id;
 if(!wall){const i=list.findIndex(x=>x.id===id);if(i>=0&&i!==cur){$("flow").scrollLeft=i*STEP;pos=i;vel=0;place()}}
 if(!back){
  fill(b);D.querySelector(".page").scrollTop=0;
  if(was){/* da un collegamento: il libro resta aperto e cambia pagina */
   if(!calm.matches)for(const e of[D.querySelector(".page").children,D.querySelector(".in").children,D.querySelector(".bg").children].flatMap(x=>[...x]))e.animate({opacity:[0,1]},{duration:220,easing:"ease-out"});
  }else{D.classList.remove("open","again");D.hidden=false;setDrag(0);D.querySelector(".vol").style.transition="none";pose(id);D.offsetWidth;D.querySelector(".vol").style.transition="";D.offsetWidth}
 }
 present(id);D.classList.toggle("again",back);D.classList.add("open");
 for(const e of shell())e.inert=true;
 if(!watcher&&window.CloseWatcher)try{watcher=new CloseWatcher();watcher.onclose=()=>{watcher=null;closeBook()}}catch{watcher=null}
 D.querySelector(".page").focus({preventScroll:true});
 return true;
}
function closeBook(v=0){
 if(!open)return;const D=$("book"),id=open;open=null;
 watcher?.destroy();watcher=null;
 pose(id);D.classList.remove("drag","open","again");D.querySelector(".bg").style.opacity="";D.querySelector(".bg").style.transition="";
 springDrag(v);
 for(const e of shell())e.inert=false;
 const f=opener&&opener.isConnected&&opener!==document.body&&!opener.closest("[hidden]")?opener:wall?wallCell(id):$("open");f?.focus?.({preventScroll:true});
 clearTimeout(endTimer);
 const done=()=>{if(open)return;D.hidden=true;D.querySelector(".bg").innerHTML=""};
 endTimer=setTimeout(()=>{present(null);endTimer=setTimeout(done,120)},calm.matches?80:370);
}
/* trascinamento verso il basso */
function setDrag(y){dragY=y;const D=$("book"),d=D.querySelector(".desk");if(d)d.style.transform=y?`translate3d(0,${y.toFixed(1)}px,0)`:""}
function fade(){const g=$("book").querySelector(".bg");g.style.transition="none";g.style.opacity=clamp(1-dragY/innerHeight*1.1,.15,1).toFixed(3)}
function springDrag(v){
 cancelAnimationFrame(dragRaf);if(!dragY&&!v)return;if(calm.matches){setDrag(0);return}
 let t0=performance.now();
 const f=t=>{const dt=clamp((t-t0)/1000,.004,.034);t0=t;for(let j=0;j<4;j++){v+=(-dragY*260-v*30)*dt/4;dragY+=v*dt/4}
  if(Math.abs(dragY)<.3&&Math.abs(v)<5){setDrag(0);if(open){const g=$("book").querySelector(".bg");g.style.opacity="";g.style.transition=""}return}
  setDrag(dragY);if(open)fade();dragRaf=requestAnimationFrame(f)};
 dragRaf=requestAnimationFrame(f);
}
function gestures(){
 const D=$("book");let s=null;
 D.addEventListener("touchstart",e=>{
  if(!open||e.touches.length>1){if(s?.on)springDrag(0);s=null;return}
  const p=e.target.closest(".page"),t=e.touches[0];cancelAnimationFrame(dragRaf);
  s={x:t.clientX,y:t.clientY,base:dragY,page:p,on:dragY>1,v:0,ly:t.clientY,lt:e.timeStamp,bar:e.target.closest(".bars")};
 },{passive:true});
 D.addEventListener("touchmove",e=>{
  if(!s||s.no||s.bar)return;const t=e.touches[0],dx=t.clientX-s.x,dy=t.clientY-s.y;
  if(!s.on){
   if(!dx&&!dy)return;
   if(Math.abs(dx)>Math.abs(dy)||dy<0||(s.page&&s.page.scrollTop>0)||!e.cancelable||getSelection()?.toString()){s.no=true;return}
   s.on=true;s.y=t.clientY;
  }
  if(e.cancelable)e.preventDefault();
  const dt=Math.max(e.timeStamp-s.lt,4);s.v=(t.clientY-s.ly)/dt*1000;s.ly=t.clientY;s.lt=e.timeStamp;
  const y=s.base+t.clientY-s.y;setDrag(y<0?y*.2:y);fade();
 },{passive:false});
 const end=(e,cancel)=>{
  if(!s)return;const g=s;s=null;if(!g.on){if(dragY)springDrag(0);return}
  const v=cancel||e.timeStamp-g.lt>50?0:g.v;
  if(!cancel&&v>-200&&(dragY>innerHeight*.24||(v>550&&dragY>12)))closeBook(clamp(v,0,2600));else springDrag(clamp(v,-2600,2600));
 };
 D.addEventListener("touchend",e=>end(e,false));D.addEventListener("touchcancel",e=>end(e,true));
 D.addEventListener("wheel",e=>{if(!e.target.closest(".page"))e.preventDefault()},{passive:false});
}
function follow(name){
 const path=v=>String(v||"").normalize("NFC").split("#")[0].replace(/\.md$/i,"").trim().toLowerCase();
 const target=path(name),all=items(),exact=all.filter(b=>path(b.path)===target);
 const key=norm(target);
 const matches=exact.length?exact:target.includes("/")?[]:all.filter(b=>norm(b.title)===key||norm(path(b.path).split("/").pop())===key);
 if(matches.length===1)openBook(matches[0].id);
 else LIB.toast(matches.length?"Più note con questo nome. Specifica la cartella.":"Nota assente: "+name);
}

/* ---------- messaggi ---------- */
let toastTimer=0;
LIB.toast=LIB.toast||(s=>{const t=$("toast");t.textContent=s;t.classList.add("on");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("on"),3600)});

/* ---------- avvio ---------- */
function setSection(s){if(sec===s)return;const id=list[cur]?.id;sec=s;wallN=0;if(wall)scrollTo(0,0);draw({keep:id});
 const T=$("tabs"),b=T.querySelector(`[data-s=${s}]`);T.scrollTo({left:b.offsetLeft-T.offsetLeft-(T.clientWidth-b.offsetWidth)/2,behavior:calm.matches?"auto":"smooth"})}
function search(){const q=norm($("q").value);if(q===query)return;const id=list[cur]?.id;query=q;wallN=0;draw({keep:id})}
function init(){
 $("tabs").innerHTML=Object.entries(SEC).map(([k,n])=>`<button data-s="${k}">${n}</button>`).join("");
 gestures();
 document.addEventListener("pointerdown",()=>focusShelf=false,true);
 document.addEventListener("focusin",e=>{if(!e.target.closest(".bk"))focusShelf=false});
 document.addEventListener("click",e=>{
  const x=e.target.closest("button,.bk,[data-act],[data-wiki]");if(!x)return;const d=x.dataset;
  if(d.wiki!=null){follow(d.wiki);return}
  if(x.closest("#book")){if(x.id==="shut"||d.act==="shut")closeBook();else if(x.id==="edit")LIB.editor.open(d.id);else if(x.id==="md")noteFile(d.id);return}
  if(x.id==="add"||d.act==="add")LIB.editor?.open();
  else if(x.id==="menu")LIB.menu?.open();
  else if(d.act==="import")(LIB.importUI||LIB.menu)?.open();
  else if(d.act==="clear"){$("q").value="";search();$("q").focus()}
  else if(x.id==="wallbtn"){const id=list[cur]?.id;wall=!wall;wallStart=wall?Math.max(0,cur-BLOCK):0;wallN=wall?Math.max(BLOCK,cur+BLOCK):0;
   if(!wall){wallIO?.disconnect();$("wall").replaceChildren()}draw({keep:id,force:true});scrollTo(0,0);const c=wall&&id&&wallCell(id);if(c&&c.getBoundingClientRect().bottom>innerHeight)c.scrollIntoView({block:"center"})}
  else if(d.act==="earlier"){
   const first=$("wall").querySelector(".it");
   wallStart=Math.max(0,wallStart-BLOCK);drawWall();
   const prior=wallCell(first.dataset.b)?.previousElementSibling;
   prior?.focus();prior?.scrollIntoView({block:"center"});
  }
  else if(x.closest("#tabs")&&d.s)setSection(d.s);
  else if(x.id==="prev")step(-1);else if(x.id==="next")step(1);
  else if(x.closest("#info,#wall")&&d.b!=null){if(wall)cur=Math.max(0,list.findIndex(b=>b.id===d.b));openBook(d.b)}
  else if(x.classList.contains("bk")){if(+d.n===cur)openBook(list[cur].id);else go(+d.n)}
 });
 document.addEventListener("keydown",e=>{
  if(document.querySelector("dialog[open]"))return;
  if(open){
   if(e.key==="Escape"&&!watcher){e.preventDefault();closeBook()}
   if(e.key==="Tab"){/* il fuoco resta nel libro */
    const f=[...$("book").querySelectorAll(".page,.page a,.page button,.bars button:not([hidden])")],i=f.indexOf(document.activeElement);
    if(e.shiftKey?i<=0:i===f.length-1||i<0){e.preventDefault();f[e.shiftKey?f.length-1:0].focus()}}
   return}
  if(wall||!list.length||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||e.target.closest?.("#tabs")||e.altKey||e.ctrlKey||e.metaKey)return;
  const m={ArrowLeft:()=>step(-1),ArrowRight:()=>step(1),Home:()=>go(0),End:()=>go(list.length-1),PageUp:()=>step(-10),PageDown:()=>step(10)}[e.key];
  if(m){e.preventDefault();focusShelf=e.target.classList.contains("bk");m()}
  if((e.key==="Enter"||e.key===" ")&&e.target.classList?.contains("bk")){e.preventDefault();openBook(list[cur].id)}
 });
 let qt=0;$("q").addEventListener("input",()=>{clearTimeout(qt);qt=setTimeout(search,140)});
 $("q").addEventListener("keydown",e=>{if(e.key==="Enter"){clearTimeout(qt);search();$("q").blur()}});
 $("flow").addEventListener("scroll",kick,{passive:true});
 $("scr").addEventListener("input",e=>{$("flow").scrollLeft=+e.target.value*STEP;kick()});
 new ResizeObserver(()=>{if(wall||!list.length)return;const at=cur<0?0:cur;if(measure()){if(!mounted.size)drawShelf(at);else{if(!raf){$("flow").scrollLeft=at*STEP;pos=at}place()}}}).observe($("flow"));
 draw();
 const h=window.claude?.hot;
 h?.snapshot?.(()=>({sec,wall,q:$("q").value,id:list[cur]?.id,cur,open,y:scrollY}));
 h?.ready?.(d=>{if(!d||!SEC[d.sec])return;sec=d.sec;wall=!!d.wall;$("q").value=d.q||"";query=norm(d.q);restore=d;draw({keep:d.id,index:d.cur,force:true});resume()});
}
let restore=null;
function resume(){if(!restore||loading)return;const d=restore;if(d.id&&!byId(d.id)&&LIB.store.mode==="caricamento")return;restore=null;draw({keep:d.id,index:d.cur});if(d.wall)scrollTo(0,d.y||0);if(d.open&&!open)openBook(d.open)}
/* I dati sono cambiati: si aggiorna ciò che si vede, senza spostare la mensola né chiudere il libro. */
function refresh(){
 const y=scrollY,id=list[cur]?.id;
 draw({keep:id,index:cur<0?undefined:cur});if(wall)scrollTo(0,y);
 if(open){const b=byId(open);if(!b)closeBook();else if(JSON.stringify(b)!==openSig){const p=$("book").querySelector(".page"),t=p.scrollTop;fill(b);p.scrollTop=t}
  if(open){present(open)}}
 resume();
}
LIB.gallery={init,refresh};LIB.openBook=openBook;LIB.closeBook=closeBook;
}
