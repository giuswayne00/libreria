"""Crea dist/ (l'app da telefono) da sorgenti/ e telefono/. I libri vengono da ../dati/raccolta.json.
   Con --pubblica copia il risultato nella radice del repository, che è ciò che il sito mostra."""
import re,sys,shutil,hashlib,json,pathlib
Q=pathlib.Path(__file__).resolve().parent;R=Q.parent;S=Q/'sorgenti';T=Q/'telefono';D=Q/'dist'
shutil.rmtree(D,ignore_errors=True);(D/'js').mkdir(parents=True);shutil.copytree(S/'css',D/'css')
def r(s,a,b):
    assert s.count(a)==1,(s.count(a),a[:80]);return s.replace(a,b)
for f in S.glob('js/*.js'):
    if f.name=='copertine.js':continue
    s=f.read_text().replace('"/_blob/','"_blob/')
    s=s.replace('aprila da claude.ai con il tuo account per salvare.','questo browser non permette di salvare sul dispositivo.')
    s=s.replace('Aprila da claude.ai o dall\'app Claude con il tuo account.','Il browser non permette di salvare sul dispositivo.')
    if f.name=='editor.js':
        i=s.index(' <section class="pn-sec"><h3>Sul computer');j=s.index('</section>`;',i)
        s=s[:i]+''' <section class="pn-sec"><h3>I tuoi dati</h3><p>Quello che aggiungi o modifichi qui resta solo su questo dispositivo, e l'app funziona anche senza internet. Se cancelli l'app o i dati del browser, tornano i libri di partenza ma perdi le tue modifiche: scarica ogni tanto una copia di sicurezza.</p></section>
 <section class="pn-sec"><h3>Sulla schermata Home</h3><h4>iPhone, con Safari</h4><ol><li>Tocca Condividi</li><li>Scegli «Aggiungi alla schermata Home»</li></ol>
  <h4>Android, con Chrome</h4><ol><li>Apri il menu con i tre puntini</li><li>Scegli «Aggiungi a schermata Home»</li></ol>
  <p class="pn-hint">Su iPhone aggiungi e modifica i libri sempre dalla sua icona: lì ha un archivio separato da Safari.</p><p data-e="dt" hidden></p><button type="button" data-a="inst" hidden></button>'''+s[j:]
        s=r(s,' use("desktop").then(d=>{desk=d;install()});\n','')
        s=s.replace(' Apri la pagina da claude.ai nel browser con il tuo account.','')
    (D/'js'/f.name).write_text(s)
for f in('locale.js','avvio.js','store.js'):shutil.copy(T/f,D/'js'/f)
s=(S/'index.html').read_text()
s=re.sub(r'<meta name="claude:search"[^>]*>\n','',s)
s=re.sub(r'<link rel="stylesheet" href="https://fonts[^>]*>','''<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="robots" content="noindex,nofollow">
<meta name="referrer" content="no-referrer">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Libreria">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icone/180.png">
<link rel="icon" href="icone/192.png">
<link rel="stylesheet" href="css/font.css">''',s)
s=re.sub(r'<p id="demo" hidden>.*?</p>','<p id="demo" hidden>Questi sono libri di esempio. <button class="link" id="carica" type="button">Carica la tua copia</button></p>',s)
s=re.sub(r'<script>\n.*?</script>','<script src="js/avvio.js"></script>',s,flags=re.S)
s=r(s,'<script src="js/art.js">','<script src="js/locale.js"></script>\n<script src="js/art.js">')
(D/'index.html').write_text(s)
(D/'font').mkdir();css=''
for w in(400,600):
    for sub,u in(('latin','U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'),('latin-ext','U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB')):
        n=f'space-grotesk-{sub}-{w}-normal.woff2';shutil.copy(R/'font'/n,D/'font'/n)
        css+=f"@font-face{{font-family:'Space Grotesk';font-weight:{w};font-display:swap;src:url(../font/{n}) format('woff2');unicode-range:{u}}}\n"
(D/'css/font.css').write_text(css);shutil.copy(R/'font/LICENSE',D/'font/LICENSE')
shutil.copytree(T/'icone',D/'icone')
(D/'manifest.webmanifest').write_text(json.dumps({"name":"La mia libreria","short_name":"Libreria","lang":"it","start_url":"./","scope":"./","id":"./","display":"standalone","background_color":"#f6f2ea","theme_color":"#ffc3a6","icons":[{"src":"icone/192.png","sizes":"192x192","type":"image/png"},{"src":"icone/512.png","sizes":"512x512","type":"image/png"},{"src":"icone/512.png","sizes":"512x512","type":"image/png","purpose":"maskable"}]},ensure_ascii=False,indent=1))
(D/'dati').mkdir();shutil.copy(R/'dati/raccolta.json',D/'dati/raccolta.json')
(D/'.nojekyll').write_text('')
F=sorted(str(f.relative_to(D)) for f in D.rglob('*') if f.is_file() and f.name not in('.nojekyll','LICENSE'))
h=hashlib.sha256(b''.join((D/f).read_bytes() for f in F)).hexdigest()[:12]
sha=lambda f:hashlib.sha256((D/f).read_bytes()).hexdigest()
SUM={'./':sha('index.html'),**{f:sha(f) for f in F}}
(D/'sw.js').write_text('''/* Tiene l'app sul dispositivo: dopo la prima apertura funziona anche senza rete.
   Ogni file ha la sua impronta: se la pubblicazione è a metà, resta attiva la versione di prima. */
const V="libreria-%s",SUM=%s;
self.addEventListener("install",e=>e.waitUntil((async()=>{
 const entries=await Promise.all(Object.entries(SUM).map(async([file,sum])=>{
  const r=await fetch(file,{cache:"reload"});if(!r.ok||r.redirected)throw Error(file);
  const h=await crypto.subtle.digest("SHA-256",await r.clone().arrayBuffer());
  if(Array.from(new Uint8Array(h),b=>b.toString(16).padStart(2,"0")).join("")!==sum)throw Error("Versione incoerente: "+file);
  return[file,r]}));
 const c=await caches.open(V);await Promise.all(entries.map(([k,v])=>c.put(k,v)));await self.skipWaiting()})()));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>/^libreria-[0-9a-f]{12}$/.test(x)&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{const r=e.request,u=new URL(r.url);if(r.method!=="GET"||u.origin!==location.origin)return;
 if(u.pathname.includes("/_blob/")){e.respondWith(caches.open("libreria-foto").then(c=>c.match(r.url)).then(x=>x||new Response("",{status:404})));return}
 e.respondWith(caches.open(V).then(c=>c.match(r.mode==="navigate"?"index.html":r,{ignoreSearch:true})).then(x=>x||fetch(r)))});
'''%(h,json.dumps(SUM)))
print(h,len(F),'file')
if '--pubblica' in sys.argv:
    shutil.copytree(D,R,dirs_exist_ok=True);print('copiato nella radice')
