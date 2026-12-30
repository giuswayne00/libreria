/* Archivio: un documento per voce nella collezione "items".
   Limite della piattaforma: 256 KiB per documento. Gli appunti piu lunghi proseguono in documenti
   "<id>~p~<rev>~<n>" della stessa collezione: prima si scrivono le parti nuove, poi il documento
   principale che le indica, infine si tolgono le vecchie, cosi un'interruzione non rovina nulla. */
window.LIB = window.LIB || {};
{
  const LIB = window.LIB;
  const T = Object.assign({ load: 10000, save: 30000, saveMany: 120000, backoff: 1000, resub: 3000, batch: 400 }, LIB.storeTiming);
  const COLL = "items", PART = "~p~", PAGE = 1000;
  const DOC_BYTES = 200 * 1024;          // margine sotto i 256 KiB
  const META_BYTES = 60 * 1024;          // tutto tranne gli appunti
  const NOTES_BYTES = 5 * 1024 * 1024;   // appunti di una sola voce
  const WORKERS = 4;
  const KINDS = ["libro", "articolo", "altro"], STATES = ["letti", "ora", "leggere"];
  const TEXTS = ["title", "author", "source", "quote", "notes", "path"];

  /* ---------- errori ---------- */
  const TEXT_ERR = {
    "sola-lettura": "Qui la libreria è in sola lettura: aprila da claude.ai con il tuo account per salvare.",
    demo: "Questa è una voce di esempio: non si può salvare né eliminare. Aggiungine una tua.",
    invalid_argument: "Questa voce non può essere salvata: l'archivio l'ha rifiutata.",
    resource_exhausted: "Troppe richieste ravvicinate all'archivio. Riprova fra un minuto.",
    quota_exceeded: "L'archivio è pieno: elimina qualche voce o accorcia gli appunti, poi riprova.",
    unavailable: "L'archivio non risponde. Controlla la connessione e riprova.",
    timeout: "L'archivio non risponde ancora. Controlla la connessione.",
    revoked: "Il collegamento con l'archivio è caduto. Chiudi e riapri la libreria.",
    "troppo-grande": "Questa voce è troppo grande per essere salvata.",
    titolo: "Serve almeno un titolo.",
    url: "Il link deve cominciare con https:// (oppure http://).",
  };
  const FATAL = ["revoked", "not_granted", "capability_disabled", "capability_removed"];
  const isFatal = c => FATAL.includes(c);
  function fail(code, message, cause) {
    if (isFatal(code)) message = message || TEXT_ERR.revoked;
    const e = new Error(message || TEXT_ERR[code] || TEXT_ERR.unavailable);
    e.code = code; if (cause) e.cause = cause;
    return e;
  }
  const wrap = e => e instanceof Error && TEXT_ERR[e.code] === e.message ? e
    : e && e.italian ? e : fail((e && e.code) || "unavailable", null, e);
  const own = (code, message) => Object.assign(fail(code, message), { italian: true });

  /* ---------- utilita ---------- */
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const utf8 = new TextEncoder();
  const bytes = v => utf8.encode(JSON.stringify(v)).length;
  const wellFormed = s => s.toWellFormed ? s.toWellFormed() : s.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "\ufffd");
  const random = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => (b % 36).toString(36)).join("");
  const hash = s => { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a, 33) ^ c; b = Math.imul(b, 31) + c | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
  const slug = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40).replace(/-$/, "") || "voce";
  const newId = title => `${slug(title)}-${random()}`;
  // id adatto a un percorso: se lo e gia resta uguale, altrimenti derivato in modo stabile
  const safeId = id => { id = String(id); return /^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(id) ? id : `${slug(id)}-${hash(id)}`; };
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const copy = it => ({ ...it, ...(it.tags ? { tags: [...it.tags] } : {}) });

  /* ---------- pulizia dei campi ---------- */
  // campo presente ma vuoto (undefined/null) => tolto; strict: gli errori si dicono, non si correggono di nascosto
  function clean(src, strict) {
    const out = {}, gone = [];
    const put = (k, v) => { if (v === undefined || v === null) gone.push(k); else out[k] = v; };
    for (const k of TEXTS) if (k in src) put(k, src[k] == null ? undefined : wellFormed(String(src[k])));
    if ("title" in out) out.title = out.title.trim();
    if ("kind" in src) put("kind", KINDS.includes(src.kind) ? src.kind : undefined);
    if ("status" in src) put("status", STATES.includes(src.status) ? src.status : undefined);
    if ("url" in src) {
      let u = String(src.url || "").trim();
      if (u && !/^[a-z][a-z0-9+.-]*:/i.test(u) && /^[^\s/]+\.[^\s]+$/.test(u)) u = "https://" + u;
      if (u && !/^https?:\/\/\S+$/i.test(u)) { if (strict) throw own("url"); u = ""; }
      put("url", wellFormed(u));
    }
    const num = (k, a, b) => { if (k in src) { const n = src[k] === "" || src[k] == null ? NaN : Number(src[k]); put(k, Number.isFinite(n) ? clamp(n, a, b) : undefined); } };
    num("rating", 0, 5); num("progress", 0, 100); num("pages", 0, 1e6);
    if ("year" in src) { const y = src.year; put("year", y === "" || y == null ? undefined : typeof y === "number" ? (Number.isFinite(y) ? y : undefined) : /^-?\d{1,4}$/.test(String(y).trim()) ? Number(y) : wellFormed(String(y))); }
    if ("tags" in src) put("tags", Array.isArray(src.tags) ? [...new Set(src.tags.filter(t => t != null && typeof t !== "object").map(t => wellFormed(String(t)).trim()).filter(Boolean))] : undefined);
    if ("cover" in src) put("cover", /^[A-Za-z0-9_-]{1,128}$/.test(src.cover || "") ? src.cover : "");
    if ("color" in src) put("color", /^#[0-9a-f]{6}$/i.test(src.color || "") ? src.color : "");
    for (const k of ["created", "updated"]) if (typeof src[k] === "string") put(k, src[k].slice(0, 40));
    return { out, gone };
  }

  /* ---------- stato ---------- */
  let db = null, starting = null, ready = false, certain = false, terminal = false;
  let live = new Map(), extra = new Map();   // id documento -> dati grezzi (congelati)
  let extraOk = false, paging = null, pageLog = null, pageTimer = 0, lastBound = null;
  let view = null, batch = 0, notifyTimer = 0, loadTimer = 0, unsub = null, resubs = 0;
  const listeners = new Set(), chains = new Map(), coversInUse = new Map();
  const isPart = id => id.includes(PART);
  const full = () => live.size >= PAGE;
  const complete = () => certain && (!full() || extraOk);
  const raw = id => live.get(id) || extra.get(id);

  function setRaw(id, data) {
    view = null;
    if (pageLog) pageLog.set(id, data);
    const map = live.has(id) || !full() ? live : extra;
    if (data) map.set(id, data); else { live.delete(id); extra.delete(id); }
    changed();
  }
  function build() {
    if (view) return view;
    const main = new Map(), all = new Map([...extra, ...live]);
    for (const [id, d] of all) {
      if (isPart(id)) continue;
      const { out } = clean(d, false);
      let notes = out.notes || "", missing = false;
      if (d.parts) for (let n = 1; n <= d.parts.n; n++) {
        const p = all.get(`${id}${PART}${d.parts.rev}~${n}`);
        if (p) notes += p.text; else missing = true;
      }
      const item = { ...out, id, _rev: d.updated || "", kind: out.kind || "libro", status: out.status || "leggere", title: out.title || "Senza titolo" };
      if (notes) item.notes = notes;
      if (missing) item.notesIncomplete = true;
      main.set(id, item);
    }
    return view = main;
  }
  function changed() {
    view = null;
    if (notifyTimer) return;
    notifyTimer = setTimeout(() => {
      notifyTimer = 0;
      for (const fn of [...listeners]) try { fn(); } catch (e) { console.error(e); }
    }, batch ? T.batch : 0);
  }

  /* ---------- lettura ---------- */
  function deliver(snap) {
    const sure = !snap.metadata.fromCache;
    if (!sure && certain && snap.docs.length < live.size && !snap.metadata.hasPendingWrites) return; // copia vecchia: non sostituire cio che e certo
    live = new Map(snap.docs.map(d => [d.id, d.data()]));
    if (sure) {
      certain = true; resubs = 0; clearTimeout(loadTimer); store.error = null;
      if (!full()) { extra.clear(); extraOk = false; lastBound = null; }
      else {
        const last = snap.docs[snap.docs.length - 1].id;
        for (const id of extra.keys()) if (id <= last && !live.has(id)) extra.delete(id);
        if (last !== lastBound) { lastBound = last; extraOk = false; schedulePages(); }
      }
    }
    if (certain || live.size) { store.mode = "db"; ready = true; }
    changed();
  }
  const schedulePages = () => {
    clearTimeout(pageTimer);
    pageTimer = setTimeout(() => batch ? schedulePages() : loadPages(), T.batch);
  };
  // oltre la prima finestra (o se la collezione e troppo grande per l'ascolto intero) si legge a pagine
  function loadPages() {
    if (paging) return paging;
    pageLog = new Map();
    const whole = !certain;
    return paging = (async () => {
      const found = new Map(); let from = whole ? "" : lastBound || "", sure = true;
      for (;;) {
        const q = db.collection(COLL).where("id", ">", from).orderBy("id").limit(PAGE);
        const page = await attempt(() => q.get(), 3);
        if (page.metadata.fromCache) sure = false;
        for (const d of page.docs) found.set(d.id, d.data());
        if (page.docs.length < PAGE) break;
        from = page.docs[page.docs.length - 1].id;
      }
      for (const [id, d] of pageLog) if (d) found.set(id, d); else found.delete(id);
      if (!sure) return;
      extra = found; extraOk = true;
      if (whole && found.size) { certain = true; store.error = null; store.mode = "db"; }
      changed();
    })().catch(e => { store.error = wrap(e); changed(); }).finally(() => { paging = pageLog = null; });
  }
  function listen(done) {
    clearTimeout(loadTimer);
    loadTimer = setTimeout(() => {
      store.error = own("timeout", live.size ? "Potresti vedere dati non aggiornati: l'archivio non risponde ancora." : TEXT_ERR.timeout);
      done(); changed();
      if (live.size) loadPages();
    }, T.load);
    try {
      unsub = db.collection(COLL).onSnapshot(s => { deliver(s); if (ready) done(); }, e => {
        clearTimeout(loadTimer);
        store.error = wrap(e);
        if (e && (isFatal(e.code) || e.code === "invalid_argument" || e.code === "resource_exhausted")) {
          terminal = isFatal(e.code); store.mode = "sola-lettura";
        } else setTimeout(() => listen(done), Math.min(60000, T.resub * 2 ** resubs++));
        done(); changed();
      });
    } catch (e) { clearTimeout(loadTimer); store.error = wrap(e); store.mode = "sola-lettura"; done(); changed(); }
  }

  /* ---------- scrittura ---------- */
  let pausedUntil = 0;
  // limiti di frequenza: pausa comune crescente; guasto passeggero: un solo nuovo tentativo
  async function attempt(fn, tries) {
    for (let n = 0, blips = 0; ;) {
      const wait = pausedUntil - Date.now();
      if (wait > 0) await sleep(wait);
      try { return await fn(); } catch (e) {
        const code = e && e.code;
        if (code === "resource_exhausted" && n < tries) {
          pausedUntil = Math.max(pausedUntil, Date.now() + Math.min(30000, T.backoff * 2 ** n++) * (1 + Math.random() * .3));
        } else if (code === "unavailable" && blips++ < 1) await sleep(T.backoff * (.3 + Math.random() * .5));
        else {
          if (isFatal(code)) { terminal = true; store.mode = "sola-lettura"; store.error = wrap(e); changed(); }
          throw wrap(e);
        }
      }
    }
  }
  // una scrittura per volta per documento
  function inLine(id, job) {
    const run = (chains.get(id) || Promise.resolve()).catch(() => {}).then(job);
    chains.set(id, run);
    const end = () => { if (chains.get(id) === run) chains.delete(id); };
    run.then(end, end);
    return run;
  }
  const limit = (p, ms) => {
    let t;
    return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(own("timeout", "L'archivio non ha confermato in tempo. La modifica potrebbe arrivare più tardi: controlla prima di ripetere.")), ms); })]).finally(() => clearTimeout(t));
  };
  async function writable() {
    await store.init();
    if (!db) throw store.mode === "caricamento" ? own("timeout", TEXT_ERR.timeout) : fail("sola-lettura");
    if (terminal) throw fail("revoked");
  }
  const docRef = id => db.collection(COLL).doc(id);

  function splitNotes(notes, firstRoom) {
    const parts = [];
    let start = 0, room = firstRoom, used = 0;
    for (let i = 0; i < notes.length;) {
      const c = notes.codePointAt(i), len = c > 0xffff ? 2 : 1;
      const cost = c === 10 || c === 13 || c === 9 || c === 34 || c === 92 ? 2 : c < 32 ? 6 : c < 128 ? 1 : c < 2048 ? 2 : len === 2 ? 4 : 3;
      if (used + cost > room) { parts.push(notes.slice(start, i)); start = i; used = 0; room = DOC_BYTES; }
      used += cost; i += len;
    }
    parts.push(notes.slice(start));
    return parts;
  }

  // chi salva dice quale versione aveva letto: se nel frattempo è cambiata, non si sovrascrive
  const same = (input, now) => { if ("_rev" in input && input._rev !== (now ? now.updated || "" : null)) throw own("conflict", "Voce cambiata o eliminata nel frattempo. Copia il testo e riapri la voce prima di salvare."); };
  async function writeItem(id, input, tries) {
    const { out, gone } = clean(input, true);
    // prima di toccare una voce che non abbiamo letto con certezza, la rileggiamo
    if (!certain || (!raw(id) && !complete())) {
      const snap = await attempt(() => docRef(id).get(), 1);
      if (snap.metadata.fromCache) throw fail("unavailable");
      if (snap.exists) {
        const d = snap.data();
        if (d.parts) for (let n = 1; n <= d.parts.n; n++) {
          const pid = `${id}${PART}${d.parts.rev}~${n}`, p = await attempt(() => docRef(pid).get(), 1);
          if (p.exists) setRaw(pid, p.data());
        }
        setRaw(id, d);
      } else if (raw(id)) setRaw(id, null);
    }
    const before = raw(id), prev = before && build().get(id);
    if (prev && prev.notesIncomplete) throw own("unavailable", "Una parte degli appunti di questa voce non è ancora arrivata: riprova fra poco.");
    same(input, before);
    const now = new Date().toISOString();
    const doc = { ...before, ...(prev && prev.notes ? { notes: prev.notes } : {}), ...out };
    for (const k of gone) delete doc[k];
    delete doc.parts; delete doc.demo;
    if (!doc.title) throw fail("titolo");
    doc.id = id;
    doc.kind = doc.kind || "libro";
    doc.created = doc.created || now;
    doc.updated = now;
    const notes = doc.notes || "";
    doc.status = doc.status || (notes.trim() ? "letti" : "leggere");
    delete doc.notes;
    const meta = bytes(doc);
    if (meta > META_BYTES) throw own("troppo-grande", `«${doc.title.slice(0, 80)}»: citazione, titolo e altri campi sono troppo lunghi (${Math.ceil(meta / 1024)} KB, massimo ${META_BYTES / 1024}). Sposta il testo negli appunti.`);
    const size = bytes(notes);
    if (size > NOTES_BYTES) throw own("troppo-grande", `«${doc.title.slice(0, 80)}»: gli appunti sono troppo lunghi (${(size / 1048576).toFixed(1)} MB, massimo ${NOTES_BYTES / 1048576}). Dividili in due voci.`);
    const [first, ...rest] = splitNotes(notes, DOC_BYTES - meta - 200);
    if (first) doc.notes = first;
    const written = [];
    if (doc.cover) coversInUse.set(doc.cover, (coversInUse.get(doc.cover) || 0) + 1);
    try {
      if (rest.length) {
        const rev = random();
        doc.parts = { rev, n: rest.length };
        for (let n = 0; n < rest.length; n++) {
          const pid = `${id}${PART}${rev}~${n + 1}`, part = { id: pid, of: id, text: rest[n] };
          await attempt(() => docRef(pid).set(part), tries);
          written.push(pid); setRaw(pid, part);
        }
      }
      await attempt(() => docRef(id).set(doc), tries);
      setRaw(id, doc);
    } catch (e) {
      // "unavailable" lascia il dubbio che la scrittura sia arrivata: in quel caso le parti restano
      if (written.length && !["unavailable", "revoked"].includes(e.code)) await dropParts(written);
      throw e;
    } finally {
      if (doc.cover) { const n = coversInUse.get(doc.cover) - 1; if (n) coversInUse.set(doc.cover, n); else coversInUse.delete(doc.cover); }
    }
    await dropParts(partsOf(id).filter(p => !written.includes(p)));
    return { ...clean(doc, false).out, ...(notes ? { notes } : {}), id };
  }
  const partsOf = id => [...new Set([...live.keys(), ...extra.keys()])].filter(k => k.startsWith(id + PART));
  async function dropParts(ids) { // pulizia: se fallisce restano solo pezzi ignorati
    for (const p of ids) try { await attempt(() => docRef(p).delete(), 2); setRaw(p, null); } catch { return; }
  }
  const isDemoItem = it => !!(it && (it.demo || (store.isDemo() && it.id && (LIB.demo || []).some(d => d.id === it.id))));
  const target = it => it.id ? safeId(it.id) : newId(it.title);

  /* ---------- copertine ---------- */
  const IMG = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml" };
  async function shrink(blob, known) { // le foto del telefono riempirebbero presto lo spazio
    if (blob.type === "image/svg+xml" || blob.type === "image/gif" || (known && blob.size < 300 * 1024)) return blob;
    if (typeof createImageBitmap !== "function" || typeof document === "undefined") return blob;
    let bmp;
    try { bmp = await createImageBitmap(blob); } catch { return blob; }
    try {
      const k = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
      const g = c.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
      const small = await new Promise(r => c.toBlob(r, "image/jpeg", .86));
      return small && (!known || small.size < blob.size) ? small : blob;
    } catch { return blob; } finally { bmp.close && bmp.close(); }
  }
  const ASSET_ERR = {
    too_large: "L'immagine è troppo pesante.",
    unsupported_type: "Questo tipo di immagine non è accettato: usa JPG, PNG o WebP.",
    invalid_request: "Il file scelto non è un'immagine valida.",
    quota_or_state: "Lo spazio per le copertine è finito: elimina qualche copertina e riprova.",
    rate_limited: "Troppe copertine in poco tempo: aspetta un minuto e riprova.",
  };
  const assets = async () => {
    const a = window.claude && window.claude.use ? await limit(Promise.resolve(window.claude.use("assets")), T.save).catch(() => null) : null;
    return a || null;
  };

  const store = LIB.store = {
    mode: "caricamento",   // "db" | "sola-lettura" | "caricamento"
    error: null,           // ultimo problema di lettura (Error con .code e messaggio in italiano) o null

    // si risolve sempre: al primo contenuto, alla prima lettura certa o dopo 10 s (poi continua a provare)
    init() {
      return starting = starting || new Promise(done => {
        const readOnly = () => { clearTimeout(loadTimer); store.mode = "sola-lettura"; store.error = fail("sola-lettura"); done(); changed(); };
        if (!window.claude || typeof window.claude.use !== "function") return readOnly();
        loadTimer = setTimeout(() => { store.error = own("timeout", TEXT_ERR.timeout); done(); changed(); }, T.load);
        Promise.resolve().then(() => window.claude.use("db")).then(ns => {
          if (!ns) return readOnly();
          db = ns; listen(done);
        }, readOnly);
      });
    },
    // esempi solo se manca l'archivio o se una lettura certa dice che e vuoto
    isDemo() { return db ? certain && complete() && build().size === 0 : store.mode === "sola-lettura"; },
    items() { return (store.isDemo() ? LIB.demo || [] : [...build().values()]).map(copy); },
    get(id) {
      if (id == null) return null;
      const it = store.isDemo() ? (LIB.demo || []).find(d => d.id === id) : build().get(String(id)) || build().get(safeId(id));
      return it ? copy(it) : null;
    },
    // i campi assenti restano com'erano; undefined o null li toglie
    async save(item) {
      if (!item || typeof item !== "object") throw fail("invalid_argument");
      if (isDemoItem(item)) throw fail("demo");
      await writable();
      const id = target(item);
      return limit(inLine(id, () => writeItem(id, item, 3)), T.save);
    },
    async saveMany(items, onProgress) {
      const list = [...items], total = list.length, saved = [], failed = [];
      await writable();
      let at = 0, done = 0, stop = null, silent = 0;
      batch++;
      const worker = async () => {
        while (at < total) {
          const item = list[at++];
          try {
            if (stop) throw stop;
            if (!item || typeof item !== "object") throw fail("invalid_argument");
            if (isDemoItem(item)) throw fail("demo");
            const id = target(item);
            saved.push(await limit(inLine(id, () => writeItem(id, item, 7)), T.saveMany));
            silent = 0;
          } catch (error) {
            failed.push({ item, error });
            if (error.code === "timeout" || error.code === "unavailable") silent++;
            if (isFatal(error.code) || error.code === "quota_exceeded" || error.code === "resource_exhausted" || silent >= 3) stop = stop || error;
          }
          done++;
          if (onProgress) try { onProgress(done, total, failed.length); } catch (e) { console.error(e); }
        }
      };
      try { await Promise.all(Array.from({ length: Math.min(WORKERS, total) }, worker)); }
      finally { batch--; changed(); }
      return { saved, failed };
    },
    // sostituzione completa: i campi assenti nella copia si tolgono
    async restore(items) {
      const vuoto = Object.fromEntries([...TEXTS, "url", "cover", "color", "tags", "year", "pages", "rating", "progress"].map(k => [k, null]));
      const { failed } = await this.saveMany(items.map(i => ({ ...vuoto, ...i })));
      if (failed.length) throw own("unavailable", `${failed.length} su ${items.length} non salvati. ${failed[0].error?.message || ""}`);
    },
    async snapshot() {
      await writable();
      const rows = [...build().values()];
      if (!rows.length || !complete() || rows.some(i => i.notesIncomplete)) throw own("unavailable", "Copia bloccata: l'archivio non è ancora completo. Riprova fra poco.");
      return rows.map(({ _rev, ...v }) => v);
    },
    async remove(id, rev) {
      if (isDemoItem({ id })) throw fail("demo");
      await writable();
      id = safeId(id);
      return limit(inLine(id, async () => {
        const it = build().get(id);
        if (rev !== undefined) same({ _rev: rev }, raw(id));
        await attempt(() => docRef(id).delete(), 3);
        setRaw(id, null);
        await dropParts(partsOf(id));
        let coverDeleted = false;
        const cover = it && it.cover;
        if (cover && complete() && !coversInUse.has(cover) && ![...build().values()].some(x => x.cover === cover)) {
          try { const a = await assets(); if (a) { await a.delete(cover); coverDeleted = true; } } catch { /* resta un'immagine inutilizzata */ }
        }
        return { id, coverDeleted };
      }), T.save);
    },
    // fn() a ogni cambiamento di voci, mode o error; restituisce la funzione per smettere
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    async uploadCover(blob) {
      if (!blob || !blob.size) throw own("invalid_request", ASSET_ERR.invalid_request);
      const type = Object.values(IMG).includes(blob.type) ? blob.type : IMG[String(blob.name || "").split(".").pop().toLowerCase()] || "";
      const a = await assets();
      if (!a) throw fail("sola-lettura");
      const ready = await shrink(blob, !!type);
      const as = ready === blob ? type : ready.type;
      if (!as) throw own("unsupported_type", ASSET_ERR.unsupported_type);
      if (ready.size > (as === "image/svg+xml" ? 2 : 32) * 1048576) throw own("too_large", ASSET_ERR.too_large);
      for (let n = 0; ; n++) {
        try { return (await a.upload(ready, { type: as })).id; } catch (e) {
          const code = (e && e.code) || "upstream_error";
          if (code === "store_unavailable" && !n) { await sleep(T.backoff); continue; }
          throw own(code, ASSET_ERR[code] || "Non sono riuscito a caricare la copertina. Riprova.");
        }
      }
    },
  };
}
