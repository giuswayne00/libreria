// Modulo D: aggiungi/modifica, importa da Obsidian, menu.
window.LIB=window.LIB||{};
{
const esc=s=>LIB.esc(s==null?"":String(s));
const pl=(n,uno,molti)=>`${n.toLocaleString("it-IT")} ${n===1?uno:molti}`;
const KIND={libro:"Libro",articolo:"Articolo",altro:"Altro"};
const STATUS={leggere:"Da leggere",ora:"In lettura",letti:"Letto"};
const COLORS=[["#ff5a1f","Arancione"],["#1238ff","Blu"],["#f5f4f0","Bianco"],["#9db8ff","Azzurro"],["#b8330a","Ruggine"],["#ffc2a3","Pesca"],["#2b2b33","Grafite"]];
const isHex=c=>/^#[0-9a-f]{6}$/i.test(c||"");
const READONLY="In questa vista la libreria è in sola lettura: qui non si può salvare. Aprila da claude.ai o dall'app Claude con il tuo account.";
const mode=()=>LIB.store?.mode||"caricamento";
const blocked=()=>mode()==="sola-lettura"?READONLY:mode()==="caricamento"?LIB.store?.error?.message||"La libreria si sta ancora caricando. Aspetta un momento.":"";
const own=()=>(LIB.store?.items?.()||[]).filter(i=>!i.demo);
const uid=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2,10);
const notice=()=>blocked()||LIB.store?.error?.message||"";
const errText=e=>" "+(e?.message?String(e.message).slice(0,240):"Riprova.");
const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
const watch=fn=>{const off=LIB.store?.subscribe?.(fn);return()=>{if(typeof off==="function")off()}};
const mem={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},
 set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}},
 del(k){try{localStorage.removeItem(k)}catch{}}};

const toast=t=>LIB.toast?.(t);

/* ---------- finestra comune ---------- */
// guard(): restituisce true se la chiusura va fermata (e mostra la domanda)
function panel({title,cls="",width,guard,onClose}){
 const d=document.createElement("dialog"),tid="pn"+uid().slice(0,8);
 d.className="pn "+cls;d.setAttribute("aria-labelledby",tid);if(width)d.style.setProperty("--w",width+"px");
 d.innerHTML=`<div class="pn-h"><h2 id="${tid}" tabindex="-1" autofocus>${esc(title)}</h2><button type="button" class="pn-btn" data-pn="close">Chiudi</button></div><div class="pn-b"></div><div class="pn-f"></div>`;
 document.body.append(d);
 const p={el:d,body:d.querySelector(".pn-b"),foot:d.querySelector(".pn-f"),asking:null,
  title(t){d.querySelector("h2").textContent=t},
  close(){d.close()},
  tryClose(){if(p.asking)return p.asking();if(!guard?.())d.close()},
  // domanda dentro la pagina, al posto dei pulsanti in basso
  ask(text,buttons){
   const back=document.activeElement,kids=[...p.foot.children],box=document.createElement("div");
   box.className="pn-ask";box.setAttribute("role","alertdialog");box.setAttribute("aria-label",text);
   box.innerHTML=`<p>${esc(text)}</p><div class="pn-row">${buttons.map((b,i)=>`<button type="button" class="pn-btn ${b.kind||""}" data-i="${i}">${esc(b.label)}</button>`).join("")}</div>`;
   kids.forEach(k=>k.hidden=true);p.foot.append(box);p.body.inert=true;
   p.asking=()=>{box.remove();kids.forEach(k=>k.hidden=k.dataset.off==="1");p.body.inert=false;p.asking=null;back?.focus?.()};
   box.onclick=e=>{const b=e.target.closest("[data-i]");if(b){p.asking();buttons[b.dataset.i].run?.()}};
   box.querySelector("button").focus();
  }};
 // la tastiera del telefono riduce visualViewport, non sempre dvh
 const vv=window.visualViewport,fit=()=>{if(vv&&vv.scale<1.05){d.style.setProperty("--vh",vv.height+"px");d.style.translate=`0 ${vv.offsetTop}px`}};
 vv?.addEventListener("resize",fit);vv?.addEventListener("scroll",fit);fit();
 d.addEventListener("cancel",e=>{if(e.target!==d)return;e.preventDefault();p.tryClose()});
 let downOut=false;
 d.addEventListener("pointerdown",e=>downOut=e.target===d);
 d.addEventListener("click",e=>{
  if(e.target.closest("[data-wiki]")){e.preventDefault();e.stopPropagation();return}
  if(e.target.closest("[data-pn=close]")||(e.target===d&&downOut))p.tryClose();
 });
 d.addEventListener("keydown",e=>e.stopPropagation()); // le frecce non devono muovere la galleria
 d.addEventListener("close",e=>{if(e.target!==d)return;vv?.removeEventListener("resize",fit);vv?.removeEventListener("scroll",fit);onClose?.();setTimeout(()=>d.remove(),300)});
 d.showModal();
 return p;
}

/* ---------- foto ---------- */
const readURL=blob=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(r.error);r.readAsDataURL(blob)});
async function shrink(file){
 let img;
 try{img=await createImageBitmap(file)}
 catch{img=new Image();img.src=await readURL(file);await img.decode()}
 const s=Math.min(1,900/Math.max(img.width,img.height)),c=document.createElement("canvas");
 c.width=Math.max(1,Math.round(img.width*s));c.height=Math.max(1,Math.round(img.height*s));
 const g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);
 return new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error("immagine non leggibile")),"image/jpeg",.85));
}
const toBlob=url=>{const [h,b]=url.split(","),s=atob(b);return new Blob([Uint8Array.from(s,c=>c.charCodeAt(0))],{type:/data:([^;]+)/.exec(h)[1]})};

/* ---------- aggiungi / modifica ---------- */
const LF=s=>String(s??"").replace(/\r\n?/g,"\n");
const toForm=i=>({kind:KIND[i.kind]?i.kind:"libro",status:STATUS[i.status]?i.status:"leggere",title:LF(i.title),author:LF(i.author),source:LF(i.source),url:LF(i.url),
 year:LF(i.year),pages:i.pages?String(i.pages):"",rating:String(Math.max(0,Math.min(5,Math.round(+i.rating||0)))),progress:String(Math.max(0,Math.min(100,Math.round(+i.progress||0)))),
 quote:LF(i.quote),notes:LF(i.notes),tags:(Array.isArray(i.tags)?i.tags:[]).join(", "),color:isHex(i.color)?i.color.toLowerCase():"",cover:i.cover||""});
const fixURL=u=>{u=u.trim();if(!u)return"";if(!/^[a-z][a-z0-9+.-]*:/i.test(u))u="https://"+u;u=u.replace(/^http:/i,"https:");
 try{const x=new URL(u);return x.protocol==="https:"&&/\.[a-z0-9-]{2,}$/i.test(x.hostname)&&!/\s/.test(u)?u:null}catch{return null}};
const toTags=s=>[...new Set(s.split(/[,\n]/).map(t=>t.trim().replace(/^#/,"")).filter(Boolean))];

let editorOpen=null;
function openEditor(id){
 if(editorOpen)return;
 let found=id!=null&&LIB.store?.get?.(id);if(found?.demo)found=null;
 const isNew=!found,key="libreria:bozza:"+(isNew?"nuovo":id),missing=id!=null&&!found;
 const base=toForm(found||{kind:"libro",status:"leggere"}),saved=mem.get(key),newId=uid();
 let processing=false;
 let photo=typeof saved?.photo==="string"&&saved.photo.startsWith("data:image/")?saved.photo:"",cover=base.cover,photoId="",busy=false,leaving=false,timer,off;
 const start={...base};
 if(saved?.v)for(const k in base)if(typeof saved.v[k]==="string")start[k]=saved.v[k];
 cover=start.cover;
 const resumed=!!saved&&(photo||Object.keys(base).some(k=>start[k]!==base[k]));
 const fid="f"+newId.slice(0,8);

 const p=editorOpen=panel({title:isNew?"Aggiungi":"Modifica",cls:"pn-ed",width:820,
  guard(){
   if(busy||processing)return true;
   if(!dirty())return false;
   p.ask(isNew?"Questo titolo non è ancora salvato.":"Ci sono modifiche non salvate.",[
    {label:"Continua a scrivere",kind:"main"},
    {label:"Esci e tieni la bozza",run:()=>{if(keep())p.close()}},
    {label:isNew?"Butta via":"Annulla le modifiche",run:()=>{leaving=true;if([newId,saved?.id].includes(mem.get(key)?.id))mem.del(key);p.close()}}]);
   return true;
  },
  onClose(){removeEventListener("pagehide",flush);document.removeEventListener("visibilitychange",flush);editorOpen=null;off?.();if(!leaving)keep()}});

 const seg=(name,opts,v)=>`<div class="pn-seg">${Object.entries(opts).map(([k,n])=>`<label><input type="radio" name="${name}" value="${k}" ${k===v?"checked":""}><span>${n}</span></label>`).join("")}</div>`;
 const custom=start.color&&!COLORS.some(c=>c[0]===start.color)?start.color:"";
 const authors=[...new Set(own().map(i=>i.author).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"it")).slice(0,400);
 p.body.innerHTML=`<form id="${fid}" novalidate autocomplete="off">
 ${missing?`<p class="pn-msg">Non trovo più questo titolo. Puoi aggiungerne uno nuovo.</p>`:""}
 <p class="pn-msg" data-e="draft" ${resumed?"":"hidden"}>Ho ripreso la bozza non salvata.<button type="button" class="pn-txt" data-a="fresh">Ricomincia</button></p>
 <fieldset style="margin-top:0"><legend class="pn-lg">Tipo</legend>${seg("kind",KIND,start.kind)}</fieldset>
 <div class="pn-top"><div class="pn-cv" data-e="cv" aria-hidden="true"></div><div>
  <label class="pn-fd"><span>Titolo</span><input name="title" enterkeyhint="next" autocapitalize="sentences" aria-describedby="${fid}t" value="${esc(start.title)}"></label>
  <p class="pn-err" id="${fid}t" data-e="title" role="alert"></p>
  <div data-e="dup" role="status"></div>
  <label class="pn-fd"><span>Autore</span><input name="author" enterkeyhint="done" autocapitalize="words" list="${fid}a" value="${esc(start.author)}"></label>
  <datalist id="${fid}a">${authors.map(a=>`<option value="${esc(a)}">`).join("")}</datalist>
 </div></div>
 <div data-e="art"><label class="pn-fd"><span>Link</span><input name="url" type="url" inputmode="url" autocapitalize="none" spellcheck="false" placeholder="https://…" aria-describedby="${fid}u" value="${esc(start.url)}"></label>
 <p class="pn-err" id="${fid}u" data-e="url" role="alert"></p></div>
 <fieldset><legend class="pn-lg">Stato</legend>${seg("status",STATUS,start.status)}</fieldset>
 <label class="pn-fd" data-e="prog"><span>A che punto sei</span><div class="pn-pr"><input type="range" name="progress" min="0" max="100" value="${start.progress}"><output>${start.progress}%</output></div></label>
 <details class="pn-more" ${isNew&&!resumed?"":"open"}><summary>Altri dettagli</summary><div>
  <fieldset style="margin-top:4px"><legend class="pn-lg">Voto</legend><div class="pn-st"><input type="radio" name="rating" value="0" hidden ${start.rating==="0"?"checked":""}>${[1,2,3,4,5].map(n=>`<label><input type="radio" name="rating" value="${n}" aria-label="${pl(n,"stella","stelle")}" ${start.rating==n?"checked":""}><span aria-hidden="true">★</span></label>`).join("")}<button type="button" class="pn-txt" data-a="norate">Togli voto</button></div></fieldset>
  <label class="pn-fd"><span>Frase preferita</span><textarea name="quote" rows="2">\n${esc(start.quote)}</textarea></label>
  <div class="pn-nh"><label class="pn-lg" for="${fid}n">Note</label><button type="button" class="pn-txt" data-a="preview" aria-pressed="false">Anteprima</button></div>
  <div class="pn-fd pn-notes"><textarea name="notes" id="${fid}n" rows="8" aria-describedby="${fid}h">\n${esc(start.notes)}</textarea></div><div class="pn-pv" data-e="pv" hidden></div>
  <p class="pn-hint" id="${fid}h">Inizia la riga con - per un elenco, con ## per un titolo.${found?.path?" Questa nota arriva da Obsidian: se la reimporti, il testo scritto qui può essere sostituito.":""}</p>
  <div class="pn-two"><label class="pn-fd"><span>Anno</span><input name="year" inputmode="numeric" value="${esc(start.year)}"></label>
  <label class="pn-fd"><span>Pagine</span><input name="pages" inputmode="numeric" value="${esc(start.pages)}"></label></div>
  <label class="pn-fd" data-e="src"><span>Fonte</span><input name="source" placeholder="Rivista, sito, podcast…" value="${esc(start.source)}"></label>
  <label class="pn-fd"><span>Tag, separati da virgole</span><input name="tags" autocapitalize="none" value="${esc(start.tags)}"></label>
  <fieldset><legend class="pn-lg">Colore del libro</legend><div class="pn-sw"><label class="au"><input type="radio" name="color" value="" ${start.color?"":"checked"}><span>Automatico</span></label>${COLORS.map(([c,n])=>`<label><input type="radio" name="color" value="${c}" aria-label="${n}" ${c===start.color?"checked":""}><span style="background:${c}"></span></label>`).join("")}<label data-e="cus" ${custom?"":"hidden"}><input type="radio" name="color" value="${custom||"#888888"}" aria-label="Colore scelto da te" ${custom?"checked":""}><span style="background:${custom||"#888888"}"></span></label><label class="cu"><input type="color" value="${custom||"#888888"}" aria-label="Scegli un altro colore"><span aria-hidden="true">Altro colore</span></label></div></fieldset>
  <fieldset><legend class="pn-lg">Foto di copertina</legend><div class="pn-row"><button type="button" class="pn-btn" data-a="pick">Scegli una foto</button><button type="button" class="pn-txt" data-a="nophoto">Togli la foto</button><input type="file" class="pn-file" accept="image/*" tabindex="-1" aria-hidden="true"></div><p class="pn-err" data-e="photo" role="alert"></p></fieldset>
 </div></details></form>`;
 p.foot.innerHTML=`<p class="pn-msg bad" data-e="fail" role="alert" data-off="1" hidden></p><p class="pn-msg" data-e="lock" hidden></p><div class="pn-foot">${isNew?"":`<button type="button" class="pn-txt bad" data-a="del">Elimina</button>`}<button type="submit" form="${fid}" class="pn-btn main">Salva</button></div>`;
 const f=p.body.querySelector("form"),E=n=>p.el.querySelector(`[data-e="${n}"]`),I=n=>f.elements.namedItem(n),saveBtn=p.foot.querySelector(".main");

 const read=()=>{const v={},d=new FormData(f);for(const k in base)v[k]=k==="cover"?cover:LF(d.get(k)??"");return v};
 const changed=v=>Object.keys(base).filter(k=>v[k]!==base[k]);
 function dirty(){return!!photo||changed(read()).length>0}
 function flush(){if(p.el.open)keep()}
 addEventListener("pagehide",flush);
 document.addEventListener("visibilitychange",flush);
 function keep(){
  clearTimeout(timer);if(leaving)return;const v=read(),ch=changed(v);
  if(!photo&&!ch.length){if([newId,saved?.id].includes(mem.get(key)?.id))mem.del(key);return true}
  const previous=mem.get(key);
  if(previous&&previous.id!==newId&&previous.id!==saved?.id){
   fail("Esiste una bozza in un’altra scheda. Copia il testo o salva la voce prima di uscire.");
   return false;
  }
  const rec={id:newId,rev:saved?saved.rev??null:found?._rev??null,v:Object.fromEntries(ch.map(k=>[k,v[k]]))};
  if(mem.set(key,photo?{...rec,photo}:rec))return true;
  if(photo)mem.set(key,rec);
  fail("Spazio insufficiente per la bozza. Salva la voce o copia il testo prima di uscire.");
  return false;
 }
 function fail(text){const m=E("fail");m.hidden=!text;m.dataset.off=text?"":"1";m.textContent=text||""}
 function lock(){const b=blocked(),t=notice(),m=E("lock");m.textContent=t;m.hidden=!t||!!p.asking;m.dataset.off=t?"":"1";saveBtn.disabled=!!b||busy||processing;const x=p.foot.querySelector("[data-a=del]");if(x)x.disabled=!!b||busy}
 function draw(){
  const v=read();
  E("art").hidden=v.kind==="libro"&&!v.url;E("src").hidden=v.kind==="libro"&&!v.source;
  E("prog").hidden=v.status!=="ora";f.querySelector("output").textContent=v.progress+"%";
  f.querySelector("[data-a=norate]").hidden=v.rating==="0";f.querySelector("[data-a=nophoto]").hidden=!photo&&!cover;
  E("cv").innerHTML=LIB.cover({...(found||{}),id:isNew?newId:id,kind:v.kind,status:v.status,title:v.title.trim()||"Titolo",author:v.author.trim(),rating:+v.rating,color:v.color,cover:photo?"":cover,tags:toTags(v.tags)})+(photo?`<img alt="" src="${esc(photo)}">`:"");
  const n=norm(v.title),dup=n&&own().find(i=>i.id!==(isNew?newId:id)&&norm(i.title)===n),box=E("dup"),dk=dup?dup.id+dup.status:"";
  if(box.dataset.k!==dk){box.dataset.k=dk;box.innerHTML=dup?`<p class="pn-msg" style="margin:10px 0 0">Hai già «${esc(dup.title)}» (${esc((STATUS[dup.status]||"").toLowerCase())}).<button type="button" class="pn-txt" data-a="dup">Apri quello</button></p>`:"";box.dup=dup}
  if(v.title.trim())setErr("title","");
 }
 function setErr(n,text){E(n).textContent=text;const i=I(n);if(text)i?.setAttribute?.("aria-invalid","true");else i?.removeAttribute?.("aria-invalid")}
 let raf=0;const later=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(draw);clearTimeout(timer);timer=setTimeout(keep,300)};
 f.addEventListener("input",e=>{
  if(e.target.type==="file")return;
  if(e.target.type==="color"){const c=e.target.value.toLowerCase(),l=E("cus"),r=l.querySelector("input");l.hidden=false;r.value=c;r.checked=true;l.querySelector("span").style.background=c}
  later()});
 I("url").addEventListener("change",()=>{const u=fixURL(I("url").value);setErr("url",u===null?"Questo link non sembra valido.":"");if(u){I("url").value=u;later()}});
 I("title").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.isComposing&&!I("author").value){e.preventDefault();I("author").focus()}});
 let wasRate="";f.querySelector(".pn-st").addEventListener("pointerdown",()=>wasRate=I("rating").value);
 const noRate=()=>{f.querySelector('[name=rating][value="0"]').checked=true;later()};
 const file=f.querySelector(".pn-file");
 file.onchange=async()=>{const x=file.files[0];file.value="";if(!x||busy||processing)return;processing=true;lock();p.body.inert=true;E("photo").textContent="";
  try{photo=await readURL(await shrink(x));photoId="";later()}catch{E("photo").textContent="Non riesco a leggere questa immagine. Prova con una foto JPEG o PNG."}finally{processing=false;p.body.inert=false;lock()}};

 // close è asincrono: si riapre quando la finestra di prima è davvero chiusa
 const reopen=x=>{p.el.addEventListener("close",()=>openEditor(x));p.close()};
 async function del(){
  busy=true;lock();fail("");
  try{await LIB.store.remove(id,found._rev);leaving=true;if([newId,saved?.id].includes(mem.get(key)?.id))mem.del(key);busy=false;p.close();toast("Eliminato")}
  catch(e){busy=false;lock();fail("Non eliminato."+errText(e))}
 }
 p.el.addEventListener("click",e=>{
  const st=e.target.closest(".pn-st input");if(st&&e.detail&&st.value===wasRate){wasRate="";noRate();return}
  const a=e.target.closest("[data-a]")?.dataset.a;if(!a||busy)return;
  if(a==="norate"){noRate();f.querySelector('[name=rating][value="1"]').focus()}
  else if(a==="pick")file.click();
  else if(a==="nophoto"){photo="";photoId="";cover="";later();f.querySelector("[data-a=pick]").focus()}
  else if(a==="fresh"){leaving=true;if([newId,saved?.id].includes(mem.get(key)?.id))mem.del(key);reopen(id)}
  else if(a==="dup"){const go=E("dup").dup.id,only=changed(read()).every(k=>["title","kind","status"].includes(k))&&!photo;if(only){leaving=true;mem.del(key)}reopen(go)}
  else if(a==="preview"){const b=e.target.closest("button"),on=b.getAttribute("aria-pressed")!=="true",t=I("notes");b.setAttribute("aria-pressed",on);b.textContent=on?"Torna a scrivere":"Anteprima";
   E("pv").hidden=!on;t.parentElement.hidden=on;if(on)E("pv").innerHTML=t.value.trim()?LIB.renderNotes(LF(t.value)):"<p>Nessuna nota ancora.</p>";else t.focus()}
  else if(a==="del")p.ask(`Eliminare «${found.title}» dalla libreria?${found.path?" La nota in Obsidian resta dov'è.":""}`,[{label:"Annulla"},{label:"Elimina",kind:"bad",run:del}]);
 });

 f.addEventListener("submit",async e=>{
  e.preventDefault();if(busy||processing)return;fail("");
  const v=read(),title=v.title.trim();
  if(!title){setErr("title","Scrivi il titolo.");I("title").focus();return}
  const url=v.url!==base.url||v.url?fixURL(v.url):"";
  if(url===null&&v.url!==base.url){setErr("url","Questo link non sembra valido.");I("url").focus();return}
  if(blocked())return lock();
  busy=true;lock();saveBtn.textContent="Salvo…";p.body.inert=true;keep();
  try{
   // si parte dalla versione piu recente e si cambiano solo i campi toccati
   const now=new Date().toISOString(),fresh=(!isNew&&LIB.store.get(id))||found||{id:newId,created:now},rec={...fresh},ch=isNew?Object.keys(base):changed(v);
   delete rec.demo;
   for(const k of ch){
    if(k==="title")rec.title=title;
    else if(k==="tags")rec.tags=toTags(v.tags);
    else if(k==="rating"||k==="progress")rec[k]=+v[k];
    else if(k==="pages")rec.pages=parseInt(v.pages.replace(/\D/g,""),10)||0;
    else if(k==="year")rec.year=/^\d{1,4}$/.test(v.year.trim())?+v.year:v.year.trim();
    else if(k==="url")rec.url=url;
    else if(k==="notes")rec.notes=v.notes;
    else rec[k]=v[k].trim();
    if(!isNew&&!rec[k])rec[k]=null; // svuotato: null lo toglie dall'archivio
   }
   if(rec.status!=="ora"&&(isNew||ch.includes("status")))rec.progress=0;
   if(photo){if(!photoId)photoId=await LIB.store.uploadCover(toBlob(photo));rec.cover=photoId}
   rec._rev=isNew?null:(saved&&Object.hasOwn(saved,"rev")?saved.rev:found._rev);
   rec.updated=now;
   await LIB.store.save(rec);
   leaving=true;if([newId,saved?.id].includes(mem.get(key)?.id))mem.del(key);busy=false;p.close();toast(isNew?"Aggiunto alla libreria":"Salvato");
  }catch(err){busy=false;p.body.inert=false;saveBtn.textContent="Salva";lock();fail("Non ancora salvato, ma il testo è qui."+errText(err))}
 });

 draw();lock();off=watch(()=>{if(!busy)lock()});
 if(isNew&&!resumed)I("title").focus();
}

/* ---------- importa da Obsidian ---------- */
const relPath=(f,p)=>{try{Object.defineProperty(f,"webkitRelativePath",{value:p,configurable:true})}catch{}return f};
async function dropped(dt){
 const roots=[...dt.items].map(i=>i.webkitGetAsEntry?.()).filter(Boolean),plain=[...dt.files],out=[];
 if(!roots.length)return plain;
 const walk=async en=>{
  if(en.name.startsWith("."))return;
  if(en.isFile)return out.push(relPath(await new Promise((ok,no)=>en.file(ok,no)),en.fullPath.replace(/^\//,"")));
  const r=en.createReader();
  for(;;){const batch=await new Promise((ok,no)=>r.readEntries(ok,no));if(!batch.length)break;for(const x of batch)await walk(x)}
 };
 for(const r of roots)await walk(r);
 return out;
}
let importOpen=null;
function openImport(){
 if(importOpen)return;
 let step="start",files=[],all=false,rows=[],skipped=[],normal=null,touched=false,saving=false,run=0;
 const p=importOpen=panel({title:"Importa da Obsidian",cls:"pn-im",width:940,
  guard(){
   if(saving)return true;
   if(step!=="review"||!touched)return false;
   p.ask("Uscire senza importare?",[{label:"Resta qui",kind:"main"},{label:"Esci",run:()=>p.close()}]);return true;
  },onClose(){importOpen=null;run++;off()}});
 const off=watch(()=>{if(step==="start")start();else if(step==="review"&&!saving)foot()});
 const canDir="webkitdirectory"in document.createElement("input"),phone=matchMedia("(pointer:coarse)").matches;

 function start(msg=""){
  if(p.asking)return;step="start";const b=notice();
  p.body.innerHTML=`${msg?`<p class="pn-msg bad" role="alert">${esc(msg)}</p>`:""}${b?`<p class="pn-msg">${esc(b)}</p>`:""}
  <p>Le note vengono copiate qui: per aggiornarle si reimportano, e l'app non modifica mai Obsidian.</p>
  <div class="pn-drop">${phone?"<p>Scegli una o più note .md dal telefono.</p>":"<p>Trascina qui la cartella delle note, oppure sceglila dal computer.</p>"}
  <div class="pn-row">${canDir?`<button type="button" class="pn-btn ${phone?"":"main"}" data-a="dir">Scegli la cartella</button>`:""}<button type="button" class="pn-btn ${phone?"main":""}" data-a="files" ${phone?'style="order:-1"':""}>Scegli le note</button></div></div>
  <p class="pn-hint">Prima di salvare vedrai l'elenco e potrai scegliere cosa tenere.${phone?" Per importare tutto in una volta è più comodo il computer.":""}</p>
  <input type="file" class="pn-file" data-f="dir" webkitdirectory multiple tabindex="-1" aria-hidden="true"><input type="file" class="pn-file" data-f="files" multiple tabindex="-1" aria-hidden="true">`;
  p.foot.innerHTML="";
 }
 async function parse(){
  const my=++run;step="reading";p.foot.innerHTML="";
  p.body.innerHTML=`<p role="status">Leggo ${pl(files.length,"file","file")}…</p><progress aria-label="Lettura delle note"></progress>`;
  await new Promise(r=>setTimeout(r,30));
  try{
   const res=await LIB.importer.parse(files,{all,onProgress(a,b){const x=my===run&&p.body.querySelector("progress");if(x){x.max=b||1;x.value=a}}});if(my!==run)return;
   const old=new Map(rows.map(r=>[r.key,r]));
   rows=(res.items||[]).map((x,i)=>{const key=x.item.path||x.item.title+"#"+i,was=old.get(key);
    return was||{key,item:{...x.item},match:x.match||null,file:x.coverFile||null,web:!!x.coverUrl&&!x.item.cover,on:true}});
   if(!all)normal=new Set(rows.map(r=>r.key));
   else if(normal)rows.forEach(r=>{if(!old.has(r.key)&&!normal.has(r.key))r.on=false}); // le escluse si aggiungono solo se spuntate
   skipped=res.skipped||[];
   if(!rows.length&&!skipped.length)return start("Non ho trovato note .md in questa scelta.");
   review();
  }catch(e){if(my===run)start("Non sono riuscito a leggere le note."+errText(e))}
 }
 const groups=()=>[["new","Nuovi",rows.filter(r=>!r.match)],["upd","Da aggiornare",rows.filter(r=>r.match)]];
 function review(){
  step="review";const opt=(o,v)=>Object.entries(o).map(([k,n])=>`<option value="${k}" ${k===v?"selected":""}>${n}</option>`).join("");
  const why=new Map();skipped.forEach(s=>{const w=s.why||"Non riconosciuta";why.set(w,[...(why.get(w)||[]),s.path])});
  const [n,u]=groups();
  const here=new Map(own().map(i=>[i.id,i])),flat=t=>LF(t).trim();u[2].forEach(r=>r.over=!!flat(here.get(r.match)?.notes)&&flat(here.get(r.match).notes)!==flat(r.item.notes));
  const over=u[2].filter(r=>r.over).length;
  p.body.innerHTML=`<p class="pn-msg bad" data-e="fail" role="alert" hidden></p><p role="status">${pl(n[2].length,"nuovo","nuovi")}, ${u[2].length} da aggiornare, ${pl(skipped.length,"saltato","saltati")}.</p>
  ${over?`<p class="pn-msg warn">In ${pl(over,"titolo già presente","titoli già presenti")} le note sono diverse da quelle di Obsidian: se importi, il testo che c'è qui viene sostituito, comprese le modifiche fatte nell'app.<button type="button" class="pn-txt" data-a="skipover">Non importare questi</button></p>`:""}
  <label class="pn-ck"><input type="checkbox" data-a="all" ${all?"checked":""}><span>Mostra anche le note escluse</span></label>
  ${groups().map(([g,name,l])=>l.length?`<label class="pn-ck pn-g"><input type="checkbox" data-g="${g}"><span>${name} (${l.length})</span></label>${l.map(r=>{const i=rows.indexOf(r),t=esc(r.item.title);
   return`<div class="pn-row2" data-r="${i}"><label class="pn-ck"><input type="checkbox" data-c="on"><span><b>${t}</b><small>${esc([r.item.author,r.item.path].filter(Boolean).join(" · "))}</small>${r.over?`<small class="warn">Le note qui verranno sostituite</small>`:""}</span></label><select data-c="kind" aria-label="Tipo di ${t}">${opt(KIND,r.item.kind)}</select><select data-c="status" aria-label="Stato di ${t}">${opt(STATUS,r.item.status)}</select></div>`}).join("")}`:"").join("")}
  ${rows.length?"":`<p>Nessuna nota sembra un libro o un articolo. Puoi mostrare anche quelle escluse e scegliere tu.</p>`}
  ${skipped.length?`<details class="pn-more"><summary>Saltati (${skipped.length})</summary><div>${[...why].map(([w,l])=>`<b>${esc(w)} (${l.length})</b><ul class="pn-why">${l.slice(0,150).map(x=>`<li>${esc(x)}</li>`).join("")}${l.length>150?`<li>e altri ${l.length-150}</li>`:""}</ul>`).join("")}</div></details>`:""}`;
  p.foot.innerHTML=`<p class="pn-msg" data-e="lock" hidden></p><div class="pn-foot"><button type="button" class="pn-txt" data-a="again">Cambia file</button><button type="button" class="pn-btn main" data-a="go"></button></div>`;
  marks();foot();
 }
 function marks(){
  p.body.querySelectorAll("[data-r]").forEach(e=>{const on=rows[e.dataset.r].on;e.classList.toggle("off",!on);e.querySelector("[data-c=on]").checked=on});
  heads();
 }
 function heads(){groups().forEach(([g,,l])=>{const c=p.body.querySelector(`[data-g=${g}]`);if(!c)return;const n=l.filter(r=>r.on).length;c.checked=n>0&&n===l.length;c.indeterminate=n>0&&n<l.length})}
 function foot(){
  const n=rows.filter(r=>r.on).length,b=blocked(),go=p.foot.querySelector("[data-a=go]"),m=p.foot.querySelector("[data-e=lock]");if(!go)return;
  go.textContent=n?`Importa ${pl(n,"titolo","titoli")}`:"Scegli almeno un titolo";go.disabled=!n||!!b;const t=notice();m.textContent=t;m.hidden=!t||!!p.asking;m.dataset.off=t?"":"1";
 }
 async function save(){
  const pick=rows.filter(r=>r.on);if(saving||!pick.length||blocked())return;
  saving=true;step="saving";p.foot.innerHTML="";const x=p.el.querySelector("[data-pn=close]");x.disabled=true;
  p.body.innerHTML=`<p role="status" data-e="t"></p><progress aria-label="Importazione" value="0" max="1"></progress><p class="pn-hint">Tieni aperta questa pagina fino alla fine.</p>`;
  const t=p.body.querySelector("[data-e=t]"),bar=p.body.querySelector("progress"),show=(a,b,w)=>{t.textContent=`${w}: ${a} di ${b}`;bar.max=b||1;bar.value=a};
  let noCover=0;
  try{
   const pics=pick.filter(r=>r.file&&!r.done);
   for(let i=0;i<pics.length;i++){show(i,pics.length,"Copertine");
    try{pics[i].item.cover=await LIB.store.uploadCover(await shrink(pics[i].file));pics[i].done=true}catch{noCover++}}
   show(0,pick.length,"Titoli");
   const now=new Date().toISOString();
   const list=pick.map(r=>{const o=r.match&&LIB.store.get(r.match),it={...(o||{}),...r.item,updated:now};
    if(o){it.id=o.id;it.created=o.created||now;if(!r.item.cover&&o.cover)it.cover=o.cover}else{it.id=it.id||uid();it.created=it.created||now}
    it._rev=r.match?r.item._rev:null;delete it.demo;r.item.id=it.id;return it});
   const res=await LIB.store.saveMany(list,(a,b)=>{if(a&&typeof a==="object"){b=a.total;a=a.done}show(Math.min(+a||0,list.length),+b||list.length,"Titoli")});
   const bad=res?.failed||[],ids=new Set(bad.map(b=>b.item.id)),good=pick.length-bad.length,web=pick.filter(r=>r.web&&!ids.has(r.item.id)).length;
   rows.forEach(r=>r.on=r.on&&ids.has(r.item.id));saving=false;step="done";x.disabled=false;
   p.body.innerHTML=`<p class="pn-msg" role="status">${bad.length?"":"Fatto: "}${pl(good,"titolo importato","titoli importati")}.${noCover?` ${pl(noCover,"copertina non caricata","copertine non caricate")}: puoi aggiungerle da Modifica.`:""}${web?` ${pl(web,"copertina era un link a internet","copertine erano link a internet")}: per averle qui, aggiungi la foto da Modifica.`:""}</p>
   ${bad.length?`<div class="pn-msg bad" role="alert">${pl(bad.length,"titolo non salvato","titoli non salvati")}:<ul class="pn-why" style="color:inherit;margin:6px 0 0">${bad.slice(0,50).map(b=>`<li><b>${esc(b.item?.title)}</b> ${esc(b.error?.message||"")}</li>`).join("")}${bad.length>50?`<li>e altri ${bad.length-50}</li>`:""}</ul></div>`:""}<p>Quando cambi le note in Obsidian, ripeti l'importazione: i titoli già presenti vengono aggiornati, non duplicati.</p>`;
   p.foot.innerHTML=`<div class="pn-foot">${bad.length?`<button type="button" class="pn-btn" data-a="retry">Riprova</button>`:""}<button type="button" class="pn-btn main" data-pn="close">Vai alla libreria</button></div>`;p.foot.querySelector("button").focus();
  }catch(e){saving=false;x.disabled=false;review();touched=true;const m=p.body.querySelector("[data-e=fail]");m.hidden=false;m.textContent="L'importazione si è fermata: una parte dei titoli potrebbe essere già salvata. Puoi riprovare senza creare doppioni."+errText(e);p.body.scrollTop=0}
 }
 p.el.addEventListener("click",e=>{const a=e.target.closest("button[data-a]")?.dataset.a;
  if(a==="dir"||a==="files")p.body.querySelector(`[data-f=${a}]`).click();
  else if(a==="again"){rows=[];all=false;touched=false;start()}
  else if(a==="skipover"){rows.forEach(r=>{if(r.over)r.on=false});touched=true;marks();foot()}
  else if(a==="go"||a==="retry")save()});
 p.el.addEventListener("change",e=>{const t=e.target;
  if(t.dataset.f){files=[...t.files];if(files.length){rows=[];all=false;normal=null;touched=false;parse()}return}
  if(t.dataset.a==="all"){all=t.checked;parse();return}
  if(t.dataset.g){groups().find(g=>g[0]===t.dataset.g)[2].forEach(r=>r.on=t.checked);touched=true;marks();foot();return}
  const row=t.closest("[data-r]");if(!row)return;const r=rows[row.dataset.r];touched=true;
  if(t.dataset.c==="on"){r.on=t.checked;row.classList.toggle("off",!r.on);heads();foot()}
  else r.item[t.dataset.c]=t.value});
 const zone=()=>p.body.querySelector(".pn-drop");
 p.el.addEventListener("dragover",e=>{e.preventDefault();zone()?.classList.add("over")});
 p.el.addEventListener("dragleave",e=>{if(!p.el.contains(e.relatedTarget))zone()?.classList.remove("over")});
 p.el.addEventListener("drop",async e=>{e.preventDefault();if(step!=="start")return;zone()?.classList.remove("over");
  try{files=await dropped(e.dataTransfer)}catch{return start("Non riesco a leggere la cartella trascinata. Usa «Scegli la cartella».")}
  if(files.length){rows=[];all=false;normal=null;touched=false;parse()}else start("La cartella è vuota.")});
 start();
}

/* ---------- copia di sicurezza ---------- */
const TEXT=["title","author","source","url","quote","notes","path","cover","created","updated"];
function cleanItem(x){
 if(!x||typeof x!=="object"||Array.isArray(x)||x.demo)return null;
 if(typeof x.id!=="string"||!/^[\w.:-]{1,200}$/.test(x.id)||typeof x.title!=="string"||!x.title.trim()||!Object.hasOwn(KIND,x.kind)||!Object.hasOwn(STATUS,x.status))return null;
 const o={id:x.id,kind:x.kind,status:x.status};
 for(const k of TEXT)if(typeof x[k]==="string")o[k]=x[k];
 for(const k of ["year","pages"])if(typeof x[k]==="number"||typeof x[k]==="string")o[k]=x[k];
 if(Number.isFinite(x.rating))o.rating=Math.max(0,Math.min(5,x.rating));
 if(Number.isFinite(x.progress))o.progress=Math.max(0,Math.min(100,x.progress));
 if(isHex(x.color))o.color=x.color;
 if(Array.isArray(x.tags))o.tags=x.tags.filter(t=>typeof t==="string");
 return o;
}
const use=n=>{try{return Promise.resolve(window.claude?.use?.(n)??null).catch(()=>null)}catch{return Promise.resolve(null)}};

/* ---------- menu ---------- */
let menuOpen=null;
function openMenu(){
 if(menuOpen)return;
 let dl,back=null,restoring=false;
 const p=menuOpen=panel({title:"La tua libreria",cls:"pn-mn",width:640,guard:()=>restoring,onClose(){menuOpen=null;off()}});
 p.body.innerHTML=`<dl class="pn-num" data-e="num"></dl><p class="pn-msg" data-e="lock" hidden></p>
 <section class="pn-sec"><h3>Importa da Obsidian</h3><p>Copia qui le note dei libri e degli articoli che hai già scritto.</p><button type="button" class="pn-btn main" data-a="imp">Importa le note</button></section>
 <section class="pn-sec"><h3>Copia di sicurezza</h3><p>Un file con tutti i titoli e le note, da conservare dove vuoi. Le foto di copertina non sono nel file.</p>
  <div class="pn-row"><button type="button" class="pn-btn" data-a="save" disabled>Scarica la copia</button><button type="button" class="pn-btn" data-a="load">Ripristina da un file</button></div>
  <input type="file" class="pn-file" tabindex="-1" aria-hidden="true"><p class="pn-hint" data-e="dl" role="status">Controllo se qui si può scaricare…</p><div data-e="back" aria-live="polite"></div></section>
 <section class="pn-sec"><h3>Sul computer</h3><p data-e="dt">Controllo se qui si può installare…</p><button type="button" class="pn-btn" data-a="inst" hidden></button></section>
 <section class="pn-sec"><h3>Sul telefono</h3><p>Apri il link di questa pagina nell'app Claude, oppure nel browser con il tuo account Claude. Dal browser puoi metterla nella schermata Home:</p>
  <h4>iPhone, con Safari</h4><ol><li>Tocca Condividi</li><li>Scegli «Aggiungi alla schermata Home»</li></ol>
  <h4>Android, con Chrome</h4><ol><li>Apri il menu con i tre puntini</li><li>Scegli «Aggiungi a schermata Home»</li></ol>
  <p class="pn-hint">Serve la connessione a internet. Se il telefono apre il link direttamente nell'app Claude, puoi usarla da lì.</p></section>`;
 const E=n=>p.el.querySelector(`[data-e="${n}"]`),A=n=>p.el.querySelector(`[data-a="${n}"]`),file=p.body.querySelector(".pn-file");
 function counts(){
  const l=own(),c=f=>l.filter(f).length,si=i=>i.kind==="altro"&&/^sintesi/i.test(i.source||"");
  E("num").innerHTML=l.length?[[c(i=>i.kind==="libro"),"Libri"],[c(i=>i.kind==="articolo"),"Articoli"],[c(si),"Sintesi"],[c(i=>i.kind==="altro"&&!si(i)),"Altre note"]].filter(([n])=>n).map(([n,t])=>`<div><dt>${t}</dt><dd>${n}</dd></div>`).join(""):"";
  E("num").hidden=!l.length;const x=notice()||(l.length?"":"La libreria è ancora vuota: i titoli che vedi sono esempi.");E("lock").textContent=x;E("lock").hidden=!x;
  A("imp").disabled=restoring;A("load").disabled=!!blocked()||restoring;
  if(dl!==undefined){A("save").hidden=!dl;A("save").disabled=restoring||!l.length;if(!dl)E("dl").textContent="In questa vista non si possono scaricare file. Apri la pagina da claude.ai nel browser con il tuo account."}
 }
 const off=watch(counts);counts();
 use("downloads").then(d=>{dl=d;if(d)E("dl").textContent="";counts()});

 async function backup(){
  const day=new Date().toLocaleDateString("sv");E("dl").textContent="";A("save").disabled=true;
  try{const items=await LIB.store.snapshot();await dl.save({filename:`libreria-${day}.json`,data:JSON.stringify({app:"libreria-personale",version:1,date:new Date().toISOString(),items},null,1)});E("dl").textContent=`Copia pronta: ${pl(items.length,"titolo","titoli")}.`}
  catch(e){const c=e?.code;E("dl").textContent=e?.italian?e.message:c==="declined"?"Non è stato scaricato nulla.":c==="rate_limited"?"C'è già una richiesta aperta. Aspetta un momento e riprova.":c==="too_large"?"Il file è troppo grande per essere scaricato da qui.":"Da qui non riesco a scaricare il file. Apri la pagina nel browser o al computer e riprova."}
  A("save").disabled=false;
 }
 file.onchange=async()=>{
  const f=file.files[0];file.value="";if(!f)return;back=null;const box=E("back"),bad=t=>box.innerHTML=`<p class="pn-msg bad" style="margin-top:12px">${esc(t)}</p>`;
  let data;try{data=JSON.parse(await f.text())}catch{return bad("Questo file non è una copia della libreria: non riesco a leggerlo.")}
  const raw=Array.isArray(data)?data:data?.items;
  if(!Array.isArray(raw)||(!Array.isArray(data)&&(data.version!==1||data.app!=="libreria-personale")))return bad("Questo file non è una copia della libreria.");
  const ok=[...new Map(raw.map(cleanItem).filter(Boolean).map(i=>[i.id,i])).values()];
  if(!ok.length)return bad("In questo file non ci sono titoli validi.");
  if(ok.length!==raw.length||raw.some(x=>x.notesIncomplete||
   !/^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(x.id)||
   typeof x.kind!=="string"||typeof x.status!=="string"||
   TEXT.some(k=>k in x&&typeof x[k]!=="string")||
   ["created","updated"].some(k=>k in x&&(!Number.isFinite(Date.parse(x[k]))||new Date(x[k]).toISOString()!==x[k]))||
   ("tags" in x&&(!Array.isArray(x.tags)||x.tags.some(t=>typeof t!=="string")))||
   ("color" in x&&(typeof x.color!=="string"||(x.color&&!isHex(x.color))))||
   ("year" in x&&typeof x.year!=="string"&&!Number.isFinite(x.year))||
   Object.entries({rating:5,progress:100,pages:1e6}).some(([k,max])=>k in x&&(!Number.isFinite(x[k])||x[k]<0||x[k]>max))
 ))return bad("Copia incompleta, duplicata o con campi non validi. Nessun dato modificato.");
  const here=new Map(own().map(i=>[i.id,i])),neu=ok.filter(i=>!here.has(i.id)),newer=ok.filter(i=>here.has(i.id)&&(here.get(i.id).updated||"")>(i.updated||"")),old=ok.length-neu.length-newer.length;
  // la copia vale per ciò che si vede ora: se nel frattempo una voce cambia, il ripristino si ferma
  for(const i of ok){const h=here.get(i.id);i._rev=h?._rev??null;if(h?.cover)i.cover=h.cover;else delete i.cover}
  back={ok,newer:new Set(newer.map(i=>i.id))};const n=raw.length-ok.length;
  box.innerHTML=`<div class="pn-msg" style="margin-top:12px"><p>${pl(neu.length,"titolo da aggiungere","titoli da aggiungere")}, ${pl(old,"titolo già presente da sostituire","titoli già presenti da sostituire")}.${newer.length?` ${newer.length===1?"1 titolo è stato modificato":newer.length+" titoli sono stati modificati"} qui dopo la copia.`:""}${n?` ${pl(n,"voce non valida o doppia, saltata","voci non valide o doppie, saltate")}.`:""} Nessun titolo viene eliminato.</p>
  ${newer.length?`<label class="pn-ck"><input type="checkbox" data-e="newer"><span>Sostituisci anche quelli modificati dopo la copia</span></label>`:""}
  <div class="pn-row"><button type="button" class="pn-btn main" data-a="do">Ripristina</button><button type="button" class="pn-txt" data-a="no">Annulla</button></div></div>`;
  A("do").focus();box.scrollIntoView({block:"nearest"});
 };
 async function restore(){
  const list=back.ok.filter(i=>E("newer")?.checked||!back.newer.has(i.id)),box=E("back");
  if(!list.length){box.innerHTML=`<p class="pn-msg" style="margin-top:12px">Non c'era nulla da ripristinare: i titoli qui sono più recenti.</p>`;return}
  if(blocked())return counts();
  restoring=true;counts();p.el.querySelector("[data-pn=close]").disabled=true;
  box.innerHTML=`<progress aria-label="Ripristino" value="0" max="${list.length}"></progress><p class="pn-hint">Ripristino in corso. Tieni aperta questa pagina.</p>`;
  let text,cls="";
  try{await LIB.store.restore(list);text=pl(list.length,"titolo ripristinato","titoli ripristinati")+"."}
  catch(e){cls="bad";text="Ripristino non riuscito."+errText(e)}
  restoring=false;p.el.querySelector("[data-pn=close]").disabled=false;counts();box.innerHTML=`<p class="pn-msg ${cls}" style="margin-top:12px">${esc(text)}</p>`;
 }

 // installazione: si mostra solo ciò che questa vista sa fare
 let desk=null;
 async function install(state){
  const t=E("dt"),b=A("inst");
  try{state=state||await desk?.install?.state?.()}catch{state="unavailable"}
  b.hidden=true;
  if(desk?.window&&state!=="available"){t.textContent="La stai già usando come app sul computer.";return}
  if(state==="available"){t.textContent="Puoi installarla come app, con la sua finestra e la sua icona.";b.textContent="Installa sul computer";b.dataset.do="request";b.hidden=false}
  else if(state==="installed"){t.textContent="È installata su questo computer.";if(desk.install.open){b.textContent="Apri l'app";b.dataset.do="open";b.hidden=false}}
  else t.textContent="Da qui non si può installare. Apri questa pagina nell'app Claude per computer: se è disponibile per il tuo account, nel menu della pagina trovi «Install as app».";
 }
 use("desktop").then(d=>{desk=d;install()});
 async function doInstall(){
  const w=A("inst").dataset.do;let r;try{r=await desk.install[w]()}catch{r="failed"}
  if(r==="installed")install("installed");
  else if(r==="failed")E("dt").textContent=w==="open"?"Non sono riuscito ad aprirla. Riprova.":"L'installazione non è riuscita. Riprova.";
  else if(r==="unavailable")install("unavailable");
 }
 p.el.addEventListener("click",e=>{const a=e.target.closest("button[data-a]")?.dataset.a;
  if(a==="imp"){p.close();openImport()}
  else if(a==="save")backup();else if(a==="load")file.click();
  else if(a==="do")restore();else if(a==="no"){back=null;E("back").innerHTML="";A("load").focus()}
  else if(a==="inst")doInstall()});
}

LIB.editor={open:openEditor};
LIB.importUI={open:openImport};
LIB.menu={open:openMenu};
}
