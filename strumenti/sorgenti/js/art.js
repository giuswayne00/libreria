// Copertine: illustrazioni curate, copertine generate, incarto e dati dei dorsi.
window.LIB = window.LIB || {};
{
const LIB = window.LIB;
const R = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const N = x => +x.toFixed(1);
const HEX = /^#[0-9a-f]{6}$/i;
LIB.esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- mattoni svg ---------- */
const rnd = i => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5; return x - Math.floor(x) };
const ci = (x, y, r, f, o = "") => `<circle cx="${N(x)}" cy="${N(y)}" r="${N(r)}" fill="${f}" ${o}/>`;
const pa = (d, f, o = "") => `<path d="${d}" fill="${f}" ${o}/>`;
const li = (d, s, w, o = "") => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" ${o}/>`;
const re = (x, y, w, h, f, o = "") => `<rect x="${N(x)}" y="${N(y)}" width="${N(w)}" height="${N(h)}" fill="${f}" ${o}/>`;
const man = (x, y, s, f) => `<g transform="translate(${N(x)} ${N(y)}) scale(${s})" fill="${f}"><circle cy="-21" r="4"/><path d="M-4-16h8l2 11h-3l-1 13h-4l-1-13h-3z"/></g>`;
const mulberry = a => () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ h >>> 15) >>> 0 };
const norm = s => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/* ---------- colore ---------- */
const lum = h => { const [r, g, b] = [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }); return .2126 * r + .7152 * g + .0722 * b };
const con = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05) };
const inkFor = (bg, first) => [first, "#1a1420", "#fffaf0", "#000000", "#ffffff"].find(k => k && con(bg, k) >= 4.5) || "#000000";
const dist = (a, b) => [1, 3, 5].reduce((s, i) => s + (parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)) ** 2, 0);

/* ---------- illustrazioni curate (200x300) ---------- */
const A = {
sapiens:()=>R(9,i=>li(`M${100-12-i*9} 300V${212-i*3}a${12+i*9} ${14+i*11} 0 0 1 ${24+i*18} 0V300`,i%3==1?"#e8833a":"#b3122b",4.4,i%2?`stroke-dasharray="${60+i*9} 10"`:"")),
rosa:()=>R(7,i=>`<circle cx="100" cy="205" r="${22+i*12}" fill="none" stroke="#e9b949" stroke-width="4" stroke-dasharray="${N((22+i*12)*5.6)} ${N((22+i*12)*.68)}" transform="rotate(${i*67} 100 205)"/>`)+R(6,i=>`<ellipse cx="100" cy="196" rx="7" ry="10" fill="${i%2?"#e8304a":"#ff6b7a"}" transform="rotate(${i*60} 100 205)"/>`)+ci(100,205,5,"#ffd9a0"),
citta:()=>ci(148,138,24,"#ffe7a3")+R(3,l=>`<g fill="${["#3f93ad","#165a73","#0b3448"][l]}">`+R(9,i=>{const h=50+rnd(i+l*20)*62-l*14,x=i*24-8+l*5,y=N(252+l*18-h);return `<path d="M${x} 300V${y}h18V300z"/>`+(i%3==0?`<path d="M${x-1} ${y}a10 12 0 0 1 20 0z"/><path d="M${x+8} ${N(y-22)}h2v14h-2z"/>`:i%3==1?`<path d="M${x-1} ${y}l10-26 10 26z"/>`:"")+R(3,k=>rnd(i*7+k+l)>.45?`<rect x="${x+7}" y="${N(y+9+k*13)}" width="4" height="7" rx="2" fill="#ffe7a3" opacity=".9"/>`:"")})+"</g>")+li("M0 178q50 18 100 0t100 0","#fff6dc",1.2),
lenti:()=>R(6,i=>li(`M${14+i*7} ${132+i*9}H${N(150+rnd(i)*40)}`,"#2a1a06",4))+li("M20 282"+R(90,i=>{const a=i*.32,r=4+i*.62;return `L${N(100+Math.cos(a)*r)} ${N(238+Math.sin(a)*r*.8)}`}).replace("L","M"),"#e5342b",5),
uomo:()=>`<rect y="236" width="200" height="64" fill="#e9ecef"/>`+pa("M0 240q60-14 110-2t90-6v14H0z","#fff")+R(5,i=>`<rect x="${10+i*44}" y="146" width="5" height="106" fill="#14151a"/>`)+R(4,i=>li(`M0 ${160+i*20}q50 6 100 0t100 0`,"#9aa0aa",1.3))+man(122,248,1.05,"#0e0f13")+pa("M122 256l46 22-50-20z","#c3c8cf"),
orwell:full=>(full?"":`<rect y="118" width="200" height="190" fill="#c01c26"/>`)+R(24,i=>pa(`M100 205L${N(100+Math.cos(i*.2618)*280)} ${N(205+Math.sin(i*.2618)*280)}L${N(100+Math.cos(i*.2618+.13)*280)} ${N(205+Math.sin(i*.2618+.13)*280)}z`,"#a80f1a"))+pa("M10 205q90-88 180 0-90 88-180 0z","#fff")+ci(100,205,41,"#141414")+ci(100,205,25,"#d8232a")+ci(100,205,12,"#141414")+ci(114,190,7,"#fff"),
habits:()=>R(10,y=>R(8,x=>ci(16+x*24,118+y*19,1.2+(x+(y))*.62,(x+y)%5==4?"#e5342b":"#c98200"))),
barone:()=>pa("M88 300q10-60 4-120l18-4q-4 70 12 124z","#5a2f16")+li("M98 226q40-10 84-6","#5a2f16",7)+[[40,150,42],[95,128,48],[155,146,44],[70,184,34],[150,182,24],[12,186,30]].map((c,i)=>ci(...c,["#1c5a37","#8fc44c","#4fa052","#6cb450","#1c5a37","#4fa052"][i])).join("")+R(16,i=>ci(20+rnd(i)*165,112+rnd(i+40)*82,3.4,"#ffd34d"))+man(158,212,.95,"#8f1d2c"),
sidd:()=>ci(100,164,44,"#ffe08a")+R(6,i=>pa(`M0 ${184+i*20}q50 ${i%2?-20:20} 100 0t100 0V300H0z`,["#d9591f","#b73e1d","#8e2a24","#6b1f31","#4a1838","#2d1033"][i]))+li("M100 196v90","#ffe08a",3,'stroke-dasharray="14 9" opacity=".8"')+pa("M76 226h48q-6 14-24 14t-24-14z","#1f0a24")+man(100,220,.8,"#1f0a24"),
gatto:()=>R(42,i=>{const x=(i%6)*38+(Math.floor(i/6)%2)*18-6,y=122+Math.floor(i/6)*28,r=N(9+rnd(i)*4);return `<g transform="rotate(${N(rnd(i+9)*360)} ${x} ${y})"><circle cx="${x}" cy="${y}" r="${r}" fill="#c98a2c"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#ffd98a" stroke-width="5" stroke-dasharray="${N(r*1.5)} ${N(r*.6)}"/></g>`}),
dune:()=>ci(142,146,26,"#fff0c9")+ci(74,128,9,"#fff0c9")+pa("M0 220q60-60 120-20t80-20v120H0z","#f0b55a")+pa("M0 220q60-60 120-20-40 20-50 100H0z","#c4641f")+pa("M0 268q70-50 130-14t70-10v60H0z","#8f3a14")+pa("M60 300q40-50 140-40v40z","#4f1b0d")+man(150,250,.6,"#2a0d06"),
karam:()=>R(5,i=>{const x=[24,62,100,138,176][i],y=[190,168,138,168,190][i],c=["#f2b03d","#2fa08f","#e8475b","#f2b03d","#2fa08f"][i];return `<rect x="${x-13}" y="${y+22}" width="26" height="140" fill="#f7e6ee"/>`+pa(`M${x} ${y-22}q4 14 14 22 12 14-1 24h-26q-13-10-1-24 10-8 14-22z`,c)+pa(`M${x} ${y-22}q4 14 14 22 12 14-1 24h-9q8-20-4-46z`,"#0003")+li(`M${x} ${y-34}v13M${x-4} ${y-30}h8`,"#f7e6ee",2)+`<path d="M${x-5} ${y+62}v-16a5 6 0 0 1 10 0v16z" fill="#5a2750"/>`})+pa("M0 272q50-14 100-2t100-4v34H0z","#fff")+R(26,i=>ci(rnd(i)*200,110+rnd(i+30)*160,1.8,"#fff")),
anti:()=>R(15,i=>{const a=i*.4189,b=a+.3,r=60+rnd(i)*75;return pa(`M${N(100+Math.cos(a)*16)} ${N(205+Math.sin(a)*16)}L${N(100+Math.cos(a)*r)} ${N(205+Math.sin(a)*r)}L${N(100+Math.cos(b)*r*.8)} ${N(205+Math.sin(b)*r*.8)}z`,["#1447e6","#ff4b2b","#10233f"][i%3])})+ci(100,205,12,"#ffc400"),
amica:()=>ci(48,140,17,"#fff3c4")+pa("M20 238L92 158q8 8 20 0l78 80z","#3d5f8a")+pa("M112 158l78 80h-62z","#2a4468")+li("M100 154q-8-14 4-22t-2-20","#ffffffaa",7)+`<rect y="236" width="200" height="64" fill="#1786a6"/>`+R(5,i=>li(`M${i*44-10} ${250+i%2*8}h26`,"#8fdcec",2))+pa("M0 266h200v34H0z","#f3d9a6")+man(88,272,1.1,"#d1274b")+man(110,272,1.05,"#16213a"),
adriano:()=>pa("M0 118h200v182H0z","#8c6a45")+R(5,r=>R(9,i=>`<rect x="${-6+i*25-r}" y="${168+r*22}" width="17" height="14" fill="#5f4329"/>`))+`<ellipse cx="100" cy="142" rx="42" ry="15" fill="#fff6d8"/>`+pa("M58 142a42 15 0 0 0 84 0L186 300H70z","#fff1b8",'opacity=".55"')+man(126,262,1.1,"#2b1a0b"),
memex:()=>{const p=Array.from({length:15},(_,i)=>[N(18+rnd(i+3)*164),N(124+rnd(i+60)*152)]);return p.map((a,i)=>p.slice(i+1).filter(b=>Math.hypot(a[0]-b[0],a[1]-b[1])<66).map(b=>li(`M${a}L${b}`,"#16161a",1.4)).join("")).join("")+p.map((a,i)=>ci(...a,5+rnd(i)*7,i%4?"#c8102e":"#16161a")).join("")},
tail:()=>R(12,y=>R(12,x=>`<rect x="${12+x*15}" y="${112+y*15}" width="11" height="11" rx="2" fill="${y*12+x<129?"#c06a12":"#fff"}"/>`)),
great:()=>ci(100,236,72,"#ffd9b8")+pa("M88 166q12-66 24 0z","#ffd9b8")+ci(100,236,46,"#ffa46b")+ci(100,236,20,"#ff6a2b")+man(100,136,.7,"#3b0f02")
};
const F = ["400 1em 'Abril Fatface',serif", "800 1em 'Schibsted Grotesk',sans-serif", "400 1em Anton,sans-serif", "400 1em Caprasimo,serif", "700 1em Cinzel,serif"];
// chiave: [sfondo, testo, font, dorso, altezza, foil, cima del disegno, altri titoli]
const CUR = {
rosa:["#6d1524","#ffe3a8",4,52,.97,1,109,"il nome della rosa|the name of the rose"],
citta:["#1f6f8b","#fff6dc",0,30,.9,0,112,"le citta invisibili|citta invisibili|invisible cities"],
lenti:["#ffd02e","#2a1a06",1,50,1,0,128,"pensieri lenti e veloci|thinking fast and slow"],
sapiens:["#f6ead6","#8d0f24",0,48,1,0,84,"sapiens|sapiens da animali a dei|sapiens a brief history of humankind"],
orwell:["#d8232a","#ffffff",2,36,.93,0,118,"1984|nineteen eighty four|millenovecentottantaquattro"],
barone:["#cfe8f2","#173d27",3,32,.91,0,78,"il barone rampante|the baron in the trees"],
dune:["#e98f3a","#3a1206",2,56,.98,0,117,"dune"],
sidd:["#f59a3c","#3b1033",0,28,.86,0,118,"siddhartha|siddharta"],
uomo:["#4a4f5a","#ffffff",2,30,.92,0,144,"se questo e un uomo|if this is a man|survival in auschwitz"],
gatto:["#14305c","#ffe9b8",4,36,.95,1,106,"il gattopardo|the leopard"],
karam:["#5a2750","#ffd9e8",0,60,1,0,102,"i fratelli karamazov|fratelli karamazov|the brothers karamazov"],
habits:["#fff1cf","#6b3a00",1,34,.96,0,113,"atomic habits|piccole abitudini per grandi cambiamenti"],
amica:["#a9dcec","#10304a",3,40,.94,0,108,"l amica geniale|my brilliant friend"],
adriano:["#e3cda4","#3a2410",4,36,.93,0,118,"memorie di adriano|memoirs of hadrian"],
anti:["#eef1f6","#10233f",1,48,.99,0,80,"antifragile"],
memex:["#ffffff","#c8102e",0,24,.88,0,110,"as we may think"],
tail:["#ffb84d","#2a1a06",1,24,.88,0,111,"the tail end"],
great:["#c93a0c","#ffffff",1,24,.88,0,118,"how to do great work"]
};
const BY = new Map(Object.entries(CUR).flatMap(([k, c]) => c[7].split("|").map(t => [t, k])));
const curated = t => BY.get(norm(t)) || BY.get(norm(String(t ?? "").split(/[:;(.,–—|]|\s-\s/)[0]));

/* ---------- palette: sfondo, testo, 4 toni via via piu lontani dallo sfondo, accento, sfondi amici ---------- */
const P = Object.fromEntries(`
notte 12203f ffe9b8 1f3a68 2f5a8c 5b8fb5 a9cfdc ffc857 senape,corallo
bordeaux 5e1426 ffe1c4 8a2036 b8394a e2685f f6ad8f ffd27a rosa,sabbia
pino 123c33 f4ecd0 1f5c4a 3b8463 7fb37c cfd99a ff8a4c salvia,senape
senape f2b632 2b1703 de8a1d b85a16 7c3113 3d170c fff4d0 petrolio,notte
corallo f0694a 2a0810 c93f3a 952a3b 5c1b38 2f1029 ffe3a6 rosa,notte
cielo a9d8ea 0e2a47 6fb3d2 3c84b0 1f5685 0f2f55 ff6b4a cobalto,neve
rosa f6c3cf 4a0d2b ec8fa6 cf4f78 8f2657 4d123d ffe98a bordeaux,melanzana
salvia c9d8b6 1d3321 96b384 5f8a5d 356144 1b3c2e e4572e pino,ruggine
lilla cdbdf0 25104f a48bdc 7555b8 4a2f8c 271858 ffb13d melanzana,senape
petrolio 0f4c5c ffeccf 17697a 2f93a0 7cc4c0 d3e8d0 fb8b24 menta,sabbia
cobalto 1d46c9 ffffff 3c67e6 6f95f5 a9c2fb e2ebff ffcf33 cielo,rosa
rosso c8202f fff5e6 9a1328 6b0d22 3f0818 f0705f ffd166 neve,sabbia
neve f7f9fc 12233f cfe0f0 7fa9d6 2c62b8 12306b ff4632 cobalto,rosso
menta b5ead0 0b3b33 78cfae 37a385 177060 0b443e ff5d73 petrolio,rosa
melanzana 3a1647 ffd9ec 5d2470 8e3a94 cf5fa4 f5a3b5 ffd35c lilla,corallo
ruggine 8c3415 fff0d6 b04c1d d4752d eda651 f8d694 7fd6cf sabbia,turchese
grafite 23262e f3f4f6 3b404c 626a7a 98a2b3 d3d9e2 ff5a36 neve,lime
lime d9e45a 1d2b0a a9c235 6f9a2c 3c6b2b 1c4023 ff4f3f pino,grafite
sabbia ecd0a0 3a1d0c dba766 bf7640 8a4426 4e2215 1f8a8a ruggine,petrolio
turchese 2bb3b1 06272e 1f9095 146b78 0d475a 072b3d ffe27a petrolio,neve`.trim().split("\n").map(l => { const [n, b, k, c1, c2, c3, c4, h, m] = l.split(" "), x = s => "#" + s; return [n, { b: x(b), k: x(k), c: [c1, c2, c3, c4].map(x), h: x(h), m: m.split(",") }] }));
const PN = Object.keys(P);

/* ---------- famiglie: (r casuale, p palette, H altezza) disegnano in 200 x H ---------- */
const TAU = Math.PI * 2;
const pol = (x, y, r, a) => `${N(x + Math.cos(a) * r)} ${N(y + Math.sin(a) * r)}`;
const poly = pts => "M" + pts.map(q => q.map(N).join(" ")).join("L") + "z";
const wave = (y, a, n, H, off = 0) => { const s = 200 / n; return `M${N(-off)} ${N(y)}q${N(s / 2)} ${N(-a)} ${N(s)} 0${R(n, () => `t${N(s)} 0`)}V${N(H)}H${N(-off)}z` };
const pick = (r, a) => a[Math.floor(r() * a.length)];
const stars = (r, n, H, f) => R(n, () => ci(r() * 200, r() * H, .7 + r() * 1.3, f));
const boat = (x, y, s, f, v) => `<g transform="translate(${N(x)} ${N(y)}) scale(${s})">${pa("M-24 0h48q-6 13-22 13h-10q-12 0-16-13z", f)}${pa("M-1-4v-42q22 18 24 42z", v)}${pa("M-5-4v-34q-14 14-16 34z", v, 'opacity=".75"')}</g>`;
const pine = (x, y, h, f) => pa(`M${N(x)} ${N(y - h)}l${N(h * .2)} ${N(h * .38)}h${N(-h * .08)}l${N(h * .17)} ${N(h * .32)}h${N(-h * .09)}l${N(h * .14)} ${N(h * .3)}h${N(-h * .68)}l${N(h * .14)} ${N(-h * .3)}h${N(-h * .09)}l${N(h * .17)} ${N(-h * .32)}h${N(-h * .08)}z`, f);
const G = {
monti(r, p, H) {
  const sx = 40 + r() * 120, n = 4;
  return ci(sx, H * .2 + 6, 17 + r() * 13, p.h) + R(n, i => {
    let x = -30 - r() * 20, a = "", b = ""; const y0 = H * (.42 + i * .19), hh = H * (.36 - i * .05);
    while (x < 200) { const w = 50 + r() * 45, h = hh * (.55 + r() * .45), px = x + w * (.42 + r() * .16); a += `M${N(x)} ${N(y0 + 8)}L${N(px)} ${N(y0 - h)}L${N(x + w)} ${N(y0 + 8)}z`; b += `M${N(px)} ${N(y0 - h)}L${N(x + w)} ${N(y0 + 8)}H${N(px - w * .1)}L${N(px + w * .06)} ${N(y0 - h * .45)}z`; x += w * (.55 + r() * .2) }
    return pa(a + `M0 ${N(y0 + 7)}h200V${N(H)}H0z`, p.c[i]) + (i < 3 ? pa(b, p.c[i + 1], 'opacity=".55"') : "")
  }) },
colline(r, p, H) {
  const x = 60 + r() * 80;
  return ci(x, H * .27, H * .17, p.h) + R(4, i => { const y = H * (.34 + i * .18), a = 14 + r() * 26, s = r() < .5 ? 1 : -1; return pa(`M0 ${N(y)}C60 ${N(y - a * s)} 130 ${N(y + a * s)} 200 ${N(y - a * .3)}V${N(H)}H0z`, p.c[i]) + (i ? R(4, k => li(`M0 ${N(y + 9 + k * 8)}C60 ${N(y - a * s + 10 + k * 8)} 130 ${N(y + a * s + 6 + k * 8)} 200 ${N(y - a * .3 + 9 + k * 8)}`, p.c[i - 1], 1, 'opacity=".5"')) : "") }) + man(40 + r() * 120, H * .83, .7, p.b) },
mare(r, p, H) {
  const n = 5, x = 60 + r() * 80;
  return ci(200 - x, H * .26, 15 + r() * 14, p.h) + R(n, i => { const y = H * (.44 + i * .125); return (i == 1 ? boat(x, y - 8, .9, p.c[3], p.k) : "") + pa(wave(y, (i % 2 ? 1 : -1) * (12 + i * 3), 2 + i % 2, H, r() * 60), p.c[Math.min(3, i)], i == 4 ? 'opacity=".8"' : "") + li(`M${N(r() * 120)} ${N(y + 15)}q12-6 24 0t24 0`, p.c[Math.max(0, i - 1)], 1.6) }) },
scaglie(r, p, H) {
  const s = 200 / pick(r, H > 200 ? [3, 4] : [4, 5]), rows = Math.ceil(H / (s / 4)) + 2;
  const o = (x, y, q) => `M${N(x - q)} ${N(y)}a${N(q)} ${N(q)} 0 0 1 ${N(2 * q)} 0`; // semicerchio: la meta bassa resta sempre coperta
  return R(rows, j => { const f = {}, y = j * s / 4 + s * .5; let a = "", b = ""; for (let i = 0; i < 200 / s + 2; i++) { const x = i * s - (j % 2 ? s / 2 : 0), c = r() < .09 ? p.h : p.c[(i + j * 2) % 3]; f[c] = (f[c] || "") + o(x, y, s / 2) + "z"; a += o(x, y, s * .34); b += o(x, y, s * .15) + "z" } return Object.entries(f).map(([c, d]) => pa(d, c)).join("") + `<path d="${a}" fill="none" stroke="${p.b}" stroke-width="2.4"/>` + pa(b, p.b) }) },
stelle(r, p, H) {
  const x = 55 + r() * 90, y = H * .3, q = 17 + r() * 13, k = Array.from({ length: 6 }, (_, i) => [18 + i * 33 + r() * 12, H * (.12 + r() * .42)]);
  return stars(r, 46, H * .8, p.c[3]) + pa(`M${pol(x, y, q, -1.9)}A${N(q)} ${N(q)} 0 1 0 ${pol(x, y, q, .9)}A${N(q * .82)} ${N(q * .82)} 0 1 1 ${pol(x, y, q, -1.9)}z`, p.h) + li("M" + k.map(a => a.map(N).join(" ")).join("L"), p.c[2], 1) + k.map(a => pa(`M${N(a[0])} ${N(a[1] - 6)}q1 5 6 6-5 1-6 6-1-5-6-6 5-1 6-6z`, p.k)).join("") + pa(wave(H * .82, 20, 2, H, r() * 80), p.c[0]) + pa(wave(H * .91, -16, 2, H, r() * 60), p.c[1]) + man(50 + r() * 100, H * .86, .8, p.k) },
orbite(r, p, H) {
  const x = 100, y = H * .52, m = Math.min(104, H * .5), t = -25 + r() * 50;
  return stars(r, 24, H, p.c[2]) + `<g transform="rotate(${N(t)} ${x} ${N(y)})">` + R(5, i => { const q = m * (.34 + i * .165), a = r() * TAU, z = 4 + r() * 8; return `<ellipse cx="${x}" cy="${N(y)}" rx="${N(q)}" ry="${N(q * .62)}" fill="none" stroke="${p.c[1 + i % 3]}" stroke-width="1.6"/>` + ci(x + Math.cos(a) * q, y + Math.sin(a) * q * .62, z, [p.c[3], p.k, p.c[2]][i % 3]) + (i == 3 ? `<ellipse cx="${N(x + Math.cos(a) * q)}" cy="${N(y + Math.sin(a) * q * .62)}" rx="${N(z * 1.9)}" ry="${N(z * .5)}" fill="none" stroke="${p.h}" stroke-width="2"/>` : "") }) + ci(x, y, m * .2, p.h) + "</g>" },
citta(r, p, H) {
  return ci(30 + r() * 140, H * .24, 14 + r() * 12, p.h) + R(3, l => { let x = -6, o = "", w = ""; while (x < 200) { const b = 16 + r() * 18, h = H * (.62 - l * .16) * (.55 + r() * .45), y = H - h, t = r(); o += `M${N(x)} ${N(H)}V${N(y)}` + (t < .3 ? `l${N(b / 2)} -14l${N(b / 2)} 14` : t < .5 ? `h${N(b / 2)}v-14h2v14h${N(b / 2 - 2)}` : t < .65 ? `a${N(b / 2)} ${N(b / 2)} 0 0 1 ${N(b)} 0` : `h${N(b)}`) + `V${N(H)}z`; if (l) for (let a = y + 8; a < H - 6; a += 11) for (let c = x + 4; c < x + b - 5; c += 7) if (r() < .33) w += `M${N(c)} ${N(a)}h3v5h-3z`; x += b + 1 } return pa(o, p.c[l + (l > 1 ? 1 : 0)]) + (w ? pa(w, p.h) : "") }) },
archi(r, p, H) {
  const n = pick(r, [2, 3]), w = 200 / n, rows = Math.max(1, Math.round(H / (w * 1.25))), h = H / rows;
  return re(0, 0, 200, H, p.c[0]) + R(rows, j => R(n, i => { const x = i * w, y = j * h, k = w * .12, q = w / 2 - k, s = r(); return pa(`M${N(x + k)} ${N(y + h)}V${N(y + q + k)}a${N(q)} ${N(q)} 0 0 1 ${N(2 * q)} 0V${N(y + h)}z`, p.c[2 + (i + j) % 2]) + pa(`M${N(x + k * 2.2)} ${N(y + h)}V${N(y + q + k * 1.9)}a${N(q * .72)} ${N(q * .8)} 0 0 1 ${N(q * 1.44)} 0V${N(y + h)}z`, p.b) + (s < .34 ? ci(x + w / 2, y + h * .52, w * .11, p.h) : s < .6 ? man(x + w / 2, y + h - 10, w / 75, p.k) : s < .85 ? R(4, a => re(x + w * .24 + a * w * .06, y + h - (4 - a) * h * .07, w * .56 - a * w * .06, h * .07 * (4 - a), p.c[a % 2 ? 1 : 2])) : "") }) + re(0, (j + 1) * h - 3, 200, 3, p.c[1])) },
bosco(r, p, H) {
  return ci(100 + (r() - .5) * 80, H * .3, 20 + r() * 12, p.h) + R(3, l => { const y = H * (.74 + l * .13); return pa(wave(y, (l % 2 ? 9 : -9), 2, H, l * 20), p.c[l + 1]) + R(9 - l * 2, i => pine((i + .2 + r() * .6) * 200 / (9 - l * 2), y + 5, H * (.3 + l * .08) * (.75 + r() * .4), p.c[l + 1])) }) + (r() < .6 ? man(100, H * .95, .8, p.h) : "") },
alberi(r, p, H) {
  const n = 4 + Math.floor(r() * 3), g = H * .86;
  return re(0, g, 200, H - g, p.c[1]) + R(n, i => { const x = (i + .5) * 200 / n + (r() - .5) * 10, h = g * (.5 + r() * .36), q = Math.min(100 / n + 4, h * .4), t = r(), c = p.c[1 + i % 3], y = g - h + q; return li(`M${N(x)} ${N(g)}V${N(y - q * .4)}M${N(x)} ${N(y + q * .5)}l${N(q * .45)} ${N(-q * .5)}M${N(x)} ${N(y + q * .2)}l${N(-q * .4)} ${N(-q * .45)}`, p.k, 2.4) .replace(/^/, t < .5 ? ci(x, y, q, c) : `<ellipse cx="${N(x)}" cy="${N(y)}" rx="${N(q * .72)}" ry="${N(q)}" fill="${c}"/>`) + (r() < .35 ? ci(x + q * .3, y - q * .2, 4, p.h) : "") }) },
foglie(r, p, H) {
  const n = Math.max(3, Math.round(H / 34)), b = (r() - .5) * 60;
  const leaf = (x, y, l, a, c, v) => `<g transform="translate(${N(x)} ${N(y)}) rotate(${N(a)})">${pa(`M0 0C${N(l * .25)} ${N(-l * .36)} ${N(l * .75)} ${N(-l * .3)} ${N(l)} 0C${N(l * .75)} ${N(l * .3)} ${N(l * .25)} ${N(l * .36)} 0 0z`, c)}${li(`M4 0H${N(l * .82)}`, v, 1.3)}</g>`;
  return R(n, i => { const t = (i + .4) / n, y = H * (1 - t * .86), x = 100 + b * Math.sin(t * 2.2) , l = (82 - t * 34) * Math.min(1, H / 130); return leaf(x, y, l, -28 - r() * 16, p.c[1 + i % 3], p.b) + leaf(x, y - 5, l, 208 + r() * 16, p.c[1 + (i + 1) % 3], p.b) + (i % 2 ? ci(x + 13, y - 12, 5, p.h) : ci(x - 14, y - 14, 4, p.h)) }) + li(`M100 ${N(H + 4)}` + R(8, i => { const t = (i + 1) / 8; return `L${N(100 + b * Math.sin(t * 2.2))} ${N(H * (1 - t * .9))}` }), p.k, 2.6) },
fiore(r, p, H) {
  const n = pick(r, [8, 10, 12]), y = H * .46, m = Math.min(84, H * .42), f = (x, y, m, o) => R(3, l => R(n, i => `<ellipse cx="${N(x)}" cy="${N(y - m * (.62 - l * .17))}" rx="${N(m * (.2 - l * .02))}" ry="${N(m * (.38 - l * .08))}" fill="${p.c[(3 - l + o) % 4]}" transform="rotate(${N(i * 360 / n + l * 180 / n)} ${N(x)} ${N(y)})"/>`)) + ci(x, y, m * .19, p.h) + R(7, i => ci(x + Math.cos(i * .9) * m * .1, y + Math.sin(i * .9) * m * .1, m * .022, p.b));
  return li(`M100 ${N(y)}Q${N(80 + r() * 40)} ${N(H * .8)} 100 ${N(H + 5)}`, p.c[2], 5) + pa(`M100 ${N(H * .95)}q34 -34 66 -22 -18 30 -66 22zM100 ${N(H)}q-34 -34 -66 -22 18 30 66 22z`, p.c[1]) + f(100, y, m, 0) },
giardino(r, p, H) {
  return R(9, i => { const x = 12 + i * 22, h = H * (.42 + r() * .42), y = H - h, q = 9 + r() * 7, t = Math.floor(r() * 3), c = [p.c[3], p.h, p.c[2]][i % 3]; return li(`M${x} ${N(H)}Q${N(x + (r() - .5) * 30)} ${N(H - h / 2)} ${x} ${N(y)}`, p.c[1], 2.6) + pa(`M${x} ${N(H - h * .3)}q12 -18 17 -4 -7 10 -17 4zM${x} ${N(H - h * .42)}q-12 -18 -17 -4 7 10 17 4z`, p.c[1]) + (t == 0 ? R(6, k => ci(x + Math.cos(k * TAU / 6) * q * .62, y + Math.sin(k * TAU / 6) * q * .62, q * .42, c)) + ci(x, y, q * .36, p.k) : t == 1 ? pa(`M${N(x - q)} ${N(y - q)}l${N(q * .5)} ${N(q * .5)}l${N(q * .5)} ${N(-q * .9)}l${N(q * .5)} ${N(q * .9)}l${N(q * .5)} ${N(-q * .5)}q2 ${N(q * 2)} ${N(-q)} ${N(q * 2)}t${N(-q)} ${N(-q * 2)}z`, c) : ci(x, y, q * .9, c) + ci(x, y, q * .5, p.b) + ci(x, y, q * .22, p.k)) }) },
volto(r, p, H) {
  const s = Math.min(1.12, H / 165), x = 100 - 78 * s, y = H - 166 * s, d = "M52 176C54 150 40 142 34 118C22 80 40 26 84 24C116 22 134 44 134 68C134 76 132 80 136 88L148 108C149 113 145 115 139 115L140 124L134 128L137 135C138 146 132 150 122 149C112 148 108 152 109 176z";
  const t = Math.floor(r() * 3);
  return ci(100 + (r() - .5) * 60, H * .42, Math.min(88, H * .44), p.c[0]) + `<g transform="translate(${N(x)} ${N(y)}) scale(${N(s * 10) / 10})">` + pa(d, p.c[2]) + (t == 0 ? R(5, i => `<circle cx="80" cy="66" r="${7 + i * 7}" fill="none" stroke="${i % 2 ? p.h : p.b}" stroke-width="3.4"/>`) : t == 1 ? li("M80 100V74M80 92q-20-4-22-20M80 86q20-2 22-18M80 74q-12-8-10-24M80 74q10-10 8-24", p.b, 3) + [[58, 70], [102, 66], [70, 48], [88, 48], [80, 60]].map((q, i) => ci(...q, 8, i % 2 ? p.h : p.c[3])).join("") : pa("M46 74q18-12 36 0t42-2q-4-40-42-40-36 4-36 42z", p.b) + ci(98, 50, 8, p.h) + pa("M46 74q18-12 36 0t42-2q-2 14-40 14-34 0-38-12z", p.c[3])) + "</g>" },
incontro(r, p, H) {
  const m = Math.min(62, H * .36), y = H * .5, d = m * .6, t = r();
  if (t < .5) return R(5, i => ci(100 - d, y, m * (1 - i * .19), i % 2 ? p.b : p.c[2])) + R(5, i => `<circle cx="${N(100 + d)}" cy="${N(y)}" r="${N(m * (1 - i * .19) - 2)}" fill="none" stroke="${p.h}" stroke-width="${N(m * .08)}"/>`);
  const f = s => `translate(${100 - s * 4} ${N(y - 78 * H / 190)}) scale(${N(-s * H / 170 * 10) / 10} ${N(H / 170 * 10) / 10})`, face = "M170 170H100C96 140 90 128 84 122C66 118 52 122 46 116C42 110 48 106 44 100L48 94L42 90C44 84 30 82 26 78C24 72 38 62 40 48C44 18 74 4 100 4H170z";
  return `<g transform="${f(-1)}">${pa(face, p.c[2])}</g><g transform="${f(1)}">${pa(face, p.h)}</g>` + ci(100, H * .1 + 6, 5, p.k) },
cuore(r, p, H) {
  const s = Math.min(1.55, H / 105), k = "M0 38C-58 0 -44 -42 -18 -40Q-4 -39 0 -24Q4 -39 18 -40C44 -42 58 0 0 38z", a = -14 + r() * 28;
  return `<g transform="translate(100 ${N(H * .52)}) rotate(${N(a)})">` + R(6, i => `<path d="${k}" transform="scale(${N(s * (1.25 - i * .2) * 10) / 10})" fill="${[p.c[0], p.c[1], p.h, p.c[2], p.b, p.c[3]][i]}"/>`) + "</g>" + R(9, () => ci(r() * 200, r() * H, 1.5 + r() * 2, p.h)) },
labirinto(r, p, H) {
  const w = 10, s = 20, h = Math.max(4, Math.round(H / s)), v = new Set([0]), st = [0]; let d = "", o = "";
  const k = H / h, X = c => N(s / 2 + (c % w) * s), Y = c => N(k / 2 + Math.floor(c / w) * k);
  while (st.length) { const c = st[st.length - 1], x = c % w, y = Math.floor(c / w), q = [x && c - 1, x < w - 1 && c + 1, y && c - w, y < h - 1 && c + w].filter((n, i) => n !== false && (n !== 0 || (i % 2 == 0 && (x || y) && (c == 1 || c == w))) && !v.has(n)); if (!q.length) { st.pop(); continue } const n = pick(r, q); v.add(n); d += `M${X(c)} ${Y(c)}L${X(n)} ${Y(n)}`; if (!o && n == w * h - 1) o = "M" + st.concat(n).map(z => `${X(z)} ${Y(z)}`).join("L"); st.push(n) }
  return re(0, 0, 200, H, p.c[2]) + li(d, p.b, 12) + li(o, p.h, 4, 'stroke-linejoin="round"') + ci(X(0), Y(0), 5, p.k) + ci(X(w * h - 1), Y(w * h - 1), 5, p.k) },
tasselli(r, p, H) {
  const s = pick(r, [40, 50]), c = [p.c[0], p.c[1], p.c[2], p.c[3], p.h, p.b];
  return R(Math.ceil(H / s), j => R(200 / s, i => { const x = i * s, y = j * s, a = Math.floor(r() * 5), t = Math.floor(r() * 6), b = (a + 1 + Math.floor(r() * 4)) % 5, g = Math.floor(r() * 4) * 90; return re(x, y, s + .3, s + .3, c[a]) + `<g transform="rotate(${g} ${x + s / 2} ${y + s / 2})">` + (t == 0 ? pa(`M${x} ${y}h${s}a${s} ${s} 0 0 1 -${s} ${s}z`, c[b]) : t == 1 ? pa(`M${x} ${y}a${s / 2} ${s / 2} 0 0 0 ${s} 0z`, c[b]) + pa(`M${x} ${y + s / 2}a${s / 2} ${s / 2} 0 0 0 ${s} 0z`, c[5]) : t == 2 ? ci(x + s / 2, y + s / 2, s * .36, c[b]) + ci(x + s / 2, y + s / 2, s * .15, c[a]) : t == 3 ? pa(`M${x} ${y}h${s}L${x} ${y + s}z`, c[b]) : t == 4 ? R(3, k => re(x, y + k * s / 3, s, s / 6, c[b])) : pa(`M${x} ${y}a${s} ${s} 0 0 1 ${s} ${s}h-${s}z`, c[b]) + pa(`M${x} ${y + s / 2}a${s / 2} ${s / 2} 0 0 1 ${s / 2} ${s / 2}h-${s / 2}z`, c[a])) + "</g>" })) },
flusso(r, p, H) {
  const a = 16 + r() * 22, b = 10 + r() * 16, n = Math.ceil(H / 11) + 4, q = Math.floor(n * (.3 + r() * .4));
  return R(n, i => { const y = i * 11 - 14; return li(`M-8 ${N(y)}C40 ${N(y - a)} 70 ${N(y + a + b * Math.sin(i * .5))} 104 ${N(y)}S170 ${N(y - a)} 208 ${N(y + b * Math.cos(i * .4))}`, Math.abs(i - q) < 1 ? p.h : p.c[1 + Math.floor(i / 2) % 3], Math.abs(i - q) < 1 ? 7 : 2 + (i % 3) * 1.6) }) },
raggi(r, p, H) {
  const n = 22, x = 100, y = H * (r() < .5 ? .5 : .98), L = 300, t = y > H * .7;
  return R(n, i => pa(`M${x} ${N(y)}L${pol(x, y, L, i * TAU / n)}L${pol(x, y, L, (i + .5) * TAU / n)}z`, p.c[i % 2])) + ci(x, y, H * (t ? .5 : .3), p.c[2]) + ci(x, y, H * (t ? .38 : .22), p.b) + ci(x, y, H * (t ? .27 : .14), p.h) + (t ? pa(poly([[0, H], [0, H * .84], [26, H * .8], [26, H * .86], [52, H * .86], [52, H * .74], [60, H * .7], [68, H * .74], [68, H * .88], [132, H * .88], [132, H * .78], [160, H * .78], [160, H * .85], [200, H * .82], [200, H]]), p.c[3]) : "") },
schegge(r, p, H) {
  const x = 70 + r() * 60, y = H * .55, n = 17;
  return R(n, i => { const a = i * TAU / n + r() * .1, b = a + .3, l = H * (.32 + r() * .3); return pa(poly([[x + Math.cos(a) * 12, y + Math.sin(a) * 12], [x + Math.cos(a) * l * 1.2, y + Math.sin(a) * l], [x + Math.cos(b) * l * .8, y + Math.sin(b) * l * .7]]), [p.c[1], p.c[2], p.c[3], p.h][i % 4]) }) + ci(x, y, 12, p.k) },
lettera(r, p, H, t) {
  const g = LIB.esc([...norm(t).replace(/^(il|lo|la|i|gli|le|l|un|una|uno|the|a|an) (?=.)/, "")][0] || "?").toUpperCase(), s = H * 1.12, f = pick(r, ["'Abril Fatface',serif", "Anton,sans-serif", "Caprasimo,serif"]), d = r() < .5 ? 1 : -1;
  return R(6, i => `<text x="${N(100 + d * (i * 9 - 24))}" y="${N(H * .92 - i * 3)}" text-anchor="middle" font-size="${N(s)}" style="font-family:${f}" fill="${[p.c[0], p.c[1], p.c[2], p.c[3], p.b, p.h][i]}">${g}</text>`) },
scale(r, p, H) {
  const u = 200 / 6, hh = u * .5, q = {}, add = (c, d) => { q[c] = (q[c] || "") + d }, cube = (x, y, f = p.c) => { add(f[0], poly([[x, y - hh], [x + u / 2, y - hh / 2], [x, y], [x - u / 2, y - hh / 2]])); add(f[2], poly([[x - u / 2, y - hh / 2], [x, y], [x, y + hh], [x - u / 2, y + hh / 2]])); add(f[3], poly([[x + u / 2, y - hh / 2], [x, y], [x, y + hh], [x + u / 2, y + hh / 2]])) };
  const rows = Math.ceil(H / (hh * 1.5)) + 1;
  for (let j = 0; j < rows; j++) for (let i = -1; i < 8; i++) { const x = i * u + (j % 2 ? u / 2 : 0), y = j * hh * 1.5 + hh, k = (x / 200) * .75 + y / H; if (k > .62 + r() * .3) cube(x, y, r() < .1 ? [p.h, p.c[1], p.c[2], p.c[3]] : p.c) }
  return ci(48 + r() * 20, H * .24, 14 + r() * 8, p.h) + Object.entries(q).map(([c, d]) => pa(d, c)).join("") },
monete(r, p, H) {
  const n = 6, w = 200 / n, up = r() < .75; let l = "";
  return R(n, i => { const k = 2 + Math.round((up ? i : n - 1 - i) * 1.3 + r() * 2.4), t = Math.min(12, H * .84 / 10), x = i * w + w / 2; l += `${i ? "L" : "M"}${N(x)} ${N(H - k * t - 14)}`; return R(k, j => `<ellipse cx="${N(x)}" cy="${N(H - 3 - j * t)}" rx="${N(w * .45)}" ry="${N(t * .56)}" fill="${p.c[2 + j % 2]}"/><ellipse cx="${N(x)}" cy="${N(H - 6 - j * t)}" rx="${N(w * .45)}" ry="${N(t * .5)}" fill="${j == k - 1 ? p.h : p.c[1]}"/>`) }) + li(l, p.k, 2, 'stroke-dasharray="1 5"') },
rete(r, p, H) {
  const q = Array.from({ length: 18 }, (_, i) => [N(14 + (i % 5) * 43 + (r() - .5) * 30), N(14 + Math.floor(i / 5) * (H - 28) / 3 + (r() - .5) * 26)]), m = H / 3 + 22;
  return q.map((a, i) => li(q.slice(i + 1).filter(b => Math.hypot(a[0] - b[0], a[1] - b[1]) < Math.min(70, m)).map(b => `M${a}L${b}`).join("") || "M0 0", p.c[1], 1.5)).join("") + q.map((a, i) => ci(...a, 4 + r() * 8, i % 5 == 0 ? p.h : p.c[2 + i % 2]) + (i % 4 == 0 ? `<circle cx="${a[0]}" cy="${a[1]}" r="16" fill="none" stroke="${p.c[2]}" stroke-width="1.4"/>` : "")).join("") },
casa(r, p, H) {
  const g = H * .84, w = 54 + r() * 24, h = H * .32, x = 70 + r() * 60, n = 4 + Math.floor(r() * 3);
  return ci(200 - x * .8, H * .2, 15, p.h) + pa(wave(H * .62, 22, 2, H, 40), p.c[0]) + pa(wave(g - 4, 10, 2, H, 20), p.c[1]) + R(n, i => { const u = (i + .3) * 200 / n; return Math.abs(u - x) > w * .7 ? pine(u, g + 6, H * (.3 + r() * .16), p.c[2]) : "" }) + re(x - w / 2, g - h, w, h + 6, p.c[3]) + pa(poly([[x - w * .66, g - h + 2], [x, g - h - H * .2], [x + w * .66, g - h + 2]]), p.k) + re(x + w * .2, g - h - H * .19, 8, H * .13, p.k) + re(x - w * .3, g - h * .72, w * .2, h * .3, p.h) + re(x + w * .12, g - h * .72, w * .2, h * .3, p.h) + re(x - w * .1, g - h * .3, w * .2, h * .3 + 6, p.b) },
strada(r, p, H) {
  const v = H * .36, s = r() < .5 ? 1 : -1, x = 100 + s * 30, a = k => `M${N(x - 1.5)} ${N(v)}C${N(x + s * 40)} ${N(v + H * .16)} ${N(x - s * 95 - k * 12)} ${N(v + H * .24)} ${N(90 - k * 34)} ${N(H)}H${N(112 + k * 34)}C${N(x - s * 60 + k * 14)} ${N(v + H * .3)} ${N(x + s * 62)} ${N(v + H * .16)} ${N(x + 1.5)} ${N(v)}z`;
  return R(4, i => ci(x, v, H * .33 - i * H * .075, [p.c[0], p.c[1], p.c[0], p.h][i])) + pa(`M0 ${N(v)}H200V${N(H)}H0z`, p.c[2]) + R(5, i => li(`M0 ${N(v + 8 + i * i * 5)}H200`, p.c[1], 1.2, 'opacity=".6"')) + pa(a(1), p.c[3]) + pa(a(.45), p.b) + man(x - s * 6, v + H * .2, .7, p.h) },
uccelli(r, p, H) {
  const b = (x, y, s, f, a) => `<path transform="translate(${N(x)} ${N(y)}) rotate(${N(a)}) scale(${N(s)})" d="M0 3C-6-8-18-12-30-8-20-6-12 2-6 9L-14 15-2 13C4 14 8 12 12 7L19 6 12 2C16-8 26-14 34-14 20-18 6-12 0 3z" fill="${f}"/>`;
  return ci(100 + (r() - .5) * 70, H * .5, Math.min(62, H * .34), p.h) + R(12, i => b(16 + (i % 4) * 54 + r() * 18, H * (.16 + Math.floor(i / 4) * .32) + (r() - .5) * 20, .55 + r() * .6, p.c[1 + i % 3], -24 + r() * 40)) },
libri(r, p, H) {
  let o = "", y = H; const n = Math.max(5, Math.round(H / 21));
  for (let i = 0; i < n; i++) { const h = H * .8 / n * (.75 + r() * .5), w = 96 + r() * 64, x = 100 - w / 2 + (r() - .5) * 30, c = [p.c[1], p.c[2], p.c[3], p.h][Math.floor(r() * 4)]; y -= h; o += re(x, y, w, h - 1.5, c, 'rx="2"') + re(x + 10, y, 4, h - 1.5, p.b) + re(x + w - 18, y, 4, h - 1.5, p.b) + (r() < .5 ? re(x + w * .35, y + h * .38, w * .3, 2.4, p.b) : "") }
  return ci(100, y + 6, H * .3, p.c[0]) + o + man(100 + (r() - .5) * 40, y - 7, Math.min(1, H / 170), p.k) },
tempo(r, p, H) {
  const y = H * .5, m = Math.min(86, H * .45), a = r() * TAU, b = r() * TAU;
  return ci(100, y, m, p.c[2]) + ci(100, y, m * .86, p.b) + R(24, i => li(`M${pol(100, y, m * (i % 2 ? .74 : .66), i * TAU / 24)}L${pol(100, y, m * .8, i * TAU / 24)}`, p.c[3], i % 2 ? 1.6 : 4)) + pa(`M100 ${N(y)}L${pol(100, y, m * .56, a)}A${N(m * .56)} ${N(m * .56)} 0 0 1 ${pol(100, y, m * .56, a + 1.5)}z`, p.h) + li(`M100 ${N(y)}L${pol(100, y, m * .6, b)}`, p.k, 5) + li(`M100 ${N(y)}L${pol(100, y, m * .4, b + 2)}`, p.k, 7) + ci(100, y, m * .08, p.c[1]) },
sole(r, p, H) {
  const y = H * .5, m = Math.min(88, H * .46), n = pick(r, [12, 16, 20]);
  return R(n, i => pa(`M${pol(100, y, m * .56, (i - .36) * TAU / n)}L${pol(100, y, m * (i % 2 ? .82 : 1), i * TAU / n)}L${pol(100, y, m * .56, (i + .36) * TAU / n)}z`, p.c[1 + i % 2])) + ci(100, y, m * .52, p.h) + pa(`M${N(100 - m * .52)} ${N(y)}a${N(m * .52)} ${N(m * .52)} 0 0 0 ${N(m * 1.04)} 0q${N(-m * .26)} ${N(-m * .22)} ${N(-m * .52)} 0t${N(-m * .52)} 0z`, p.c[3]) + R(3, i => li(`M${N(100 - m * (.3 - i * .08))} ${N(y + m * (.16 + i * .1))}h${N(m * (.6 - i * .16))}`, p.b, 1.8)) },
finestra(r, p, H) {
  const w = 124, h = H * .8, x = 38, y = H * .08, g = "M" + [0, 1, 2, 3, 4, 5, 6].map(i => `${N(x + i * w / 6)} ${N(y + h * (.5 + r() * .2))}`).join("L");
  return re(x - 7, y - 7, w + 14, h + 14, p.c[3]) + re(x, y, w, h, p.c[0]) + ci(x + w * (.25 + r() * .5), y + h * .3, h * .13, p.h) + pa(`${g}V${N(y + h)}H${x}z`, p.c[1]) + pa(`M${x} ${N(y + h * .8)}q${w / 4} -18 ${w / 2} 0t${w / 2} 0V${N(y + h)}H${x}z`, p.c[2]) + re(x + w / 2 - 2, y, 4, h, p.c[3]) + re(x, y + h * .42, w, 4, p.c[3]) + pa(`M${x - 24} ${N(y - 10)}h44q4 ${N(h * .6)} -30 ${N(h + 12)}h-14zM${x + w + 24} ${N(y - 10)}h-44q-4 ${N(h * .6)} 30 ${N(h + 12)}h14z`, p.k) + re(x - 16, y + h + 7, w + 32, 7, p.c[3]) },
occhio(r, p, H) {
  const n = Math.max(2, Math.round(H / 50)), h = H / n;
  return R(n, j => R(3, i => { const w = 70, x = i * w - (j % 2 ? 40 : 5) + 30, y = h * (j + .5), c = [p.c[1], p.c[2], p.h][(i + j) % 3], a = h * .42, o = (r() - .5) * 14; return pa(`M${N(x - 32)} ${N(y)}Q${N(x)} ${N(y - a * 2)} ${N(x + 32)} ${N(y)}Q${N(x)} ${N(y + a * 2)} ${N(x - 32)} ${N(y)}z`, c) + ci(x + o, y, a * .72, p.b) + ci(x + o, y, a * .36, p.k) })) }
};
const WHOLE = new Set(["rosa", "lenti", "memex", "anti", "tail", "habits"]); // curate senza bordo a filo
const FULL = new Set(["scaglie", "archi", "labirinto", "tasselli", "flusso", "occhio", "raggi"]); // riempiono tutto il riquadro
const ALL = Object.keys(G);
// parole chiave (inizio di parola) -> famiglie, palette
const TH = [
["mar|mare|mari|ocean|sea|onda|onde|wave|isol|island|nav|ship|barc|whale|balen|pesc|fish|porto|acqu|water|vecchio e il mare|lago|lake", "mare scaglie flusso", "petrolio cielo turchese cobalto notte"],
["guerr|war|battagl|soldat|armi|militar|rivoluz|revolution|bomb|esercit|strateg|nemic|violenz|partigian", "schegge raggi", "rosso grafite ruggine senape"],
["amor|love|innamor|cuor|heart|bacio|passion|sposa|matrimon|desider|romanc", "cuore incontro fiore", "rosa bordeaux corallo melanzana"],
["ment|mind|cervell|brain|psic|psych|pensier|think|thought|coscien|inconsc|memor|io |identit|emozion|follia|intelligen", "volto rete labirinto occhio", "lilla menta corallo cobalto"],
["sold|denar|money|ricc|rich|capital|econom|finan|invest|mercat|market|azienda|business|startup|prezz|vend|sales|ricchezz|wealth|banc", "monete scale", "pino lime senape menta"],
["citta|city|cities|town|metropol|street|parigi|paris|londra|london|new york|napol|roma|milan|berlin|tokyo|dublin|urban|architett", "citta archi scale", "notte ruggine petrolio senape"],
["bosc|foresta|forest|wood|alber|tree|selva|selvagg|wild|radic|lupo|lupi|natur|walden", "bosco alberi foglie", "pino salvia lime menta"],
["spazi|space|stell|star|cosm|univers|galass|luna|moon|astro|pianet|planet|marte|cielo|sky|fisic|physic|relativ", "orbite stelle", "notte melanzana grafite cobalto"],
["temp|time|tempo|ore|orolog|clock|anni|years|secol|giorn|day|days|domani|ieri|histor|stori|solitudine|passat|futur", "tempo sole strada archi", "senape corallo petrolio sabbia"],
["mont|mountain|vett|cima|alp|neve|snow|inverno|winter|freddo|ghiacc|nord|otto montagne", "monti colline", "neve cielo lilla notte"],
["fior|flower|giardin|garden|rosa|rose|primaver|spring|botanic|piant|plant|erba|frutt|cucin|food|cibo|estate|summer", "fiore giardino foglie", "rosa menta lime salvia"],
["cas|home|house|famigl|family|padr|father|madre|mother|figli|sorell|sister|fratell|brother|infanz|lessico", "casa finestra alberi", "ruggine petrolio salvia notte"],
["viagg|travel|journey|strad|road|cammin|walk|deserto|desert|frontier|occident|orient|avventur|way", "strada colline monti uccelli", "corallo sabbia ruggine senape"],
["libr|book|bibliotec|library|legg|read|scriv|writ|parol|word|letter|lettor|romanz|novel|poes|poet|lingua", "libri lettera", "bordeaux senape cobalto rosa"],
["labirint|maze|enigm|mister|mystery|process|trial|castello|segret|secret|delitt|murder|assassin|giallo|crimin", "labirinto occhio finestra", "grafite rosso melanzana neve"],
["algoritm|algorithm|data|dati|digital|comput|tecnolog|tech|software|code|codice|machine|macchin|internet|network|ret|robot|design|progett|system|sistem", "rete tasselli scale", "cobalto neve grafite lime"],
["vol|uccell|bird|libert|freedom|vento|wind|ali|fly|leggerezz", "uccelli flusso", "cielo turchese rosso lilla"],
["sol|sun|luce|light|fuoc|fire|dio|god|relig|anima|soul|zarathustra|alba|dawn", "sole raggi colline", "senape corallo bordeaux ruggine"],
["mort|death|nott|night|buio|dark|ombr|shadow|sogn|dream|fantasm|ghost|vampir|dracul", "stelle finestra volto occhio", "notte melanzana grafite bordeaux"],
["uom|man|men|donn|woman|women|ritratt|portrait|vita|life|biograf|umano|human|persone|people", "volto incontro strada", "menta corallo cobalto rosa"],
["music|jazz|arte|art|suon|sound|silenz|danz|dance|color|estetic|bellezz|beauty", "flusso tasselli sole", "lilla lime rosso turchese"]
].map(([w, f, p]) => [new RegExp(`(?:^| )(?:${w.replace(/\b(mar|cas|ret|vol|sol|ore|ali|man|men|art|word|day|data|way|sea|war)\b(?!\w)/g, "$1\\b")})`), f.split(" "), p.split(" ")]);

/* ---------- testo: stima prudente delle larghezze, in cqw ---------- */
const CW = [[.33, .56, .86, .68, .93, .57, .18], [.34, .62, .92, .71, 1, .6, .19], [.26, .48, .73, .46, .73, .48, .23], [.37, .61, .98, .75, .96, .6, .25], [.45, .68, .88, .76, .97, .58, .25], [.31, .59, .88, .68, .94, .58, .23]];
const LH = [1.04, 1.02, 1.1, 1.06, 1.1, 1.2];
const width = (s, f) => { let w = 0; for (const c of s) w += CW[f][/[iljtfrI'’.,:;!|()\-]/.test(c) ? 0 : /\d/.test(c) ? 5 : /[mw]/.test(c) ? 2 : /[MW]/.test(c) ? 4 : /\s/.test(c) ? 6 : /[a-zà-ÿ]/.test(c) ? 1 : /[A-ZÀ-Þ]/.test(c) ? 3 : 4]; return w * (f === 4 ? 1.1 : 1.05) };
const lines = (t, f, size, w) => { let n = 1, x = 0; const sp = CW[f][6] * size; for (const q of t.split(/\s+/)) { const l = width(q, f) * size; if (x && x + sp + l > w) { n++; x = 0 } if (l > w) { n += Math.ceil(l / (w * .88)) - 1; x = l % w } else x += (x ? sp : 0) + l } return n };
// corpo piu grande che sta in larghezza w e altezza h; sotto il minimo (13px su 140px) taglia le righe
const fit = (t, f, w, h, max, min) => { for (let s = max; s >= min; s -= .4) { const n = lines(t, f, s, w); if (n * s * LH[f] <= h && Math.max(...t.split(/\s+/).map(q => width(q, f))) * s <= w) return { s, n } } return null };
const clampFit = (t, f, w, h) => { const s = 9.4; return { s, n: Math.max(1, Math.min(lines(t, f, s, w), Math.floor(h / (s * LH[f])))) } };
const AUH = 11.2; // riga d'autore nel caso peggiore (13px su 140px di larghezza)
const block = (title, author, f, w, steps) => { // -> corpo, righe, altezza totale (cqw)
  const an = author ? Math.min(2, lines(author, 5, 9.3, w)) : 0, ah = an ? an * AUH + 3 : 0;
  let q; for (const [z, min] of steps) { q = fit(title, f, w, z - ah, title.length < 6 ? 30 : title.length < 14 ? 19 : 15.5, min); if (q) break }
  q = q || clampFit(title, f, w, steps[steps.length - 1][0] - ah);
  return { s: N(q.s), n: q.n, an, h: q.n * q.s * LH[f] + ah + 1 } };

/* ---------- scelta dello stile ---------- */
const memo = new Map();
const plan = item => {
  const title = String(item.title ?? "").trim() || "Senza titolo", author = String(item.author ?? "").trim(), art = item.kind === "articolo";
  const color = HEX.test(item.color || "") ? item.color.toLowerCase() : "", tags = Array.isArray(item.tags) ? item.tags.join(" ") : "", pages = +item.pages || 0;
  const key = JSON.stringify([title, author, art, color, tags, pages, item.source, item.url]);
  if (memo.has(key)) return memo.get(key);
  if (memo.size > 3000) memo.clear();
  const seed = hash(norm(title) + "|" + norm(author)), r = mulberry(seed), d = { title, author, art, seed };
  const k = curated(title), u = [r(), r(), r(), r(), r(), r(), r(), r()];
  if (k) { const c = CUR[k]; d.cur = k; d.p = { b: c[0], k: c[1] }; d.f = c[2]; d.spine = c[3]; d.h = c[4]; d.foil = !!c[5]; d.lay = "top" }
  else {
    const txt = norm(title), hits = TH.filter(t => t[0].test(txt)), pool = hits.length ? hits : TH.filter(t => t[0].test(norm(tags)));
    const th = pool.length ? pool[Math.floor(u[0] * pool.length)] : null;
    d.fam = th ? th[1][Math.floor(u[1] * th[1].length)] : ALL[Math.floor(u[1] * ALL.length)];
    d.pal = th && u[2] < .8 ? th[2][Math.floor(u[2] / .8 * th[2].length)] : PN[Math.floor(u[3] * PN.length)];
    d.f = [0, 1, 2, 3, 4, 0, 1, 2][Math.floor(u[4] * 8)];
    d.p = P[d.pal];
    const full = FULL.has(d.fam), L = full ? ["plate", "plate", "bottom", "top", "window"] : ["top", "top", "top", "bottom", "window", "windowB", "bottom"];
    d.lay = L[Math.floor(u[5] * L.length)]; if (art && d.lay === "plate") d.lay = "bottom";
    d.shape = Math.floor(u[6] * 3); d.h = art ? .88 : N((.87 + u[7] * .13) * 100) / 100;
    d.spine = art ? 20 + seed % 5 : 26 + seed % 27; d.mate = d.p.m[seed % 2];
  }
  if (color) {
    if (!k) { d.pal = PN.slice().sort((a, b) => dist(P[a].b, color) - dist(P[b].b, color))[0]; const q = P[d.pal]; d.mate = q.m[seed % 2]; const far = q.c.map(c => con(c, color) >= 1.25 ? c : (lum(color) > .3 ? q.c[2] : q.c[3])); d.p = { b: color, k: inkFor(color, q.k), c: far, h: con(q.h, color) >= 1.35 ? q.h : inkFor(color), m: q.m } }
    else d.p = { b: color, k: inkFor(color, CUR[k][1]) }
  }
  if (art) d.spine = Math.min(d.spine, 24); else if (pages > 0) d.spine = Math.max(20, Math.min(60, Math.round(18 + pages * .056)));
  if (!k) d.foil = !art && [0, 4].includes(d.f) && d.lay !== "plate" && seed % 5 < 2;
  if (d.foil && con(d.p.b, "#d9a441") < 4.5) d.foil = false;
  // impaginazione, tutto in cqw: H altezza della copertina, m testata degli articoli
  const H = 150 * d.h, m = art ? 13 : 0, top = m + (art ? 6 : 8); d.m = m; d.top = top; const LX = H - top - 4 - 16; // almeno 16cqw restano al disegno
  const at = (item.source && !/^https?:/i.test(item.source) ? String(item.source) : String(item.url || item.source || "").replace(/^https?:\/\/(www\.)?/i, "").split(/[/?#]/)[0]).trim();
  if (art) d.mh = at || "Articolo";
  if (d.lay === "plate") d.t = block(title, author, d.f, 68, [[50, 11], [66, 9.4], [84, 9.4]]);
  else if (k) { const z = H - (300 - CUR[k][6]) / 2 - top - 2; d.t = block(title, author, d.f, 80, [[z, 11], [z + 9, 11], [Math.max(48, z + 14), 10.5], [66, 9.4], [LX, 9.4]]) }
  else d.t = block(title, author, d.f, 80, [[38, 13], [50, 12], [62, 10], [LX, 9.4]]);
  d.a = N(H - top - d.t.h - 4); // spazio per il disegno
  if (d.lay.startsWith("window")) { d.a = N(d.a - 9); if (d.a < 46) d.lay = d.lay === "window" ? "top" : "bottom", d.a = N(d.a + 9) }
  memo.set(key, d); return d;
};
const draw = (d, p, H) => G[d.fam](mulberry(d.seed ^ 0x5bd1), p, Math.max(H, 76), d.title);
const svg = (cls, w, h, body, style = "", par = "xMidYMid") => `<svg class="${cls}" viewBox="0 ${N(Math.max(0, 76 - h) / 2)} ${w} ${N(h)}" preserveAspectRatio="${par} slice" aria-hidden="true" focusable="false"${style ? ` style="${style}"` : ""}>${body}</svg>`;

const artwork = d => {
  if (d.cur) { const t = CUR[d.cur][6], full = 300 - t, h = d.a * 2, z = WHOLE.has(d.cur) ? Math.max(1, Math.min(1.35, full / h)) : 1; // z: rimpicciolisce invece di tagliare
    return `<svg class="ar" viewBox="${N(100 - 100 * z)} ${N(h * z > full ? 300 - h * z : t)} ${N(200 * z)} ${N(h * z)}" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false" style="--a:${d.a}">${A[d.cur]()}</svg>` }
  const q = P[d.mate];
  if (d.lay === "plate") return svg("ar pl", 200, 300, re(0, 0, 200, 300, d.p.b) + draw(d, d.p, 300));
  if (d.lay === "top") return svg("ar", 200, d.a * 2, draw(d, d.p, d.a * 2), `--a:${d.a}`, "xMidYMax");
  if (d.lay === "bottom") return svg("ar up", 200, d.a * 2 + 4, re(0, 0, 200, Math.max(76, d.a * 2 + 4), q.b) + draw(d, q, d.a * 2 + 4), `--a:${d.a + 2};--m:${d.m}cqw`);
  const h = d.a * 200 / 80, r = ["40cqw 40cqw 0 0", "3cqw", d.a > 62 ? "40cqw" : "14cqw 0 14cqw 0"][d.shape];
  return svg("ar wi" + (d.lay === "windowB" ? " up" : ""), 200, h, re(0, 0, 200, Math.max(76, h), q.b) + draw(d, q, h), `--a:${d.a};--m:${d.m + 9}cqw;clip-path:inset(0 round ${r})`);
};

/* ---------- interfaccia pubblica ---------- */
LIB.look = item => {
  const d = plan(item), bg = d.p.b, kr = "#cfa878";
  const ribbon = con(bg, kr) >= 1.18 && dist(bg, kr) > 3500 && lum(bg) < .9 ? bg : con(d.p.k, kr) >= 1.5 && dist(d.p.k, "#000000") > 9000 ? d.p.k : "#c8102e";
  return { bg, ink: d.p.k, font: F[d.f], spine: d.spine, h: d.h, foil: d.foil, ribbon };
};
LIB.styleVars = item => { const l = LIB.look(item); return `--bc:${l.bg};--bk:${l.ink};--f:${l.font};--rc:${l.ribbon}` };
const photo = item => item.cover && /^[\w.-]+$/.test(item.cover) ? `<img src="/_blob/${item.cover}" alt="" decoding="async" draggable="false">` : "";
const words = (d, s = d.t.s, w = d.lay === "plate" ? 68 : 80, f = d.f) => `<b class="ti${d.title.split(/\s+/).some(q => width(q, f) * s > w) ? " hy" : ""}" lang="it">${LIB.esc(d.title)}</b>${d.author ? `<span class="au">${LIB.esc(d.author)}</span>` : ""}`;
LIB.cover = item => {
  const d = plan(item), up = d.lay === "bottom" || d.lay === "windowB";
  return `<span class="cv${d.foil ? " foil" : ""}${d.art ? " mag" : ""}" style="${LIB.styleVars(item)};--fs:${d.t.s};--lh:${LH[d.f]};--n:${d.t.n};--an:${d.t.an || 1}">${artwork(d)}${d.art ? `<span class="mh">${LIB.esc(d.mh)}</span>` : ""}<span class="tx${up ? " lo" : ""}${d.lay === "plate" ? " plate" : ""}" style="--t:${d.top}cqw">${words(d)}</span>${photo(item)}</span>`;
};
LIB.face = item => {
  if (item.status !== "leggere") return LIB.cover(item);
  const d = plan(item), t = block(d.title, d.author, 5, 62, [[46, 9.4], [86, 9.4]]);
  return `<span class="cv kraft${t.h > 48 ? " low" : ""}" style="${LIB.styleVars(item)};--fs:${Math.min(t.s, 11)};--lh:1.2;--n:${t.n};--an:${t.an || 1}"><span class="bow"></span><span class="tag">${words(d, Math.min(t.s, 11), 62, 5)}</span></span>`;
};
LIB.scene = item => {
  const d = plan(item), own = d.lay === "top" || d.lay === "plate", p = d.cur || own ? d.p : P[d.mate];
  const body = d.cur ? `<g transform="translate(0 ${{ rosa: 22, memex: 22, great: 26, barone: 20 }[d.cur] || 0})">${A[d.cur](true)}</g>` : FULL.has(d.fam) ? draw(d, p, 300) : `<g transform="translate(0 70)">${draw(d, p, 230)}</g>`;
  return svg("scene", 200, 300, re(0, 0, 200, 300, p.b) + body, "", "xMidYMax");
};
// immagine mancante o cancellata: resta la copertina disegnata sotto
document.addEventListener("error", e => { const t = e.target; if (t && t.tagName === "IMG" && t.closest(".cv")) t.remove() }, true);
LIB._art = { families: ALL, palettes: P, contrast: con, plan };
}
