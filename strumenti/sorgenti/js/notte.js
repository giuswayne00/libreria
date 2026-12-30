/* Stile Notte, copertina "Verticale": stesso disegno per ogni libro, cambiano colore e titolo. */
{
const K="#111114",W="#f5f4f0",O="#ff5a1f",B="#1238ff",L="#9db8ff",R="#b8330a",P="#ffc2a3",E=LIB.esc;
const PAL=[[O,K],[B,W],[W,K],[L,K],[R,W],[P,K],["#2b2b33",W]],FONT="600 1em 'Space Grotesk',sans-serif";
const hs=t=>{let h=7;for(const c of String(t))h=(h*31+c.charCodeAt(0))>>>0;return (h^(h>>>13))>>>0};
const lum=c=>{const f=i=>{const v=parseInt(c.substr(i,2),16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(1)+.7152*f(3)+.0722*f(5)};
/* colore: scelto dalla persona, altrimenti ricavato dal titolo e quindi sempre lo stesso */
const pal=i=>{if(/^#[0-9a-f]{6}$/i.test(i.color||""))return[i.color,lum(i.color)>.18?K:W];
 const n=LIB.demo.findIndex(d=>d.id===i.id);return PAL[(n<0?hs(i.title+(i.author||"")):n)%PAL.length]};
/* larghezza stimata per eccesso, in em */
const wd=s=>{let w=0;for(const c of s)w+=/[mwMW@%—]/.test(c)?.92:/[ijlI.,:;'’!| ]/.test(c)?.36:/[A-Z0-9]/.test(c)?.7:c.charCodeAt(0)>0x2e80?1.05:.61;return w};
const LEN=134,LARGO=66;
/* corpo piu grande che fa stare il titolo nella copertina, con le righe gia spezzate */
const adatta=t=>{const ws=String(t).trim().split(/\s+/);
 for(let z=42;z>=6;z--){const max=LEN/z,rows=[];let r="",ok=true;
  for(const w of ws){if(wd(w)>max){ok=false;break}const n=r?r+" "+w:w;if(wd(n)>max){rows.push(r);r=w}else r=n}
  if(!ok)continue;rows.push(r);if(rows.length*z*.98<=LARGO)return[z,rows]}
 return[6,String(t).match(/.{1,30}/gu).slice(0,11)]};
const src=i=>i.cover&&/^[\w.-]+$/.test(i.cover)?"/_blob/"+i.cover:"";
const look=LIB.look;
LIB.look=i=>{const p=pal(i);return{...look(i),bg:p[0],ink:p[1],font:FONT,foil:false,ribbon:O,h:.94+(hs(i.title)%6)/60}};
LIB.styleVars=i=>{const p=pal(i);return`--bc:${p[0]};--bk:${p[1]};--f:${FONT};--rc:${O}`};
LIB.cover=LIB.face=i=>{const[z,rows]=adatta(i.title||"Titolo"),f=src(i);
 return`<span class="cv ver" style="${LIB.styleVars(i)}"><b class="tt" style="font-size:${z}cqw">${rows.map(E).join("<br>")}</b><span class="aa">${E(i.author||"")}</span>${f?`<img src="${f}" alt="" decoding="async" draggable="false">`:""}</span>`};
LIB.scene=i=>{const c=pal(i)[0];return`<svg class="scene" viewBox="0 0 2 3" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0h2v3H0z" fill="${lum(c)>.8?"#2b2b33":c}"/></svg>`};
}
