/* Importazione da Obsidian: legge i .md scelti, riconosce libri/articoli/altro e li abbina alle voci gia presenti.
   Non scrive nulla: restituisce {items:[{item, match, coverFile?, coverUrl?}], skipped:[{path, why}]}. */
window.LIB = window.LIB || {};
{
  const LIB = window.LIB;
  const MAX_FILE = 5 * 1024 * 1024;
  const IMAGE = /\.(png|jpe?g|webp|gif|svg)$/i;

  /* ---------- testo ---------- */
  const plain = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const words = s => plain(s).replace(/[^\p{L}\p{N}]+/gu, " ").trim();   // "02 - Libri 📚" -> "02 libri"
  const key = s => words(s).replace(/ /g, "");
  const trimQuotes = s => /^(["']).*\1$/s.test(s) && s.length > 1 ? s.slice(1, -1) : s;
  // [[cartella/Nota|alias]] -> alias o Nota; [testo](link) -> testo; via i grassetti
  const unlink = s => String(s)
    .replace(/!?\[\[([^\][]{1,500})\]\]/g, (_, b) => { const [t, a] = b.split("|"); return (a || t.split("#")[0].split("/").pop().replace(/\.md$/i, "")).trim(); })
    .replace(/\[([^\][]{1,500})\]\([^()\s]{1,2000}\)/g, "$1")
    .replace(/^\*\*(.*)\*\*$/s, "$1").trim();

  /* ---------- YAML tollerante ---------- */
  const isKey = l => /^(?:"[^"]{1,80}"|'[^']{1,80}'|[^\s:#\-[\]{}"'|>][^:]{0,80}?)\s*:(?:\s|$)/.test(l);

  function scalar(v) {
    v = v.trim();
    const q = v[0];
    if (q === '"' || q === "'") {
      let end = -1;
      for (let i = 1; i < v.length; i++) {
        if (q === '"' && v[i] === "\\") { i++; continue; }
        if (v[i] === q) { if (q === "'" && v[i + 1] === "'") { i++; continue; } end = i; break; }
      }
      const rest = end === -1 ? "" : v.slice(end + 1).trim();
      if (end === -1 || (rest && !rest.startsWith("#"))) return end === -1 ? v.slice(1) : v;  // virgolette fuori posto: tieni il testo
      const body = v.slice(1, end);
      return q === "'" ? body.replace(/''/g, "'")
        : body.replace(/\\(u[0-9a-fA-F]{4}|.)/g, (_, c) => c === "n" ? "\n" : c === "t" ? "\t" : c.length === 5 ? String.fromCharCode(parseInt(c.slice(1), 16)) : c);
    }
    const hash = v.startsWith("# ") ? 0 : v.search(/\s#\s/);
    if (hash !== -1) v = v.slice(0, hash).trim();
    return /^(null|~)$/i.test(v) ? "" : v;
  }
  function inlineList(v) { // [a, "b, c", [[Nota]]]
    const inner = v.trim().replace(/^\[/, "").replace(/\]$/, ""), out = [];
    let cur = "", q = "", depth = 0, blank = true;
    for (let i = 0; i < inner.length; i++) {
      const c = inner[i];
      if (q) { cur += c; if (c === "\\" && q === '"' && i + 1 < inner.length) cur += inner[++i]; else if (c === q) q = ""; continue; }
      if ((c === '"' || c === "'") && blank) q = c;
      else if (c === "[") depth++;
      else if (c === "]") depth--;
      if (c === "," && depth <= 0) { out.push(cur); cur = ""; blank = true; } else { cur += c; if (c.trim()) blank = false; }
    }
    out.push(cur);
    return out.map(scalar).filter(x => x !== "");
  }
  const stillOpen = (v, q, from) => { // la virgoletta q resta aperta nel pezzo v?
    for (let i = from; i < v.length; i++) { if (q === '"' && v[i] === "\\") i++; else if (v[i] === q) { if (q === "'" && v[i + 1] === "'") i++; else return false; } }
    return true;
  };

  function parseYaml(lines) {
    const map = new Map();
    let i = 0;
    while (i < lines.length) {
      const line = lines[i++];
      if (!line.trim() || line[0] === "#" || !isKey(line)) continue;
      let colon = line.indexOf(":");
      if (line[0] === '"' || line[0] === "'") colon = line.indexOf(":", line.indexOf(line[0], 1));
      const name = trimQuotes(line.slice(0, colon).trim());
      let v = line.slice(colon + 1).trim();
      const inBlock = l => l !== undefined && (!l.trim() || /^\s/.test(l));
      let value;
      if (/^[|>][+-]?\d?[+-]?(\s+#.*)?$/.test(v)) {
        const body = [];
        while (inBlock(lines[i])) body.push(lines[i++]);
        const pad = body.reduce((n,l)=>l.trim()?Math.min(n,/^\s*/.exec(l)[0].length):n,Infinity);
        const rows = body.map(l => l.slice(pad).trimEnd());
        value = v[0] === "|" ? rows.join("\n") : rows.join("\n").replace(/([^\n])\n(?!\n)/g, "$1 ");
        value = value.trim();
      } else if (!v || v.startsWith("# ")) {
        const list = [], text = [];
        while (i < lines.length && (inBlock(lines[i]) || /^-(\s|$)/.test(lines[i]))) {
          const t = lines[i++].trim();
          if (!t) continue;
          if (/^-(\s|$)/.test(t)) { const x = t.slice(1).trim(); if (x) list.push(/^\[(?!\[)/.test(x) ? inlineList(x).join(", ") : scalar(x)); }
          else if (list.length) list[list.length - 1] += " " + t; else text.push(t);
        }
        value = list.length ? list.filter(Boolean) : text.some(isKey) ? "" : scalar(text.join(" "));
      } else if (v[0] === "[" && (v[1] !== "[" || v.startsWith("[[["))) {
        const piece = [v], closed = l => /\]$/.test(l) || /\][ \t]{1,20}#/.test(l);
        while (!closed(piece[piece.length - 1]) && i < lines.length && !isKey(lines[i])) piece.push(lines[i++].trim());
        value = inlineList(piece.join(" ").replace(/\][ \t]{1,20}#.*$/, "]"));
      } else {
        const q = v[0] === '"' || v[0] === "'" ? v[0] : "", piece = [v];
        let open = q && stillOpen(v, q, 1);
        while (i < lines.length && lines[i].trim() && /^\s/.test(lines[i]) && (!q || open)) {
          piece.push(lines[i++].trim());
          if (q) open = stillOpen(piece[piece.length - 1], q, 0);
        }
        value = scalar(piece.join(" "));
      }
      const k = key(name);
      if (k && !map.has(k)) map.set(k, value);
    }
    return map;
  }

  function splitNote(text) {
    const lines = text.replace(/^\ufeff/, "").replace(/\r\n?/g, "\n").split("\n");
    if (/^---\s*$/.test(lines[0])) {
      let end = 1;
      while (end < lines.length && !/^(---|\.\.\.)\s*$/.test(lines[end])) end++;
      if (end < lines.length) {
        const head = lines.slice(1, end), fields = parseYaml(head);
        if (fields.size || !head.some(l => l.trim())) return { fields, body: lines.slice(end + 1) };
      }
    }
    return { fields: new Map(), body: lines };
  }

  /* ---------- nomi dei campi ---------- */
  const NAMES = {
    title: "titolo title nome bookname booktitle",
    author: "autore autori autrice autrici author authors scrittore writer writers creator dibyline byline",
    status: "stato status statolettura readingstatus readstatus",
    finished: "letto read finished finito completato datafine finitoil lettoil dateread dataread datafinished enddate datalettura finishedon",
    rating: "voto rating myrating valutazione score punteggio stelle stars miovoto personalrating",
    pages: "pagine pages totalpages totalpage pagecount numpages numeropagine npagine totalepagine numberofpages",
    progress: "avanzamento progress progresso percentuale percent",
    page: "paginacorrente currentpage paginaattuale",
    quote: "citazione quote frase citazionepreferita favoritequote",
    year: "anno year annopubblicazione published publishdate publishedyear publisheddate publicationyear datapubblicazione pubblicato releaseyear",
    url: "url link indirizzo sourceurl",
    source: "source fonte testata rivista sito website magazine giornale",
    tags: "tags tag etichette",
    type: "type tipo categoria category categorie categories kind genere genre formato format mediatype",
    cover: "cover copertina coverimage immagine image coverurl thumbnail poster",
    isbn: "isbn isbn10 isbn13 asin",
  };
  const FIELD = new Map(Object.entries(NAMES).flatMap(([f, names]) => names.split(" ").map((n, rank) => [n, { f, rank }])));
  const list = v => (Array.isArray(v) ? v : [v]).filter(x => x != null && String(x).trim() !== "").map(String);

  // stessi campi scritti nel testo: "autore:: X", "**Autore**:: X", "[voto:: 4]"
  function inlineFields(body, has) {
    const found = new Map(), used = new Set();
    let fence = "";
    const HEAD = new Set(["author", "source", "url", "year", "pages", "rating", "status", "title"]);
    for (let n = 0, seen = 0; n < body.length && seen < 8; n++) {
      const l = body[n].trim();
      if (!l) continue;
      if (/^(---+|#{2,}\s|>|```)/.test(l)) break;
      seen++;
      const m = /^\**([\p{L} ]{2,24}?)\s*:(?!:)\**\s*(.*)$/u.exec(l), k = m && key(m[1]);
      if (!k || !FIELD.has(k) || !HEAD.has(FIELD.get(k).f) || has.has(k) || found.has(k)) continue;
      let v = m[2].trim();
      if (FIELD.get(k).f === "author") v = v.replace(/\s+[—–]\s+.*\d.*$/, "").trim();   // "Nome — 29 agosto 2026"
      if (v) found.set(k, inlineValue(v));
      used.add(n);
    }
    body.forEach((line, n) => {
      const f = /^\s*(```|~~~)/.exec(line);
      if (f) { fence = fence ? (fence === f[1] ? "" : fence) : f[1]; return; }
      if (fence || !line.includes("::")) return;
      const at = line.indexOf("::");
      const name = line.slice(0, at).replace(/^\s*(?:[-*+]\s+|>\s*)?/, "");
      if (name.length <= 60 && !/[[(`]/.test(name)) {
        const k = key(name), v = line.slice(at + 2).trim();
        if (FIELD.has(k) && v && !has.has(k) && !found.has(k)) { found.set(k, inlineValue(v)); used.add(n); }
        return;
      }
      for (const m of line.matchAll(/[[(]([^[\]():]{1,40})::\s*((?:\[\[[^\][]{1,200}\]\]|[^[\]()]){1,300})[\])]/g)) {
        const k = key(m[1]);
        if (FIELD.has(k) && !has.has(k) && !found.has(k)) found.set(k, inlineValue(m[2].trim()));
      }
    });
    return { found, used };
  }
  const inlineValue = v => /^\[\[[^\]]+\]\](\s*,\s*\[\[[^\]]+\]\])+$/.test(v) ? v.split(/,(?=\s*\[\[)/).map(x => x.trim()) : trimQuotes(v);

  /* ---------- valori ---------- */
  const STATUS = new Map();
  for (const [s, names] of [
    ["letti", "letto|letta|letti|read|finished|finito|finita|completato|completata|completed|complete|done|concluso|gia letto|gia letti|already read|libri letti|articoli letti|books read|read books"],
    ["ora", "reading|currently reading|now reading|in lettura|in corso|leggendo|sto leggendo|in progress|started|iniziato|ora|adesso|attualmente in lettura"],
    ["leggere", "to read|toread|tbr|da leggere|libri da leggere|articoli da leggere|want to read|to be read|wishlist|whishlist|lista desideri|voglio leggere|unread|non letto|non iniziato|not started|backlog|to do|todo|da iniziare|next|read later|leggere"],
  ]) for (const n of names.split("|")) STATUS.set(n, s);
  // parole che valgono solo per la lettura (le altre, tipo "done", le usano anche i compiti)
  const STATUS_SURE = /\b(lett[oaiu]r?a?|legger?e?n?d?o?|read|reading|toread|tbr)\b/;
  const status = v => { const w = words(v); return STATUS.get(w) || STATUS.get(w.replace(/^\d+ /, "")) || null; };

  function stars(v) {
    const on = (v.match(/⭐|★|🌟/gu) || []).length, half = /½/.test(v) ? .5 : 0;
    return on ? on + half : 0;
  }
  function ratingOf(v) {
    v = String(v).trim();
    const s = stars(v); if (s) return { n: s, of: 5 };
    const m = /^(\d+(?:[.,]\d+)?)\s*(?:(?:\/|su|of|out of)\s*(\d+)|(%)|(?:stelle|stars?)\b)?/i.exec(v);
    if (!m) return null;
    const n = parseFloat(m[1].replace(",", ".")), of = m[2] ? Number(m[2]) : m[3] ? 100 : /stel|star/i.test(v) ? 5 : 0;
    return n > 0 && (!of || n <= of) ? { n, of } : null;
  }
  const intOf = v => { const m = /\d[\d.,']*/.exec(String(v)); const n = m ? parseInt(m[0].replace(/[.,'](?=\d{3}\b)/g, ""), 10) : NaN; return n > 0 && n < 1e6 ? n : null; };
  function progressOf(v, pages) {
    const s = String(v).trim(), frac = /^(\d+)\s*(?:\/|di|of|su)\s*(\d+)/i.exec(s);
    if (frac) return +frac[2] ? Math.min(100, Math.round(100 * frac[1] / frac[2])) : null;
    const m = /^(\d+(?:[.,]\d+)?)\s*(%)?/.exec(s); if (!m) return null;
    let n = parseFloat(m[1].replace(",", "."));
    if (!m[2] && /[.,]/.test(m[1]) && n <= 1) n *= 100;
    if (n > 100) n = pages ? 100 * n / pages : NaN;
    return n >= 0 ? Math.min(100, Math.round(n)) : null;
  }
  function yearOf(v) {
    const s = String(v).trim();
    if (/^-\d{1,4}$/.test(s)) return Number(s);
    const bc = /^(\d{1,4})\s*(?:a\.?\s?c\.?|b\.?\s?c\.?(?:e\.?)?)$/i.exec(s); if (bc) return -bc[1];
    const m = /(?:^|\D)(1\d{3}|20\d{2})(?!\d)/.exec(s);
    return m ? Number(m[1]) : null;
  }
  function urlOf(v) {
    const m = /https?:\/\/[^\s<>"'\]]+/i.exec(String(v));
    if (!m) return "";
    return String(v).includes("](" + m[0]) ? m[0].replace(/\)[^)]*$/, "") : m[0];
  }

  /* ---------- segnali di lettura ---------- */
  const TYPE = new Map();
  for (const [k, names] of [
    ["libro", "libro libri book books romanzo romanzi saggio saggi ebook audiobook audiolibro fumetto fumetti manga manuale novel booknote booknotes"],
    ["articolo", "articolo articoli article articles clipping clippings paper papers blog blogpost post newsletter essay webclip webclips"],
    ["altro", "podcast podcasts video videos film movie movies documentario corso corsi course courses conferenza talk talks lecture intervista nota sintesi"],
  ]) for (const n of names.split(" ")) TYPE.set(n, k);
  const FOLDER = new Map([...TYPE].filter(([n]) => !/^(post|blog|manuale|saggio|corso|corsi|courses?|talks?|video|videos|lecture|intervista|conferenza|nota|sintesi)$/.test(n)));
  FOLDER.set("blog", "articolo");
  for (const n of ["letture", "lettura", "reading", "readings", "biblioteca", "bookshelf", "library", "libreria"]) FOLDER.set(n, "");
  const kindOfWords = (s, map) => { for (const w of words(s).split(" ")) if (map.has(w)) return { kind: map.get(w) }; return null; };
  const TEMPLATE = /^(_?templates?|modelli|modello|templater)$/;
  const isTemplate = seg => TEMPLATE.test(words(seg).replace(/^\d+ /, ""));
  const INDEX = /^(index|indice|moc|readme|home|dashboard|_index)$/;

  // "Titolo - Autore": solo se la parte destra sembra davvero un nome di persona
  function splitName(name) {
    const m = /^(.{2,}?)\s+[-–—]\s+([^-–—]+)$/.exec(name);
    if (!m) return null;
    const parts = m[2].trim().split(/\s+/);
    if (parts.length < 2 || parts.length > 4 || /\d/.test(m[2])) return null;
    const ok = parts.every((p, i) => /^\p{Lu}[\p{L}.'’-]*$/u.test(p) || (i > 0 && i < parts.length - 1 && /^(de|di|da|del|della|van|von|der|den|la|le|el|al|bin|y|e|and)$/i.test(p)));
    const common = /^(il|lo|la|i|gli|le|l|un|una|the|a|an|parte|part|volume|vol|capitolo|chapter|note|appunti|riassunto|summary|recensione|review|libro|book|guida|guide|storia|history)$/;
    return ok && !common.test(plain(parts[0]).replace(/[.'’]/g, "")) && !parts.some(p => common.test(plain(p)) && !/^(la|le|i)$/i.test(p))
      ? { title: m[1].trim(), author: m[2].trim() } : null;
  }

  const hasNotes = md => LIB.countNotes ? LIB.countNotes(md) > 0 : /\S/.test(md.replace(/^\s*(#.*|---+)$/gm, ""));
  const hash = s => { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a, 33) ^ c; b = Math.imul(b, 31) + c | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
  const slug = s => plain(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40).replace(/-$/, "") || "nota";

  // prima citazione nel testo: un blocco ">" oppure la prima voce sotto un titolo "Citazioni"
  function firstQuote(md) {
    let fence = false, under = 0, block = null;
    const ok = t => { t = unlink(t.replace(/\s\^[\w-]+$/, "").replace(/==|[*_`]{1,3}/g, "").replace(/\s+/g, " ").trim()).replace(/^[«"“]|[»"”]$/g, "").trim(); return t.length >= 12 && t.length <= 320 ? t : ""; };
    let spare = "";
    const pick = t => t.length <= 180 ? t : (spare = spare || t, "");
    const close = () => { const t = block && !/^\s*\[\[/.test(block[0] || "") && ok(block.filter(l => !/^\s*[-–—]\s*\p{Lu}/u.test(l)).join(" ")); block = null; return t ? pick(t) : ""; };
    for (const l of md.split("\n")) {
      if (/^\s*(```|~~~)/.test(l)) { fence = !fence; continue; }
      if (fence) continue;
      const q = /^\s*>\s?(.*)$/.exec(l);
      if (q) { const c = /^\[!([\w-]+)\]/.exec(q[1]); if (block) { if (block !== "no") block.push(q[1]); } else block = c ? (/^(quote|cite)$/i.test(c[1]) ? [] : "no") : [q[1]]; continue; }
      if (block === "no") block = null;
      const t = close(); if (t) return t;
      const h = /^(#{1,6})\s+(.*)$/.exec(l);
      if (h) { if (/\b(citazion[ei]|quotes?|frasi|highlights?|evidenziazioni)\b/.test(words(h[2]))) under = h[1].length; else if (h[1].length <= under) under = 0; continue; }
      if (under && l.trim() && !/^\s*\*\*[^*]+\*\*\s*(→.*)?$/.test(l)) { const u = ok(l.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "")); if (u && pick(u)) return u; }
    }
    return (block && block !== "no" ? close() : "") || spare;
  }

  /* ---------- una nota ---------- */
  function readNote(text, path, picked, all) {
    const segs = path.split("/"), file = segs.pop().replace(/\.(md|markdown)$/i, "");
    if (/<%[\s\S]{0,40}tp\./.test(text.slice(0, 5000)) || /^\s*["']?\{\{/m.test(text.slice(0, 200))) return { why: "è un modello, non una lettura" };
    const { fields, body } = splitNote(text);
    const { found, used } = inlineFields(body, fields);
    const all_ = new Map([...found, ...fields]);
    const kept = new Set();
    // per ogni campo il primo nome dell'elenco che ha un valore
    const get = f => {
      let best = null;
      for (const [k, v] of all_) { const d = FIELD.get(k); if (d && d.f === f && list(v).length && (!best || d.rank < best.rank)) best = { v, k, rank: d.rank }; }
      return best;
    };
    const val = f => { const g = get(f); return g ? list(g.v) : []; };
    const one = f => { const v = val(f); return v.length ? unlink(v.join(", ")) : ""; };

    const item = {};
    const tags = val("tags").flatMap(t => unlink(t).split(/[,\s]+(?=#)|,/)).map(t => t.trim().replace(/^#+/, "")).filter(Boolean)
      .flatMap(t => /\s#/.test(t) ? t.split(/\s+#/) : [t]);
    const types = val("type").flatMap(t => unlink(t).split(",")).map(t => t.trim().replace(/^#/, "")).filter(Boolean);

    // cartella, tipo ed etichette
    let folder = null, folderState = null;
    for (const s of segs) { const k = kindOfWords(s, FOLDER); if (k && !(folder && folder.kind && !k.kind)) folder = k; folderState = status(s) || folderState; }
    if (!folder && folderState && segs.some(s => STATUS_SURE.test(words(s)))) folder = { kind: "" };
    let typed = null; for (const t of types) typed = typed || kindOfWords(t, TYPE);
    let tagged = null, tagState = null;
    for (const t of tags) for (const p of t.split("/")) { tagged = tagged || (TYPE.has(key(p)) ? { kind: TYPE.get(key(p)) } : null); tagState = tagState || (STATUS_SURE.test(words(p)) ? status(p) : null); }
    if (!tagged) for (const m of text.slice(0, 20000).matchAll(/(?:^|\s)#(libr[oi]|books?|articol[oi]|articles?|podcast)(?=[\s/,]|$)/gim)) { tagged = { kind: TYPE.get(m[1].toLowerCase()) }; break; }

    // stato
    const rawState = one("status"), fin = get("finished");
    let state = null, sure = false;
    if (rawState) { state = status(rawState) || rawState.split(",").map(status).find(Boolean) || null; sure = STATUS_SURE.test(words(rawState)); }
    if (!state && fin) {
      const v = words(unlink(list(fin.v).join(" ")));
      if (/^(true|si|yes|x|1)$/.test(v) || /\d{4}/.test(v)) state = "letti";
      else if (/^(false|no|0)$/.test(v)) state = "leggere"; else state = status(v);
      sure = !!state && /lett|read/.test(fin.k);
    }
    state = state || tagState || folderState;

    // segnali: forti 2, deboli 1; servono almeno 2 punti
    const author = val("author").map(unlink).filter(Boolean).join(", ");
    let pages = null; const pv = one("pages"); if (pv) pages = intOf(pv);
    const link = urlOf(val("url")[0] || "") || urlOf(val("source")[0] || "");
    const weak = ["rating", "progress", "quote", "cover"].filter(f => get(f)).length + (link ? 1 : 0) + (rawState && state && !sure ? 1 : 0);
    const strong = (author ? 1 : 0) + (get("isbn") ? 1 : 0) + (pages ? 1 : 0) + (sure || tagState ? 1 : 0);
    const foreign = types.length && !typed;     // "type: ricetta", "tipo: persona"
    const accepted = all || picked || folder || typed || tagged || (!foreign && strong * 2 + weak >= 2);
    if (!accepted) return { why: foreign ? `sembra una nota di altro tipo (${types[0].slice(0, 40)})` : "non sembra una lettura: nessun segnale da cartella, etichette o campi" };
    if (!all && !picked && !strong && !weak && !typed && (INDEX.test(plain(file)) || (segs.length && key(file) === key(segs[segs.length - 1]))))
      return { why: "sembra una pagina indice, non una lettura" };

    // titolo
    const guess = splitName(file);
    let title = one("title"), who = author;
    if (title) { if (!who && guess && key(guess.title) === key(title)) who = guess.author; }
    else if (guess && (!who || key(who).includes(key(guess.author)) || key(guess.author).includes(key(who)))) { title = guess.title; who = who || guess.author; }
    else {
      title = file;
      const h1 = body.find(l => /^#\s+\S/.test(l));   // nel nome del file mancano ":" e "?"
      if (h1) { const t = unlink(h1.replace(/^#\s+/, "")); if (key(file) && key(t).startsWith(key(file))) title = t; }
    }
    item.title = title.trim() || "Senza titolo";
    if (who) item.author = who;

    const explicit = (typed && typed.kind) || (tagged && tagged.kind) || "";
    const kind = explicit || (folder && folder.kind) || (link && !pages && !get("isbn") ? "articolo" : (foreign && !folder && !strong ? "altro" : "libro"));

    // altri campi
    const y = one("year"), year = y ? yearOf(y) : null; if (year) item.year = year;
    if (link) item.url = link;
    const src = one("source");
    if (src && !/^https?:/i.test(src) && !urlOf(val("source")[0])) item.source = src;
    else if (link && kind !== "libro") try { item.source = new URL(link).hostname.replace(/^www\./, ""); } catch { /* resta senza fonte */ }
    if (pages) item.pages = pages;
    const rate = get("rating") && ratingOf(unlink(val("rating")[0]));
    const pr = one("progress"), pg = one("page");
    let progress = pr ? progressOf(pr, pages) : null;
    if (progress === null && pg && pages && intOf(pg)) progress = Math.min(100, Math.round(100 * intOf(pg) / pages));
    if (progress !== null) item.progress = progress;
    const quote = one("quote"); if (quote) item.quote = quote.replace(/^[«"“]|[»"”]$/g, "").trim();
    const extraTags = types.filter(t => !kindOfWords(t, TYPE));
    const allTags = [...new Map([...tags, ...extraTags].map(t => [plain(t), t])).values()];
    if (allTags.length) item.tags = allTags;

    // dal testo si tolgono solo le righe "campo:: valore" davvero lette
    const read = new Set(Object.keys(NAMES).map(f => get(f)).filter(Boolean).map(g => g.k));
    const failed = { rating: !rate, pages: !pages, year: !year, progress: progress === null, page: progress === null, status: !state, finished: !state, url: !link, isbn: true, cover: true };
    for (const n of used) {
      const l = body[n], k = key(l.slice(0, l.indexOf(":")).replace(/^\s*(?:[-*+]\s+|>\s*)?/, ""));
      if (!/:[:*\s]*\S/.test(l)) continue;   // campo lasciato vuoto
      if (!read.has(k) || failed[FIELD.get(k).f]) kept.add(n);
    }
    const raw = body.filter((_, n) => !used.has(n) || kept.has(n)).join("\n").replace(/^(?:[ \t]*\n)+/, "").trimEnd().split("\n");
    // via cio che la scheda mostra gia: titolo ripetuto, riga di navigazione, prima linea
    const lead = rx => { while (raw.length && !raw[0].trim()) raw.shift(); if (raw.length && rx(raw[0].trim())) { raw.shift(); return true; } };
    let cut = used.size > kept.size;
    cut = lead(l => /^#\s/.test(l) && key(unlink(l.slice(2))) === key(item.title) || /^#\s/.test(l) && key(l) === key(file)) || cut;
    // riga di navigazione: solo collegamenti, oppure un rimando all'indice del vault
    cut = lead(l => /^>\s*(\[\[[^\]]+\]\][\s·|,–—-]*)+$/.test(l) || /^>\s*\[\[(knowledge|indice|index|home)\]\]/i.test(l)) || cut;
    if (cut) lead(l => /^---+$/.test(l));
    const notes = raw.join("\n").trim();
    if (notes) item.notes = notes;
    item.path = path;

    return {
      item, rate, explicitKind: !!explicit, kind, state,
      fallback: progress === 100 ? "letti" : progress > 0 ? "ora" : hasNotes(notes) ? "letti" : "leggere",
      cover: val("cover")[0] || "",
      phrase: item.quote ? "" : firstQuote(notes),
    };
  }

  /* ---------- copertine fra i file scelti ---------- */
  function coverFinder(images) {
    const byPath = new Map(), byName = new Map();
    for (const im of images) {
      byPath.set(im.path.toLowerCase(), im.file);
      const n = im.path.split("/").pop().toLowerCase();
      if (!byName.has(n) || byName.get(n).path.length > im.path.length) byName.set(n, im);
    }
    return (ref, notePath) => {
      let p = String(ref).trim().replace(/^!/, "");
      const w = /^\[\[([^\]|]+)/.exec(p), m = /^\[[^\]]*\]\(([^)]+)\)/.exec(p);
      p = (w ? w[1] : m ? m[1] : p).split("#")[0].trim();
      if (/^[a-z][a-z0-9+.-]*:/i.test(p)) return null;
      try { p = decodeURIComponent(p); } catch { /* resta com'e */ }
      p = p.toLowerCase();
      if (!IMAGE.test(p)) return null;
      const dir = notePath.toLowerCase().split("/").slice(0, -1), rel = [...dir];
      for (const s of p.split("/")) if (s === "..") rel.pop(); else if (s && s !== ".") rel.push(s);
      return byPath.get(rel.join("/")) || byPath.get(p.replace(/^(\.?\/)+/, "")) || (byName.get(p.split("/").pop()) || {}).file || null;
    };
  }

  /* ---------- tutto insieme ---------- */
  const readText = f => typeof f.text === "function" ? f.text() : new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsText(f); });
  const nfc = s => s.normalize("NFC");

  // opts: {all:true} accetta anche le note senza segnali; {onProgress(fatti, totale)}
  async function parse(files, opts = {}) {
    const items = [], skipped = [], notes = [], images = [];
    const input = Array.from(files || [], file => ({ file, full: nfc(file.webkitRelativePath || file.name || "") }));
    // radici che sono un vault: il nome della cartella scelta non conta
    const vaults = new Set(input.map(f => /^([^/]+)\/\.obsidian\//.exec(f.full)).filter(Boolean).map(m => m[1]));
    for (const { file, full } of input) {
      const segs = full.split("/"), picked = segs.length === 1;
      if (!picked) {
        const root = segs[0];
        if (vaults.has(root) || !(kindOfWords(root, FOLDER) || (status(root) && STATUS_SURE.test(words(root))))) segs.shift();
      }
      if (segs.some((s, i) => s.startsWith(".") && (i < segs.length - 1 || !picked))) continue;    // .obsidian, .trash, ._file
      const path = segs.join("/");
      if (IMAGE.test(path)) { images.push({ file, path }); continue; }
      if (!/\.(md|markdown)$/i.test(path)) { if (picked) skipped.push({ path, why: "non è una nota Markdown (.md)" }); continue; }
      if (segs.slice(0, -1).some(isTemplate) || isTemplate(segs[segs.length - 1].replace(/\.\w+$/, ""))) { skipped.push({ path, why: "è un modello, non una lettura" }); continue; }
      if (/\.excalidraw\.md$/i.test(path)) { skipped.push({ path, why: "è un disegno, non una lettura" }); continue; }
      if (file.size > MAX_FILE) { skipped.push({ path, why: `troppo grande (${(file.size / 1048576).toFixed(1)} MB, massimo 5)` }); continue; }
      notes.push({ file, path, picked });
    }

    const found = new Array(notes.length);
    let at = 0, done = 0;
    await Promise.all(Array.from({ length: Math.min(12, notes.length) }, async () => {
      while (at < notes.length) {
        const n = at++, { file, path, picked } = notes[n];
        let text = null;
        try { text = await readText(file); } catch { found[n] = { path, why: "non riesco a leggere il file" }; }
        if (text !== null) try { found[n] = { path, ...readNote(text, path, picked, !!opts.all) }; }
        catch (e) { console.error(e); found[n] = { path, why: "contenuto non interpretabile" }; }
        done++;
        if (opts.onProgress) try { opts.onProgress(done, notes.length); } catch (e) { console.error(e); }
        if (done % 40 === 0) await new Promise(r => setTimeout(r, 0));      // lascia respirare lo schermo
      }
    }));

    const good = [];
    for (const r of found) if (r.item) good.push(r); else skipped.push({ path: r.path, why: r.why });
    good.sort((a, b) => a.path.localeCompare(b.path, "it"));

    // un voto senza scala oltre 5 dice che in queste note si vota in decimi
    const tenths = good.some(r => r.rate && !r.rate.of && r.rate.n > 5 && r.rate.n <= 10);
    for (const r of good) if (r.rate) {
      const of = r.rate.of || (r.rate.n > 10 ? 100 : tenths ? 10 : 5);
      const n = Math.max(1, Math.min(5, Math.round(5 * r.rate.n / of)));
      if (r.rate.n <= of) r.item.rating = n;
    }

    // abbinamento: prima lo stesso percorso, poi titolo+autore; ogni voce si usa una volta sola
    const store = LIB.store, present = store && !store.isDemo() ? store.items().filter(i => !i.demo) : [];
    const id2=i=>JSON.stringify([i.title,i.author].map(v=>nfc(v||"").trim().toLowerCase()));
    const byPath = new Map(), byName = new Map(), byId = new Map();
    for (const i of present) {
      byId.set(i.id, i);
      if (i.path) byPath.set(nfc(i.path),byPath.has(nfc(i.path))?null:i);
      const k = id2(i); if (k) byName.set(k, [...(byName.get(k) || []), i]);
    }
    const taken = new Set();
    for (const r of good) { const m = byPath.get(r.path); if (m && !taken.has(m.id)) { r.match = m; taken.add(m.id); } }
    for (const r of good) if (!r.match) {
      const candidates=(byName.get(id2(r.item))||[]).filter(i=>!taken.has(i.id)&&!i.path);
      if(candidates.length===1){r.match=candidates[0];taken.add(r.match.id)}
    }

    const findCover = coverFinder(images), ids = new Set(byId.keys());
    for (const r of good) {
      const old = r.match;
      let item;
      if (old) {
        item = { ...old, ...r.item, id: old.id, kind: r.explicitKind ? r.kind : old.kind, status: r.state || old.status };
      } else {
        let id = `${slug(r.item.title)}-${hash(r.path)}`;
        for (let n = 2; ids.has(id); n++) id = `${slug(r.item.title)}-${hash(r.path + "#" + n)}`;
        ids.add(id);
        item = { id, kind: r.kind, status: r.state || r.fallback, ...r.item };
      }
      if (r.phrase && !item.quote) item.quote = r.phrase;   // mai al posto di una frase gia scelta
      const entry = { item, match: old ? old.id : null };
      if (r.cover && !(old && old.cover)) {
        const f = findCover(r.cover, r.path);
        if (f) entry.coverFile = f; else { const u = urlOf(r.cover); if (/^https:/i.test(u)) entry.coverUrl = u; }
      }
      items.push(entry);
    }
    skipped.sort((a, b) => a.path.localeCompare(b.path, "it"));
    return { items, skipped };
  }

  LIB.importer = { parse };
}
