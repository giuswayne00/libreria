// node test/data.test.js : notes, store, import con archivio finto conforme ai tipi della piattaforma
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const src = f => fs.readFileSync(path.join(__dirname, "../sorgenti/js", f), "utf8");
const sleep = ms => new Promise(r => setTimeout(r, ms));
const err = (code, message = code) => ({ code, message });
const freeze = o => { if (o && typeof o === "object" && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };

function fakeDb(o = {}) {
  const docs = new Map(Object.entries(o.docs || {}).map(([k, v]) => [k, freeze(structuredClone(v))]));
  const subs = new Set(), busy = new Set(), log = [], cap = 1000;
  const st = { docs, log, overlaps: 0, limited: 0, writes: 0, fail: null, tokens: Infinity, subs };
  const META = c => ({ fromCache: !!c, hasPendingWrites: false });
  const snap = (id, c) => { const d = docs.get(id); return freeze({ id, exists: !!d, data: () => d, metadata: META(c) }); };
  const check = p => { for (const s of p.split("/")) if (!/^[A-Za-z0-9_\-.~:@+]+$/.test(s) || s.length > 200) throw new TypeError("path " + p); };
  const run = q => { let r = [...docs.keys()].sort();
    for (const [f, op, v] of q.w) r = r.filter(id => { const x = docs.get(id)[f]; return op === ">" ? x !== undefined && x > v : x === v; });
    return r.slice(0, q.l || cap).map(id => snap(id, o.cached)); };
  const qs = (q, c) => { const d = run(q); return { docs: d, size: d.length, empty: !d.length, docChanges: () => [], metadata: META(c === undefined ? o.cached : c) }; };
  let pend = 0; const fire = () => { if (!pend) pend = setTimeout(() => { pend = 0; subs.forEach(s => s.next(qs(s.q))); }, 1); };
  const write = async (id, op, body) => {
    check("items/" + id); st.writes++; log.push([op, id]);
    if (busy.has(id)) st.overlaps++; busy.add(id);
    try {
      await sleep(1);
      if (st.hang) await new Promise(() => {});
      if (st.fail) { const e = st.fail(op, id); if (e) throw e; }
      if (st.tokens-- <= 0) { st.limited++; if (st.limited > 12) st.tokens = Infinity; throw err("resource_exhausted"); }
      if (op === "set") {
        const j = JSON.stringify(body); if (Buffer.byteLength(j) > 256 * 1024) throw err("invalid_argument", "too big");
        docs.set(id, freeze(JSON.parse(j)));
      } else docs.delete(id);
      fire();
    } finally { busy.delete(id); }
  };
  const query = q => ({
    where: (...w) => query({ ...q, w: [...q.w, w] }), orderBy: () => query(q),
    limit: n => { assert(n >= 1 && n <= 1000); return query({ ...q, l: n }); },
    get: async () => { await sleep(1); return qs(q, false); },
    onSnapshot(next, error) { const s = { q, next, error }; subs.add(s); if (!o.silent) setTimeout(() => o.subError ? (subs.delete(s), error(o.subError)) : next(qs(q)), 1); return () => subs.delete(s); },
  });
  st.ns = Object.freeze({ collection: p => { assert.equal(p, "items"); return { path: p, ...query({ w: [] }), doc: id => { check(id); return { id, get: async () => { await sleep(1); return snap(id); }, set: b => write(id, "set", b), delete: () => write(id, "delete") }; } }; } });
  return st;
}
function load({ db, assets, demo, claude = true, timing = {} } = {}) {
  const w = { LIB: { demo: demo || [{ id: "d1", kind: "libro", status: "letti", title: "Esempio", demo: true }], storeTiming: { load: 60, save: 3000, saveMany: 20000, backoff: 3, resub: 5, batch: 5, ...timing } } };
  if (claude) w.claude = { use: async n => n === "db" ? (db ? db.ns : null) : (assets || null) };
  const ctx = vm.createContext({ window: w, console, setTimeout, clearTimeout, crypto, TextEncoder, URL, Date, structuredClone });
  for (const f of ["notes.js", "store.js", "import.js"]) vm.runInContext(src(f), ctx, { filename: f });
  return w.LIB;
}
const F = (p, text, extra = {}) => { const f = new File([text], p.split("/").pop(), extra); if (p.includes("/")) Object.defineProperty(f, "webkitRelativePath", { value: p }); return f; };
const J = x => JSON.parse(JSON.stringify(x));
const code = async (p, c) => { try { await p; } catch (e) { assert.equal(e.code, c); assert(e.message.length > 10); return e; } assert.fail("doveva fallire: " + c); };

const tests = {
  "notes: formati"() {
    const { renderNotes: r } = load();
    const has = (md, h) => assert(r(md).includes(h), `${md}\n -> ${r(md)}\n manca ${h}`);
    has("# Uno", "<h3>Uno</h3>");
    has("a **b *c* d** ==e== ~~f~~ `x<y`", "a <strong>b <em>c</em> d</strong> <mark>e</mark> <del>f</del> <code>x&lt;y</code>");
    has("***x***", "<strong><em>x</em></strong>");
    has("snake_case_name e 2 * 3 * 4", "snake_case_name e 2 * 3 * 4");
    has("[[Libri/Il nome|Eco]] [[Sapiens]] [[Sapiens#Cap 1]]", '<button type="button" class="link" data-wiki="Libri/Il nome">Eco</button>');
    has("[[Sapiens#Cap 1]]", 'data-wiki="Sapiens#Cap 1">Sapiens › Cap 1</button>');
    has("[w](https://it.wikipedia.org/wiki/Eco_(x))", 'href="https://it.wikipedia.org/wiki/Eco_(x)" target="_blank" rel="noopener noreferrer">w</a>');
    has("vedi https://a.it/b_c_d.", '>https://a.it/b_c_d</a>.');
    has("![[foto.png|200]]", '[allegato: foto.png]');
    has("- a\n  - b\n- [x] c\n- [ ] d", '<ul><li>a<ul><li>b</li></ul></li><li class="task done"><input type="checkbox" disabled checked> c</li><li class="task"><input type="checkbox" disabled> d</li></ul>');
    has("3. a\n4. b", '<ol start="3"><li>a</li><li>b</li></ol>');
    has("> uno\n> due", "<blockquote><p>uno<br>due</p></blockquote>");
    has("> [!tip]- Titolo\n> corpo", '<div class="callout" data-callout="tip"><p class="callout-title">Titolo</p><p>corpo</p></div>');
    has("```js\n<b>\n```\ndopo", "<pre><code>&lt;b&gt;</code></pre><p>dopo</p>");
    has("a|b\n-|-\n1|2", "<th>b</th></tr></thead><tbody><tr><td>1</td>");
    has("x %%nascosto%% y ^abc", "<p>x  y</p>");
    assert.equal(r(null), "");
  },
  "notes: conteggio"() {
    const { countNotes: c } = load();
    assert.equal(c("# T\n\npara\nstesso\n\n- a\n  - b\n\n> q\n> q2\n\n---\n```\ncodice\n```\n![[x.png]]"), 4);
    assert.equal(c(""), 0); assert.equal(c(undefined), 0);
  },
  "import: YAML e campi"() {
    const L = load();
    return (async () => {
      const md = [
        "---", 'titolo: "Sapiens: da animali a dèi"', "autore:", '  - "[[Yuval Noah Harari]]"', "- '[[X|Altro Tizio]]'", "stato: ✅ Letto", "voto: 9", "pagine: 1.024",
        "anno: 2014-05-03", 'tags: [storia, "a, b", #saggistica]', "citazione: >", "  prima riga", "  seconda: riga", "", "url: https://x.it/a:b?c=1#d", 'cover: "[[sapiens.jpg]]"', "vuoto:", "---", "", "# Sapiens", "- nota", "",
      ].join("\r\n");
      const { items: [e] } = await L.importer.parse([F("V/Libri/Sapiens.md", md), F("V/All/sapiens.jpg", "img")]);
      assert.deepEqual(J(e.item), { id: e.item.id, kind: "libro", status: "letti", title: "Sapiens: da animali a dèi", author: "Yuval Noah Harari, Altro Tizio", year: 2014, url: "https://x.it/a:b?c=1#d", pages: 1024, quote: "prima riga seconda: riga", tags: ["storia", "a", "b", "saggistica"], notes: "- nota", path: "Libri/Sapiens.md", rating: 5 });
      assert.equal(e.match, null); assert.equal(e.coverFile.name, "sapiens.jpg");
      const fq = async b => (await L.importer.parse([F("n.md", b)])).items[0].item;
      const c1 = await fq("---\nautore: X\n---\n## Idee\n- una idea qualunque\n> [!note] avviso\n> testo avviso lungo\n\n## Citazioni\n- «La prima frase bella» ^a1\n- La seconda frase bella");
      assert.equal(c1.quote, "La prima frase bella"); assert.match(c1.notes, /La seconda frase bella/);
      assert.equal((await fq("testo\n\n> Tutte le famiglie felici\n> si assomigliano.\n> — Lev Tolstoj\n\nfine")).quote, "Tutte le famiglie felici si assomigliano.");
      assert.equal((await fq("citazione:: scelta\n\n> Una citazione nel testo")).quote, "scelta");
      assert.equal((await fq("solo appunti")).quote, undefined);
      const hd = await fq("# n\n\n**Autore:** N. Prova (Blog) — 29 agosto 2026\n**Fonte:** https://es.com/x/\n\n---\n\n## Citazioni\n\n**Tema** → [[altro]]\n- La ricchezza = avere ÷ volere");
      assert.equal(hd.author, "N. Prova (Blog)"); assert.equal(hd.url, "https://es.com/x/"); assert.equal(hd.quote, "La ricchezza = avere ÷ volere"); assert.match(hd.notes, /^## Citazioni/);
      const vu = await fq("autore: \n\n---\n\n> nota: questa resta com'e scritta"); assert.equal(vu.author, undefined); assert.ok(!/autore/.test(vu.notes));
      const inl = (await L.importer.parse([F("n.md", "Autore:: [[Umberto Eco]]\n**Voto**:: 4/5\nstato:: in lettura\ncitazione:: bella\ncitazione:: seconda\npagine:: boh\n\nTesto [anno:: 1980] qui")])).items[0].item;
      assert.deepEqual([inl.author, inl.rating, inl.status, inl.quote, inl.year], ["Umberto Eco", 4, "ora", "bella", 1980]);
      assert.equal(inl.notes, "citazione:: seconda\npagine:: boh\n\nTesto [anno:: 1980] qui");
      for (const [v, n] of [["4/5", 4], ["⭐⭐⭐⭐", 4], ["★★★☆☆", 3], ["8/10", 4], ["8", 4], ["3", 3], ["4,5", 5], ["boh", undefined], ["0", undefined]])
        assert.equal((await L.importer.parse([F("n.md", `---\nmy_rating: ${v}\n---\n`)])).items[0].item.rating, n, v);
      const scale = (await L.importer.parse([F("a.md", "---\nvoto: 4\n---"), F("b.md", "---\nvoto: 8\n---")])).items.map(x => x.item.rating);
      assert.deepEqual(J(scale), [2, 4]);
      for (const [v, s] of [["read", "letti"], ["Finished", "letti"], ["to-read", "leggere"], ["TBR", "leggere"], ["[[Da leggere]]", "leggere"], ["In corso", "ora"], ["📖 reading", "ora"], ["boh", "leggere"]])
        assert.equal((await L.importer.parse([F("n.md", `---\nstatus: "${v}"\n---\n`)])).items[0].item.status, s, v);
      const rough = (await L.importer.parse([F("n.md", "---\n: x\ntitle: Dune: Parte prima\nauthor: [[Frank Herbert]]\n\tbad\nprogress: 120/300\nletto: false\ntags: #sci-fi #classici\nblocco: |\n  a\n\n  b\n__proto__: x\n---\n---\ntesto")])).items[0].item;
      assert.deepEqual([rough.title, rough.author.startsWith("Frank Herbert"), rough.progress, rough.status, J(rough.tags)], ["Dune: Parte prima", true, 40, "leggere", ["sci-fi", "classici"]]);
      assert.equal(rough.notes, "---\ntesto");
      assert.equal((await L.importer.parse([F("n.md", "---\ntesto senza chiusura")])).items[0].item.notes, "---\ntesto senza chiusura");
    })();
  },
  async "import: vault intero"() {
    const L = load();
    const files = [
      F("V/.obsidian/app.json", "{}"), F("V/.obsidian/x.md", "x"), F("V/.trash/old.md", "x"), F("V/Templates/Libro.md", "---\nautore: \n---"),
      F("V/02 - Libri 📚/Il nome della rosa - Umberto Eco.md", "- appunto"), F("V/02 - Libri 📚/Da leggere/Dune.md", ""), F("V/02 - Libri 📚/Guerra - La storia.md", "Testo"),
      F("V/Clippings/Pezzo.md", "---\nsource: https://www.ilpost.it/x\nauthor: Rossi\n---\nciao"), F("V/Podcast/Ep.md", "nota"),
      F("V/Diario/2024-01-01.md", "oggi"), F("V/Ricette/Torta.md", "---\ntype: ricetta\nautore: Nonna\nrating: 5\n---\nfarina"), F("V/Lavoro/Task.md", "---\nstatus: done\n---\n"),
      F("V/Varie/Saggio.md", "---\nauthor: Tizio Caio\n---\n"), F("V/Varie/Tag.md", "testo #libro"), F("V/02 - Libri 📚/Index.md", "[[a]]"), F("V/foto.pdf", "x"),
    ];
    const r = await L.importer.parse(files), by = Object.fromEntries(r.items.map(x => [x.item.path.split("/").pop(), x.item]));
    assert.deepEqual(Object.keys(by).sort(), ["Dune.md", "Ep.md", "Guerra - La storia.md", "Il nome della rosa - Umberto Eco.md", "Pezzo.md", "Saggio.md", "Tag.md"]);
    const n = by["Il nome della rosa - Umberto Eco.md"]; assert.deepEqual([n.title, n.author, n.status, n.kind], ["Il nome della rosa", "Umberto Eco", "letti", "libro"]);
    assert.equal(by["Dune.md"].status, "leggere"); assert.equal(by["Guerra - La storia.md"].title, "Guerra - La storia");
    assert.deepEqual([by["Pezzo.md"].kind, by["Pezzo.md"].source, by["Ep.md"].kind], ["articolo", "ilpost.it", "altro"]);
    assert.deepEqual(J(r.skipped.map(s => s.path)), ["02 - Libri 📚/Index.md", "Diario/2024-01-01.md", "Lavoro/Task.md", "Ricette/Torta.md", "Templates/Libro.md"]);
    assert(r.skipped.every(s => s.why));
    assert.equal((await L.importer.parse(files, { all: true })).items.length, 11);
    assert.equal((await L.importer.parse([F("Libri/X.md", "a")])).items[0].item.path, "Libri/X.md");
    const t = Date.now(), many = Array.from({ length: 3000 }, (_, i) => F(`V/Libri/L${i}.md`, `---\nautore: A${i}\n---\n- x`));
    assert.equal(new Set((await L.importer.parse(many)).items.map(x => x.item.id)).size, 3000);
    console.log(`   3000 note in ${Date.now() - t} ms`);
  },
  async "import: riabbinamento"() {
    const db = fakeDb(), L = load({ db }); await L.store.init();
    const a = await L.store.save({ title: "Dune", author: "Frank Herbert", rating: 5, status: "ora", color: "#112233", kind: "libro", notes: "mie" });
    const b = await L.store.save({ title: "Vecchio", path: "Libri/B.md", cover: "abc123" });
    const r = await L.importer.parse([F("V/Libri/Dune - Frank Herbert.md", "---\npagine: 600\n---\n"), F("V/Libri/B.md", "---\ntitle: Nuovo\ncover: c.png\n---\nciao"), F("V/Libri/c.png", "x")]);
    const get = id => r.items.find(x => x.match === id);
    assert.deepEqual([get(a.id).item.rating, get(a.id).item.status, get(a.id).item.pages, get(a.id).item.notes, get(a.id).item.color], [5, "ora", 600, "mie", "#112233"]);
    assert.equal(get(b.id).item.title, "Nuovo"); assert.equal(get(b.id).coverFile, undefined); assert.equal(get(b.id).item.cover, "abc123");
    const n = await L.store.saveMany(r.items.map(x => x.item)); assert.equal(n.saved.length, 2); assert.equal(L.store.items().length, 2);
  },
  async "store: vuoto, demo, sola lettura, timeout"() {
    let L = load({ db: fakeDb() }); assert.equal(L.store.mode, "caricamento"); assert.equal(L.store.items().length, 0);
    await L.store.init(); assert.equal(L.store.mode, "db"); assert(L.store.isDemo()); assert.equal(L.store.items()[0].title, "Esempio");
    await code(L.store.save(L.store.items()[0]), "demo"); await code(L.store.remove("d1"), "demo");
    for (const x of [{ claude: false }, {}]) { L = load(x); await L.store.init(); assert.equal(L.store.mode, "sola-lettura"); assert(L.store.isDemo()); await code(L.store.save({ title: "x" }), "sola-lettura"); await code(L.store.saveMany([{ title: "x" }]), "sola-lettura"); }
    L = load({ db: fakeDb({ cached: true }) }); await L.store.init(); assert(!L.store.isDemo()); assert.equal(L.store.items().length, 0); assert.equal(L.store.error.code, "timeout");
    L = load({ db: fakeDb({ silent: true }) }); await L.store.init(); assert.equal(L.store.mode, "caricamento"); assert(!L.store.isDemo());
    L = load({ db: fakeDb({ subError: err("revoked") }) }); await L.store.init(); assert.equal(L.store.mode, "sola-lettura"); assert(!L.store.isDemo()); await code(L.store.save({ title: "x" }), "revoked");
  },
  async "store: salva, unisce, elimina"() {
    const db = fakeDb(), gone = [], L = load({ db, assets: { delete: async id => (gone.push(id), { deleted: true }) } }); await L.store.init();
    let hits = 0; const off = L.store.subscribe(() => hits++);
    const s = await L.store.save({ id: "è strano/../id", title: " T ", rating: 9, url: "www.x.it", cover: "cov1", tags: ["a", "a"], extra: 1, coverFile: {} });
    assert.match(s.id, /^[a-z0-9-]+$/); assert.deepEqual([s.title, s.rating, s.url, J(s.tags), s.extra, s.status, s.kind], ["T", 5, "https://www.x.it", ["a"], undefined, "leggere", "libro"]);
    const s2 = await L.store.save({ id: s.id, notes: "ciao", rating: undefined }); assert.deepEqual([s2.title, s2.rating, s2.created], ["T", undefined, s.created]);
    L.store.get(s.id).tags.push("z"); assert.equal(L.store.get(s.id).tags.length, 1);
    await Promise.all([1, 2, 3, 4].map(i => L.store.save({ id: s.id, rating: i }))); assert.equal(db.overlaps, 0); assert.equal(L.store.get(s.id).rating, 4);
    await code(L.store.save({ title: "" }), "titolo"); await code(L.store.save({ title: "a", url: "javascript:alert(1)" }), "url");
    const e = await code(L.store.save({ title: "a", quote: "x".repeat(70000) }), "troppo-grande"); assert.match(e.message, /massimo 60/);
    await code(L.store.save({ title: "a", notes: "x".repeat(5300000) }), "troppo-grande");
    const o = await L.store.save({ title: "altro", cover: "cov1" });
    assert.equal((await L.store.remove(o.id)).coverDeleted, false); assert.equal((await L.store.remove(s.id)).coverDeleted, true); assert.deepEqual(gone, ["cov1"]);
    await sleep(20); assert(hits > 2); off(); assert.equal(db.docs.size, 0);
  },
  async "store: nota da 1 MB in piu documenti"() {
    const db = fakeDb(), L = load({ db }); await L.store.init();
    const notes = ("È \"così\" 😀\n\\ ").repeat(60000);
    const s = await L.store.save({ title: "Lungo", notes }); await sleep(20);
    assert(db.docs.size > 4); assert.equal(L.store.items().length, 1); assert.equal(L.store.get(s.id).notes, notes);
    const L2 = load({ db }); await L2.store.init(); assert.equal(L2.store.get(s.id).notes, notes);
    await L2.store.save({ id: s.id, rating: 3 }); await sleep(20); assert.equal(L2.store.get(s.id).notes, notes);
    db.fail = (op, id) => op === "set" && !id.includes("~p~") ? err("invalid_argument") : null;
    await code(L2.store.save({ id: s.id, notes: notes + "x" }), "invalid_argument"); db.fail = null; await sleep(20); assert.equal(L2.store.get(s.id).notes, notes);
    await L2.store.save({ id: s.id, notes: "breve" }); await sleep(20); assert.equal(db.docs.size, 1); await L2.store.save({ id: s.id, notes }); await L2.store.remove(s.id); assert.equal(db.docs.size, 0);
  },
  async "store: saveMany con limiti, oltre 1000 voci, quota"() {
    const db = fakeDb(), L = load({ db, timing: { backoff: 1 } }); await L.store.init(); db.tokens = 50;
    const p = []; const r = await L.store.saveMany(Array.from({ length: 1500 }, (_, i) => ({ id: "x" + i, title: "T" + i })), (d, t, f) => p.push([d, t, f]));
    assert.equal(r.saved.length, 1500); assert.equal(r.failed.length, 0); assert(db.limited > 0); assert.deepEqual(p.at(-1), [1500, 1500, 0]); assert.equal(db.overlaps, 0);
    await sleep(60); assert.equal(L.store.items().length, 1500);
    const L2 = load({ db }); await L2.store.init(); await sleep(60); assert.equal(L2.store.items().length, 1500);
    await L2.store.remove("x999"); await L2.store.remove("x0"); await sleep(80); assert.equal(L2.store.items().length, 1498);
    db.fail = () => err("quota_exceeded"); const q = await L.store.saveMany([{ title: "a" }, { title: "b" }, { id: "d", title: "c", demo: true }]);
    assert.equal(q.saved.length, 0); assert.equal(q.failed.length, 3); const z = q.failed.find(f => !f.item.demo).error; assert.equal(z.code, "quota_exceeded"); assert.match(z.message, /pieno/); assert.equal(q.failed.find(f => f.item.demo).error.code, "demo");
  },
  async "store: dati di altri, copie incerte, attese"() {
    const evil = { title: "<img onerror=x>", kind: "boh", url: "javascript:1", color: "red;}", cover: "../x", tags: "no", rating: "7" };
    let db = fakeDb({ docs: { a: evil } }), L = load({ db }); await L.store.init();
    assert.deepEqual(J(L.store.get("a")), { _rev: "", title: evil.title, url: "", rating: 5, cover: "", color: "", id: "a", kind: "libro", status: "leggere" });
    db = fakeDb({ cached: true, docs: { a: { id: "a", title: "A" } } }); L = load({ db }); await L.store.init(); assert.equal(L.store.items().length, 1);
    await L.store.save({ id: "a", rating: 2 }); assert.equal(db.docs.get("a").title, "A");
    db = fakeDb(); L = load({ db, timing: { save: 40 } }); await L.store.init(); db.hang = true; await code(L.store.save({ title: "x" }), "timeout");
    db = fakeDb(); L = load({ db }); await L.store.init(); let n = 0; db.fail = () => n++ ? null : err("unavailable"); await L.store.save({ title: "x" });
  },
  async "store: versioni, copia e sostituzione"() {
    const db = fakeDb(), L = load({ db }), S = L.store; await S.init();
    await S.save({ id: "a", title: "A", author: "Rossi", notes: "n" }); const r = S.get("a")._rev; await new Promise(r => setTimeout(r, 5));
    await S.save({ id: "a", title: "A2", _rev: r }); await code(S.save({ id: "a", title: "A3", _rev: r }), "conflict"); await code(S.remove("a", r), "conflict");
    await code(S.save({ id: "a", title: "doppio", _rev: null }), "conflict"); assert.equal(S.get("a").title, "A2");
    const c = await S.snapshot(); assert.ok(!("_rev" in c[0]) && c[0].notes === "n");
    await S.restore([{ id: "a", kind: "libro", status: "letti", title: "Z", _rev: S.get("a")._rev }]); const z = S.get("a"); assert.ok(z.title === "Z" && !z.author && !z.notes);
    await S.remove("a", z._rev); assert.equal(db.docs.size, 0);
  },
  async "nota per Obsidian: reimportata dà lo stesso libro"() {
    const L = load(), F = (n, t) => new File([t], n), vv = JSON.parse(fs.readFileSync(path.join(__dirname, "../../dati/raccolta.json"))).items;
    const extra = { id: "x", kind: "articolo", status: "ora", title: 'Strano: "titolo"/a?', author: "A, B", rating: 3, url: "https://e.it/x", quote: "Una frase\nsu due righe", notes: "> prima\n\n## Dopo\ntesto" };
    for (const b of [...vv, extra, { id: "y", kind: "libro", status: "leggere", title: "Vuoto" }]) {
      const name = L.noteName(b); assert.ok(!/[\\/:*?"<>|]/.test(name) && name.endsWith(".md"), name);
      const { items: [r] } = await L.importer.parse([F("Libri/" + name, L.toMarkdown(b))]), i = r.item, k = b.kind === "altro" ? "altro" : b.kind;
      const want = { title: b.title, author: b.author || "", status: b.status, rating: b.rating || 0, url: b.url || "", notes: String(b.notes || "").trim(), quote: (b.quote || "").replace(/\s+/g, " ").trim() };
      const got = { title: i.title, author: i.author || "", status: i.status, rating: i.rating || 0, url: i.url || "", notes: String(i.notes || "").trim(), quote: (i.quote || "").replace(/\s+/g, " ").trim() };
      if (!b.quote) got.quote = "";
      assert.deepEqual(got, want, b.title); assert.equal(i.kind, k, b.title + " tipo");
    }
  },
  async "store: copertine"() {
    let n = 0; const up = [], assets = { upload: async (b, o) => { if (!n++) throw err("store_unavailable"); up.push(o.type); return { id: "id1" }; } };
    const L = load({ db: fakeDb(), assets });
    assert.equal(await L.store.uploadCover(new File(["x"], "a.JPG")), "id1"); assert.deepEqual(up, ["image/jpeg"]);
    await code(L.store.uploadCover(new File(["x"], "a.txt")), "unsupported_type"); await code(L.store.uploadCover(null), "invalid_request");
    await code(load({ db: fakeDb() }).store.uploadCover(new File(["x"], "a.png")), "sola-lettura");
  },
  "notes: velocita"() {
    const { renderNotes: r, countNotes: c } = load(), N = 1048576;
    for (const s of ["[", "[[", "*", "**a ", "_a", "`", "``a`", "[a](", "[a](((x)", "![", "> ", "- ", ">", "==a", "%%", "<", "https://", "https://a)", "| - ", " ^a", "***", "\\", "a\n- b\n\n", "# x\n", "[[a|", "~", "\t", "1. x\n  ", "`a``b```", "*a **b ", "<https://a "]) {
      const md = s.repeat(N / s.length), t = Date.now(); r(md); c(md); const ms = Date.now() - t; assert(ms < 4000, JSON.stringify(s) + " " + ms + " ms"); if (ms > 700) console.log("   lento", JSON.stringify(s), ms, "ms");
    }
  },
  async "import: velocita"() {
    const L = load(), N = 1048576;
    for (const s of ["a", " ", "[", "a: ", "a:\n", "[[", "- ", "::", "(a::", "'", "\n", "a - B ", "#", "x:: [["])
      for (const w of [x => x, x => `---\n${x}\n---\n`, x => `---\ntags: [${x}\n---\n`, x => `---\nautore: "${x}\n---\n`]) {
        const t = Date.now(); await L.importer.parse([F("n.md", w(s.repeat(N / s.length)))]); const ms = Date.now() - t; assert(ms < 4000, JSON.stringify(s) + w("") + ms); if (ms > 700) console.log("   lento", JSON.stringify(s + w("~")), ms, "ms");
      }
  },
  async "browser: nessuno script eseguito"() {
    let chromium; try { ({ chromium } = require("playwright")); } catch { return console.log("   playwright assente: saltato"); }
    const b = await chromium.launch(), p = await b.newPage(); await p.setContent("<div id=x></div>");
    await p.addScriptTag({ content: "window.LIB={};window.pwn=0" }); await p.addScriptTag({ content: src("notes.js") });
    const x = ["<script>pwn=1</script>", "<img src=x onerror=pwn=1>", '[a](javascript:pwn=1)', "[a](JaVaScRiPt:pwn=1)", '[a](https://x" onmouseover="pwn=1)', '[[x" onclick="pwn=1|<img src=x onerror=pwn=1>]]', "![<img src=x onerror=pwn=1>](x)", '![["><svg onload=pwn=1>]]', "```\n</code><img src=x onerror=pwn=1>\n```", '> [!x" onclick="pwn=1] <img src=x onerror=pwn=1>\n> <svg onload=pwn=1>', "- [<] <svg/onload=pwn=1>", 'https://x/"onx=<img/src=x onerror=pwn=1>', "**<b onclick=pwn=1>**", "a|<img src=x onerror=pwn=1>\n-|-\n", "<https://x\"onclick=pwn=1>", "[**<svg onload=pwn=1>**](https://a.it)", "`<img src=x onerror=pwn=1>`", "[a](data:text/html,x)"].join("\n\n");
    const r = await p.evaluate(async md => {
      const d = document.getElementById("x"); d.innerHTML = LIB.renderNotes(md); await new Promise(r => setTimeout(r, 200));
      return { pwn, tags: [...new Set([...d.querySelectorAll("*")].map(e => e.tagName))].sort(), attrs: [...new Set([...d.querySelectorAll("*")].flatMap(e => [...e.attributes].map(a => a.name)))].sort(), hrefs: [...d.querySelectorAll("a")].every(a => a.protocol === "https:") };
    }, x);
    await b.close();
    assert.equal(r.pwn, 0); assert(r.hrefs); assert(!r.tags.some(t => ["IMG", "SVG", "SCRIPT", "B"].includes(t.toUpperCase())), r.tags.join());
    assert(r.attrs.every(a => ["class", "href", "target", "rel", "type", "data-wiki", "data-callout", "disabled", "checked"].includes(a)), r.attrs.join());
  },
};
(async () => {
  let bad = 0;
  for (const [name, fn] of Object.entries(tests)) try { await fn(); console.log("ok  " + name); } catch (e) { bad++; console.log("NO  " + name + "\n" + (e.stack || e.code || e)); }
  console.log(bad ? `${bad} prove fallite` : "tutto a posto"); process.exit(bad ? 1 : 0);
})();
