/* Grammar practice tools. These are added help and do not come from any textbook.
   A book file can place them in its lessons with "tools": { "4": ["plural"] }. */
'use strict';
window.GrammarTools = (() => {
// Urdu one, many, many before a preposition, gender, English one, English many, pattern
const NOUNS = [
  ['لڑکا', 'لڑکے', 'لڑکوں', 'm', 'boy', 'boys', 'aa'], ['لڑکی', 'لڑکیاں', 'لڑکیوں', 'f', 'girl', 'girls', 'ii'],
  ['کتاب', 'کتابیں', 'کتابوں', 'f', 'book', 'books', 'x'], ['گھر', 'گھر', 'گھروں', 'm', 'house', 'houses', 'm'],
  ['کمرہ', 'کمرے', 'کمروں', 'm', 'room', 'rooms', 'aa'], ['دروازہ', 'دروازے', 'دروازوں', 'm', 'door', 'doors', 'aa'],
  ['قلم', 'قلم', 'قلموں', 'm', 'pen', 'pens', 'm'], ['کرسی', 'کرسیاں', 'کرسیوں', 'f', 'chair', 'chairs', 'ii'],
  ['مسجد', 'مسجدیں', 'مسجدوں', 'f', 'mosque', 'mosques', 'x'], ['گاڑی', 'گاڑیاں', 'گاڑیوں', 'f', 'car', 'cars', 'ii'],
  ['بیٹا', 'بیٹے', 'بیٹوں', 'm', 'son', 'sons', 'aa'], ['دعا', 'دعائیں', 'دعاؤں', 'f', 'dua', 'duas', 'fa'],
];
const PAT = {
  aa: 'It is masculine and ends in ا or ہ, so the ending turns into ے for many.',
  m: 'It is masculine and does not end in ا or ہ, so it stays the same for many.',
  ii: 'It is feminine and ends in ی, so it adds اں for many.',
  x: 'It is feminine and does not end in ی, so it adds یں for many.',
  fa: 'It is feminine and ends in ا, so it adds ئیں for many.',
};
const ADJ = [['اچھا', 'good'], ['بڑا', 'big'], ['چھوٹا', 'small'], ['نیا', 'new'], ['پرانا', 'old'], ['صاف', 'clean'], ['خوبصورت', 'beautiful']];
const OWNERS = [['احمد', 'Ahmad'], ['فاطمہ', 'Fatimah'], ['استاد', 'the teacher'], ['لڑکے', 'the boy'], ['بچی', 'the little girl']];
const MINE = [['میر', 'my'], ['ہمار', 'our'], ['تیر', 'your (very informal)'], ['تمہار', 'your'], ['آپ ک', 'your (respectful)'], ['اس ک', 'his or her'], ['ان ک', 'their']];
// Infinitive, stem, past (m one, m many, f one, f many), future (I, we/they/respectful, you, he), needs نے, English forms
const VERBS = [
  ['جانا', 'جا', ['گیا', 'گئے', 'گئی', 'گئیں'], ['جاؤں', 'جائیں', 'جاؤ', 'جائے'], 0, ['go', 'goes', 'going', 'went', 'gone']],
  ['آنا', 'آ', ['آیا', 'آئے', 'آئی', 'آئیں'], ['آؤں', 'آئیں', 'آؤ', 'آئے'], 0, ['come', 'comes', 'coming', 'came', 'come']],
  ['پڑھنا', 'پڑھ', ['پڑھا', 'پڑھے', 'پڑھی', 'پڑھیں'], ['پڑھوں', 'پڑھیں', 'پڑھو', 'پڑھے'], 1, ['read', 'reads', 'reading', 'read', 'read']],
  ['لکھنا', 'لکھ', ['لکھا', 'لکھے', 'لکھی', 'لکھیں'], ['لکھوں', 'لکھیں', 'لکھو', 'لکھے'], 1, ['write', 'writes', 'writing', 'wrote', 'written']],
  ['کھانا', 'کھا', ['کھایا', 'کھائے', 'کھائی', 'کھائیں'], ['کھاؤں', 'کھائیں', 'کھاؤ', 'کھائے'], 1, ['eat', 'eats', 'eating', 'ate', 'eaten']],
  ['کرنا', 'کر', ['کیا', 'کئے', 'کی', 'کیں'], ['کروں', 'کریں', 'کرو', 'کرے'], 1, ['do', 'does', 'doing', 'did', 'done']],
  ['دیکھنا', 'دیکھ', ['دیکھا', 'دیکھے', 'دیکھی', 'دیکھیں'], ['دیکھوں', 'دیکھیں', 'دیکھو', 'دیکھے'], 1, ['see', 'sees', 'seeing', 'saw', 'seen']],
  ['سننا', 'سن', ['سنا', 'سنے', 'سنی', 'سنیں'], ['سنوں', 'سنیں', 'سنو', 'سنے'], 1, ['listen', 'listens', 'listening', 'listened', 'listened']],
  ['بیٹھنا', 'بیٹھ', ['بیٹھا', 'بیٹھے', 'بیٹھی', 'بیٹھیں'], ['بیٹھوں', 'بیٹھیں', 'بیٹھو', 'بیٹھے'], 0, ['sit', 'sits', 'sitting', 'sat', 'sat']],
  ['سونا', 'سو', ['سویا', 'سوئے', 'سوئی', 'سوئیں'], ['سوؤں', 'سوئیں', 'سوؤ', 'سوئے'], 0, ['sleep', 'sleeps', 'sleeping', 'slept', 'slept']],
  ['سیکھنا', 'سیکھ', ['سیکھا', 'سیکھے', 'سیکھی', 'سیکھیں'], ['سیکھوں', 'سیکھیں', 'سیکھو', 'سیکھے'], 1, ['learn', 'learns', 'learning', 'learned', 'learned']],
];
// Pronoun, English (man, woman), many?, future slot, present helper, past helper (man, woman), with نے
const WHO = [
  ['میں', ['I', 'I'], 0, 0, 'ہوں', ['تھا', 'تھی'], 'میں نے', 1], ['ہم', ['we', 'we'], 1, 1, 'ہیں', ['تھے', 'تھیں'], 'ہم نے', 0],
  ['تم', ['you', 'you'], 1, 2, 'ہو', ['تھے', 'تھیں'], 'تم نے', 0], ['آپ', ['you (respectful)', 'you (respectful)'], 1, 1, 'ہیں', ['تھے', 'تھیں'], 'آپ نے', 0],
  ['وہ', ['he', 'she'], 0, 3, 'ہے', ['تھا', 'تھی'], 'اس نے', 3], ['وہ', ['they', 'they'], 1, 1, 'ہیں', ['تھے', 'تھیں'], 'انہوں نے', 0],
];
const TENSE = { hab: 'I do', uhab: 'I used to do', cont: 'I am doing', pcont: 'I was doing', fut: 'I will do', past: 'I did', perf: 'I have done', pperf: 'I had done' };
const U = (t, c = '') => `<span class="ur ${c}" lang="ur" dir="rtl">${t}</span>`, hl = (a, b) => `${a}<b class="hl">${b}</b>`;
const mark = (from, to) => { let i = 0; while (i < from.length && from[i] === to[i]) i++; return i === to.length ? to : hl(to.slice(0, i), to.slice(i)); };
const ends = (w, g, many) => /ا$/.test(w) ? (w === 'نیا' ? ['نیا', 'نئے', 'نئی'] : [w, w.slice(0, -1) + 'ے', w.slice(0, -1) + 'ی'])[g === 'f' ? 2 : many ? 1 : 0] : w;
const ka = (g, many) => g === 'f' ? 'ی' : many ? 'ے' : 'ا';
const inl = t => t.replace(/[\u0600-\u06FF]+(?: [\u0600-\u06FF]+)*/g, m => U(m));

function chips(title, list, cur, key, ur) {
  return `<div class="pick"><span>${title}</span><div class="ch">${list.map((t, i) => `<button data-k="${key}" data-i="${i}" aria-pressed="${i === cur}">${ur ? U(t) : t}</button>`).join('')}</div></div>`;
}
// Draws a tool and redraws it whenever a choice changes
function live(el, kit, start, view) {
  const st = { ...start };
  const draw = focus => {
    const v = view(st); el.innerHTML = `<div class="gt">${v.pick}<div class="out" aria-live="polite">${v.out}<div class="acts" style="justify-content:center;margin-top:10px"><button class="btn small" data-hear>${kit.ic('say')}Listen</button></div>${v.why ? `<p class="why">${inl(v.why)}</p>` : ''}</div></div>`;
    el.querySelector('[data-hear]').onclick = e => kit.say(v.hear); if (focus) el.querySelector(`[data-k="${focus[0]}"][data-i="${focus[1]}"]`)?.focus({ preventScroll: true });
  };
  el.onclick = e => { const b = e.target.closest('[data-k]'); if (b) { st[b.dataset.k] = +b.dataset.i; draw([b.dataset.k, b.dataset.i]); } }; draw();
}
const T = [
  { id: 'plural', title: 'One and many', about: 'Pick a word to see how it changes for more than one, and before words like “in”, “on” and “of”.',
    draw: (el, kit) => live(el, kit, { n: 0 }, s => {
      const [one, many, ob, g, e1, e2, p] = NOUNS[s.n], o1 = p === 'aa' ? many : one;
      return { pick: chips('Word', NOUNS.map(n => n[0]), s.n, 'n', 1), hear: `${one}۔ ${many}۔ ${o1} میں۔ ${ob} میں۔`,
        out: `<div class="four"><b></b><b>One ${e1}</b><b>Many ${e2}</b><b>On its own</b>${U(one)}${U(mark(one, many))}<b><span>Before ${U('میں')}</span></b>${U(mark(one, o1) + ' میں')}${U(mark(one, ob) + ' میں')}</div>`,
        why: `${PAT[p]} Before a word such as میں, پر or کا, the plural takes وں${p === 'aa' ? ', and even the singular changes to ے' : ''}.` };
    }) },
  { id: 'adjective', title: 'Matching a describing word', about: 'Choose a describing word and a noun. The describing word changes to agree with the noun.',
    draw: (el, kit) => live(el, kit, { a: 0, n: 2, c: 0 }, s => {
      const [w, e] = ADJ[s.a], [one, many, , g, e1, e2] = NOUNS[s.n], a = ends(w, g, s.c), noun = s.c ? many : one, vary = /ا$/.test(w);
      return { pick: chips('Describing word', ADJ.map(x => x[0]), s.a, 'a', 1) + chips('Noun', NOUNS.map(x => x[0]), s.n, 'n', 1) + chips('How many', ['One', 'Many'], s.c, 'c'), hear: `${a} ${noun}`,
        out: `${U(`${vary ? hl(a.slice(0, -1), a.slice(-1)) : a} ${noun}`, 'big')}<p class="mean">${s.c ? '' : /^[aeiou]/.test(e) ? 'an ' : 'a '}${e} ${s.c ? e2 : e1}</p>`,
        why: vary ? `${one} is ${g === 'f' ? 'feminine, so the describing word ends in ی for one and for many' : s.c ? 'masculine and there are many, so the describing word ends in ے' : 'masculine and there is one, so the describing word ends in ا'}.` : `${w} does not end in ا, so it never changes.` };
    }) },
  { id: 'possession', title: 'Choosing کا, کے or کی', about: 'Choose who owns something and what they own.',
    draw: (el, kit) => live(el, kit, { o: 0, n: 2, c: 0 }, s => {
      const [w, e] = OWNERS[s.o], [one, many, , g, e1, e2] = NOUNS[s.n], k = ka(g, s.c), noun = s.c ? many : one;
      return { pick: chips('Owner', OWNERS.map(x => x[0]), s.o, 'o', 1) + chips('Belonging', NOUNS.map(x => x[0]), s.n, 'n', 1) + chips('How many', ['One', 'Many'], s.c, 'c'), hear: `${w} ک${k} ${noun}`,
        out: `${U(`${w} <b class="hl">ک${k}</b> ${noun}`, 'big')}<p class="mean">${e}’s ${s.c ? e2 : e1}</p>`,
        why: `The little word agrees with the thing owned, not with the owner. ${one} is ${g === 'f' ? 'feminine, so it takes کی' : s.c ? 'masculine and there are many, so it takes کے' : 'masculine and there is one, so it takes کا'}.${w === 'لڑکے' ? ' The owner لڑکا becomes لڑکے because a preposition follows it.' : ''}` };
    }) },
  { id: 'pronoun', title: 'My, your, his, their', about: 'Choose the owner and the thing. The ending agrees with the thing.',
    draw: (el, kit) => live(el, kit, { o: 0, n: 2, c: 0 }, s => {
      const [w, e] = MINE[s.o], [one, many, , g, e1, e2] = NOUNS[s.n], k = ka(g, s.c), noun = s.c ? many : one;
      return { pick: chips('Whose', MINE.map(x => x[0] + 'ا'), s.o, 'o', 1) + chips('Belonging', NOUNS.map(x => x[0]), s.n, 'n', 1) + chips('How many', ['One', 'Many'], s.c, 'c'), hear: `${w}${k} ${noun}`,
        out: `${U(`${hl(w, k)} ${noun}`, 'big')}<p class="mean">${e} ${s.c ? e2 : e1}</p>`,
        why: `${one} is ${g === 'f' ? 'feminine, so the owner word ends in ی' : s.c ? 'masculine and there are many, so the owner word ends in ے' : 'masculine and there is one, so the owner word ends in ا'}. It does not matter whether the owner is a man or a woman.` };
    }) },
  { id: 'verb', title: 'Building a verb', about: 'Choose a verb, who does it and when.',
    draw: (el, kit, opt) => live(el, kit, { v: 0, w: 0, g: 0, t: Math.max(0, Object.keys(TENSE).indexOf(opt)) }, s => {
      const [inf, st, past, fut, ne, en] = VERBS[s.v], [pr, prEn, many, slot, now, was, nePr] = WHO[s.w], f = s.g, t = Object.keys(TENSE)[s.t], i = many ? 1 : 0;
      const end = f ? 'ی' : many ? 'ے' : 'ا', p = past[f ? 2 : i], pEnd = past[f ? (many ? 3 : 2) : i], they = prEn[f], third = s.w === 4, be = s.w === 0 ? 'am' : third ? 'is' : 'are', wasEn = s.w === 0 || third ? 'was' : 'were', useNe = ne && ['past', 'perf', 'pperf'].includes(t);
      const helper = was[f], subj = useNe ? nePr : pr; let bits, eng, why;
      if (t === 'hab') { bits = [[st, 'the verb'], ['ت' + end, 'habit'], [now, `goes with ${pr}`]]; eng = third ? en[1] : en[0]; why = `Take نا off ${inf}, add ت${end}, then ${now}.`; }
      if (t === 'uhab') { bits = [[st, 'the verb'], ['ت' + end, 'habit'], [helper, 'in the past']]; eng = 'used to ' + en[0]; why = `Take نا off ${inf}, add ت${end}, then ${helper}.`; }
      if (t === 'cont') { bits = [[st, 'the verb'], ['رہ' + end, 'going on'], [now, `goes with ${pr}`]]; eng = `${be} ${en[2]}`; why = `Take نا off ${inf}, then write رہ${end} and ${now}.`; }
      if (t === 'pcont') { bits = [[st, 'the verb'], ['رہ' + end, 'going on'], [helper, 'in the past']]; eng = `${wasEn} ${en[2]}`; why = `Take نا off ${inf}, then write رہ${end} and ${helper}.`; }
      if (t === 'fut') { const g = f ? 'گی' : many ? 'گے' : 'گا'; bits = [[fut[slot], `goes with ${pr}`], [g, 'will']]; eng = 'will ' + en[0]; why = `The ending before ${g} depends on the person, and ${g} depends on man or woman, one or many.`; }
      if (useNe) {
        bits = [[past[0], 'past']]; if (t === 'perf') bits.push(['ہے', 'has or have']); if (t === 'pperf') bits.push(['تھا', 'had']);
        eng = t === 'past' ? en[3] : `${t === 'pperf' ? 'had' : third ? 'has' : 'have'} ${en[4]}`; why = `This verb takes something (an object), so in the past the person is followed by نے and the verb agrees with the object, not with the person. With no object it stays ${past[0]}. With a feminine object such as کتاب it would be ${past[2]}.`;
      } else if (t === 'past') { bits = [[pEnd, 'past']]; eng = en[3]; why = `This verb has no object, so it agrees with the person and there is no نے.`; }
      else if (t === 'perf') { bits = [[p, 'past'], [now, 'has or have']]; eng = `${third ? 'has' : 'have'} ${en[4]}`; why = `Use the past form ${p}, then ${now}.`; }
      else if (t === 'pperf') { bits = [[p, 'past'], [helper, 'had']]; eng = `had ${en[4]}`; why = `Use the past form ${p}, then ${helper}.`; }
      const join = ['hab', 'uhab'].includes(t) ? [bits[0][0] + bits[1][0], bits[2][0]] : bits.map(b => b[0]), text = `${subj} ${join.join(' ')}`, shown = ['hab', 'uhab'].includes(t) ? `${hl(bits[0][0], bits[1][0])} <b class="hl">${bits[2][0]}</b>` : ['cont', 'pcont'].includes(t) ? `${bits[0][0]} <b class="hl">${bits[1][0]} ${bits[2][0]}</b>` : bits.map((b, j) => j ? `<b class="hl">${b[0]}</b>` : b[0]).join(' ');
      return { pick: chips('Verb', VERBS.map(x => x[0]), s.v, 'v', 1) + chips('Who', WHO.map((x, j) => `${U(x[0])} ${j === 4 ? 'he, she' : j === 3 ? 'you, respectful' : x[1][0]}`), s.w, 'w') + chips('Man or woman', ['Man', 'Woman'], s.g, 'g') + chips('When', Object.values(TENSE), s.t, 't'), hear: text,
        out: `${U(`${subj} ${shown}`, 'big')}<p class="mean">${they[0].toUpperCase() + they.slice(1)} ${eng}</p><div class="bits">${bits.map(b => `<div>${U(b[0])}<small style="display:block">${inl(b[1])}</small></div>`).join('')}</div>`, why };
    }) },
];
const get = key => { const [id, opt] = String(key).split(':'), t = T.find(x => x.id === id); return t && { ...t, key, draw: (el, kit) => t.draw(el, kit, opt) }; };
return { list: T, get };
})();
