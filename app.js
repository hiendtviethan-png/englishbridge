'use strict';
/* EnglishBridge – công cụ tiếng Anh giao tiếp 30/60 ngày (Lớp học & Gia đình) */
const L = window.LESSONS;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const app = $('#app');

/* ---------- state ---------- */
const KEY = 'englishbridge-v1';
const IN_ART = !!(window.claude && typeof window.claude.use === 'function'); // đang chạy trên claude.ai
const defaults = () => ({ settings: null, done: {}, checks: {}, scores: {}, spoken: {}, reveals: {}, lastNotified: '', rate: 0.9, showVi: true, blurEn: false, updatedAt: 0 });
let S;
try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { S = {}; }
S = Object.assign(defaults(), S);
const saveLocal = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
const save = () => { S.updatedAt = Date.now(); saveLocal(); pushDB(); };

/* đồng bộ tiến độ theo tài khoản (khi mở trên claude.ai) */
let DBDOC = null, dbBusy = false, dbDirty = false, dbT;
function pushDB() {
  if (!DBDOC) return;
  if (dbBusy) { dbDirty = true; return; }
  clearTimeout(dbT);
  dbT = setTimeout(async () => {
    dbBusy = true;
    try { await DBDOC.set({ json: JSON.stringify(S) }); } catch (e) { }
    dbBusy = false;
    if (dbDirty) { dbDirty = false; pushDB(); }
  }, 800);
}
function confirm2(btn, label) {
  if (btn.dataset.armed) { delete btn.dataset.armed; return true; }
  const old = btn.innerHTML; btn.dataset.armed = '1'; btn.innerHTML = label;
  setTimeout(() => { if (btn.dataset.armed) { delete btn.dataset.armed; btn.innerHTML = old; } }, 5000);
  return false;
}

/* ---------- dates ---------- */
const z = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
const parseISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const dayDiff = (a, b) => Math.round((parseISO(iso(a)) - parseISO(iso(b))) / 864e5);
const fmtDate = d => d.toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' });

const plan = () => S.settings.plan;
const lessonOf = day => plan() === 60 ? Math.ceil(day / 2) : day;
const modeOf = day => plan() === 60 ? (day % 2 ? 'learn' : 'review') : 'full';
const dateOf = day => addDays(parseISO(S.settings.start), day - 1);
const currentDay = () => dayDiff(new Date(), parseISO(S.settings.start)) + 1;
const MODE = { learn: 'Học mới', review: 'Ôn & thực hành', full: 'Học & thực hành' };
const STAGES = [
  { n: 'Giai đoạn 1 · Nền tảng giao tiếp', lv: 'A2', a: 1, b: 10 },
  { n: 'Giai đoạn 2 · Mở rộng tình huống', lv: 'A2+', a: 11, b: 20 },
  { n: 'Giai đoạn 3 · Tự tin diễn đạt', lv: 'B1', a: 21, b: 30 }];

/* ---------- icons ---------- */
const sv = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const I = {
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>',
  stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
  mic: sv('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  repeat: sv('<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>'),
  cal: sv('<rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/>'),
  bell: sv('<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>'),
  check: sv('<path d="M20 6L9 17l-5-5"/>'),
  dl: sv('<path d="M12 3v12m0 0l-5-5m5 5l5-5M4 21h16"/>'),
  left: sv('<path d="M15 18l-6-6 6-6"/>'),
  right: sv('<path d="M9 18l6-6-6-6"/>'),
  clock: sv('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  alert: sv('<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>'),
};

/* ---------- people ---------- */
function fill(t) {
  const dad = S.settings && S.settings.parent === 'dad';
  return t.replace(/\{P\}/g, dad ? 'Dad' : 'Mom').replace(/\{Pv\}/g, dad ? 'Bố' : 'Mẹ').replace(/\{pv\}/g, dad ? 'bố' : 'mẹ');
}
function spk(k) {
  const s = S.settings || { son: 'Con trai', daughter: 'Con gái' }, dad = s.parent === 'dad';
  return {
    T: { n: 'Thầy/Cô (bạn)', a: 'GV', c: 't', me: 1, pitch: 1, v: 0 },
    S: { n: 'Học sinh', a: 'HS', c: 's', pitch: 1.12, v: 1 },
    P: { n: (dad ? 'Bố' : 'Mẹ') + ' (bạn)', a: dad ? 'B' : 'M', c: 'p', me: 1, pitch: 1, v: 0 },
    B: { n: `${s.son} · con trai lớp 3`, a: s.son[0] || 'S', c: 'b', pitch: 1.45, v: 1 },
    G: { n: `${s.daughter} · con gái lớp 7`, a: s.daughter[0] || 'D', c: 'g', pitch: 1.25, v: 1 },
  }[k] || { n: '', a: '?', c: 't', pitch: 1, v: 0 };
}

/* ---------- text to speech ---------- */
let VO = [];
function loadVoices() {
  if (!('speechSynthesis' in window)) return;
  const rank = v => (/^en[-_]US/i.test(v.lang) ? 0 : /^en[-_]GB/i.test(v.lang) ? 1 : 2) - (/natural|online|google/i.test(v.name) ? 0.5 : 0);
  VO = speechSynthesis.getVoices().filter(v => /^en([-_]|$)/i.test(v.lang)).sort((a, b) => rank(a) - rank(b));
  if ($('#voiceA')) fillVoiceSelects();
}
if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
function pickVoice(v) {
  const name = S.settings && (v ? S.settings.voiceB : S.settings.voiceA);
  return VO.find(x => x.name === name) || VO[v] || VO[0] || null;
}
let token = 0;

/* ---------- giọng đọc thu sẵn (MP3) – chạy trên mọi trình duyệt điện thoại ---------- */
const NEURAL = { T: 'en-US-AvaNeural', S: 'en-US-AndrewNeural', B: 'en-US-AnaNeural', G: 'en-GB-MaisieNeural' };
const voiceId = k => k === 'P' ? (S.settings && S.settings.parent === 'dad' ? 'en-US-GuyNeural' : 'en-US-MichelleNeural') : NEURAL[k] || NEURAL.T;
const ENC = new TextEncoder();
function fnv(s) { let h = 0x811c9dc5; for (const b of ENC.encode(s)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); }
const cleanText = t => t.replace(/[“”"]/g, '').trim();
let AUDIO = null; // danh sách file có sẵn
fetch('audio/index.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(j => { if (Array.isArray(j)) AUDIO = new Set(j); }).catch(() => { });
const player = new Audio(); player.preload = 'auto';
let curFin = null, lastDur = 0;
function playFile(src) {
  return new Promise(res => {
    let done = false;
    const fin = () => { if (done) return; done = true; curFin = null; player.onended = player.onerror = null; res(); };
    curFin = fin; player.onended = fin; player.onerror = fin;
    player.onloadedmetadata = () => { lastDur = player.duration || 0; };
    player.src = src; player.defaultPlaybackRate = S.rate; player.playbackRate = S.rate;
    try { player.preservesPitch = true; } catch (e) { }
    const p = player.play();
    if (p && p.catch) p.catch(() => { toast('Chạm nút ▶ để nghe'); fin(); });
  });
}
function say(text, k) {
  const t = cleanText(text), h = fnv(voiceId(k || 'T') + '|' + t);
  if (AUDIO && AUDIO.has(h)) return playFile('audio/' + h + '.mp3');
  lastDur = 0;
  return sayTTS(t, k);
}
function sayTTS(text, k) {
  return new Promise(res => {
    if (!('speechSynthesis' in window)) { toast('Trình duyệt này không đọc được câu này.'); return res(); }
    const u = new SpeechSynthesisUtterance(text);
    const sp = spk(k || 'T'), vo = pickVoice(sp.v);
    if (vo) { u.voice = vo; u.lang = vo.lang; } else u.lang = 'en-US';
    u.rate = S.rate; u.pitch = sp.pitch;
    let done = false; const fin = () => { if (!done) { done = true; res(); } };
    u.onend = fin; u.onerror = fin;
    setTimeout(fin, 2500 + text.length * 160 / S.rate); // an toàn nếu sự kiện onend không đến
    speechSynthesis.speak(u);
  });
}
const wait = ms => new Promise(r => setTimeout(r, ms));
function stopAll() {
  token++;
  try { player.pause(); } catch (e) { }
  if (curFin) curFin();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  $$('.line.active,.line.yourturn').forEach(e => e.classList.remove('active', 'yourturn'));
  $$('[data-act=lesson]').forEach(b => b.classList.remove('rec'));
}
function mediaInfo(day) {
  if (!('mediaSession' in navigator) || !window.MediaMetadata || !day) return;
  const l = L[lessonOf(day) - 1];
  try { navigator.mediaSession.metadata = new MediaMetadata({ title: `Ngày ${day}: ${l.vi}`, artist: 'EnglishBridge', album: l.t }); } catch (e) { }
}
async function playAll(sec, shadow, day, tk) {
  if (tk === undefined) { stopAll(); tk = token; mediaInfo(day); }
  const lines = $$(`[data-sec="${sec}"] .line`);
  for (const el of lines) {
    if (tk !== token) return false;
    el.classList.add('active');
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    await say(el.dataset.en, el.dataset.spk);
    if (tk !== token) return false;
    el.classList.remove('active');
    if (shadow) {
      const est = el.dataset.en.split(/\s+/).length * 520;
      const ms = Math.max(2200, (lastDur ? lastDur * 1000 : est) / S.rate * 1.15 + 1200);
      el.style.setProperty('--d', ms + 'ms');
      el.classList.add('yourturn');
      await wait(ms);
      el.classList.remove('yourturn');
    } else await wait(350);
  }
  if (tk !== token) return false;
  markCheck(day, sec === 'school' ? 'ls' : 'lh');
  if (shadow) markCheck(day, 'sh');
  return true;
}
async function playSection(sec, shadow, day) {
  if (await playAll(sec, shadow, day)) toast(shadow ? '👏 Hoàn thành shadowing!' : '✅ Đã nghe xong đoạn hội thoại');
}
async function playLesson(day, btn) {
  if (btn.classList.contains('rec')) { stopAll(); return; }
  stopAll(); const tk = token; mediaInfo(day);
  btn.classList.add('rec');
  for (const sec of ['school', 'home']) {
    if (!(await playAll(sec, false, day, tk))) return;
    await wait(900);
  }
  for (const el of $$('.phrase')) {
    if (tk !== token) return;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    await say(el.dataset.en, 'T'); await wait(700);
  }
  if (tk !== token) return;
  btn.classList.remove('rec');
  toast('🎧 Đã nghe xong cả bài!');
}

/* ---------- speech recognition & scoring ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const INAPP = /Zalo|FBAN|FBAV|FB_IAB|Instagram|Line\//i.test(navigator.userAgent);
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const nw = n => n < 20 ? ONES[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '') : n < 1000 ? ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + nw(n % 100) : '') : String(n);
/* viết gọn ↔ viết đầy đủ: "I'm" và "I am" đều được tính đúng */
const CONTR = { "i'm": 'i am', "you're": 'you are', "we're": 'we are', "they're": 'they are', "he's": 'he is', "she's": 'she is', "it's": 'it is',
  "that's": 'that is', "what's": 'what is', "where's": 'where is', "who's": 'who is', "there's": 'there is', "here's": 'here is', "how's": 'how is',
  "let's": 'let us', "don't": 'do not', "doesn't": 'does not', "didn't": 'did not', "isn't": 'is not', "aren't": 'are not', "wasn't": 'was not',
  "weren't": 'were not', "can't": 'can not', "cannot": 'can not', "couldn't": 'could not', "won't": 'will not', "wouldn't": 'would not',
  "shouldn't": 'should not', "haven't": 'have not', "hasn't": 'has not', "i'll": 'i will', "you'll": 'you will', "we'll": 'we will',
  "they'll": 'they will', "he'll": 'he will', "she'll": 'she will', "it'll": 'it will', "i've": 'i have', "you've": 'you have', "we've": 'we have',
  "they've": 'they have', "i'd": 'i would', "you'd": 'you would', "we'd": 'we would', "she'd": 'she would', "he'd": 'he would',
  'gonna': 'going to', 'wanna': 'want to', 'okay': 'ok', 'mister': 'mr', 'missus': 'mrs' };
/* từ đồng âm & chính tả Anh–Mỹ: máy nhận giọng hay viết khác nhưng phát âm vẫn đúng */
const SAME = [['to', 'too', 'two'], ['for', 'four'], ['there', 'their'], ['right', 'write'], ['see', 'sea'], ['hi', 'high'], ['know', 'no'],
  ['mum', 'mom', 'mam'], ['colour', 'color'], ['favourite', 'favorite'], ['grey', 'gray'], ['centre', 'center'], ['theatre', 'theater'],
  ['practise', 'practice'], ['programme', 'program'], ['neighbour', 'neighbor'], ['metre', 'meter'], ['kilometre', 'kilometer'],
  ['one', 'won'], ['eight', 'ate'], ['hear', 'here'], ['buy', 'by', 'bye'], ['wear', 'where'], ['week', 'weak'], ['meet', 'meat'],
  ['son', 'sun'], ['mummy', 'mommy'], ['tv', 'tvs'], ['cell', 'sell'], ['flour', 'flower']];
const SAMEMAP = {}; SAME.forEach(g => g.forEach(w => SAMEMAP[w] = g[0]));
const norm = s => s.toLowerCase().replace(/[’‘`]/g, "'").replace(/[-–—]/g, ' ').replace(/(\d+):(\d+)/g, '$1 $2').replace(/(\d),(\d)/g, '$1$2')
  .replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean)
  .flatMap(w => CONTR[w] ? CONTR[w].split(' ') : /^\d+$/.test(w) && +w < 1000 ? nw(+w).split(' ') : [w.replace(/'s$/, '').replace(/'/g, '')])
  .filter(Boolean).map(w => SAMEMAP[w] || w);
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
/* so khớp mềm: giống hệt, khác số nhiều/-ed, hoặc sai 1–2 chữ cái ở từ dài (máy nghe nhầm chính tả) */
function wordEq(a, b) {
  if (a === b) return 2;
  const st = w => w.replace(/(es|s|ed|d)$/, '');
  if (a.length > 3 && b.length > 3 && st(a) === st(b)) return 1;
  const d = lev(a, b);
  if (a.length >= 4 && d === 1) return 1;
  if (a.length >= 8 && d === 2) return 1;
  return 0;
}
function compare(target, said) {
  const words = target.split(/\s+/).filter(Boolean);
  const flat = []; words.forEach((w, i) => norm(w).forEach(t => flat.push({ t, i })));
  // từ ghép bị máy tách/gộp: "play ground" ↔ "playground"
  const tset = new Set(flat.map(f => f.t)), pairs = new Set(flat.slice(1).map((f, k) => flat[k].t + f.t));
  const b = [];
  norm(said).forEach(w => {
    const last = b[b.length - 1];
    if (last !== undefined && !tset.has(w) && tset.has(last + w)) b[b.length - 1] = last + w;
    else if (last !== undefined && !tset.has(last) && tset.has(last + w)) b[b.length - 1] = last + w;
    else if (pairs.has(w)) { const k = flat.findIndex((f, i) => i && flat[i - 1].t + f.t === w); b.push(flat[k - 1].t, flat[k].t); }
    else b.push(w);
  });
  const n = flat.length, m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    dp[i][j] = wordEq(flat[i].t, b[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const hit = new Array(n).fill(0);
  for (let i = 0, j = 0; i < n && j < m;) {
    const q = wordEq(flat[i].t, b[j]);
    if (q && dp[i][j] === dp[i + 1][j + 1] + 1) { hit[i] = q; i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++;
  }
  // từng từ của câu mẫu: 2 = đúng, 1 = gần đúng, 0 = thiếu/sai
  const wordOk = words.map((_, wi) => { const q = flat.map((f, k) => f.i === wi ? hit[k] : null).filter(x => x !== null); return q.length ? Math.min(...q) : 2; });
  const pts = hit.reduce((a, q) => a + (q === 2 ? 1 : q === 1 ? 0.85 : 0), 0);
  const extra = Math.max(0, m - n - 2) * 0.03; // nói thừa nhiều từ thì trừ nhẹ
  const score = n ? Math.max(0, Math.round((pts / n - extra) * 100)) : 0;
  return { score, words, wordOk };
}
let activeRec = null, CUR_DAY = 0;
/* nhận giọng qua quyền "dictation" của claude.ai */
let DICT = null, DL = null, dictCtx = null;
function finishDict() {
  const c = dictCtx; if (!c) return; dictCtx = null;
  clearTimeout(c.t); c.btn.classList.remove('rec'); c.done(c.text.trim());
}
function setupDict(d) {
  d.onPartial(({ text }) => { if (dictCtx) dictCtx.res.innerHTML = `<span class="listening">🎙 ${esc((dictCtx.text + ' ' + text).trim())}</span>`; });
  d.onFinal(({ text }) => { if (dictCtx) dictCtx.text += ' ' + text; });
  d.onState(({ state }) => { if (state === 'idle') finishDict(); });
}
function stopDict() { DICT.stop().catch(() => { }).finally(() => setTimeout(finishDict, 300)); }
function dictRun(btn, res, ms, hint, done) {
  if (dictCtx) { stopDict(); return; }
  dictCtx = { btn, res, text: '', done };
  DICT.start().catch(err => {
    const code = err && (err.code || err.reason || err.message || String(err));
    dictCtx = null; btn.classList.remove('rec');
    res.innerHTML = `<span class="err">${/not_granted/.test(code) ? 'Bạn chưa cho phép dùng micro cho trang này.' : 'Chưa bật được micro – bấm lại để thử.'}</span>`;
  });
  btn.classList.add('rec');
  res.innerHTML = `<span class="listening">🎙 ${hint}</span>`;
  dictCtx.t = setTimeout(() => { if (dictCtx) stopDict(); }, ms);
}
function noMic(res) { res.innerHTML = '<span class="err">Micro chưa dùng được ở đây. Hãy mở trang bằng Chrome/Edge trên máy tính hoặc trong ứng dụng Claude trên máy tính.</span>'; }
function listen(host, btn) {
  stopAll();
  if (IN_ART) {
    const res = host.querySelector('.res');
    if (!DICT) return noMic(res);
    return dictRun(btn, res, 4000 + host.dataset.en.split(/\s+/).length * 700, 'Đang nghe… đọc to câu, xong bấm micro lần nữa để chấm', said => {
      if (!said) { res.innerHTML = '<span class="err">Chưa nghe thấy giọng nói – bấm micro và thử lại nhé.</span>'; return; }
      showScore(host, { ...compare(host.dataset.en, said), said });
    });
  }
  const res = host.querySelector('.res');
  if (!SR) {
    if (INAPP) res.innerHTML = '<span class="err">Trình duyệt trong Zalo/Facebook không chấm được phát âm. Bấm ⋮ → “Mở bằng trình duyệt” (Chrome/Safari) để được chấm điểm. Tạm thời bạn có thể ghi âm và nghe lại:</span>';
    return recordInto(btn, res);
  }
  // đang nghe mà bấm lại → dừng và chấm ngay phần đã nói (không bỏ kết quả)
  if (activeRec) { activeRec.stop(); return; }
  const target = host.dataset.en, nWords = target.split(/\s+/).length;
  let tries = 0, got = false;
  const run = () => {
    const r = new SR(); activeRec = r;
    r.lang = 'en-US'; r.interimResults = true; r.maxAlternatives = 5; r.continuous = false;
    const alts = new Map(); let interim = '', finals = '';
    const live = t => { res.innerHTML = `<span class="listening">🎙 ${t ? '“' + esc(t) + '”' : 'Đang nghe… hãy đọc to câu tiếng Anh'}</span><div class="muted" style="font-size:12.5px;margin-top:2px">Đọc xong máy tự chấm · bấm micro lần nữa để dừng</div>`; };
    live('');
    r.onresult = ev => {
      interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const rs = ev.results[i];
        if (rs.isFinal) { finals += ' ' + rs[0].transcript; for (const a of rs) alts.set(a.transcript, a.confidence || 0); }
        else interim += rs[0].transcript;
      }
      live((finals + ' ' + interim).trim());
      clearTimeout(r._t); r._t = setTimeout(() => { try { r.stop(); } catch (e) { } }, 1600); // im lặng 1,6 giây → chấm
    };
    r.onerror = ev => {
      if (ev.error === 'aborted') return;
      if (ev.error === 'no-speech' && tries < 1) { r._retry = true; return; }
      r._err = ev.error;
    };
    r.onend = () => {
      clearTimeout(r._t); clearTimeout(r._max);
      if (r._retry && !alts.size && !interim) { tries++; return run(); } // máy chưa kịp nghe: tự thử lại 1 lần
      activeRec = null; btn.classList.remove('rec');
      const cands = [...alts.keys()]; if (finals.trim()) cands.push(finals.trim()); if (interim.trim()) cands.push((finals + ' ' + interim).trim());
      if (cands.length) {
        got = true;
        let best = null;
        for (const said of cands) { const c = compare(target, said); if (!best || c.score > best.score) best = { ...c, said }; }
        return showScore(host, best);
      }
      const e = r._err || 'no-speech';
      res.innerHTML = `<span class="err">${e === 'not-allowed' || e === 'service-not-allowed' ? 'Chưa cho phép dùng micro. Bấm biểu tượng ổ khóa 🔒 cạnh địa chỉ trang → Quyền → Micro → Cho phép, rồi thử lại.' + (/iPhone|iPad/.test(navigator.userAgent) ? ' Trên iPhone: vào Cài đặt → Safari → Micro → Cho phép, và bật Đọc chính tả (Cài đặt → Cài đặt chung → Bàn phím).' : '') : e === 'audio-capture' ? 'Không tìm thấy micro. Kiểm tra tai nghe/micro rồi thử lại.' : e === 'network' ? 'Nhận giọng nói cần kết nối Internet – kiểm tra mạng rồi thử lại.' : 'Chưa nghe rõ giọng nói. Đưa điện thoại gần miệng hơn, đọc to và rõ, rồi bấm micro thử lại nhé.'}</span>`;
    };
    r._max = setTimeout(() => { try { r.stop(); } catch (e) { } }, 6000 + nWords * 700);
    try { r.start(); btn.classList.add('rec'); }
    catch (e) { activeRec = null; btn.classList.remove('rec'); res.innerHTML = '<span class="err">Chưa bật được micro – bấm lại để thử.</span>'; }
  };
  run();
}
function showScore(host, r) {
  const cls = r.score >= 85 ? 'good' : r.score >= 60 ? 'mid' : 'low';
  const msg = r.score >= 85 ? 'Tuyệt vời! 🎉' : r.score >= 60 ? 'Khá tốt – chạm vào từ màu đỏ để nghe lại.' : 'Nghe lại mẫu, chạm từ màu đỏ để luyện, rồi thử lần nữa nhé.';
  const st = q => q === 2 || q === true ? 'ok' : q === 1 ? 'near' : 'miss';
  host.querySelector('.res').innerHTML =
    `<div><span class="score ${cls}">${r.score}%</span>${msg}</div>
     <div style="margin-top:6px">${r.words.map((w, i) => st(r.wordOk[i]) === 'ok' ? `<span class="w ok">${esc(w)}</span>` : `<button class="w ${st(r.wordOk[i])}" data-act="sayw" data-w="${esc(w.replace(/[^A-Za-z0-9'’ -]/g, ''))}" title="Nghe từ này">${esc(w)}</button>`).join('')}</div>
     <div class="muted" style="margin-top:4px">Máy nghe được: “${esc(r.said)}”</div>`;
  const key = host.dataset.key;
  if (key) {
    S.scores[key] = Math.max(S.scores[key] || 0, r.score);
    const who = host.querySelector('.who'); if (who) { let b = who.querySelector('.best'); if (!b) { b = document.createElement('span'); b.className = 'best'; who.appendChild(b); } b.textContent = 'Tốt nhất ' + S.scores[key] + '%'; }
  }
  if (CUR_DAY) { S.spoken[CUR_DAY] = (S.spoken[CUR_DAY] || 0) + 1; if (S.spoken[CUR_DAY] >= 5) markCheck(CUR_DAY, 'sp'); }
  save();
}
let mrec = null;
async function recordInto(btn, out, onDone) {
  if (mrec && mrec.state === 'recording') { mrec.stop(); return; }
  if (!navigator.mediaDevices || !window.MediaRecorder) { toast('Trình duyệt không hỗ trợ ghi âm. Hãy dùng Chrome hoặc Edge.'); return; }
  try {
    const st = await navigator.mediaDevices.getUserMedia({ audio: true });
    const chunks = []; mrec = new MediaRecorder(st);
    const old = btn.innerHTML;
    mrec.ondataavailable = e => chunks.push(e.data);
    mrec.onstop = () => {
      st.getTracks().forEach(t => t.stop());
      const url = URL.createObjectURL(new Blob(chunks, { type: mrec.mimeType }));
      out.innerHTML = `<div class="muted" style="font-size:13px">Nghe lại giọng của bạn và so sánh với mẫu:</div><audio controls src="${url}"></audio>`;
      btn.classList.remove('rec'); btn.innerHTML = old; mrec = null;
      if (onDone) onDone();
    };
    mrec.start(); btn.classList.add('rec');
    if (btn.classList.contains('btn')) btn.innerHTML = I.stop + ' Dừng ghi âm';
    out.innerHTML = '<span class="listening">🔴 Đang ghi âm… bấm lại để dừng</span>';
  } catch (e) { toast('Không truy cập được micro. Hãy cho phép micro trên trình duyệt.'); }
}

/* ---------- progress ---------- */
function markCheck(day, k) {
  if (!day) return;
  S.checks[day] = S.checks[day] || {};
  if (S.checks[day][k]) return;
  S.checks[day][k] = true; save();
  const el = $(`[data-ck="${k}"]`); if (el) el.checked = true;
}
function streak() {
  const ds = new Set(Object.values(S.done)); let d = new Date(), n = 0;
  if (!ds.has(iso(d))) d = addDays(d, -1);
  while (ds.has(iso(d))) { n++; d = addDays(d, -1); }
  return n;
}
function missedDays() {
  const cd = Math.min(currentDay() - 1, plan()); const out = [];
  for (let d = 1; d <= cd; d++) if (!S.done[d]) out.push(d);
  return out;
}
function statusOf(d) {
  if (S.done[d]) return 'done';
  const cd = currentDay();
  if (d === cd) return 'today';
  if (d < cd) return 'missed';
  return 'future';
}
const CHECKS = {
  full: [['ls', 'Nghe hội thoại ở lớp học'], ['lh', 'Nghe hội thoại ở nhà với con'], ['sp', 'Nói lại ít nhất 5 câu bằng micro'], ['cls', 'Dùng 1 mẫu câu với học sinh trên lớp'], ['kid', 'Nói tiếng Anh với con ít nhất 1 lần']],
  learn: [['ls', 'Nghe hội thoại ở lớp học'], ['lh', 'Nghe hội thoại ở nhà với con'], ['sp', 'Nói lại ít nhất 5 câu bằng micro'], ['cls', 'Đọc to 4 mẫu câu chìa khóa']],
  review: [['fc', 'Ôn thẻ: nhìn tiếng Việt → nói tiếng Anh'], ['sh', 'Shadowing 1 đoạn hội thoại (ẩn bản dịch)'], ['ch', 'Ghi âm thử thách nói'], ['cls', 'Dùng mẫu câu với học sinh trên lớp'], ['kid', 'Nói chuyện với con bằng mẫu câu hôm nay']],
};

/* ---------- UI helpers ---------- */
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3200); }
function confetti() {
  const cs = ['#2563eb', '#0ea5e9', '#14b8a6', '#10b981', '#a3e635', '#38bdf8'];
  for (let i = 0; i < 70; i++) {
    const e = document.createElement('i'); e.className = 'cf';
    e.style.left = Math.random() * 100 + 'vw'; e.style.background = cs[i % cs.length];
    e.style.animationDuration = 1.6 + Math.random() * 1.6 + 's'; e.style.animationDelay = Math.random() * .4 + 's';
    document.body.appendChild(e); setTimeout(() => e.remove(), 3800);
  }
}
function chime() {
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    [659, 880, 1047].forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, ac.currentTime + i * .18); g.gain.exponentialRampToValueAtTime(0.25, ac.currentTime + i * .18 + .02);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + i * .18 + .5);
      o.connect(g).connect(ac.destination); o.start(ac.currentTime + i * .18); o.stop(ac.currentTime + i * .18 + .55);
    });
  } catch (e) { }
}
function ring(pct) {
  const r = 62, c = 2 * Math.PI * r;
  return `<div class="ring"><svg viewBox="0 0 150 150"><defs><linearGradient id="rg" x1="0" x2="1"><stop offset="0" stop-color="#bbf7d0"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>
  <circle cx="75" cy="75" r="${r}" stroke="rgba(255,255,255,.22)" stroke-width="12" fill="none"/>
  <circle cx="75" cy="75" r="${r}" stroke="url(#rg)" stroke-width="12" fill="none" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct / 100)}"/></svg>
  <div class="rt"><div><b>${pct}%</b><small>hoàn thành</small></div></div></div>`;
}
function timeLeft() {
  const [h, m] = S.settings.time.split(':').map(Number);
  const t = new Date(); t.setHours(h, m, 0, 0);
  return Math.round((t - new Date()) / 60000);
}

/* ---------- views ---------- */
function setNav(h) { $$('nav a').forEach(a => a.classList.toggle('on', h.startsWith('#' + a.dataset.nav) || (a.dataset.nav === 'path' && h.startsWith('#day')))); }

function route() {
  stopAll();
  document.body.classList.remove('hide-vi', 'blur-en');
  CUR_DAY = 0;
  const h = location.hash || '#today';
  if (h.startsWith('#kids') && window.renderKids) { setNav(h); renderKids(h); window.scrollTo(0, 0); return; }
  if (!S.settings) { setNav(''); return renderSetup(); }
  setNav(h);
  const m = h.match(/^#day-(\d+)/);
  if (m) renderDay(+m[1]);
  else if (h.startsWith('#path')) renderPath();
  else if (h.startsWith('#lich')) renderSettings();
  else renderToday();
  window.scrollTo(0, 0);
}

function renderToday() {
  const P = plan(), cd = currentDay(), d = Math.min(Math.max(cd, 1), P);
  const les = L[lessonOf(d) - 1], mode = modeOf(d);
  const doneN = Object.keys(S.done).filter(k => +k <= P).length;
  const pct = Math.round(doneN / P * 100);
  const missed = missedDays();
  const spoken = Object.values(S.spoken).reduce((a, b) => a + b, 0);
  const sc = Object.values(S.scores); const avg = sc.length ? Math.round(sc.reduce((a, b) => a + b, 0) / sc.length) : 0;
  let banners = '';
  if (cd < 1) banners += bannerHTML('', I.cal, `Khóa học bắt đầu ${fmtDate(dateOf(1))}`, 'Bạn có thể xem trước bài Ngày 1 ngay bây giờ.');
  else if (cd > P) banners += bannerHTML('', I.check, `🎉 Khóa giao tiếp ${P} ngày đã kết thúc`, `Bạn đã hoàn thành ${doneN}/${P} ngày. Hãy ôn lại các bài yêu thích hoặc bắt đầu lộ trình mới trong Cài đặt.`);
  else if (!S.done[d]) {
    const left = timeLeft();
    banners += left <= 0
      ? bannerHTML('now', I.bell, '⏰ Đến giờ học rồi!', `Bài hôm nay: ${esc(les.vi)} · ${S.settings.duration} phút.`, `<a class="btn green sm" href="#day-${d}">Học ngay</a>`)
      : bannerHTML('', I.clock, `Hôm nay bạn có hẹn học lúc ${S.settings.time}`, `Còn ${left >= 60 ? Math.floor(left / 60) + ' giờ ' : ''}${left % 60} phút nữa. Giữ đúng giờ để xây thói quen!`);
  }
  if (missed.length && cd <= P) banners += bannerHTML('warn', I.alert, `Bạn còn ${missed.length} ngày chưa hoàn thành`, `Học bù để giữ nhịp: Ngày ${missed.slice(0, 5).join(', ')}${missed.length > 5 ? '…' : ''}`, `<a class="btn soft sm" href="#day-${missed[0]}">Học bù Ngày ${missed[0]}</a>`);

  const next = []; for (let i = 0; i < 7 && d + i <= P; i++) next.push(d + i);
  const notif = IN_ART ? 'Công cụ đổ chuông khi trang đang mở; để được nhắc trên điện thoại, hãy tải lịch .ics' : !('Notification' in window) ? 'Trình duyệt không hỗ trợ thông báo' : Notification.permission === 'granted' && S.settings.notify ? '✅ Đã bật thông báo trên máy tính' : 'Chưa bật thông báo trên máy tính';

  app.innerHTML = `
  <section class="hero">
    <div>
      <div class="chips"><span class="chip">Ngày ${d}/${P}</span><span class="chip">${MODE[mode]}</span><span class="chip">Trình độ ${les.lv}</span></div>
      <h1>${les.emoji} ${esc(les.vi)}</h1>
      <p class="sub">${esc(les.t)}</p>
      <p class="meta">${fmtDate(dateOf(d))} · ${S.settings.time} · ${S.settings.duration} phút</p>
      <div class="row">
        <a class="btn white" href="#day-${d}">${I.play} ${S.done[d] ? 'Ôn lại bài hôm nay' : 'Bắt đầu học'}</a>
        <button class="btn ghost" data-act="ics">${I.cal} Tải lịch nhắc (.ics)</button>
      </div>
    </div>
    ${ring(pct)}
  </section>
  ${banners}
  <section class="stats">
    <div class="stat"><div class="si">🔥</div><div><b>${streak()}</b><small>ngày liên tiếp</small></div></div>
    <div class="stat"><div class="si">✅</div><div><b>${doneN}/${P}</b><small>ngày hoàn thành</small></div></div>
    <div class="stat"><div class="si">🎙</div><div><b>${spoken}</b><small>lần nói lại</small></div></div>
    <div class="stat"><div class="si">⭐</div><div><b>${avg ? avg + '%' : '—'}</b><small>điểm phát âm TB</small></div></div>
  </section>
  <div class="grid2">
    <section class="card">
      <h3>📅 Các ngày tới</h3>
      <div class="upnext">${next.map(n => { const l = L[lessonOf(n) - 1]; const st = statusOf(n);
        return `<a class="un" href="#day-${n}"><span class="ue">${l.emoji}</span><span class="ut"><b>Ngày ${n} · ${esc(l.vi)}</b><small>${fmtDate(dateOf(n))} · ${MODE[modeOf(n)]}</small></span>${st === 'done' ? '<span class="chip g">✓</span>' : st === 'today' ? '<span class="chip l">Hôm nay</span>' : ''}</a>`; }).join('')}</div>
    </section>
    <section class="stack">
      <div class="card">
        <h3>🧭 Học ${S.settings.duration} phút mỗi ngày</h3>
        <div class="steps">
          <div class="step"><div><b>Nghe mẫu</b><span>Nghe 2 đoạn hội thoại (lớp học & ở nhà), đọc bản dịch.</span></div></div>
          <div class="step"><div><b>Nói lại & shadowing</b><span>Bấm micro để nói lại từng câu, xem điểm phát âm.</span></div></div>
          <div class="step"><div><b>Dùng trên lớp</b><span>Đưa 1 mẫu câu vào tiết dạy với học sinh cấp 3.</span></div></div>
          <div class="step"><div><b>Nói chuyện với con</b><span>Làm thử thách nói cùng con trai lớp 3 và con gái lớp 7.</span></div></div>
        </div>
      </div>
      <div class="card">
        <h3>${I.bell} Nhắc lịch</h3>
        <p class="muted" style="margin:0 0 12px">${notif}. Giờ học: <b>${S.settings.time}</b>.</p>
        <div class="row">${IN_ART ? `<button class="btn primary sm" data-act="ics">${I.cal} Tải lịch .ics</button>` : `<button class="btn primary sm" data-act="notify">${I.bell} Bật nhắc trên máy</button>`}<a class="btn soft sm" href="#lich">Đổi giờ học</a></div>
      </div>
    </section>
  </div>
  ${window.kidsSummaryHTML ? kidsSummaryHTML() : ''}`;
}
function bannerHTML(cls, icon, title, text, action = '') {
  return `<div class="banner ${cls}"><div class="bi">${icon}</div><div class="bt"><b>${title}</b><span class="muted">${text}</span></div>${action}</div>`;
}

function renderPath() {
  const P = plan();
  let html = `<div class="sec-h"><h2 style="font-size:24px">💬 Giao tiếp ${P} ngày</h2>
    <div class="legend"><span><i style="background:#86efac"></i>Hoàn thành</span><span><i style="background:#2563eb"></i>Hôm nay</span><span><i style="background:#fdba74"></i>Cần học bù</span><span><i style="background:#dbe7f5"></i>Sắp tới</span></div></div>
    <p class="muted" style="margin-top:0">${P === 60 ? 'Lộ trình 60 ngày: mỗi bài học chia 2 ngày – ngày lẻ <b>Học mới</b>, ngày chẵn <b>Ôn & thực hành</b> (ẩn bản dịch, ôn thẻ, ghi âm thử thách).' : 'Lộ trình 30 ngày: mỗi ngày một bài trọn vẹn – nghe, nói lại, ôn thẻ và thử thách nói.'} Trình độ tăng dần A2 → B1.</p>`;
  for (const st of STAGES) {
    const days = []; for (let d = 1; d <= P; d++) { const n = lessonOf(d); if (n >= st.a && n <= st.b) days.push(d); }
    html += `<div class="stage"><h2>${st.n}</h2><span class="chip l">${st.lv}</span></div><div class="days">${days.map(d => {
      const l = L[lessonOf(d) - 1];
      return `<a class="dcard ${statusOf(d)}" href="#day-${d}"><span class="dn">Ngày ${d}</span><span class="de">${l.emoji}</span><b>${esc(l.vi)}</b><small>${fmtDate(dateOf(d))} · ${MODE[modeOf(d)]}</small></a>`;
    }).join('')}</div>`;
  }
  app.innerHTML = html;
}

function lineHTML(n, sec, i, row) {
  const [k, en0, vi0] = row, sp = spk(k), en = fill(en0), vi = fill(vi0), key = `${n}-${sec}-${i}`, sc = S.scores[key];
  return `<div class="line c-${sp.c} ${sp.me ? 'me' : ''}" data-en="${esc(en)}" data-spk="${k}" data-key="${key}">
    <div class="av">${esc(sp.a)}</div>
    <div class="bubble"><div class="who">${esc(sp.n)}${sc != null ? `<span class="best">Tốt nhất ${sc}%</span>` : ''}</div>
      <div class="en">${esc(en)}</div><div class="vi">${esc(vi)}</div><div class="shadowbar"></div><div class="res"></div></div>
    <div class="acts"><button class="ic" data-act="say" title="Nghe câu này">${I.play}</button><button class="ic mic" data-act="listen" title="Nói lại câu này">${I.mic}</button></div>
  </div>`;
}
function dialogHTML(n, sec, title, tag, rows, day) {
  return `<section class="sec"><div class="sec-h"><h2>${title} <span class="tag">${tag}</span></h2>
    <div class="row"><button class="btn primary sm" data-act="playall" data-sec="${sec}" data-day="${day}">${I.play} Nghe cả đoạn</button>
    <button class="btn green sm" data-act="shadow" data-sec="${sec}" data-day="${day}">${I.repeat} Shadowing</button>
    <button class="btn soft sm" data-act="stop">${I.stop} Dừng</button></div></div>
    <div class="dialog" data-sec="${sec}">${rows.map((r, i) => lineHTML(n, sec, i, r)).join('')}</div></section>`;
}
function flashHTML(n, les) {
  const prev = n > 1 ? L[n - 2].phrases.slice(0, 2).map(p => [...p, n - 1]) : [];
  const items = les.phrases.map(p => [...p, n]).concat(prev);
  return `<section class="sec"><div class="sec-h"><h2>🧠 Ôn thẻ: nhìn tiếng Việt → nói tiếng Anh <span class="tag">gồm 2 câu của bài trước</span></h2></div>
  <div class="flashes">${items.map(([en, vi, ln], i) => `<div class="flash" data-en="${esc(fill(en))}" data-spk="T" data-key="${ln}-fc-${i}">
    <div class="fv">${esc(fill(vi))}</div><div class="fe">${esc(fill(en))}</div>
    <div class="fa"><button class="btn soft sm" data-act="reveal">Hiện đáp án</button><button class="ic" data-act="say" title="Nghe">${I.play}</button><button class="ic mic" data-act="listen" title="Nói">${I.mic}</button></div>
    <div class="res"></div></div>`).join('')}</div></section>`;
}

function renderDay(d) {
  const P = plan();
  if (!(d >= 1 && d <= P)) { location.hash = '#path'; return; }
  CUR_DAY = d;
  const n = lessonOf(d), les = L[n - 1], mode = modeOf(d), ck = S.checks[d] || {};
  const showVi = mode === 'review' ? false : S.showVi;
  document.body.classList.toggle('hide-vi', !showVi);
  document.body.classList.toggle('blur-en', !!S.blurEn);
  const phrases = `<section class="sec"><div class="sec-h"><h2>🔑 Mẫu câu chìa khóa</h2></div><div class="phrases">${les.phrases.map(([en, vi], i) =>
    `<div class="phrase" data-en="${esc(fill(en))}" data-spk="T" data-key="${n}-ph-${i}"><div class="pt"><div class="en">${esc(fill(en))}</div><div class="vi">${esc(fill(vi))}</div><div class="res"></div></div>
     <div class="acts"><button class="ic" data-act="say" title="Nghe">${I.play}</button><button class="ic mic" data-act="listen" title="Nói lại">${I.mic}</button></div></div>`).join('')}</div></section>`;
  const challenge = `<section class="sec"><div class="challenge"><div class="cbig">🎯</div><div>
    <b style="font-size:13px;letter-spacing:.06em;text-transform:uppercase;opacity:.85">Thử thách nói hôm nay</b>
    <p>${esc(les.task)}</p>
    <div class="row"><button class="btn white sm" data-act="record">${I.mic} Ghi âm câu trả lời</button><span style="font-size:13px;opacity:.85">Ghi âm rồi nghe lại để tự đánh giá</span></div>
    <div id="recOut"></div></div></div></section>`;
  const school = dialogHTML(n, 'school', '🏫 Ở lớp học', 'Thầy/Cô & học sinh cấp 3', les.school, d);
  const home = dialogHTML(n, 'home', '🏠 Ở nhà', `Nói chuyện với ${esc(S.settings.son)} & ${esc(S.settings.daughter)}`, les.home, d);
  const body = mode === 'review'
    ? flashHTML(n, les) + school + home + challenge
    : mode === 'learn' ? school + home + phrases
      : school + home + phrases + flashHTML(n, les) + challenge;
  const list = CHECKS[mode];

  app.innerHTML = `
  <div class="lhead"><a class="btn soft sm" href="#path">${I.left} Giao tiếp</a>
    <div class="nav2">${d > 1 ? `<a class="ic" href="#day-${d - 1}" title="Ngày trước">${I.left}</a>` : ''}${d < P ? `<a class="ic" href="#day-${d + 1}" title="Ngày sau">${I.right}</a>` : ''}</div></div>
  <section class="hero">
    <div>
      <div class="chips"><span class="chip">Ngày ${d}/${P}</span><span class="chip">${MODE[mode]}</span><span class="chip">Bài ${n} · ${les.lv}</span>${S.done[d] ? '<span class="chip">✓ Đã hoàn thành</span>' : ''}</div>
      <h1>${les.emoji} ${esc(les.vi)}</h1><p class="sub">${esc(les.t)}</p>
      <p class="meta">${fmtDate(dateOf(d))} · ${mode === 'review' ? 'Hôm nay ôn lại: bản dịch được ẩn – hãy tự nghe hiểu trước.' : 'Nghe mẫu → đọc dịch → bấm 🎤 để nói lại từng câu.'}</p>
      <div class="row"><button class="btn white" data-act="lesson" data-day="${d}">🎧 Nghe cả bài</button><span style="font-size:13px;opacity:.85">Phát liên tục cả hai đoạn hội thoại${mode === 'review' ? '' : ' và mẫu câu'} · bấm lại để dừng</span></div>
    </div>
  </section>
  <div class="toolbar">
    <div class="row"><span class="muted" style="font-size:13px;font-weight:600">Tốc độ</span>
      <div class="seg">${[[0.7, 'Chậm'], [0.85, 'Vừa'], [1, 'Chuẩn']].map(([v, t]) => `<button data-act="rate" data-v="${v}" class="${Math.abs(S.rate - v) < .01 ? 'on' : ''}">${t}</button>`).join('')}</div></div>
    <div class="row">
      <label class="tog"><input type="checkbox" id="togVi" ${showVi ? 'checked' : ''}> Hiện bản dịch</label>
      <label class="tog"><input type="checkbox" id="togBlur" ${S.blurEn ? 'checked' : ''}> Che chữ (luyện nghe)</label>
    </div>
  </div>
  ${SR || IN_ART ? '' : bannerHTML('warn', I.alert, 'Trình duyệt này chưa hỗ trợ chấm phát âm', 'Nút 🎤 sẽ ghi âm để bạn tự nghe lại. Mở bằng Chrome hoặc Edge để được chấm điểm tự động.')}
  ${body}
  <section class="sec card">
    <h3>✅ Checklist hôm nay</h3>
    <div class="checklist">${list.map(([k, t]) => `<label class="ck"><input type="checkbox" data-ck="${k}" ${ck[k] ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
    <div class="donebox"><span class="muted">${S.done[d] ? `Đã hoàn thành ngày ${S.done[d].split('-').reverse().join('/')}` : 'Hoàn thành checklist rồi bấm nút bên phải để giữ chuỗi ngày học 🔥'}</span>
      ${S.done[d] ? `<button class="btn soft" data-act="undo" data-day="${d}">Bỏ đánh dấu</button>` : `<button class="btn green" data-act="complete" data-day="${d}">${I.check} Hoàn thành Ngày ${d}</button>`}</div>
  </section>`;
}

function settingsForm(setup) {
  const s = S.settings || { plan: 30, start: iso(new Date()), time: '20:00', duration: 30, parent: 'mom', son: 'Con trai', daughter: 'Con gái' };
  return `<form id="setForm" class="form">
    <div class="fl full">Chọn lộ trình
      <div class="planopt">
        <label><input type="radio" name="plan" value="30" ${s.plan === 30 ? 'checked' : ''}><span class="po"><b>⚡ 30 ngày</b><small>Mỗi ngày 1 bài trọn vẹn · nhịp nhanh</small></span></label>
        <label><input type="radio" name="plan" value="60" ${s.plan === 60 ? 'checked' : ''}><span class="po"><b>🌿 60 ngày</b><small>Mỗi bài 2 ngày: học mới → ôn & thực hành · nhịp vững</small></span></label>
      </div></div>
    <label class="fl">Ngày bắt đầu<input type="date" name="start" value="${s.start}" required></label>
    <label class="fl">Giờ học mỗi ngày<input type="time" name="time" value="${s.time}" required><small>Công cụ & lịch điện thoại sẽ nhắc vào giờ này</small></label>
    <label class="fl">Thời lượng mỗi buổi<select name="duration">${[20, 30, 45].map(v => `<option value="${v}" ${s.duration === v ? 'selected' : ''}>${v} phút</option>`).join('')}</select></label>
    <label class="fl">Ở nhà, con gọi bạn là<select name="parent"><option value="mom" ${s.parent === 'mom' ? 'selected' : ''}>Mẹ (Mom)</option><option value="dad" ${s.parent === 'dad' ? 'selected' : ''}>Bố (Dad)</option></select></label>
    <label class="fl">Tên con trai (lớp 3)<input name="son" value="${esc(s.son)}" maxlength="20" required></label>
    <label class="fl">Tên con gái (lớp 7)<input name="daughter" value="${esc(s.daughter)}" maxlength="20" required></label>
    <div class="full row"><button class="btn primary" type="submit">${I.check} ${setup ? 'Bắt đầu hành trình' : 'Lưu thay đổi'}</button></div>
  </form>`;
}
function readForm(f) {
  const fd = new FormData(f);
  return { plan: +fd.get('plan'), start: fd.get('start'), time: fd.get('time'), duration: +fd.get('duration'), parent: fd.get('parent'), son: fd.get('son').trim() || 'Con trai', daughter: fd.get('daughter').trim() || 'Con gái' };
}
function renderSetup() {
  app.innerHTML = `<div class="setup"><section class="hero"><div>
    <div class="chips"><span class="chip">A2 → B1</span><span class="chip">30 hoặc 60 ngày</span><span class="chip">Lớp học & Gia đình</span></div>
    <h1>Chào mừng đến EnglishBridge 👋</h1>
    <p class="sub">Mỗi ngày một chủ đề: hội thoại mẫu trên lớp với học sinh cấp 3 và ở nhà với hai con – có nghe, dịch, nói lại và chấm phát âm.</p></div></section>
    ${bannerHTML('', '👧', 'Con vào học tiếng Anh lớp 3 / lớp 7?', 'Không cần thiết lập – bấm vào Góc học của con.', '<a class="btn green sm" href="#kids">Vào học</a>')}
    <div class="card"><h3>Thiết lập kế hoạch học</h3>${settingsForm(true)}</div></div>`;
}
function renderSettings() {
  app.innerHTML = `<div class="stack">
  <section class="card"><h3>⚙️ Kế hoạch học</h3>${settingsForm(false)}</section>
  <div class="grid2">
    <section class="card"><h3>${I.cal} Lịch nhắc trên điện thoại (.ics)</h3>
      <p class="muted" style="margin-top:0">Tạo ${plan()} sự kiện “Tiếng Anh giao tiếp – Ngày X” lúc <b>${S.settings.time}</b>, nhắc trước 10 phút và đúng giờ, kèm chủ đề & mẫu câu mỗi ngày.</p>
      <button class="btn primary" data-act="ics">${I.dl} Tải file lịch .ics</button>
      <ol class="howto">
        <li><b>Google Calendar:</b> trên máy tính vào calendar.google.com → ⚙️ Cài đặt → Nhập & xuất → chọn file → Nhập. Lịch sẽ tự đồng bộ sang điện thoại.</li>
        <li><b>iPhone:</b> gửi file qua Zalo/email cho chính mình, mở file trên iPhone → Thêm tất cả.</li>
        <li><b>Outlook:</b> mở file .ics bằng Outlook → Nhập.</li>
        <li>Nếu đổi giờ học hoặc ngày bắt đầu, hãy tải và nhập lại file mới.</li>
      </ol></section>
    <section class="card"><h3>${I.bell} Nhắc trong công cụ</h3>
      <p class="muted" style="margin-top:0">Khi trang đang mở, đến giờ học công cụ sẽ phát chuông và hiện thông báo trên máy tính. Mỗi lần mở trang, bạn sẽ thấy nhắc nhở nếu chưa học hôm nay hoặc còn ngày cần học bù.</p>
      <p>Trạng thái: <b>${IN_ART ? 'Chuông nhắc trong trang đang bật (thông báo hệ thống không dùng được trên claude.ai)' : !('Notification' in window) ? 'Không hỗ trợ' : Notification.permission === 'granted' && S.settings.notify ? '✅ Đã bật' : Notification.permission === 'denied' ? '⛔ Bị chặn – bật lại trong cài đặt trình duyệt' : 'Chưa bật'}</b></p>
      <div class="row">${IN_ART ? '' : `<button class="btn primary sm" data-act="notify">${I.bell} Bật thông báo</button>`}<button class="btn soft sm" data-act="testnotify">Thử chuông nhắc</button></div>
    </section>
  </div>
  <section class="card"><h3>🔊 Giọng đọc mẫu</h3>
    <p class="muted" style="margin-top:0">Mọi câu trong bài đã được thu sẵn bằng giọng đọc tự nhiên (Thầy/Cô, học sinh, ${S.settings.parent === 'dad' ? 'Bố' : 'Mẹ'}, giọng trẻ em cho hai con), nên nghe được trên mọi điện thoại và trình duyệt, kể cả Safari, Zalo, Facebook. Nút tốc độ Chậm/Vừa/Chuẩn vẫn dùng được.</p>
    <div class="row"><button class="btn soft sm" data-act="testvoice">${I.play} Nghe thử</button></div>
    <details style="margin-top:14px"><summary class="muted" style="cursor:pointer;font-size:14px">Giọng dự phòng của trình duyệt (chỉ dùng khi thiếu file âm thanh)</summary>
    <div class="form" style="margin-top:12px">
      <label class="fl">Giọng người lớn<select id="voiceA"></select></label>
      <label class="fl">Giọng học sinh & các con<select id="voiceB"></select></label>
    </div></details></section>
  <section class="card"><h3>🗂 Dữ liệu</h3><p class="muted" style="margin-top:0">Tiến độ được lưu ngay trên trình duyệt của máy này.</p>
    <button class="btn danger sm" data-act="reset">Xóa toàn bộ tiến độ</button></section>
  </div>`;
  fillVoiceSelects();
}
function fillVoiceSelects() {
  const a = $('#voiceA'), b = $('#voiceB'); if (!a) return;
  if (!VO.length) { a.innerHTML = b.innerHTML = '<option>Đang tải giọng đọc…</option>'; return; }
  const opts = sel => VO.map(v => `<option value="${esc(v.name)}" ${v.name === sel ? 'selected' : ''}>${esc(v.name)} (${v.lang})</option>`).join('');
  a.innerHTML = opts((pickVoice(0) || {}).name); b.innerHTML = opts((pickVoice(1) || {}).name);
}

/* ---------- ICS export ---------- */
function icsText() {
  const s = S.settings, [hh, mm] = s.time.split(':').map(Number);
  const e = t => String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const f = d => `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}T${z(d.getHours())}${z(d.getMinutes())}00`;
  const enc = new TextEncoder();
  const fold = line => { const out = []; let cur = ''; for (const ch of line) { if (enc.encode(cur + ch).length > 73) { out.push(cur); cur = ' ' + ch; } else cur += ch; } out.push(cur); return out.join('\r\n'); };
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//EnglishBridge//Tieng Anh giao tiep//VI', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:Tiếng Anh giao tiếp ${s.plan} ngày`, 'X-WR-TIMEZONE:Asia/Ho_Chi_Minh',
    'BEGIN:VTIMEZONE', 'TZID:Asia/Ho_Chi_Minh', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0700', 'TZOFFSETTO:+0700', 'TZNAME:+07', 'END:STANDARD', 'END:VTIMEZONE'];
  for (let d = 1; d <= s.plan; d++) {
    const les = L[lessonOf(d) - 1], st = dateOf(d); st.setHours(hh, mm, 0, 0);
    const en = new Date(st.getTime() + s.duration * 60000);
    const desc = `${MODE[modeOf(d)]} · Bài ${lessonOf(d)} (${les.lv}): ${les.vi} – ${les.t}\nMẫu câu: ${les.phrases.map(p => fill(p[0])).join(' | ')}\nThử thách: ${les.task}\nMở công cụ EnglishBridge và hoàn thành checklist hôm nay.`;
    out.push('BEGIN:VEVENT', `UID:englishbridge-${s.start}-${d}@local`, `DTSTAMP:${stamp}`,
      `DTSTART;TZID=Asia/Ho_Chi_Minh:${f(st)}`, `DTEND;TZID=Asia/Ho_Chi_Minh:${f(en)}`,
      `SUMMARY:${e(`🗣 Tiếng Anh – Ngày ${d}/${s.plan}: ${les.vi}`)}`, `DESCRIPTION:${e(desc)}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${e('10 phút nữa đến giờ học tiếng Anh!')}`, 'TRIGGER:-PT10M', 'END:VALARM',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${e('Đến giờ học tiếng Anh rồi!')}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT');
  }
  out.push('END:VCALENDAR');
  return out.map(fold).join('\r\n') + '\r\n';
}
function downloadICS() {
  const filename = `lich-hoc-tieng-anh-${plan()}-ngay.ics`;
  if (IN_ART) {
    if (!DL) { toast('Chưa tải được file ở đây – hãy mở trang trên máy tính để tải lịch .ics'); return; }
    DL.save({ filename, data: icsText() })
      .then(() => toast(`📅 Đã lưu lịch ${plan()} ngày – nhập file vào Google Calendar/iPhone`))
      .catch(() => toast('Bạn chưa lưu file lịch – bấm lại khi sẵn sàng'));
    return;
  }
  const blob = new Blob([icsText()], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `lich-hoc-tieng-anh-${plan()}-ngay.ics`; document.body.appendChild(a); a.click(); a.remove();
  toast(`📅 Đã tạo lịch ${plan()} ngày – mở file để thêm vào lịch điện thoại`);
}

/* ---------- reminders ---------- */
function enableNotify() {
  if (!('Notification' in window)) { toast('Trình duyệt không hỗ trợ thông báo'); return; }
  Notification.requestPermission().then(p => {
    S.settings.notify = p === 'granted'; save();
    toast(p === 'granted' ? '🔔 Đã bật nhắc lịch trên máy tính' : 'Bạn chưa cho phép thông báo');
    route();
  });
}
function fireReminder(title, body) {
  chime(); toast('⏰ ' + title);
  if (S.settings.notify && 'Notification' in window && Notification.permission === 'granted') {
    try { new Notification(title, { body }); } catch (e) { }
  }
}
function checkReminder() {
  if (!S.settings) return;
  const d = currentDay(); if (d < 1 || d > plan() || S.done[d]) return;
  const today = iso(new Date());
  if (timeLeft() <= 0 && S.lastNotified !== today) {
    S.lastNotified = today; save();
    fireReminder('Đến giờ học tiếng Anh rồi!', `Ngày ${d}: ${L[lessonOf(d) - 1].vi} · ${S.settings.duration} phút`);
    if ((location.hash || '#today').startsWith('#today')) route();
  }
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act, host = b.closest('[data-en]');
  switch (act) {
    case 'say': stopAll(); say(host.dataset.en, host.dataset.spk); break;
    case 'sayw': stopAll(); say(b.dataset.w, 'T'); break;
    case 'listen': listen(host, b); break;
    case 'playall': playSection(b.dataset.sec, false, +b.dataset.day); break;
    case 'shadow': playSection(b.dataset.sec, true, +b.dataset.day); break;
    case 'lesson': playLesson(+b.dataset.day, b); break;
    case 'stop': stopAll(); break;
    case 'reveal':
      host.classList.add('revealed'); say(host.dataset.en, 'T');
      S.reveals[CUR_DAY] = (S.reveals[CUR_DAY] || 0) + 1; save();
      if (S.reveals[CUR_DAY] >= 4) markCheck(CUR_DAY, 'fc'); break;
    case 'record':
      if (IN_ART) {
        const out = $('#recOut');
        if (!DICT) { noMic(out); break; }
        dictRun(b, out, 60000, 'Đang nghe câu trả lời của bạn… nói xong bấm nút lần nữa', said => {
          out.innerHTML = said ? `<div style="margin-top:10px;font-size:14px">Bạn đã nói: “<b>${esc(said)}</b>”</div>` : '<div style="margin-top:10px">Chưa nghe thấy giọng nói – thử lại nhé.</div>';
          if (said) markCheck(CUR_DAY, 'ch');
        });
      } else recordInto(b, $('#recOut'), () => markCheck(CUR_DAY, 'ch'));
      break;
    case 'rate': S.rate = +b.dataset.v; save(); player.playbackRate = S.rate; $$('[data-act=rate]').forEach(x => x.classList.toggle('on', x === b)); break;
    case 'ics': downloadICS(); break;
    case 'notify': enableNotify(); break;
    case 'testnotify': fireReminder('Đến giờ học tiếng Anh rồi!', 'Đây là thông báo thử của EnglishBridge.'); break;
    case 'testvoice': say('Good morning, class! How are you today?', 'T').then(() => say(fill("Good morning, {P}! I'm still sleepy."), 'B')); break;
    case 'complete': {
      const d = +b.dataset.day; S.done[d] = iso(new Date()); save(); confetti(); chime();
      toast(`🎉 Hoàn thành Ngày ${d}! Chuỗi hiện tại: ${streak()} ngày`); renderDay(d); break;
    }
    case 'undo': { const d = +b.dataset.day; delete S.done[d]; save(); renderDay(d); break; }
    case 'reset':
      if (confirm2(b, 'Bấm lần nữa để xóa hẳn (không hoàn tác được)')) {
        Object.assign(S, { done: {}, checks: {}, scores: {}, spoken: {}, reveals: {}, lastNotified: '' }); save(); toast('Đã xóa tiến độ'); route();
      } break;
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'togVi') { document.body.classList.toggle('hide-vi', !t.checked); if (modeOf(CUR_DAY) !== 'review') { S.showVi = t.checked; save(); } }
  else if (t.id === 'togBlur') { S.blurEn = t.checked; save(); document.body.classList.toggle('blur-en', t.checked); }
  else if (t.dataset.ck) { S.checks[CUR_DAY] = S.checks[CUR_DAY] || {}; S.checks[CUR_DAY][t.dataset.ck] = t.checked; save(); }
  else if (t.id === 'voiceA' || t.id === 'voiceB') { S.settings[t.id] = t.value; save(); }
});
document.addEventListener('submit', e => {
  if (e.target.id !== 'setForm') return;
  e.preventDefault();
  const first = !S.settings, ns = readForm(e.target);
  if (!first && ns.plan !== S.settings.plan && Object.keys(S.done).length &&
    !confirm2(e.target.querySelector('[type=submit]'), 'Đổi lộ trình sẽ xóa đánh dấu hoàn thành – bấm lần nữa để xác nhận')) return;
  if (!first && ns.plan !== S.settings.plan) { S.done = {}; S.checks = {}; S.spoken = {}; S.reveals = {}; }
  S.settings = Object.assign({}, S.settings || {}, ns); save();
  toast(first ? '🚀 Bắt đầu hành trình! Nhớ tải lịch .ics để được nhắc trên điện thoại.' : '✅ Đã lưu. Nếu đổi giờ/ngày, hãy tải lại file lịch .ics.');
  if (first) location.hash = '#today';
  route();
});
window.addEventListener('hashchange', route);
route();
if (IN_ART) {
  claude.use('dictation').then(d => { DICT = d; if (d) setupDict(d); }).catch(() => { });
  claude.use('downloads').then(d => { DL = d; }).catch(() => { });
  (async () => {
    try {
      const db = await claude.use('db'), user = await claude.use('user');
      if (!db || !user) return;
      const id = await user.id();
      const doc = db.collection('data/users/' + id).doc('progress');
      const snap = await Promise.race([doc.get(), new Promise(r => setTimeout(() => r(null), 10000))]);
      if (!snap) return;
      DBDOC = doc;
      if (snap.exists) {
        let remote = {}; try { remote = JSON.parse(snap.data().json || '{}'); } catch (e) { }
        if ((remote.updatedAt || 0) > (S.updatedAt || 0)) { S = Object.assign(defaults(), remote); saveLocal(); route(); return; }
        if ((remote.updatedAt || 0) < (S.updatedAt || 0)) pushDB();
      } else if (S.settings && !(snap.metadata && snap.metadata.fromCache)) pushDB();
    } catch (e) { }
  })();
}
checkReminder();
setInterval(checkReminder, 30000);
