/* Urdu textbook reader.
   The interface lives here; every word of a textbook lives in its own book file (see BOOK-FORMAT.md). */
'use strict';
(() => {
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const main = $('#main'), nav = $('#nav'), pop = $('#pop'), dlg = $('#dlg'), root = document.documentElement;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (n, c = '') => `<svg class="i ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const nq = c => `<svg class="nq ${c}" aria-hidden="true"><use href="#nq"/></svg>`;
const plural = (n, a, b = a + 's') => `${n.toLocaleString('en-GB')} ${n === 1 ? a : b}`;
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const framed = (() => { try { return window.top !== window; } catch { return true; } })();
// Safari on iPhone and iPad may clear a site's saved data after a week without a visit. A site opened from the Home Screen keeps it.
const homeTip = 'standalone' in navigator && !navigator.standalone && navigator.maxTouchPoints > 1 && !framed ? '<p class="note"><b>On an iPhone or iPad, do this first.</b> Tap Share, then Add to Home Screen, and open the site from there before you add your book. Safari can clear a website’s saved book and progress after a week without a visit; the Home Screen version keeps them.</p>' : '';

/* ---------- saved data ---------- */
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
};
const prefs = Object.assign({ en: true, size: 1, theme: 'auto', rate: .8 }, ls.get('dt:prefs', {}));
const savePrefs = () => ls.set('dt:prefs', prefs);
const fresh = () => ({ done: {}, seen: {}, last: null, marks: [], words: {}, saved: [], best: {} });
let P = fresh(), B = null, X = null, books = [];
const save = () => { if (B) ls.set('dt:p:' + B.id, P); };
const idb = fn => new Promise((ok, no) => {
  const r = indexedDB.open('digital-textbooks', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('books', { keyPath: 'id' });
  r.onerror = () => no(r.error);
  r.onsuccess = () => { const t = r.result.transaction('books', 'readwrite'), q = fn(t.objectStore('books')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); };
});
const memory = {};

/* ---------- Urdu text ---------- */
const L = '\\u0610-\\u061A\\u0620-\\u065F\\u066E-\\u06D3\\u06D5-\\u06ED\\u06FA-\\u06FF\\u0750-\\u077F\\uFB50-\\uFDFF\\uFE70-\\uFEFF\\u200C\\u200D';
const WORD = new RegExp(`[${L}]+`, 'g'), HAS = new RegExp(`[${L}]`), DIA = /[\u0610-\u061A\u064B-\u0653\u0656-\u065F\u0670\u200C\u200D]/g;
const RUN = new RegExp(`[${L}](?:[${L}\\s\\d\\u06F0-\\u06F9\\u060C\\u061B\\u061F\\u06D4!:()/‘’“”…–-]*[${L}])?[\\u06D4\\u061F]?`, 'g');
const letters = t => (t.match(new RegExp(`[${L}]`, 'g')) || []).length, latin = t => (t.match(/[A-Za-z]/g) || []).length;
const isUr = t => letters(t) > latin(t) * .8 && letters(t) > 0;
const plain = t => String(t ?? '').replace(/[⟦⟧⟨⟩⟪⟫]/g, '');
const base = w => w.replace(DIA, '').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/ہ\u0654|ۂ/g, 'ہ').replace(/ة/g, 'ۃ');
const norm = t => plain(t).toLowerCase().replace(DIA, '').replace(/[\u0654\u0655]/g, '').replace(/[يىئ]/g, 'ی').replace(/ك/g, 'ک').replace(/[هةۂۃ]/g, 'ہ').replace(/[أإآٱ]/g, 'ا').replace(/ؤ/g, 'و').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ');
const urNum = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);

// Some browsers break the joined shape of a word when part of it is coloured. Find out once, and colour the whole word there.
const splits = (() => {
  const p = document.createElement('div'); p.style.cssText = 'position:absolute;visibility:hidden;font:60px serif;white-space:nowrap;direction:rtl';
  p.innerHTML = '<span>سنتا</span><br><span>سن<b style="font-weight:inherit">تا</b></span>'; document.body.append(p);
  const [a, b] = p.querySelectorAll('span'), ok = Math.abs(a.getBoundingClientRect().width - b.getBoundingClientRect().width) < 1.5; p.remove(); return ok;
})();
const FLAG = { '⟦': 1, '⟧': -1, '⟨': 2, '⟩': -2, '⟪': 4, '⟫': -4 }, TAG = { 1: ['<b class="hl">', '</b>'], 2: ['<u>', '</u>'], 4: ['<s>', '</s>'] };
function parse(t) {
  let s = '', on = 0; const f = [];
  for (const c of String(t ?? '')) { const m = FLAG[c]; if (m) on = m > 0 ? on | m : on & ~-m; else { s += c; for (let i = 0; i < c.length; i++) f.push(on); } }
  return { s, f };
}
function paint(s, f, a, z) {
  let o = '';
  while (a < z) {
    let e = a + 1; while (e < z && f[e] === f[a]) e++;
    let x = esc(s.slice(a, e)).replace(/✓/g, '<span class="tick" role="img" aria-label="correct">✓</span>').replace(/✗/g, '<span class="cross" role="img" aria-label="incorrect">✗</span>');
    for (const k of [4, 2, 1]) if (f[a] & k) x = TAG[k][0] + x + TAG[k][1];
    o += x; a = e;
  }
  return o;
}
function urRun(s, f, a, z) {
  let o = '', at = a, m; WORD.lastIndex = a;
  while ((m = WORD.exec(s)) && m.index < z) {
    const i = m.index, e = Math.min(z, i + m[0].length);
    o += paint(s, f, at, i);
    if (!m[0].replace(DIA, '')) o += paint(s, f, i, e);
    else {
      const mixed = f.slice(i, e).some(v => v !== f[i]);
      o += m[0] === 'ﷺ' ? `<span class="w saw">ﷺ</span>` : mixed && !splits ? `<span class="w part">${esc(s.slice(i, e))}</span>` : `<span class="w">${paint(s, f, i, e)}</span>`;
    }
    at = WORD.lastIndex = e;
  }
  return o + paint(s, f, at, z);
}
const lone = s => String(s ?? '').replace(/(^|[\s(⟦])([\u064B-\u0657\u0670])(?=[\s)⟧]|$)/g, '$1◌$2');
const ur = t => { const { s, f } = parse(lone(t)); return urRun(s, f, 0, s.length); };
// English text with Urdu words inside it
function rich(t) {
  const { s, f } = parse(lone(t)); let o = '', at = 0, m; RUN.lastIndex = 0;
  while ((m = RUN.exec(s))) {
    let i = m.index, e = i + m[0].length;
    if (s[i - 1] === '◌') i--;
    o += paint(s, f, at, i) + `<span class="ur" lang="ur" dir="rtl">${urRun(s, f, i, e)}</span>`; at = e;
  }
  return o + paint(s, f, at, s.length);
}
const urP = (t, tag = 'p', c = '') => `<${tag} class="ur ${c}" lang="ur" dir="rtl">${ur(t)}</${tag}>`;
const slips = f => f?.length ? f.map(([w, r]) => `Misprint in the book: <span class="ur" lang="ur" dir="rtl">${esc(w)}</span> should be <span class="ur" lang="ur" dir="rtl">${esc(r)}</span>.`).join(' ') : '';
const any = (t, tag = 'p') => isUr(plain(t)) ? urP(t, tag) : `<${tag}>${rich(t)}</${tag}>`;
const sayB = (label = 'Listen', c = '') => `<button class="ib say ${c}" data-act="say" aria-label="${esc(label)}">${ic('say')}</button>`;

/* ---------- voice ---------- */
const voice = {
  list: [], now: null,
  load() { try { this.list = speechSynthesis.getVoices().filter(v => /^ur\b/i.test(v.lang.replace('_', '-'))); } catch { this.list = []; } },
  best() { const s = v => (/natural|online|enhanced|premium/i.test(v.name) ? 3 : 0) + (/google/i.test(v.name) ? 2 : 0) + (/PK/i.test(v.lang) ? 1 : 0); return [...this.list].sort((a, b) => s(b) - s(a))[0]; },
  stop() { try { speechSynthesis.cancel(); } catch {} this.mark(null); },
  mark(b) { if (this.now) { this.now.innerHTML = ic('say'); this.now.classList.remove('on'); } this.now = b; if (b) { b.innerHTML = ic('stop'); b.classList.add('on'); } },
  say(text, b) {
    if (!('speechSynthesis' in window)) return noVoice();
    if (b && this.now === b) return this.stop();
    this.stop(); this.load();
    text = plain(text).replace(/ﷺ/g, ' صلی اللہ علیہ وسلم ').replace(/[‘’“”()✓✗←→◌/]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!text) return;
    if (!this.list.length && speechSynthesis.getVoices().length) return noVoice();
    const u = new SpeechSynthesisUtterance(text), v = this.best(); u.lang = 'ur-PK'; if (v) u.voice = v; u.rate = prefs.rate;
    let began = false; const id = b;
    u.onstart = () => { began = true; };
    u.onend = () => { if (this.now === id) this.mark(null); };
    u.onerror = e => { if (this.now === id) this.mark(null); if (!began && !/interrupted|canceled/.test(e.error)) noVoice(); };
    this.mark(b || null); speechSynthesis.speak(u);
    setTimeout(() => { if (!began && !speechSynthesis.speaking && this.now === id && id) { this.mark(null); noVoice(); } }, 2500);
  },
};
try { voice.load(); speechSynthesis.addEventListener('voiceschanged', () => voice.load()); } catch {}
function noVoice() {
  openDlg('This device has no Urdu voice yet', `<p>The site reads Urdu aloud with the voices already on your device. To add one:</p>
  <ul class="body" style="margin-top:10px">
  <li><b>Windows or Mac computer.</b> Open this page in Microsoft Edge. It has Urdu voices built in and needs the internet.</li>
  <li><b>Android phone or tablet.</b> In Settings, search for “Text-to-speech”, choose Speech Services by Google, then install the Urdu voice.</li>
  <li><b>iPhone or iPad.</b> In Settings, go to Accessibility, then Spoken Content (or Read &amp; Speak), then Voices, and look for Urdu. If Urdu is not listed, your version of iOS does not have it.</li></ul>
  <p style="margin-top:12px">Then close this page fully and open it again.</p>`);
}

/* ---------- small helpers ---------- */
let toastT; const toast = t => { const e = $('#toast'); e.textContent = t; clearTimeout(toastT); toastT = setTimeout(() => { e.textContent = ''; }, 4200); };
function openDlg(title, html) {
  closePop(); dlg.innerHTML = `<div class="dh"><h2>${title}</h2><button class="ib" data-act="dlg-x" aria-label="Close">${ic('close')}</button></div><div>${html}</div>`;
  if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0;
}
const secHash = id => { const s = X.by[id]; return !s ? '#home' : s.part === 'lessons' ? '#lesson-' + s.id : s.part === 'practice' ? '#passage-' + s.id.replace(/^p/, '') : '#' + s.id; };
const label = s => s.part === 'lessons' ? 'Lesson ' + s.n : s.part === 'practice' ? 'Passage ' + s.n : s.title;
const secName = s => s.part === 'practice' ? (s.en || s.title) : s.title;
const TYPE = { m: 'masculine noun', f: 'feminine noun', 'm/f': 'masculine or feminine noun', adj: 'adjective', adv: 'adverb', v: 'verb', prep: 'preposition', conj: 'joining word', ques: 'question word', imp: 'command', pron: 'pronoun', pro: 'pronoun' };
const SHORT = { m: 'masculine', f: 'feminine', 'm/f': 'masculine or feminine', adj: 'adjective', adv: 'adverb', v: 'verb', prep: 'preposition', conj: 'joining word', ques: 'question word', imp: 'command', pron: 'pronoun' };
// What dictionaries usually give, where the book's word list has another spelling or gender
const usual = (v, f = ur) => [v?.note ? `Usual spelling: <span class="ur" lang="ur" dir="rtl">${f(v.note)}</span>` : '', v?.usual ? `Dictionaries usually give this as a ${TYPE[v.usual]}.` : ''].filter(Boolean).map(x => `<span class="sp">${x}</span>`).join('');
const TIER = { 1: 'Essential', 2: 'Recommended', 3: 'No need to memorise' };
const vkey = v => v.ur + '|' + v.s;

/* ---------- opening a book ---------- */
function index(b) {
  const by = {}, order = [], vby = new Map(), vsec = {};
  b.sections.forEach((s, i) => { by[s.id] = s; order.push(s.id); s.ix = i; });
  b.vocab.forEach((v, i) => {
    v.i = i; (vsec[v.s] ||= []).push(v);
    for (const u of plain(v.ur).replace(/\(.*?\)/g, '').split(/[/،]/)) { const k = base(u.trim()); if (k) { if (!vby.has(k)) vby.set(k, []); vby.get(k).push(v); } }
  });
  return { by, order, vby, vsec, lessons: b.sections.filter(s => s.part === 'lessons'), passages: b.sections.filter(s => s.part === 'practice'), search: null };
}
async function openBook(meta) {
  let data = memory[meta.id];
  if (!data && meta.src === 'device') data = await idb(s => s.get(meta.id));
  if (!data) { const r = await fetch('books/' + meta.file); if (!r.ok) throw new Error('The book file could not be read.'); data = await r.json(); }
  B = data; X = index(B); P = Object.assign(fresh(), ls.get('dt:p:' + B.id, {}));
  if (Array.isArray(P.saved) === false) P.saved = [];
  ls.set('dt:book', B.id);
  $('#bt').textContent = B.title; $('#bs').textContent = B.sample ? 'Sample book' : [B.author, 'interactive edition'].filter(Boolean).join(', ');
  drawNav();
}
function check(b) {
  if (!b || b.format !== 'digital-textbook/1' || !Array.isArray(b.sections) || !Array.isArray(b.vocab) || !b.id || !b.title) throw new Error('This is not a textbook file for this site. Choose the file whose name ends in .book.json.');
  if (!b.gloss) b.gloss = {}; return b;
}
async function addFile(file) {
  try {
    let b; try { b = JSON.parse(await file.text()); } catch { throw new Error('This file could not be read. Choose the file whose name ends in .book.json.'); }
    check(b); memory[b.id] = b;
    let kept = true; try { await idb(s => s.put(b)); try { navigator.storage?.persist?.(); } catch {} } catch { kept = false; }
    books = books.filter(x => x.id !== b.id || x.src === 'site'); if (!books.some(x => x.id === b.id)) books.push({ id: b.id, title: b.title, src: 'device' });
    await openBook({ id: b.id, src: 'device' }); location.hash === '#home' ? route() : location.hash = '#home';
    toast(kept ? 'Book added. It stays on this device.' : 'Book opened, but this browser would not store it. You will need to add it again next time.');
  } catch (e) { toast(e.message); }
}

/* ---------- contents ---------- */
const TOOLS = [['home', 'home', 'Home'], ['words', 'list', 'Vocabulary'], ['cards', 'cards', 'Flashcards'], ['quiz', 'quiz', 'Quiz'], ['grammar', 'pen', 'Grammar practice'], ['bookmarks', 'mark', 'Bookmarks'], ['books', 'book', 'Books and backup']];
function groups() {
  const g = [], l = X.lessons;
  if (l.length <= 12) { if (l.length) g.push(['Lessons', l]); }
  else for (let i = 0; i < l.length; i += 10) { let part = l.slice(i, i + 10); g.push([part]); }
  if (l.length > 12) {
    g.length = 0; const m = new Map();
    for (const s of l) { const k = Math.min(Math.floor((parseInt(s.n) - 1) / 10), Math.floor((parseInt(l[l.length - 1].n) - 1) / 10)); if (!m.has(k)) m.set(k, []); m.get(k).push(s); }
    for (const part of m.values()) g.push([`Lessons ${parseInt(part[0].n)} to ${parseInt(part[part.length - 1].n)}`, part]);
  }
  if (X.passages.length) g.push(['Reading passages', X.passages]);
  const o = B.sections.filter(s => s.part !== 'lessons' && s.part !== 'practice'); if (o.length) g.push(['About the book', o]);
  return g;
}
const state = s => P.done[s.id] ? 'done' : P.seen[s.id] ? 'seen' : '';
function drawNav() {
  const cur = location.hash.slice(1) || 'home', here = cur.split('-')[0], sec = curSec();
  const open = new Set($$('details[open]', nav).map(d => d.dataset.g));
  nav.innerHTML = `<div class="drawer-top"><span>Contents</span><button class="ib" data-act="menu" aria-label="Close contents">${ic('close')}</button></div><div class="tl">` +
    TOOLS.filter(t => B || t[0] === 'home' || t[0] === 'grammar' || t[0] === 'books').map(([h, i, t]) => `<a href="#${h}" ${here === h ? 'aria-current="page"' : ''}>${ic(i)}${t}</a>`).join('') + '</div>' +
    (B ? groups().map(([t, l], gi) => {
      const has = sec && l.some(s => s.id === sec.id), done = l.filter(s => P.done[s.id]).length;
      return `<details data-g="${gi}" ${has || open.has(String(gi)) || (!sec && !open.size && gi === 0) ? 'open' : ''}><summary>${t}<span class="c" style="margin-right:8px">${done ? `${done} of ${l.length} done` : ''}</span>${ic('down')}</summary><ul>` +
        l.map(s => `<li><a href="${secHash(s.id)}" ${sec && s.id === sec.id ? 'aria-current="page"' : ''}>${nq(state(s))}${s.n ? `<span class="no">${esc(s.n.replace(' (part 2)', 'b'))}</span>` : ''}` +
          `<span>${esc(secName(s))}</span>${P.done[s.id] ? '<span class="sr">, finished</span>' : ''}</a></li>`).join('') + '</ul></details>';
    }).join('') : '');
}
const menu = on => { nav.classList.toggle('open', on); $('.menu').setAttribute('aria-expanded', on); $('.veil')?.remove(); main.inert = on; if (on) { const v = document.createElement('button'); v.className = 'veil'; v.dataset.act = 'menu'; v.setAttribute('aria-label', 'Close contents'); document.body.append(v); $('.drawer-top button').focus({ preventScroll: true }); const c = $('a[aria-current]', nav); nav.scrollTop = c && c.closest('details') ? c.offsetTop - nav.clientHeight / 2 : 0; } };

/* ---------- pages ---------- */
let page = {}, qText = '';
function curSec() {
  const m = /^(lesson|passage)-(\w+?)(?:-b\d+.*)?$/.exec(location.hash.slice(1)); if (!X) return null;
  if (m) return X.by[m[1] === 'lesson' ? m[2] : 'p' + m[2]] || null; return X.by[location.hash.slice(1).split('-')[0]] || null;
}
function show(html, title) { closePop(); voice.stop(); main.innerHTML = `<div class="col">${html}</div>`; document.title = title ? `${title} | ${B ? B.title : 'Urdu textbook'}` : (B ? B.title : 'Urdu textbook'); covers(main); }
function route(first) {
  if (dlg.open) dlg.close(); if (nav.classList.contains('open')) menu(false);
  const h = location.hash.slice(1) || 'home', [a, b] = h.split('-'); page = { name: a };
  const s = curSec(), at = /-b(\d+)(?:-(\d+))?$/.exec(h);
  root.classList.toggle('nobook', !B);
  if (!B && !['books', 'grammar'].includes(a)) welcome();
  else if (s) lesson(s, at);
  else ({ home, words, cards, quiz, grammar, bookmarks, books: booksPage, search: searchPage }[a] || home)(b);
  drawNav();
  if (!at) { scrollTo(0, 0); if (!first) main.focus({ preventScroll: true }); }
  const cur = $('a[aria-current]', nav); if (cur && innerWidth > 1000) { const r = cur.getBoundingClientRect(); if (r.top < 80 || r.bottom > innerHeight) nav.scrollTop += r.top - nav.getBoundingClientRect().top - nav.clientHeight / 2; }
}

function heroArt() {
  const dot = (x, y, k = 1) => `<use href="#nq" x="${x - 96 * k}" y="${y - 98 * k}" width="${192 * k}" height="${197 * k}"/>`, col = (x, y, n) => Array.from({ length: n }, (_, i) => dot(x, y + i * 199)).join('');
  return `<svg class="word" viewBox="-190 -1110 2090 1540" role="img" aria-label="اردو, Urdu, measured with calligrapher’s dots"><g class="rule-l"><path d="M-190 -958H1900M-190 -530H1900M-190 99H1900"/></g><use href="#urdu"/><g class="dots">${col(1715, -858, 4)}${col(-90, -424, 3)}${[850, 1044, 1238].map(x => dot(x, 262)).join('')}</g></svg>`;
}
function welcome() {
  const sample = books.find(b => b.sample);
  show(`<section class="hero">${heroArt()}<div class="txt"><h1>An Urdu textbook you can tap, hear and practise</h1><p class="by">Your book opens here as an interactive edition.</p></div></section>
  <section class="sec"><h2>Add your book to begin</h2><div class="drop" id="drop"><p>Choose the book file you were given. Its name ends in <b>.book.json</b>. It is stored in this browser only and is never uploaded.</p>${homeTip}
  <div class="acts"><button class="btn main" data-act="pick">${ic('up')}Add a book file</button>${sample ? `<button class="btn" data-act="open" data-id="${esc(sample.id)}">Look around with a sample</button>` : ''}</div></div></section>
  <section class="sec"><h2>What you get</h2><div class="tiles">
  <div class="tile">${ic('book')}<b>The whole book</b><span>Rules, examples, exercises and passages in their original order</span></div>
  <div class="tile">${ic('info')}<b>Tap any Urdu word</b><span>See its meaning and hear it</span></div>
  <div class="tile">${ic('cards')}<b>Flashcards and quizzes</b><span>Essential words first</span></div>
  <div class="tile">${ic('save')}<b>Progress on your device</b><span>Bookmarks, finished lessons and known words</span></div></div></section>`);
}
function home() {
  const l = X.lessons, done = l.filter(s => P.done[s.id]).length, due = dueWords().length, last = P.last && X.by[P.last.s];
  const lastHead = last && P.last.b != null && last.b[P.last.b]?.t === 'head' ? ', ' + plain(last.b[P.last.b].x) : '';
  const first = l[0] || B.sections[0];
  show(`<section class="hero">${heroArt()}<div class="txt"><h1>${esc(B.title)}</h1><p class="by">${esc([B.author, B.edition].filter(Boolean).join('. '))}</p>
   <div class="acts"><a class="btn main" href="${last ? secHash(last.id) + (P.last.b != null ? '-b' + P.last.b : '') : secHash(first.id)}">${ic('book')}${last ? `Continue: ${esc(label(last))}${esc(lastHead)}` : `Start ${esc(label(first))}`}</a>${due ? `<a class="btn" href="#cards">${ic('cards')}Review ${plural(due, 'word')}</a>` : ''}</div></div>
   ${l.length > 3 ? `<div class="lat-h"><h2>${done ? `${done} of ${l.length} lessons finished` : 'Lessons'}</h2><p>Each dot is a lesson. It fills in when you mark the lesson finished.</p></div>
   <div class="lat">${l.map(s => `<a class="${state(s)}" href="${secHash(s.id)}" title="${esc(label(s) + ': ' + s.title)}" aria-label="${esc(label(s) + ', ' + s.title + (P.done[s.id] ? ', finished' : ''))}"><svg aria-hidden="true"><use href="#nq"/></svg><span aria-hidden="true">${esc(s.n.replace(' (part 2)', 'b'))}</span></a>`).join('')}</div>` : ''}</section>
  <section class="sec"><h2>Practise</h2><div class="tiles">
  <a class="tile" href="#cards">${ic('cards')}<b>Flashcards</b><span>${plural(B.vocab.filter(v => v.tier === 1).length, 'essential word')}</span></a>
  <a class="tile" href="#quiz">${ic('quiz')}<b>Quiz</b><span>Ten quick questions</span></a>
  <a class="tile" href="#grammar">${ic('pen')}<b>Grammar practice</b><span>Build plurals, possession and verbs</span></a>
  <a class="tile" href="#words">${ic('list')}<b>Vocabulary</b><span>All ${B.vocab.length.toLocaleString('en-GB')} words in the book</span></a></div></section>
  ${X.passages.length ? `<section class="sec"><h2>Reading passages</h2><div class="pas">${X.passages.slice(0, 5).map(pasRow).join('')}</div>${X.passages.length > 5 ? `<p style="margin-top:12px"><button class="btn quiet" data-act="more-pas">Show all ${X.passages.length} passages</button></p>` : ''}</section>` : ''}
  <section class="sec"><h2>How the pages are coloured</h2><ul class="key">
  <li><span class="tag r">Rule</span><span>The book’s grammar explanations</span></li><li><span class="tag e">Example</span><span>The book’s example sentences and tables</span></li>
  <li><span class="tag v">Words</span><span>The book’s vocabulary, sorted by what to learn first</span></li><li><span class="tag x">Exercise</span><span>The book’s exercises, with answers you can reveal</span></li>
  <li><span class="tag a">Added help</span><span>Not from the book: answers, notes and practice tools</span></li></ul></section>
  ${B.rights ? `<section class="sec"><h2>About this edition</h2><p class="note">${esc([B.title + (B.author ? ' by ' + B.author : ''), B.publisher, B.edition, B.isbn ? 'ISBN ' + B.isbn : ''].filter(Boolean).join('. '))}.</p><p class="note">${esc(B.rights)}</p>${B.added ? `<p class="note">${esc(B.added)}</p>` : ''}</section>` : ''}`);
}
const pasRow = s => `<a href="${secHash(s.id)}"><span>${esc(s.n)}. ${esc(s.en || s.title)}</span>${isUr(s.title) ? `<span class="ur" lang="ur" dir="rtl">${esc(s.title)}</span>` : ''}</a>`;

/* ---------- a lesson ---------- */
const headTag = b => b.k === 'rule' ? 'r' : b.k === 'ex' ? 'x' : /vocab/i.test(b.x) ? 'v' : '';
const head = (b, i, s) => `<header class="ph"><h2 class="tag ${headTag(b)}">${isUr(b.x) ? `<span class="ur" lang="ur" dir="rtl">${ur(b.x)}</span>` : rich(b.x)}</h2>${b.pg ? `<span class="pg">Page ${b.pg}</span>` : ''}
 <button class="ib" data-act="bm" data-s="${s.id}" data-b="${i}" aria-pressed="${isMarked(s.id, i)}" aria-label="Bookmark ${esc(plain(b.x))}">${ic('mark', isMarked(s.id, i) ? 'fill' : '')}</button></header>`;
const cell = (t, tag = 'td', x = '') => {
  if (!t) return `<${tag}></${tag}>`;
  const parts = t.split(' / ');
  return `<${tag} ${x}>${parts.map(p => isUr(plain(p)) ? urP(p, 'div') : `<div dir="ltr">${rich(p)}</div>`).join('')}</${tag}>`;
};
const arrow = t => /^[→←]$/.test(plain(t).trim());
const BLOCK = {
  p: b => any(b.x) + (b.fx ? `<aside class="ed" style="margin-top:8px">${slips(b.fx)}</aside>` : ''), sub: b => `<h3>${isUr(b.x) ? `<span class="ur" lang="ur" dir="rtl">${ur(b.x)}</span>` : rich(b.x)}</h3>`,
  pt: b => `<div class="pt"><span class="l">${esc(b.l)}</span><div>${b.x ? any(b.x, 'div') : ''}</div></div>`,
  ed: b => `<aside class="ed"><b class="k">Added note, not from the book.</b> ${rich(b.x)}</aside>`,
  pairs: b => `<div class="egs">${b.p.map(([u, e]) => `<div class="eg ${e ? '' : 'no-en'}">${sayB('Listen to the example')}${u.split(' / ').map(x => urP(x)).join('')}${e ? `<p class="en">${e.split(' / ').map(rich).join('<br>')}</p>` : ''}</div>`).join('')}</div>${b.fx ? `<aside class="ed" style="margin-top:8px">${slips(b.fx)}</aside>` : ''}`,
  grid: b => {
    const r = b.r;
    if (r.every(x => x.some(arrow))) return r.map(x => `<div class="xf" dir="${b.dir}">${x.map(c => arrow(c) ? `<span class="ar" aria-label="becomes">${plain(c)}</span>` : any(c, 'div')).join('')}</div>`).join('');
    const urdu = x => x.some(c => isUr(plain(c))), hd = r.length > 1 && !urdu(r[0]) && r.slice(1).some(urdu) && r[0].some(Boolean), two = hd && r.length > 2 && !urdu(r[1]);
    const side = x => x.length > 2 && x[0] && !isUr(plain(x[0])) && urdu(x);
    const row = (x, tag) => x.length > 1 && x.filter(Boolean).length === 1 && !tag ? `<tr>${cell(x.find(Boolean), 'td', `colspan="${x.length}" class="mid"`)}</tr>` : `<tr>${x.map((t, j) => tag ? cell(t, 'th', 'scope="col"') : j === 0 && side(x) ? cell(t, 'th', 'scope="row"') : cell(t)).join('')}</tr>`;
    const n = hd ? (two ? 2 : 1) : 0;
    return `<div class="tbl"><table dir="${b.dir || 'ltr'}">${n ? `<thead>${r.slice(0, n).map(x => row(x, 'th')).join('')}</thead>` : ''}<tbody>${r.slice(n).map(x => row(x)).join('')}</tbody></table></div>`;
  },
  vocab: b => vocabPanel(b.v.map(i => B.vocab[i])),
  items: (b, i, s) => items(b, i, s),
  read: (b, i) => `<div class="read">${urP(b.x)}<div class="acts">${sayB('Listen to this paragraph')}${b.e ? `<button class="rv" data-act="rv" aria-expanded="false">Show English</button>` : ''}</div>${b.e ? `<div class="ed tr" hidden><b class="k">Added translation.</b> ${rich(b.e)}</div>` : ''}${b.fx ? `<aside class="ed" style="margin-top:8px">${slips(b.fx)}</aside>` : ''}</div>`,
  say: b => `<div class="dl ${b.side || ''}"><div class="who"><span class="ur" lang="ur" dir="rtl">${esc(b.w)}</span>${sayB('Listen to this line')}</div>${urP(b.x)}${b.e ? `<p class="en">${rich(b.e)}</p>` : ''}${b.fx ? `<aside class="ed" style="margin-top:8px">${slips(b.fx)}</aside>` : ''}</div>`,
  verse: b => `<div class="verse">${b.r.map(r => `<div dir="rtl">${r.map(c => urP(c)).join('')}</div>`).join('')}</div>`,
};
function vocabPanel(vs) {
  const row = v => `<li class="vw"><div class="m">${rich(v.en)}<small>${[SHORT[v.ty], v.syn ? `respectful: <span class="ur" lang="ur" dir="rtl">${ur(v.syn)}</span>` : ''].filter(Boolean).join(', ')}</small></div>${urP(v.ur, 'div')}${sayB('Listen to ' + v.en)}${usual(v)}</li>`;
  return `<div class="voc">${[1, 2, 3].map(t => { const l = vs.filter(v => v.tier === t); return l.length ? `<h4>${nq('t' + t)}${TIER[t]}</h4><ul class="vl t${t}">${l.map(row).join('')}</ul>` : ''; }).join('')}</div>`;
}
function items(b, i, s) {
  const u = b.k === 'u', ans = (b.a || []).some(Boolean), what = u ? 'English' : 'Urdu';
  const li = (x, j) => {
    const a = b.a?.[j], id = `i${i}-${j}`, n = b.s + j, uA = a && !/[A-Za-z]/.test(a);
    const show = a ? `<button class="rv" data-act="rv" data-w="${what}" aria-expanded="false" aria-label="Show ${what} for sentence ${n}">Show ${what}</button>` : '';
    const btn = u ? show : `<div class="bs"><button class="hp" data-act="help" data-t="${esc(plain(x))}" aria-expanded="false" aria-label="Word help for sentence ${n}">Word help</button>${show}</div>`;
    const fx = slips(b.fx?.[j]), out = a ? `<div class="av" hidden>${uA ? urP(a) + sayB(`Listen to the Urdu for sentence ${n}`) : `<p>${rich(a)}</p>${fx ? `<p class="mis">${fx}</p>` : ''}`}</div>` : fx ? `<p class="av mis">${fx}</p>` : '';
    if (!x) return `<li class="it blank" id="${id}">Number ${n} is blank in the book.</li>`;
    return u ? `<li class="it u" id="${id}"><button class="n" data-act="wbw" aria-label="Sentence ${n}, word by word"><svg aria-hidden="true"><use href="#nq"/></svg><span class="ur">${urNum(n)}</span></button>${urP(x, 'div', 'q')}${sayB(`Listen to sentence ${n}`, 's')}${btn}${out}</li>`
      : `<li class="it en-i" id="${id}"><span class="n"><svg aria-hidden="true"><use href="#nq"/></svg><span>${n}</span></span><div class="q">${rich(x)}</div>${btn}${out}</li>`;
  };
  return `${ans ? `<div class="xb"><button class="btn small quiet" data-act="rv-all">Show all answers</button></div>` : ''}<ol class="its">${b.x.map(li).join('')}</ol>`;
}
function lesson(s, at) {
  const parts = []; let g = { i: -1, h: null, b: [] };
  s.b.forEach((b, i) => { if (b.t === 'head') { parts.push(g); g = { i, h: b, b: [] }; } else g.b.push([b, i]); }); parts.push(g);
  const heads = s.b.map((b, i) => [b, i]).filter(([b]) => b.t === 'head'), num = t => (/\d+/.exec(t) || [t])[0];
  const set = (re, c, t) => { const h = heads.filter(([b]) => re.test(b.x)); return h.length > 1 ? `<dt>${t}</dt><dd class="${c}">${h.map(([b, i]) => `<a href="${secHash(s.id)}-b${i}" aria-label="${esc(plain(b.x))}">${num(b.x)}</a>`).join('')}</dd>` : ''; };
  const other = heads.filter(([b]) => !/^(Rule|Exercise) \d/.test(b.x) && s.part === 'lessons'), tools = (B.tools?.[s.id] || []).map(t => window.GrammarTools?.get(t)).filter(Boolean);
  const j = set(/^Rule \d/, 'r', 'Rules') + set(/^Exercise \d/, 'x', 'Exercises') + (other.length ? `<dt>Also here</dt><dd class="o">${other.map(([b, i]) => `<a href="${secHash(s.id)}-b${i}">${isUr(b.x) ? `<span class="ur" lang="ur" dir="rtl">${esc(b.x)}</span>` : esc(plain(b.x))}</a>`).join('')}</dd>` : '');
  let side = false, who = null;
  const body = g => g.b.map(([b, i]) => {
    if (b.t === 'say') { if (who !== null && who !== b.w) side = !side; who = b.w; b = { ...b, side: side ? 'b' : '' }; }
    const f = BLOCK[b.t]; return f ? `<div id="b${i}" class="bk-${b.t}">${f(b, i, s)}</div>` : '';
  }).join('');
  const ix = s.ix, prev = B.sections[ix - 1], next = B.sections[ix + 1], words = (X.vsec[s.id] || []).length;
  show(`<header class="lh"><p class="where">${esc(s.part === 'practice' ? 'Reading passage ' + s.n : s.part === 'lessons' ? label(s) : B.title)}${s.pg ? `, from page ${s.pg} of the book` : ''}</p>
   ${isUr(s.title) ? `<h1 class="ur" lang="ur" dir="rtl">${ur(s.title)}</h1>${s.en ? `<p>${rich(s.en)}</p>` : ''}` : `<h1>${esc(s.title)}</h1>`}
   <div class="acts"><button class="btn small quiet" data-act="bm" data-s="${s.id}" data-b="-1" aria-pressed="${isMarked(s.id, -1)}">${ic('mark', isMarked(s.id, -1) ? 'fill' : '')}<span>${isMarked(s.id, -1) ? 'Bookmarked' : 'Bookmark'}</span></button>
   ${s.b.some(b => ['pairs', 'say'].includes(b.t)) ? `<button class="btn small quiet" data-act="en-t">${ic('eye')}<span>${prefs.en ? 'Hide English' : 'Show English'}</span></button>` : ''}
   ${words ? `<a class="btn small quiet" href="#cards-${s.id}">${ic('cards')}Flashcards</a><a class="btn small quiet" href="#quiz-${s.id}">${ic('quiz')}Quiz</a>` : ''}</div></header>
   ${j ? `<dl class="jump">${j}</dl>` : ''}
   ${tools.map(t => `<details class="added" data-tool="${t.key}" style="margin-top:18px"><summary>${ic('pen')}<span><span class="k">Added help.</span> ${rich(t.title)}</span>${ic('down')}</summary><div class="in"></div></details>`).join('')}
   ${parts.filter(g => g.h || g.b.length).map(g => g.h ? `<section class="part" id="b${g.i}">${head(g.h, g.i, s)}<div class="body">${body(g)}</div></section>` : `<section class="part body" style="margin-top:22px">${body(g)}</section>`).join('')}
   ${s.part === 'lessons' || s.part === 'practice' ? `<div class="fin"><button class="btn ${P.done[s.id] ? '' : 'main'}" data-act="done" data-s="${s.id}" aria-pressed="${!!P.done[s.id]}">${ic('check')}<span>${P.done[s.id] ? 'Finished' : `Mark ${label(s).toLowerCase()} as finished`}</span></button></div>` : ''}
   <nav class="foot-n" aria-label="Next and previous">${prev ? `<a class="btn quiet" href="${secHash(prev.id)}">${ic('prev')}${esc(label(prev))}</a>` : '<span></span>'}${next ? `<a class="btn quiet" href="${secHash(next.id)}">${esc(label(next))}${ic('next')}</a>` : ''}</nav>`, `${label(s)}${s.part === 'lessons' || s.part === 'practice' ? ': ' + secName(s) : ''}`);
  page = { name: 'lesson', s };
  if (!P.seen[s.id]) P.seen[s.id] = 1; P.last = { s: s.id, b: at ? +at[1] : null }; save();
  if (at) jumpTo(+at[1], at[2]); watch(s);
}
function jumpTo(b, j) {
  const t = $(j != null ? `#i${b}-${j}` : '#b' + b) || $('#b' + b); if (!t) return;
  const go = () => { const y = t.getBoundingClientRect().top + scrollY - $('.top').offsetHeight - 14; scrollTo(0, Math.max(0, y)); };
  go(); requestAnimationFrame(() => { go(); requestAnimationFrame(go); }); setTimeout(go, 160); document.fonts?.ready.then(go);
  if (!/part/.test(t.className)) { t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash'); }
  const f = $('h2,button,.q', t) || t; f.setAttribute('tabindex', f.getAttribute('tabindex') ?? '-1'); f.focus({ preventScroll: true });
}
let io; function watch(s) {
  io?.disconnect(); io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting && page.s === s) { const i = +e.target.id.slice(1); if (i >= 0 && P.last?.s === s.id && P.last.b !== i) { P.last.b = i; save(); } } }, { rootMargin: '-25% 0px -65% 0px' });
  $$('.part[id]', main).forEach(e => io.observe(e));
}

/* ---------- hiding and revealing English ---------- */
function covers(r) {
  root.classList.toggle('noen', !prefs.en);
  $$('.en', r).forEach(e => { if (!prefs.en && !e.classList.contains('open')) { e.setAttribute('role', 'button'); e.tabIndex = 0; e.setAttribute('aria-label', 'Show English'); } else { e.removeAttribute('role'); e.removeAttribute('tabindex'); e.removeAttribute('aria-label'); } });
}
function setEn(on) {
  prefs.en = on; savePrefs(); $$('.en.open', main).forEach(e => e.classList.remove('open')); covers(main);
  $$('[data-act=en]').forEach(b => b.setAttribute('aria-pressed', String(!!b.dataset.v === on)));
  $$('[data-act=en-t] span').forEach(e => { e.textContent = on ? 'Hide English' : 'Show English'; });
}
const uncover = e => { e.classList.add('open'); covers(e.parentNode); };
function reveal(box, on) {
  const b = $('.rv', box), t = $('.av,.tr', box); if (!t || !b) return;
  t.hidden = !on; b.setAttribute('aria-expanded', on); b.textContent = `${on ? 'Hide' : 'Show'} ${b.dataset.w || 'English'}`; b.removeAttribute('aria-label');
}

/* ---------- word card ---------- */
const SPECIAL = { 'ﷺ': ['peace and blessings of Allah be upon him', ''], 'ؒ': ['may Allah have mercy on him', ''], 'ؓ': ['may Allah be pleased with him', ''] };
function lookup(w) { const k = base(w); return SPECIAL[w] ? { k: w, g: SPECIAL[w], v: [] } : { k, g: B.gloss?.[k] || B.gloss?.[k.replace(/[ۂۃ]$/, 'ہ')], v: X.vby.get(k) || [] }; }
let popFor;
function closePop(back) { if (pop.hidden) return; pop.hidden = true; popFor?.classList.remove('on'); if (back) popFor?.closest('button,[tabindex]')?.focus?.({ preventScroll: true }); popFor = null; }
function wordCard(w) {
  if (popFor === w) return closePop(); closePop(); if (!B) return;
  const t = w.textContent.trim(), { k, g, v } = lookup(t), vv = v[0], mean = g ? g[0] : vv?.en, ty = g ? g[1] : vv?.ty, sv = P.saved.includes(k);
  const inSent = !w.closest('#pop,#dlg') && w.closest('.it,.eg,.read,.dl');
  pop.innerHTML = `<div class="r1"><button class="ib" data-act="pop-x" aria-label="Close">${ic('close')}</button><div class="ur big" lang="ur" dir="rtl">${esc(t)}</div></div>
   <p class="g">${mean ? esc(mean) : 'No meaning listed for this word'}</p>
   <p class="t">${[TYPE[ty] || (ty === 'n' ? 'noun' : ''), vv ? `in the word list for <a href="${secHash(vv.s)}">${esc(label(X.by[vv.s] || { title: '' }))}</a>` : ''].filter(Boolean).join(', ')}</p>
   ${vv && mean !== vv.en && base(vv.ur) === k ? `<p class="t">Book’s meaning: ${esc(vv.en)}</p>` : ''}${usual(v.find(x => x.note || x.usual), esc)}
   <div class="acts"><button class="btn small" data-act="say" data-say="${esc(t)}">${ic('say')}Listen</button>${mean ? `<button class="btn small" data-act="keep" data-k="${esc(k)}" aria-pressed="${sv}">${ic('star', sv ? 'fill' : '')}<span>${sv ? 'Saved' : 'Save word'}</span></button>` : ''}${inSent ? `<button class="btn small" data-act="wbw-p">Whole sentence</button>` : ''}</div>`;
  pop.hidden = false; w.classList.add('on'); popFor = w;
  const host = w.closest('dialog') || document.body; if (pop.parentNode !== host) host.append(pop);
  const r = w.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight, off = host === document.body ? { x: scrollX, y: scrollY, w: root.clientWidth } : (() => { const d = host.getBoundingClientRect(); return { x: -d.left + host.scrollLeft, y: -d.top + host.scrollTop, w: innerWidth }; })();
  const x = Math.min(Math.max(10, r.left + r.width / 2 - pw / 2), off.w - pw - 10), below = r.bottom + ph + 14 < innerHeight || r.top - ph - 10 < $('.top').offsetHeight;
  pop.style.left = x + off.x + 'px'; pop.style.top = (below ? r.bottom + 6 : r.top - ph - 6) + off.y + 'px';
}
function wordByWord(box) {
  const q = $('.q.ur', box) || $$('.ur', box).find(e => !e.closest('.who,.n')) || $('.ur', box), t = q.textContent, seen = new Set(), rows = [];
  for (const w of t.match(WORD) || []) { const { k, g, v } = lookup(w); if (seen.has(k) || !w.replace(DIA, '')) continue; seen.add(k); rows.push(`<li><div>${esc(g ? g[0] : v[0]?.en || 'no meaning listed')}<small>${esc(TYPE[g ? g[1] : v[0]?.ty] || '')}</small></div>${urP(w, 'div')}</li>`); }
  const en = $('.av p:not(.ur):not(.mis)', box)?.textContent || $('.tr', box)?.textContent.replace(/^Added translation\.\s*/, '') || $('.en', box)?.textContent || '', id = /^i(\d+)-(\d+)$/.exec(box.id), s = page.s;
  openDlg('Word by word', `${urP(t)}<div class="acts" style="margin-top:8px"><button class="btn small" data-act="say" data-say="${esc(t)}">${ic('say')}Listen</button>${en ? `<button class="btn small" data-act="d-en" data-t="${esc(en)}">Show English</button>` : ''}${id && s ? `<button class="btn small" data-act="bm" data-s="${s.id}" data-b="${id[1]}" data-j="${id[2]}" aria-pressed="${isMarked(s.id, +id[1], +id[2])}">${ic('mark', isMarked(s.id, +id[1], +id[2]) ? 'fill' : '')}<span>${isMarked(s.id, +id[1], +id[2]) ? 'Bookmarked' : 'Bookmark'}</span></button>` : ''}</div><ul class="wbw">${rows.join('')}</ul>`);
}
// Urdu words that help with an English sentence
function helpFor(t) {
  X.enx ||= (() => { const m = new Map(); for (const v of B.vocab) for (let e of v.en.toLowerCase().replace(/\(.*?\)|s\.o\.?|s\.th\.?/g, '').split(/[,/;]/)) { e = e.replace(/^(to|a|an|the) /, '').trim(); if (e && !m.has(e)) m.set(e, v); } return m; })();
  const w = t.toLowerCase().replace(/[^a-z’' -]/g, ' ').split(/\s+/).filter(Boolean), out = new Map();
  const forms = x => [x, x.replace(/ies$/, 'y'), x.replace(/es$/, ''), x.replace(/s$/, ''), x.replace(/ed$/, ''), x.replace(/d$/, ''), x.replace(/ing$/, ''), x.replace(/ing$/, 'e'), x.replace(/[’']s$/, '')];
  for (let i = 0; i < w.length; i++) for (let n = 3; n; n--) { const p = w.slice(i, i + n); if (p.length < n) continue; const f = forms(p.join(' ')).map(x => X.enx.get(x)).find(Boolean); if (f) { out.set(f.i, f); i += n - 1; break; } }
  return [...out.values()];
}

/* ---------- bookmarks ---------- */
const findMark = (s, b, j) => P.marks.findIndex(m => m.s === s && m.b === b && (m.j ?? -1) === (j ?? -1));
const isMarked = (s, b, j) => findMark(s, b, j) >= 0;
function toggleMark(el) {
  const s = el.dataset.s, b = +el.dataset.b, j = el.dataset.j != null ? +el.dataset.j : undefined, i = findMark(s, b, j), on = i < 0;
  if (on) { const bl = X.by[s].b[b]; P.marks.unshift({ s, b, j, t: plain(j != null ? bl.x[j] : bl ? bl.x : ''), at: Date.now() }); } else P.marks.splice(i, 1);
  save(); $$(`[data-act=bm][data-s="${s}"][data-b="${b}"]`).filter(e => (e.dataset.j ?? '') === (el.dataset.j ?? '')).forEach(e => { e.setAttribute('aria-pressed', on); $('.i', e).classList.toggle('fill', on); const t = $('span', e); if (t) t.textContent = on ? 'Bookmarked' : 'Bookmark'; });
  toast(on ? 'Bookmark added' : 'Bookmark removed');
}
function bookmarks() {
  const row = m => {
    const s = X.by[m.s]; if (!s) return ''; let b = m.b;
    if (b >= 0 && plain(m.j != null ? s.b[b]?.x?.[m.j] : s.b[b]?.x) !== m.t) { const f = s.b.findIndex(x => m.j != null ? Array.isArray(x.x) && x.x.some(y => plain(y) === m.t) : x.t === 'head' && plain(x.x) === m.t); if (f >= 0) b = f; }
    let h = null; for (let i = b; i >= 0; i--) if (s.b[i]?.t === 'head') { h = s.b[i]; break; }
    return `<li class="row"><a class="hit" href="${secHash(s.id)}${b >= 0 ? '-b' + b + (m.j != null ? '-' + m.j : '') : ''}"><span class="wh">${esc(label(s))}${h ? ', ' + esc(plain(h.x)) : ''}</span> ${m.j == null ? esc(secName(s)) : ''}${m.j != null ? (isUr(m.t) ? `<span class="ur" lang="ur" dir="rtl">${esc(m.t)}</span>` : `<br>${esc(m.t)}`) : ''}</a><button class="ib" data-act="bm-x" data-t="${m.at}" aria-label="Remove bookmark">${ic('bin')}</button></li>`;
  };
  const saved = P.saved.map(k => { const { g, v } = lookup(k); return `<li class="vw"><div class="m">${esc(g ? g[0] : v[0]?.en || '')}<small>${esc(SHORT[g ? g[1] : v[0]?.ty] || '')}</small></div>${urP(v[0] && base(v[0].ur) === k ? v[0].ur : k, 'div')}<button class="ib" data-act="keep-x" data-k="${esc(k)}" aria-label="Remove ${esc(k)}">${ic('bin')}</button></li>`; }).join('');
  show(`<header class="head"><h1>Bookmarks</h1></header>${P.marks.length ? `<ul class="list">${P.marks.map(row).join('')}</ul>` : `<div class="empty"><p>Nothing bookmarked yet. Tap the ribbon beside any rule or exercise to keep it here. For a single sentence, tap its number first.</p></div>`}
  <section class="sec"><h2>Saved words</h2>${saved ? `<div class="acts" style="margin-bottom:12px"><a class="btn small" href="#cards-saved">${ic('cards')}Practise saved words</a></div><div class="voc"><ul class="vl">${saved}</ul></div>` : `<div class="empty"><p>Tap any Urdu word in a lesson, then choose Save word.</p></div>`}</section>`, 'Bookmarks');
}

/* ---------- search ---------- */
function searchIndex() {
  const o = [];
  for (const s of B.sections) {
    let h = null; const push = (t, b, j, x) => { if (t) o.push({ s, h, b, j, t: plain(t), x: x ? plain(x) : '', n: norm(t) + (x ? ' | ' + norm(x) : '') }); };
    push(s.title, -1, null, s.en);
    s.b.forEach((b, i) => {
      if (b.t === 'head') { h = b; if (!/^(Rule|Exercise|Note|Text|Vocab)/.test(b.x)) push(b.x, i); }
      else if (['p', 'pt', 'sub', 'ed'].includes(b.t)) push(b.x, i);
      else if (b.t === 'pairs') b.p.forEach(p => push(p[0], i, null, p[1]));
      else if (b.t === 'items') b.x.forEach((x, j) => push(x, i, j, b.a?.[j]));
      else if (b.t === 'read' || b.t === 'say') push(b.x, i, null, b.e);
      else if (b.t === 'grid' || b.t === 'verse') push(b.r.map(r => r.join(' ')).join(' '), i);
    });
  }
  return o;
}
function hilite(t, q) {
  t = plain(t); if (!q) return esc(t); const n = [], map = [];
  for (let i = 0; i < t.length; i++) { const c = norm(t[i] === ' ' ? 'x' : t[i]); if (t[i] === ' ') { n.push(' '); map.push(i); } else for (const k of c) { n.push(k); map.push(i); } }
  const at = n.join('').indexOf(q); if (at < 0) return esc(t.length > 180 ? t.slice(0, 180) + '…' : t);
  let a = map[at], z = map[at + q.length - 1] + 1; while (z < t.length && t[z].replace(DIA, '') === '') z++;
  const from = Math.max(0, a - 70), to = Math.min(t.length, z + 110), f = from ? t.indexOf(' ', from) + 1 : 0;
  return (f ? '…' : '') + esc(t.slice(f, a)) + '<mark>' + esc(t.slice(a, z)) + '</mark>' + esc(t.slice(z, to)) + (to < t.length ? '…' : '');
}
function searchPage() {
  show(`<header class="head"><h1>Search</h1></header><form class="find" style="max-width:none;margin:0 0 18px" id="find2" role="search">${ic('search')}<input type="search" id="q2" aria-label="Search the book" placeholder="Search in English or Urdu" autocomplete="off" enterkeyhint="search"></form><div id="res" aria-live="polite"></div>`, 'Search');
  $('#q2').value = qText; if (document.activeElement !== $('#q')) $('#q2').focus({ preventScroll: true }); results();
}
function results(limit = 40) {
  const el = $('#res'); if (!el) return; const q = norm(qText).trim();
  if (q.length < 2) { el.innerHTML = '<p class="note">Type at least two letters. You can search rules, examples, exercises, passages and vocabulary.</p>'; return; }
  X.search ||= searchIndex();
  const word = v => { const e = norm(v.en), u = norm(v.ur); return u === q || e === q ? 3 : u.startsWith(q) || e.split(/[\s,/()]+/).includes(q) ? 2 : u.includes(q) || (q.length > 2 && e.includes(q)) ? 1 : 0; };
  const vs = B.vocab.map(v => [word(v), v]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  const re = /^[a-z]/.test(q) && q.length < 4 ? new RegExp('(^|[^a-z])' + q.replace(/[^a-z0-9 ]/g, '\\$&')) : null, hits = X.search.filter(o => re ? re.test(o.n) : o.n.includes(q));
  el.innerHTML = `<p class="note" style="margin-bottom:12px">${hits.length || vs.length ? `${plural(vs.length, 'word')} in the vocabulary, ${plural(hits.length, 'place')} in the book` : 'Nothing found. Try a shorter word, or the English meaning.'}</p>
   ${vs.length ? `<div class="voc" style="margin-bottom:18px"><ul class="vl">${vs.slice(0, 8).map(v => `<li class="vw"><div class="m">${esc(v.en)}<small>${esc([SHORT[v.ty], label(X.by[v.s])].filter(Boolean).join(', '))}</small></div>${urP(v.ur, 'div')}${sayB('Listen to ' + v.en)}</li>`).join('')}</ul>${vs.length > 8 ? `<p style="margin-top:10px"><a href="#words" data-act="all-words">See all ${vs.length} in Vocabulary</a></p>` : ''}</div>` : ''}
   ${hits.length ? `<ul class="list">${hits.slice(0, limit).map(o => `<li><a class="hit" href="${secHash(o.s.id)}${o.b >= 0 ? '-b' + o.b + (o.j != null ? '-' + o.j : '') : ''}"><span class="wh">${esc(label(o.s))}${o.h ? ', ' + esc(plain(o.h.x)) : ''}</span>${isUr(o.t) ? `<span class="ur" lang="ur" dir="rtl">${hilite(o.t, q)}</span>` : `<br>${hilite(o.t, q)}`}${o.x ? (isUr(o.x) ? `<span class="ur" lang="ur" dir="rtl">${hilite(o.x, q)}</span>` : `<span>${hilite(o.x, q)}</span>`) : ''}</a></li>`).join('')}</ul>` : ''}
   ${hits.length > limit ? `<p style="margin-top:14px"><button class="btn quiet" data-act="more-res" data-n="${limit + 60}">Show more results</button></p>` : ''}`;
}

/* ---------- vocabulary page ---------- */
const secOptions = sel => `<option value="">The whole book</option>` + [...X.lessons, ...X.passages].filter(s => X.vsec[s.id]).map(s => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${esc(label(s) + ': ' + secName(s))}</option>`).join('');
const F = { q: '', s: '', tier: { 1: true, 2: true, 3: true }, n: 90 };
function words(b) {
  if (b) F.s = b; F.n = 90;
  show(`<header class="head"><h1>Vocabulary</h1><p>Every word list in the book, in one place. Essential words are the ones to learn first; the last group is only there to help you read.</p></header>
   <div class="panel" style="margin-bottom:18px"><div class="two" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr))"><label class="lab"><span>Find a word</span><input class="field" id="fq" type="search" value="${esc(F.q)}" placeholder="English or Urdu"></label><label class="lab"><span>From</span><select class="field" id="fs">${secOptions(F.s)}</select></label></div>
   <div class="checks" role="group" aria-label="Show">${[1, 2, 3].map(t => `<label><input type="checkbox" data-t="${t}" ${F.tier[t] ? 'checked' : ''}>${TIER[t]}</label>`).join('')}</div></div><div id="vres"></div>`, 'Vocabulary');
  drawWords();
}
function drawWords() {
  const q = norm(F.q).trim(), l = B.vocab.filter(v => (!F.s || v.s === F.s) && F.tier[v.tier] && (!q || norm(v.en).includes(q) || norm(v.ur).includes(q)));
  $('#vres').innerHTML = `<p class="note" style="margin-bottom:10px" aria-live="polite">${plural(l.length, 'word')}</p>${l.length ? `<div class="voc"><ul class="vl">${l.slice(0, F.n).map(v => `<li class="vw"><div class="m">${rich(v.en)}<small>${esc([SHORT[v.ty], F.s ? TIER[v.tier].toLowerCase() : label(X.by[v.s]).toLowerCase()].filter(Boolean).join(', '))}</small></div>${urP(v.ur, 'div')}${sayB('Listen to ' + v.en)}${usual(v)}</li>`).join('')}</ul></div>` : ''}${l.length > F.n ? `<p style="margin-top:14px"><button class="btn quiet" data-act="more-words">Show more words</button></p>` : ''}`;
}

/* ---------- flashcards ---------- */
const GAP = [0, 1, 3, 7, 21, 60], DAY = 864e5;
const dueWords = () => Object.entries(P.words).filter(([, w]) => w[0] > 0 && w[1] <= Date.now()).map(([k]) => k);
const C = { s: '', tier: { 1: true, 2: false, 3: false }, dir: 'ur' }; let run = null;
function savedCards() { return P.saved.map(k => { const { g, v } = lookup(k); return v[0] && base(v[0].ur) === k ? v[0] : { ur: k, en: g ? g[0] : '', ty: g ? g[1] : '', s: 'saved', tier: 1 }; }).filter(v => v.en); }
function pool() {
  const seen = new Set(), all = C.s === 'saved' ? savedCards() : B.vocab.filter(v => (!C.s || v.s === C.s) && C.tier[v.tier] && !/\s\/|\//.test(v.en === '' ? '/' : ''));
  const l = all.filter(v => { const k = base(v.ur) + v.en; if (seen.has(k)) return false; seen.add(k); return true; }), now = Date.now();
  const due = l.filter(v => { const w = P.words[vkey(v)]; return w && w[1] <= now; }), fresh = l.filter(v => !P.words[vkey(v)]);
  return { l, due, fresh };
}
function cards(b) {
  run = null; if (b) { C.s = b; } else if (C.s === 'saved') C.s = '';
  if (b && b !== 'saved' && !pool().l.length) C.tier = { 1: true, 2: true, 3: true };
  show(`<header class="head"><h1>Flashcards</h1><p>Words you know come back after a few days, then after longer gaps. Words you miss come back in the same session.</p></header>
   <div class="panel"><label class="lab"><span>Words from</span><select class="field" id="cs"><option value="saved" ${C.s === 'saved' ? 'selected' : ''}>My saved words (${P.saved.length})</option>${secOptions(C.s === 'saved' ? '' : C.s).replace('<option value="">', `<option value="" ${C.s ? '' : 'selected'}>`)}</select></label>
   <div class="lab" id="ctier"><span>Which words</span><div class="checks">${[1, 2, 3].map(t => `<label><input type="checkbox" data-ct="${t}" ${C.tier[t] ? 'checked' : ''}>${TIER[t]}</label>`).join('')}</div></div>
   <div class="lab"><span>Show first</span><div class="seg wide" role="group" aria-label="Show first"><button data-act="cdir" data-v="ur" aria-pressed="${C.dir === 'ur'}">Urdu</button><button data-act="cdir" data-v="en" aria-pressed="${C.dir === 'en'}">English</button></div></div><div id="cgo"></div></div>`, 'Flashcards');
  cardCount();
}
function cardCount() {
  const { l, due, fresh } = pool(), n = Math.min(20, due.length + fresh.length), later = l.length - due.length - fresh.length;
  $('#ctier').hidden = C.s === 'saved';
  $('#cgo').innerHTML = `<p style="margin-bottom:12px">${l.length ? `${due.length ? plural(due.length, 'word') + ' to review, ' : ''}${plural(fresh.length, 'new word')}${later ? `, ${later} already known and resting` : ''}.` : 'No words match. Choose another lesson or tick more groups.'}</p>${l.length ? `<button class="btn main" data-act="cstart">${n ? `Start with ${plural(n, 'card')}` : 'Go over them again anyway'}</button>` : ''}`;
}
function startCards() {
  const { l, due, fresh } = pool(); let q = [...shuffle(due), ...fresh].slice(0, 20); if (!q.length) q = shuffle(l).slice(0, 20);
  run = { q, total: q.length, known: 0, missed: new Set(), flip: false }; drawCard();
}
function drawCard() {
  const v = run.q[0];
  if (!v) {
    const m = [...run.missed]; show(`<div class="panel"><p class="score">${run.total - m.length} of ${run.total}</p><p>${m.length ? 'known first time. These are worth another look:' : 'known first time. Well done.'}</p>${m.length ? `<div class="voc"><ul class="vl">${m.map(v => `<li class="vw"><div class="m">${esc(v.en)}</div>${urP(v.ur, 'div')}${sayB('Listen to ' + v.en)}</li>`).join('')}</ul></div>` : ''}<div class="acts"><button class="btn main" data-act="cstart">Next cards</button><button class="btn" data-act="cback">Choose other words</button></div></div>`, 'Flashcards'); run = null; return;
  }
  const u = `<span class="ur" lang="ur" dir="rtl">${esc(v.ur)}</span>`, e = `<span class="big-en">${esc(v.en)}</span>`, front = C.dir === 'ur' ? u : e, done = run.total - new Set(run.q).size;
  show(`<div class="row" style="justify-content:space-between"><p>${done} of ${run.total} done</p><button class="btn small quiet" data-act="cback">Stop</button></div><div class="bar" aria-hidden="true" style="margin-top:8px">${done ? `<i class="y" style="flex:${done}"></i>` : ''}${run.total > done ? `<i style="flex:${run.total - done}"></i>` : ''}</div>
   ${run.flip ? `<div class="card">${u}${e}<span class="hint">${esc(SHORT[v.ty] || '')}</span>${usual(v)}</div><div class="two"><button class="btn" data-act="cans" data-v="0">Again</button><button class="btn main" data-act="cans" data-v="1">I know it</button></div>` : `<button class="card" data-act="cflip" aria-label="${C.dir === 'ur' ? esc(v.ur) : esc(v.en)}. Turn the card">${front}<span class="hint">Tap to turn</span></button>`}
   ${run.flip || C.dir === 'ur' ? `<div style="display:grid;justify-items:center;margin-top:14px"><button class="btn small quiet" data-act="say" data-say="${esc(v.ur)}">${ic('say')}Listen</button></div>` : ''}`, 'Flashcards');
  $(run.flip ? '[data-act=cans][data-v="1"]' : '.card', main)?.focus({ preventScroll: true });
}
function answerCard(ok) {
  const v = run.q.shift(), k = vkey(v), w = P.words[k] || [0, 0];
  if (ok) { if (!run.missed.has(v)) { const b = Math.min(5, w[0] + 1); P.words[k] = [b, Date.now() + GAP[b] * DAY - 36e5]; } else P.words[k] = [1, Date.now() + DAY - 36e5]; }
  else { run.missed.add(v); P.words[k] = [0, Date.now()]; run.q.splice(Math.min(4, run.q.length), 0, v); }
  save(); run.flip = false; drawCard();
}

/* ---------- quiz ---------- */
const KIND = { mean: 'Word meanings', word: 'Finding the Urdu word', gender: 'Masculine or feminine', sent: 'Understanding sentences', order: 'Putting words in order' };
const Q = { s: '', kinds: { mean: true, word: true, gender: true, sent: true, order: true } }; let quizRun = null;
function sentences(sid) {
  const o = []; for (const s of B.sections) { if (sid && s.id !== sid) continue; for (const b of s.b) { if (b.t === 'pairs') for (const [u, e] of b.p) { if (e && !/ \/ |[✗✓]/.test(u) && plain(u).split(' ').length > 2) o.push([plain(u), plain(e)]); } else if (b.t === 'items' && b.k === 'u' && b.a) b.x.forEach((x, j) => { if (b.a[j] && !isUr(b.a[j])) o.push([plain(x), plain(b.a[j])]); }); } } return o;
}
function quiz(b) {
  quizRun = null; if (b) Q.s = b; const best = P.best[Q.s || 'all'];
  show(`<header class="head"><h1>Quiz</h1><p>Ten questions made from the book’s own words and sentences.</p></header><div class="panel"><label class="lab"><span>Questions from</span><select class="field" id="qs">${secOptions(Q.s)}</select></label>
   <div class="lab"><span>Kinds of question</span><div class="checks">${Object.entries(KIND).map(([k, t]) => `<label><input type="checkbox" data-qk="${k}" ${Q.kinds[k] ? 'checked' : ''}>${t}</label>`).join('')}</div></div>
   <p id="qbest">${best != null ? `Your best score here: ${best} out of 10` : ''}</p><button class="btn main" data-act="qstart">Start the quiz</button></div>`, 'Quiz');
}
function makeQuiz() {
  const words = B.vocab.filter(v => v.tier < 3 && (!Q.s || v.s === Q.s) && !v.ur.includes('/')), wide = B.vocab.filter(v => v.tier < 3 && !v.ur.includes('/')), nouns = words.filter(v => v.ty === 'm' || v.ty === 'f'), sen = sentences(Q.s), senW = sen.length > 5 ? sen : sentences('');
  const clean = s => s.replace(/[۔؟!،]/g, '').trim(), key = e => new Set(e.toLowerCase().split(/[^a-z]+/).filter(w => w.length > 2 && w !== 'the')), clash = (a, b) => { const k = key(a); return [...key(b)].some(x => k.has(x)); };
  const near = (v, get) => { const o = []; for (const w of [...shuffle(wide.filter(w => w.ty === v.ty && w.s === v.s)), ...shuffle(wide.filter(w => w.ty === v.ty)), ...shuffle(wide)]) { if (o.length === 3) break; if (w.ur !== v.ur && !clash(w.en, v.en) && !o.some(x => get(x) === get(w) || clash(x.en, w.en))) o.push(w); } return o; };
  const make = {
    mean: () => { const v = words[Math.random() * words.length | 0]; if (!v) return; return { k: 'mean', id: 'm' + v.i, ask: 'What does this word mean?', stem: v.ur, u: 1, right: v.en, opts: shuffle([v, ...near(v, x => x.en)].map(x => x.en)), v }; },
    word: () => { const v = words[Math.random() * words.length | 0]; if (!v) return; return { k: 'word', id: 'w' + v.i, ask: 'Which is the Urdu word?', stem: v.en, right: v.ur, opts: shuffle([v, ...near(v, x => x.ur)].map(x => x.ur)), uo: 1, v }; },
    gender: () => { const v = nouns[Math.random() * nouns.length | 0]; if (!v) return; return { k: 'gender', id: 'g' + v.i, ask: 'Is this word masculine or feminine?', stem: v.ur, u: 1, right: v.ty === 'm' ? 'Masculine' : 'Feminine', opts: ['Masculine', 'Feminine'], after: v.en, v }; },
    sent: () => { const s = sen[Math.random() * sen.length | 0]; if (!s || s[0].length > 90) return; const o = shuffle(senW).filter(x => x[1] !== s[1] && Math.abs(x[1].length - s[1].length) < 22).slice(0, 3); if (o.length < 3) return; return { k: 'sent', id: 's' + s[0], ask: 'What does this sentence mean?', stem: s[0], u: 1, right: s[1], opts: shuffle([s, ...o].map(x => x[1])) }; },
    order: () => { const s = sen[Math.random() * sen.length | 0]; if (!s) return; const w = clean(s[0]).split(/\s+/); if (w.length < 3 || w.length > 7 || /[،؟!].+/.test(s[0].slice(0, -1)) || new Set(w).size !== w.length) return; let t = shuffle(w); if (t.join(' ') === w.join(' ')) t = [...w].reverse(); return { k: 'order', id: 'o' + s[0], ask: 'Tap the words in the right order.', stem: s[1], right: s[0], w, t, got: [] }; },
  };
  const kinds = Object.keys(make).filter(k => Q.kinds[k]), qs = [], ids = new Set(); let tries = 0;
  while (qs.length < 10 && tries++ < 700 && kinds.length) { const k = kinds[(qs.length + (tries > 200 ? tries : 0)) % kinds.length], q = make[k](); if (q && !ids.has(q.id) && (q.k === 'order' || q.k === 'gender' || q.opts.length === 4)) { ids.add(q.id); qs.push(q); } }
  return qs;
}
function startQuiz() { const qs = makeQuiz(); if (qs.length < 4) return toast('There are not enough words here for a quiz. Choose more kinds of question or the whole book.'); quizRun = { qs, i: 0, res: [] }; drawQ(); }
const optHtml = (o, u) => u || isUr(o) ? `<span class="ur" lang="ur" dir="rtl">${esc(o)}</span>` : esc(o);
function drawQ() {
  const r = quizRun, q = r.qs[r.i];
  if (!q) {
    const n = r.res.filter(Boolean).length, sc = Math.round(n / r.qs.length * 10), k = Q.s || 'all', bad = r.qs.filter((_, i) => !r.res[i]); if (!(P.best[k] >= sc)) { P.best[k] = sc; save(); }
    show(`<div class="panel"><p class="score">${n} out of ${r.qs.length}</p>${bad.length ? `<p>Look at these again:</p><div class="voc"><ul class="vl" style="grid-template-columns:1fr">${bad.map(q => `<li class="vw"><div class="m">${esc(q.v ? q.v.en : isUr(q.right) ? q.stem : q.right)}${q.v ? `<small>${esc(SHORT[q.v.ty] || '')}</small>` : ''}</div>${urP(q.v ? q.v.ur : isUr(q.right) ? q.right : q.stem, 'div')}${sayB()}</li>`).join('')}</ul></div>` : '<p>Every answer was right.</p>'}<div class="acts"><button class="btn main" data-act="qstart">Another ten questions</button><button class="btn" data-act="qback">Change the quiz</button></div></div>`, 'Quiz'); quizRun = null; return;
  }
  show(`<div class="row" style="justify-content:space-between"><p>Question ${r.i + 1} of ${r.qs.length}</p><button class="btn small quiet" data-act="qback">Stop</button></div><div class="bar" aria-hidden="true" style="margin-top:8px">${r.qs.map((_, i) => `<i class="${i < r.res.length ? (r.res[i] ? 'y' : 'x') : ''}"></i>`).join('')}</div>
   <div class="qz"><p class="ask" tabindex="-1">${q.ask}</p>${q.u ? `<p class="stem ur" lang="ur" dir="rtl">${esc(q.stem)}</p>` : `<p class="stem">${esc(q.stem)}</p>`}
   ${q.k === 'order' ? `<div class="slots" id="slots" aria-label="Your sentence"></div><div class="tiles-w">${q.t.map((w, i) => `<button class="tw" data-act="tw" data-i="${i}">${optHtml(w, 1)}</button>`).join('')}</div>` : `<div class="opts">${q.opts.map((o, i) => `<button class="opt" data-act="opt" data-i="${i}">${optHtml(o, q.uo)}</button>`).join('')}</div>`}<div id="fb" aria-live="polite"></div></div>`, 'Quiz');
  $('.ask').focus({ preventScroll: true });
}
function feedback(ok) {
  const r = quizRun, q = r.qs[r.i]; r.res.push(ok); const u = q.v ? q.v.ur : isUr(q.right) ? q.right : q.stem;
  $('#fb').innerHTML = `<div class="fb ${ok ? 'good' : 'bad'}"><p><b>${ok ? 'Correct' : q.k === 'order' ? 'The book’s order is' : 'Not quite. The answer is'}</b>${ok ? '' : q.k === 'order' ? '' : ` ${q.uo ? `<span class="ur" lang="ur" dir="rtl">${esc(q.right)}</span>` : esc(q.right)}`}${q.after ? `. It means “${esc(q.after)}”.` : ''}</p>${q.k === 'order' ? urP(q.right) : ''}<div class="acts"><button class="btn main" data-act="qnext">${r.i + 1 < r.qs.length ? 'Next question' : 'See your score'}</button><button class="btn" data-act="say" data-say="${esc(u)}">${ic('say')}Listen</button></div></div>`;
  $$('.bar i')[r.i].className = ok ? 'y' : 'x'; $('[data-act=qnext]').focus({ preventScroll: true }); const f = $('#fb').getBoundingClientRect(); if (f.bottom > innerHeight) scrollBy({ top: f.bottom - innerHeight + 20, behavior: 'smooth' });
}

/* ---------- grammar practice ---------- */
function grammar(b) {
  const T = window.GrammarTools; show(`<header class="head"><h1>Grammar practice</h1><p>Added help, not from the book. Change the choices and watch the Urdu change with them.</p></header>${T.list.map(t => `<section class="tsec" id="t-${t.id}"><h2>${rich(t.title)}</h2><p>${esc(t.about)}</p><div class="added" data-tool="${t.id}"></div></section>`).join('')}`, 'Grammar practice');
  $$('[data-tool]', main).forEach(e => T.get(e.dataset.tool).draw(e, kit)); if (b) { const t = $('#t-' + b); if (t) scrollTo(0, t.getBoundingClientRect().top + scrollY - 80); }
}
const kit = { esc, ic, say: (t, b) => voice.say(t, b) };

/* ---------- books and backup ---------- */
function booksPage() {
  const code = B ? JSON.stringify({ book: B.id, saved: new Date().toISOString().slice(0, 10), progress: P }) : '';
  show(`<header class="head"><h1>Books and backup</h1></header>
   <section><ul class="list">${books.map(b => `<li class="row" style="padding:8px 0"><div style="flex:1;min-width:0"><b>${esc(b.title)}</b><br><span class="note">${b.src === 'device' ? 'Stored on this device only' : 'Included with the site'}</span></div>${B && B.id === b.id ? '<span class="note">Open now</span>' : `<button class="btn small" data-act="open" data-id="${esc(b.id)}">Open</button>`}${b.src === 'device' ? `<button class="ib" data-act="rm" data-id="${esc(b.id)}" aria-label="Remove ${esc(b.title)} from this device">${ic('bin')}</button>` : ''}</li>`).join('') || '<li style="padding:14px 0">No books yet.</li>'}</ul></section>
   <section class="sec"><h2>Add a book</h2><div class="drop" id="drop"><p>Choose a file whose name ends in <b>.book.json</b>. It stays in this browser and is never uploaded.</p>${homeTip}<button class="btn main" data-act="pick">${ic('up')}Add a book file</button></div></section>
   ${B ? `<section class="sec"><h2>Move your progress to another device</h2><p class="note">Bookmarks, finished lessons and known words are saved only in this browser. To take them with you, copy the text below, then paste it into this same box on the other device and choose Restore.</p>
   <textarea class="field" id="code" aria-label="Progress backup" spellcheck="false" style="margin-top:10px">${esc(code)}</textarea><div class="acts" style="margin-top:10px"><button class="btn" data-act="copy">Copy</button>${framed ? '' : `<button class="btn" data-act="file">${ic('save')}Save as a file</button>`}<button class="btn" data-act="restore">Restore from this box</button></div></section>` : ''}`, 'Books and backup');
}

/* ---------- display ---------- */
function display() {
  const seg = (act, cur, o) => `<div class="seg wide" role="group">${o.map(([v, t]) => `<button data-act="${act}" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${t}</button>`).join('')}</div>`;
  openDlg('Display and sound', `<div class="set" style="margin-top:0"><span>English under the examples</span>${seg('en', prefs.en ? 1 : '', [[1, 'Show'], ['', 'Hide until tapped']])}</div>
   <div class="set"><span>Urdu text size</span><div class="size"><button class="btn small" data-act="size" data-v="-1" aria-label="Smaller Urdu">−</button><p class="ur" lang="ur" dir="rtl">اردو زبان</p><button class="btn small" data-act="size" data-v="1" aria-label="Larger Urdu">+</button></div></div>
   <div class="set"><span>Colours</span>${seg('theme', prefs.theme, [['auto', 'Match device'], ['light', 'Light'], ['dark', 'Dark']])}</div>
   <div class="set"><span>Reading speed</span>${seg('rate', prefs.rate, [[.6, 'Slow'], [.8, 'Medium'], [1, 'Normal']])}</div>`);
}
function applyPrefs() { if (prefs.theme === 'auto') delete root.dataset.theme; else root.dataset.theme = prefs.theme; root.style.setProperty('--us', prefs.size); setEn(prefs.en); }
const press = b => $$('button', b.parentNode).forEach(x => x.setAttribute('aria-pressed', x === b));

/* ---------- clicks ---------- */
const ACT = {
  menu: () => menu(!nav.classList.contains('open')), display, 'dlg-x': () => dlg.close(), 'pop-x': () => closePop(true),
  en: b => { setEn(!!b.dataset.v); }, 'en-t': () => setEn(!prefs.en),
  theme: b => { prefs.theme = b.dataset.v; savePrefs(); applyPrefs(); press(b); }, rate: b => { prefs.rate = +b.dataset.v; savePrefs(); press(b); voice.say('اردو زبان'); },
  size: b => { prefs.size = Math.round(Math.min(1.5, Math.max(.8, prefs.size + b.dataset.v * .1)) * 10) / 10; savePrefs(); root.style.setProperty('--us', prefs.size); },
  say: b => { const box = b.closest('.it,.eg,.read,.dl,.vw'); let t = b.dataset.say; if (!t && box) { const u = $$('.ur', box).filter(e => !e.closest('.who,.n,.sp,small')); t = u.length ? (box.classList.contains('eg') ? u[u.length - 1] : box.classList.contains('en-i') ? $('.av .ur', box) || u[0] : u[0]).textContent : ''; } voice.say(t || '', b.classList.contains('ib') ? b : null); },
  rv: b => reveal(b.closest('.read,.it'), b.getAttribute('aria-expanded') !== 'true'),
  'rv-all': b => { const list = b.closest('.bk-items'), on = b.dataset.on !== '1'; $$('.it', list).forEach(a => reveal(a, on)); b.dataset.on = on ? '1' : ''; b.textContent = on ? 'Hide all answers' : 'Show all answers'; },
  help: b => {
    const box = b.closest('.it'); let h = $('.hw', box);
    if (!h) { const w = helpFor(b.dataset.t); h = document.createElement('div'); h.className = 'hw'; h.hidden = true; h.innerHTML = w.length ? w.map(v => `<span class="chip">${esc(v.en)} <span class="ur" lang="ur" dir="rtl">${ur(v.note || v.ur)}</span></span>`).join('') : 'No matching words in the vocabulary'; b.closest('.bs').after(h); }
    h.hidden = !h.hidden; b.setAttribute('aria-expanded', !h.hidden); b.textContent = h.hidden ? 'Word help' : 'Hide words'; b.removeAttribute('aria-label');
  },
  wbw: b => wordByWord(b.closest('.it')), 'wbw-p': () => { const w = popFor; closePop(); wordByWord(w.closest('.it,.eg,.read,.dl')); }, 'd-en': b => { b.outerHTML = `<p style="flex-basis:100%">${esc(b.dataset.t)}</p>`; },
  keep: b => { const k = b.dataset.k, i = P.saved.indexOf(k), on = i < 0; on ? P.saved.unshift(k) : P.saved.splice(i, 1); save(); b.setAttribute('aria-pressed', on); $('.i', b).classList.toggle('fill', on); $('span', b).textContent = on ? 'Saved' : 'Save word'; },
  'keep-x': b => { P.saved = P.saved.filter(k => k !== b.dataset.k); save(); bookmarks(); }, bm: toggleMark, 'bm-x': b => { P.marks = P.marks.filter(m => m.at !== +b.dataset.t); save(); bookmarks(); },
  done: b => { const id = b.dataset.s, on = !P.done[id]; if (on) P.done[id] = Date.now(); else delete P.done[id]; save(); b.setAttribute('aria-pressed', on); b.classList.toggle('main', !on); $('span', b).textContent = on ? 'Finished' : `Mark ${label(X.by[id]).toLowerCase()} as finished`; drawNav(); },
  'more-pas': b => { b.closest('section').querySelector('.pas').innerHTML = X.passages.map(pasRow).join(''); b.remove(); }, 'more-res': b => results(+b.dataset.n), 'more-words': () => { F.n += 150; drawWords(); }, 'all-words': () => { F.q = qText; F.s = ''; },
  cdir: b => { C.dir = b.dataset.v; press(b); }, cstart: startCards, cback: () => cards(), cflip: () => { run.flip = true; drawCard(); }, cans: b => answerCard(b.dataset.v === '1'),
  qstart: startQuiz, qback: () => quiz(), qnext: () => { quizRun.i++; drawQ(); scrollTo(0, 0); },
  opt: b => { const q = quizRun.qs[quizRun.i], o = q.opts[+b.dataset.i], ok = o === q.right; $$('.opt', main).forEach((e, i) => { e.disabled = true; if (q.opts[i] === q.right) e.classList.add('good'); }); if (!ok) b.classList.add('bad'); feedback(ok); },
  tw: b => {
    const q = quizRun.qs[quizRun.i], i = +b.dataset.i; if (quizRun.res.length > quizRun.i) return; const at = q.got.indexOf(i); if (at >= 0) q.got.splice(at, 1); else q.got.push(i);
    $('#slots').innerHTML = q.got.map(j => `<button class="tw" data-act="tw" data-i="${j}" aria-label="Take back ${esc(q.t[j])}">${optHtml(q.t[j], 1)}</button>`).join(''); $$('.tiles-w .tw').forEach(e => { e.disabled = q.got.includes(+e.dataset.i); });
    if (q.got.length === q.w.length) { $$('.tw', main).forEach(e => { e.disabled = true; }); $$('#slots .tw').forEach(e => { e.style.opacity = 1; }); feedback(q.got.map(j => q.t[j]).join(' ') === q.w.join(' ')); }
  },
  pick: () => { const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json,application/octet-stream,text/plain'; f.onchange = () => f.files[0] && addFile(f.files[0]); f.click(); },
  open: async b => { try { await openBook(books.find(x => x.id === b.dataset.id)); location.hash === '#home' ? route() : location.hash = '#home'; } catch (e) { toast(e.message); } },
  rm: async b => { if (!b.dataset.sure) { b.dataset.sure = 1; b.outerHTML = `<button class="btn small" data-act="rm" data-sure="1" data-id="${b.dataset.id}" style="color:var(--bad);border-color:var(--bad)">Remove from this device?</button>`; return; } const id = b.dataset.id; try { await idb(s => s.delete(id)); } catch {} delete memory[id]; books = books.filter(x => !(x.id === id && x.src === 'device')); if (B?.id === id) { B = X = null; $('#bt').textContent = 'Urdu textbook'; $('#bs').textContent = 'Interactive edition'; const n = books.find(x => !x.sample); if (n) await openBook(n); } drawNav(); booksPage(); toast('Book removed. Your progress is kept in case you add it again.'); },
  copy: async () => { const t = $('#code'); try { await navigator.clipboard.writeText(t.value); toast('Copied'); } catch { t.select(); toast('Press and hold the text, then choose Copy'); } },
  file: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([$('#code').value], { type: 'application/json' })); a.download = 'urdu-textbook-progress.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); },
  restore: () => { try { const d = JSON.parse($('#code').value); if (!d.progress || d.book !== B.id) throw 0; P = Object.assign(fresh(), d.progress); save(); toast('Progress restored'); drawNav(); } catch { toast(`That is not a progress backup for ${B.title}.`); } },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (b && !b.disabled) { ACT[b.dataset.act]?.(b, e); if (b.dataset.act !== 'all-words' && b.tagName === 'A') return; return; }
  const cov = e.target.closest('.noen .en:not(.open)'); if (cov) return uncover(cov);
  const w = e.target.closest('.w'); if (w && !w.closest('a,summary,.card')) return wordCard(w);
  if (!pop.hidden && !e.target.closest('#pop')) closePop();
  if (e.target === dlg) dlg.close();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!pop.hidden) { closePop(true); e.preventDefault(); } else if (nav.classList.contains('open')) menu(false); }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.en[role=button]')) { e.preventDefault(); uncover(e.target); }
  if (run && page.name === 'cards' && run.flip && (e.key === '1' || e.key === '2')) answerCard(e.key === '2');
});
document.addEventListener('toggle', e => { const d = e.target; if (d.dataset?.tool && d.open && !$('.in', d).firstChild) window.GrammarTools.get(d.dataset.tool).draw($('.in', d), kit); }, true);
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'q' || t.id === 'q2') { qText = t.value; if (t.id === 'q') { clearTimeout(t._t); t._t = setTimeout(() => { if (page.name !== 'search') { if (qText.trim().length > 1) location.hash = '#search'; } else { const o = $('#q2'); if (o) o.value = qText; results(); } }, 220); } else { $('#q').value = qText; clearTimeout(t._t); t._t = setTimeout(() => results(), 160); } }
  if (t.id === 'fq') { F.q = t.value; F.n = 90; clearTimeout(t._t); t._t = setTimeout(drawWords, 160); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'fs') { F.s = t.value; F.n = 90; drawWords(); } if (t.dataset.t) { F.tier[t.dataset.t] = t.checked; drawWords(); }
  if (t.id === 'cs') { C.s = t.value; cardCount(); } if (t.dataset.ct) { C.tier[t.dataset.ct] = t.checked; cardCount(); }
  if (t.id === 'qs') { Q.s = t.value; const b = P.best[Q.s || 'all']; $('#qbest').textContent = b != null ? `Your best score here: ${b} out of 10` : ''; } if (t.dataset.qk) Q.kinds[t.dataset.qk] = t.checked;
});
document.addEventListener('submit', e => { e.preventDefault(); if (!B) return; if (page.name !== 'search') location.hash = '#search'; else results(); document.activeElement?.blur?.(); });
for (const ev of ['dragover', 'dragleave', 'drop']) document.addEventListener(ev, e => { const d = $('#drop'); if (!d) return; e.preventDefault(); d.classList.toggle('over', ev === 'dragover'); if (ev === 'drop' && e.dataTransfer?.files[0]) addFile(e.dataTransfer.files[0]); });
addEventListener('hashchange', () => { if (location.hash === '#main') return; route(); });
addEventListener('storage', e => { if (B && e.key === 'dt:p:' + B.id) P = Object.assign(fresh(), ls.get(e.key, {})); });

/* ---------- start ---------- */
(async () => {
  applyPrefs();
  const site = await fetch('books/index.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : []).catch(() => []);
  let dev = []; try { dev = (await idb(s => s.getAll())).map(b => { memory[b.id] = b; return { id: b.id, title: b.title, src: 'device' }; }); } catch {}
  books = [...site.map(b => ({ ...b, src: 'site' })).filter(b => !dev.some(d => d.id === b.id)), ...dev];
  const want = ls.get('dt:book', ''), pick = books.find(b => b.id === want) || books.find(b => !b.sample);
  if (pick) { try { await openBook(pick); } catch (e) { toast(e.message); } }
  route(true);
  if ('serviceWorker' in navigator && !framed && location.protocol === 'https:' && !/claude|anthropic/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
})();
