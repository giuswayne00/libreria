/* Appunti Markdown (in stile Obsidian) -> HTML sicuro.
   Regola unica: ogni pezzo di testo dell'utente passa da esc(); i soli tag prodotti sono scritti qui.
   Le ricerche dei delimitatori usano elenchi di posizioni precalcolati, quindi il tempo resta lineare. */
window.LIB = window.LIB || {};
{
  const LIB = window.LIB;
  const MAX_DEPTH = 8;
  const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ESC[c]);

  const isSpace = c => c === undefined || c === "" || c === " " || c === "\n" || c === "\t" || c === "\u00a0";
  const isWord = c => c !== undefined && /[\p{L}\p{N}]/u.test(c);
  const baseName = p => p.split("#")[0].split("/").pop().replace(/\.md$/i, "").trim();

  function httpsUrl(raw) {
    if (!/^https:\/\//i.test(raw)) return "";
    try {
      const u = new URL(raw);
      return u.protocol === "https:" ? u.href : "";
    } catch { return ""; }
  }
  const anchor = (href, html) =>
    `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${html}</a>`;

  /* ---------- testo dentro una riga ---------- */
  const PAIRS = [
    ["**", "strong"], ["__", "strong"], ["~~", "del"], ["==", "mark"], ["*", "em"], ["_", "em"],
  ];

  function inline(s, depth = 0, inLink = false) {
    if (depth > MAX_DEPTH) return esc(s);
    const lists = new Map();
    // elenco pigro delle posizioni di un delimitatore, con cursore che va solo avanti
    const cursor = d => {
      let l = lists.get(d);
      if (!l) {
        l = { at: [], i: 0 };
        for (let p = s.indexOf(d); p !== -1; p = s.indexOf(d, p + 1)) l.at.push(p);
        lists.set(d, l);
      }
      return l;
    };
    const next = (d, pos) => {
      const l = cursor(d);
      while (l.i < l.at.length && l.at[l.i] < pos) l.i++;
      return l.i < l.at.length ? l.at[l.i] : -1;
    };
    // chiusura valida per grassetto, corsivo ecc.
    const closing = (d, pos) => {
      if (next(d, pos) === -1) return -1;
      const { at, i } = cursor(d);
      for (let k = i; k < at.length && k < i + 40; k++) {
        const p = at[k];
        if (p === pos || isSpace(s[p - 1]) || s[p - 1] === "\\") continue;
        if (d.length === 1) {
          if (s[p + 1] === d) { k++; continue; }      // fa parte di ** o __
        } else if (s[p + 2] === d[0] && at[k + 1] === p + 1) continue; // ***: chiudi sull'ultimo
        if (d[0] === "_" && isWord(s[p + d.length])) continue;
        return p;
      }
      return -1;
    };

    let out = "", from = 0, i = 0;
    const emit = (html, to) => { out += esc(s.slice(from, i)) + html; i = from = to; };

    while (i < s.length) {
      const c = s[i];
      if (c === "\\" && i + 1 < s.length && /[\\`*_{}[\]()#+\-.!|~=<>%$^]/.test(s[i + 1])) {
        emit(esc(s[i + 1]), i + 2); continue;
      }
      if (c === "\n") { emit("<br>", i + 1); continue; }
      if (c === "`") {
        let n = 1; while (n < 3 && s[i + n] === "`") n++;
        const d = "`".repeat(n), e = next(d, i + n);
        if (e > i + n) { emit(`<code>${esc(s.slice(i + n, e).trim())}</code>`, e + n); continue; }
        i += n; continue;
      }
      if (c === "%" && s[i + 1] === "%") {
        const e = next("%%", i + 2);
        if (e !== -1) { emit("", e + 2); continue; }
      }
      if (c === "!" && s[i + 1] === "[") {
        if (s[i + 2] === "[") {
          const e = next("]]", i + 3);
          if (e !== -1) {
            const name = s.slice(i + 3, e).split("|")[0].trim();
            emit(`<span class="embed">[allegato: ${esc(name)}]</span>`, e + 2); continue;
          }
        } else {
          const m = mdLink(i + 1);
          if (m) { emit(`<span class="embed">[immagine${m.text ? ": " + esc(m.text) : ""}]</span>`, m.end); continue; }
        }
      }
      if (c === "[" && !inLink) {
        if (s[i + 1] === "[") {
          const e = next("]]", i + 2);
          const body = e === -1 ? "" : s.slice(i + 2, e);
          if (body.trim() && !body.includes("\n")) {
            const bar = body.indexOf("|");
            const target = (bar === -1 ? body : body.slice(0, bar)).replace(/\\$/, "").trim();
            const label = bar === -1 ? "" : body.slice(bar + 1).trim();
            const wiki = baseName(target);
            const shown = label || (target.includes("#") && wiki ? `${wiki} › ${target.split("#").pop()}` : wiki || target.replace(/^#/, ""));
            emit(wiki
              ? `<button type="button" class="link" data-wiki="${esc(target)}">${esc(shown)}</button>`
              : esc(shown), e + 2);
            continue;
          }
        } else {
          const m = mdLink(i);
          if (m) {
            const label = inline(m.text, depth + 1, true);
            const href = httpsUrl(m.url);
            emit(href ? anchor(href, label || esc(href)) : label, m.end); continue;
          }
        }
      }
      if (c === "<") {
        const br = /^<br\s?\/?>/i.exec(s.slice(i, i + 6));
        if (br) { emit("<br>", i + br[0].length); continue; }
        if (!inLink && s.startsWith("https://", i + 1)) {
          const e = next(">", i + 1), href = e === -1 ? "" : httpsUrl(s.slice(i + 1, e));
          if (href && !/\s/.test(s.slice(i + 1, e))) { emit(anchor(href, esc(s.slice(i + 1, e))), e + 1); continue; }
        }
      }
      if (c === "h" && !inLink && s.startsWith("https://", i) && !isWord(s[i - 1])) {
        let e = i + 8;
        while (e < s.length && !/[\s<>"`]/.test(s[e])) e++;
        while (e > i + 8 && /[.,;:!?'*_~=\])]/.test(s[e - 1]) && !(s[e - 1] === ")" && s.slice(Math.max(i, e - 300), e - 1).includes("("))) e--;
        const href = e > i + 8 ? httpsUrl(s.slice(i, e)) : "";
        if (href) { emit(anchor(href, esc(s.slice(i, e))), e); continue; }
      }
      if (c === "*" || c === "_" || c === "~" || c === "=") {
        const pair = PAIRS.find(([d]) => s.startsWith(d, i));
        if (pair) {
          const [d, tag] = pair, start = i + d.length;
          if (!isSpace(s[start]) && !(c === "_" && isWord(s[i - 1]))) {
            const e = closing(d, start);
            if (e > start) {
              emit(`<${tag}>${inline(s.slice(start, e), depth + 1, inLink)}</${tag}>`, e + d.length); continue;
            }
          }
          i += d.length; continue;
        }
      }
      i++;
    }
    return out + esc(s.slice(from));

    // [testo](indirizzo "titolo") a partire dalla parentesi quadra in p
    function mdLink(p) {
      const mid = next("](", p + 1);
      if (mid === -1) return null;
      const text = s.slice(p + 1, mid);
      if (text.length > 2000 || text.includes("[") || text.includes("]")) return null;
      const first = next(")", mid + 2);
      if (first === -1 || first - mid > 2000) return null;
      let end = first, open = 0;
      for (let k = mid + 2; k < s.length && k < mid + 1000; k++) {
        if (s[k] === "(") open++;
        else if (s[k] === ")") { if (!open) { end = k; break; } open--; }
        else if (s[k] === "\n") break;
      }
      const url = s.slice(mid + 2, end).trim().split(/\s/)[0].replace(/^<|>$/g, "");
      return { text, url, end: end + 1 };
    }
  }

  /* ---------- blocchi ---------- */
  const RE_FENCE = /^\s{0,12}(```+|~~~+)\s*([^\s`]*)/;
  const RE_HEAD = /^\s{0,3}(#{1,6})[ \t]+(.*)$/;
  const RE_ITEM = /^([ \t]*)([-*+]|\d{1,9}[.)])(?:[ \t]+(.*))?$/;
  const RE_QUOTE = /^\s{0,3}>/;
  const isRule = l => { const t = l.replace(/[ \t]/g, ""); return t.length >= 3 && (/^-+$/.test(t) || /^\*+$/.test(t) || /^_+$/.test(t)); };
  const isTableSep = l => l !== undefined && l.includes("|") && l.includes("-") && /^[\s|:-]+$/.test(l);
  const width = ws => { let n = 0; for (const c of ws) n += c === "\t" ? 4 : 1; return n; };
  const dropBlockId = t => t.replace(/ \^[A-Za-z0-9-]+$/, "");
  const cells = l => l.trim().replace(/^\|/, "").replace(/\|$/, "").split(/(?<!\\)\|/).map(x => x.trim().replace(/\\\|/g, "|"));
  const onlyEmbed = t => /^!\[/.test(t) && !/\s/.test(t);

  const startsBlock = (l, nextLine) =>
    RE_FENCE.test(l) || RE_HEAD.test(l) || RE_QUOTE.test(l) || isRule(l) || (RE_ITEM.test(l) && l.trim().length > 1) ||
    (l.includes("|") && isTableSep(nextLine));

  // html=false: conta soltanto. stat.n = voci + paragrafi + citazioni
  function blocks(lines, depth, stat, html) {
    const text = t => html ? inline(dropBlockId(t)) : "";
    let out = "", i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }

      const fence = RE_FENCE.exec(line);
      if (fence) {
        const mark = fence[1], body = [];
        for (i++; i < lines.length; i++) {
          const t = lines[i].trim();
          if (t.startsWith(mark) && !t.replaceAll(mark[0], "")) { i++; break; }
          body.push(lines[i]);
        }
        if (html) out += `<pre><code>${esc(body.join("\n"))}</code></pre>`;
        continue;
      }
      const head = RE_HEAD.exec(line);
      if (head) {
        const h = Math.min(6, head[1].length + 2);   // h1/h2 sono del titolo del libro
        if (html) out += `<h${h}>${text(head[2].trimEnd())}</h${h}>`;
        i++; continue;
      }
      if (isRule(line)) { if (html) out += "<hr>"; i++; continue; }

      if (RE_QUOTE.test(line)) {
        const inner = [];
        while (i < lines.length && RE_QUOTE.test(lines[i])) inner.push(lines[i++].replace(/^\s{0,3}> ?/, ""));
        stat.n++;
        const call = /^\[!([^\]]{1,40})\][+-]?[ \t]*(.*)$/.exec(inner[0]);
        if (!html) continue;
        const body = call ? inner.slice(1) : inner;
        const content = depth < MAX_DEPTH ? blocks(body, depth + 1, { n: 0 }, true) : `<p>${esc(body.join("\n"))}</p>`;
        if (call) {
          const type = call[1].split("|")[0].trim().toLowerCase();
          const title = call[2].trim() || type.charAt(0).toUpperCase() + type.slice(1);
          out += `<div class="callout" data-callout="${esc(type)}"><p class="callout-title">${inline(title)}</p>${content}</div>`;
        } else out += `<blockquote>${content}</blockquote>`;
        continue;
      }

      if (RE_ITEM.test(line) && line.trim().length > 1) {
        const items = [];
        while (i < lines.length) {
          const l = lines[i], m = isRule(l) ? null : RE_ITEM.exec(l);
          if (m) { items.push({ w: width(m[1]), mark: m[2], text: [m[3] || ""] }); i++; continue; }
          if (!l.trim()) {
            let k = i + 1; while (k < lines.length && !lines[k].trim()) k++;
            // dopo righe vuote l'elenco continua solo con un'altra voce o testo rientrato
            if (k < lines.length && !RE_FENCE.test(lines[k]) && !isRule(lines[k]) && (RE_ITEM.test(lines[k]) || /^(\t| {2,})\S/.test(lines[k]))) { i = k; continue; }
            i = k; break;
          }
          if (/^\s/.test(l) && !RE_FENCE.test(l) && !RE_QUOTE.test(l)) { items[items.length - 1].text.push(l.trim()); i++; continue; }
          break;
        }
        stat.n += items.length;
        if (html) out += list(items);
        continue;
      }

      if (line.includes("|") && isTableSep(lines[i + 1])) {
        const row = (l, tag) => `<tr>${cells(l).map(x => `<${tag}>${inline(x)}</${tag}>`).join("")}</tr>`;
        let t = html ? `<thead>${row(line, "th")}</thead><tbody>` : "";
        for (i += 2; i < lines.length && lines[i].includes("|") && lines[i].trim(); i++) if (html) t += row(lines[i], "td");
        if (html) out += `<div class="table"><table>${t}</tbody></table></div>`;
        continue;
      }

      const para = [line.trim()];
      for (i++; i < lines.length && lines[i].trim() && !startsBlock(lines[i], lines[i + 1]); i++) para.push(lines[i].trim());
      if (!para.every(onlyEmbed)) stat.n++;
      if (html) { const body = text(para.join("\n")); if (body) out += `<p>${body}</p>`; }
    }
    return out;
  }

  function list(items) {
    let out = "";
    const stack = []; // {w, tag}
    for (const it of items) {
      while (stack.length > 1 && it.w < stack[stack.length - 1].w) out += `</li></${stack.pop().tag}>`;
      const top = stack[stack.length - 1];
      const tag = /\d/.test(it.mark) ? "ol" : "ul";
      if (!top || (it.w > top.w + 1 && stack.length <= MAX_DEPTH)) {
        const start = tag === "ol" ? parseInt(it.mark, 10) : 1;
        out += tag === "ol" && start !== 1 ? `<ol start="${start}">` : `<${tag}>`;
        stack.push({ w: it.w, tag });
      } else out += "</li>";
      const raw = dropBlockId(it.text.join("\n"));
      const task = /^\[([^\]\n])\](?:[ \t]+|$)/.exec(raw);
      if (task) {
        const done = task[1] !== " ";
        out += `<li class="task${done ? " done" : ""}"><input type="checkbox" disabled${done ? " checked" : ""}> ${inline(raw.slice(task[0].length))}`;
      } else out += `<li>${inline(raw)}`;
    }
    while (stack.length) out += `</li></${stack.pop().tag}>`;
    return out;
  }

  const split = md => String(md == null ? "" : md).replace(/\r\n?/g, "\n").replace(/\0/g, "\ufffd").split("\n");

  LIB.renderNotes = md => blocks(split(md), 0, { n: 0 }, true);

  const counted = new Map();
  LIB.countNotes = md => {
    if (!md) return 0;
    const key = String(md);
    if(key.length>4096){const stat={n:0};blocks(split(key),0,stat,false);return stat.n}
    let n = counted.get(key);
    if (n === undefined) {
      const stat = { n: 0 };
      blocks(split(key), 0, stat, false);
      if (counted.size >= 256) counted.clear();
      counted.set(key, n = stat.n);
    }
    return n;
  };
}

/* Il libro come nota di Obsidian, nello stesso formato delle note importate: reimportata, dà lo stesso libro. */
{
const LIB = window.LIB = window.LIB || {};
const STATO = { letti: "letto", ora: "in lettura", leggere: "da leggere" }, TIPO = { libro: "libro", articolo: "articolo", altro: "nota" };
const one = v => String(v == null ? "" : v).replace(/\s+/g, " ").trim();
/* la citazione si omette solo se l'import la ritrova da sé come primo blocco ">" */
LIB.toMarkdown = b => {
  const notes = String(b.notes || "").replace(/\r\n?/g, "\n").trim(), quote = one(b.quote);
  const head = [["autore", one(b.author)], ["tipo", b.kind && b.kind !== "libro" ? TIPO[b.kind] : ""], ["stato", STATO[b.status] || ""],
    ["voto", b.rating ? `${b.rating}/5` : ""], ["fonte", one(b.source)], ["link", one(b.url)], ["anno", one(b.year)], ["pagine", one(b.pages)],
    ["citazione", quote && !(quote.length <= 180 && notes.startsWith("> " + quote + "\n")) ? quote : ""]].filter(([, v]) => v).map(([k, v]) => `${k}${/^(tipo|citazione)$/.test(k) ? "::" : ":"} ${v}`);   // "::" dove Obsidian (Dataview) e l'import lo chiedono
  return `# ${one(b.title) || "Senza titolo"}\n\n${head.join("\n")}${head.length ? "\n" : ""}\n---\n\n${notes ? notes + "\n" : ""}`;
};
/* nome del file: il titolo, senza i caratteri che Obsidian e i sistemi non accettano */
LIB.noteName = b => (one(b.title).replace(/[\\/:*?"<>|#^[\]]+/g, " ").replace(/\s+/g, " ").replace(/^[.\s]+|[.\s]+$/g, "").slice(0, 120) || "Senza titolo") + ".md";
}
