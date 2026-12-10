'use strict';
/* Góc học của con – lớp 3 (Global Success 3) & lớp 7 (Global Success 7)
   Dùng các hàm chung của app.js: $, $$, esc, say, stopAll, token, toast, confetti, chime, iso, addDays, S, I */

const KK = 'englishbridge-kids-v1';
let KS;
try { KS = JSON.parse(localStorage.getItem(KK)) || {}; } catch (e) { KS = {}; }
const kidBlank = () => ({ unit: 1, words: {}, ex: {}, days: {}, gram: {}, last: 0 });
KS.son = Object.assign(kidBlank(), KS.son || {});
KS.daughter = Object.assign(kidBlank(), KS.daughter || {});
const ksave = () => { try { localStorage.setItem(KK, JSON.stringify(KS)); } catch (e) { } };

const KP = {
  son: { g: 'g3', grade: 'lớp 3', av: '🧒', newPerDay: 5, exPerDay: 5, opts: 3 },
  daughter: { g: 'g7', grade: 'lớp 7', av: '👧', newPerDay: 8, exPerDay: 8, opts: 4 },
};
const GAP = [0, 1, 2, 4, 7, 15, 30]; // số ngày ôn lại theo hộp (lặp lại ngắt quãng)
const kname = k => (window.S && S.settings && S.settings[k]) || (k === 'son' ? 'Con trai' : 'Con gái');
const kunits = k => window.KIDS[KP[k].g];
const todayK = () => iso(new Date());
const dayGet = (k, d = todayK()) => KS[k].days[d] || { w: 0, wc: 0, nw: 0, e: 0, ec: 0, g: 0, ms: 0, vs: false, done: false };
const dayRec = (k) => (KS[k].days[todayK()] = Object.assign(dayGet(k), KS[k].days[todayK()] || {}));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const normA = s => String(s).toLowerCase().replace(/[’‘]/g, "'").replace(/[.,!?;:"“”–—()…]/g, ' ').replace(/\s+/g, ' ').trim();

function allWords(k) {
  const out = [];
  kunits(k).forEach(u => (u.words || []).forEach(([en, vi, em]) => out.push({ id: u.n + ':' + en, n: u.n, en, vi, em })));
  return out;
}
function kStreak(k) {
  let d = new Date(), n = 0;
  if (!dayGet(k, iso(d)).done) d = addDays(d, -1);
  while (dayGet(k, iso(d)).done) { n++; d = addDays(d, -1); }
  return n;
}
function kStats(k) {
  const ws = Object.values(KS[k].words);
  const exs = Object.values(KS[k].ex);
  const days = Object.values(KS[k].days);
  const tw = days.reduce((a, d) => a + d.w, 0), twc = days.reduce((a, d) => a + d.wc, 0);
  const te = days.reduce((a, d) => a + d.e, 0), tec = days.reduce((a, d) => a + d.ec, 0);
  return {
    learned: ws.length, mastered: ws.filter(w => w.b >= 3).length, total: allWords(k).length,
    exDone: exs.filter(x => x.ok).length, exTotal: kunits(k).reduce((a, u) => a + u.ex.length, 0),
    acc: tw + te ? Math.round((twc + tec) / (tw + te) * 100) : 0,
    mins: Math.round(days.reduce((a, d) => a + (d.ms || 0), 0) / 60000),
  };
}
function weakWords(k, max = 8) {
  const map = Object.fromEntries(allWords(k).map(w => [w.id, w]));
  return Object.entries(KS[k].words).filter(([id, r]) => r.b < 2 && r.bad > 0 && map[id])
    .sort((a, b) => b[1].bad - a[1].bad).slice(0, max).map(([id]) => map[id]);
}
function markDone(k) {
  const d = dayRec(k);
  if (!d.done && d.vs && d.e >= KP[k].exPerDay) {
    d.done = true; ksave(); confetti(); chime();
    toast(`🏆 ${kname(k)} đã hoàn thành bài hôm nay! Chuỗi ${kStreak(k)} ngày`);
  }
}
function touch(k, ms = 0) { KS[k].last = Date.now(); if (ms) dayRec(k).ms += ms; ksave(); }

/* ---------- câu hoàn chỉnh cho bài lớp 3 ---------- */
const fillQ = (q, a) => q.replace(/_{2,}/, a).replace(/\s*\([^)]*[^\x00-\x7F][^)]*\)/g, '').replace(/\s+/g, ' ').trim();
function fullOf(e) {
  if (e.full) return e.full;
  if (e.t === 'mcq' && !e.q.includes('=')) return fillQ(e.q, e.o[e.a]);
  if (e.t === 'fill') return fillQ(e.q, e.a);
  if (e.t === 'order' || e.t === 'build') return e.a;
  return '';
}

/* ================================================================ VIEWS */
function renderKids(h) {
  stopAll();
  const m = h.match(/^#kids-(son|daughter)(?:-(words|ex|gram|story))?$/);
  if (!m) return renderKidsHome();
  const k = m[1];
  if (m[2] === 'words') return startWords(k);
  if (m[2] === 'ex') return startEx(k);
  if (m[2] === 'gram') return renderGram(k);
  if (m[2] === 'story') return renderStory(k, KS[k].unit, []);
  return renderKid(k);
}

function kidBar(k, back = `#kids-${k}`, label = 'Trang của con') {
  return `<div class="lhead"><a class="btn soft sm" href="${back}">${I.left} ${label}</a>
    <span class="kchip">${KP[k].av} ${esc(kname(k))} · ${KP[k].grade}</span></div>`;
}

function renderKidsHome() {
  const cards = ['son', 'daughter'].map(k => {
    const d = dayGet(k), st = kStats(k);
    return `<a class="kcard k-${k}" href="#kids-${k}">
      <div class="kav">${KP[k].av}</div>
      <div class="kct"><b>${esc(kname(k))}</b><small>Tiếng Anh ${KP[k].grade} · Global Success · Unit ${KS[k].unit}</small>
      <div class="kmini">${d.done ? '✅ Đã học hôm nay' : d.w || d.e ? '⏳ Đang học dở' : '🔔 Chưa học hôm nay'} · 🔥 ${kStreak(k)} ngày · ⭐ ${st.mastered} từ đã thuộc</div></div>
      <span class="kgo">Vào học ${I.right}</span></a>`;
  }).join('');
  app.innerHTML = `
  <section class="hero khero"><div>
    <div class="chips"><span class="chip">Lớp 3 & lớp 7</span><span class="chip">Global Success</span><span class="chip">Mỗi ngày 15–20 phút</span></div>
    <h1>👧🧒 Góc học của con</h1>
    <p class="sub">Ôn từ vựng mỗi ngày, luyện câu bằng cách chạm – kéo chữ, ngữ pháp giải thích dễ hiểu. Bố mẹ xem được con đã học gì.</p>
  </div></section>
  <h2 class="ksec">Ai đang học?</h2>
  <div class="kcards">${cards}</div>
  ${parentBoard()}`;
}

function bars7(k) {
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const dd = addDays(new Date(), -i), d = dayGet(k, iso(dd)), v = d.w + d.e;
    out.push(`<div class="bar7" title="${iso(dd)}: ${d.w} từ, ${d.e} câu"><i style="height:${Math.min(100, v * 4)}%" class="${d.done ? 'ok' : ''}"></i><span>${dd.toLocaleDateString('vi-VN', { weekday: 'narrow' })}</span></div>`);
  }
  return `<div class="bars7">${out.join('')}</div>`;
}
function parentBoard() {
  const rows = ['son', 'daughter'].map(k => {
    const d = dayGet(k), st = kStats(k), weak = weakWords(k, 6);
    const last = KS[k].last ? new Date(KS[k].last).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : 'chưa có';
    return `<div class="card pb">
      <h3>${KP[k].av} ${esc(kname(k))} <span class="muted" style="font-weight:500;font-size:14px">· ${KP[k].grade} · Unit ${KS[k].unit}</span></h3>
      <div class="pbgrid">
        <div><b>${d.done ? '✅' : d.w || d.e ? '⏳' : '—'}</b><small>Hôm nay</small></div>
        <div><b>${d.w}<em>/${d.wc}✓</em></b><small>từ đã ôn / đúng</small></div>
        <div><b>${d.e}<em>/${d.ec}✓</em></b><small>câu đã làm / đúng</small></div>
        <div><b>🔥 ${kStreak(k)}</b><small>ngày liên tiếp</small></div>
        <div><b>${st.mastered}<em>/${st.total}</em></b><small>từ đã thuộc</small></div>
        <div><b>${st.acc}%</b><small>tỉ lệ đúng</small></div>
      </div>
      ${bars7(k)}
      <p class="muted" style="margin:8px 0 0;font-size:13.5px">Lần học gần nhất: ${last} · Tổng thời gian: ${st.mins} phút · Ngữ pháp đã đọc: ${Object.keys(KS[k].gram).length} Unit</p>
      ${weak.length ? `<p style="margin:8px 0 0;font-size:14px">📌 Từ con chưa thuộc: ${weak.map(w => `<span class="wk">${esc(w.en)}</span>`).join(' ')}</p>` : ''}
    </div>`;
  }).join('');
  return `<h2 class="ksec">📊 Bố mẹ theo dõi</h2>
  <p class="muted" style="margin-top:-6px">Số liệu lưu trên máy này. Nếu con học trên điện thoại riêng, con bấm “Gửi báo cáo cho bố mẹ” để gửi qua Zalo/Messenger.</p>
  <div class="grid2">${rows}</div>`;
}
window.kidsSummaryHTML = function () {
  const rows = ['son', 'daughter'].map(k => {
    const d = dayGet(k);
    return `<a class="un" href="#kids-${k}"><span class="ue">${KP[k].av}</span><span class="ut"><b>${esc(kname(k))} · ${KP[k].grade}</b><small>${d.done ? '✅ Đã hoàn thành' : d.w || d.e ? '⏳ Đang học' : '🔔 Chưa học'} · ${d.w} từ, ${d.e} câu · 🔥 ${kStreak(k)} ngày</small></span></a>`;
  }).join('');
  return `<section class="card" style="margin-top:18px"><h3>👧🧒 Các con học hôm nay</h3><div class="upnext">${rows}</div>
    <div class="row" style="margin-top:12px"><a class="btn primary sm" href="#kids">Xem chi tiết</a></div></section>`;
};

function renderKid(k) {
  touch(k);
  const d = dayGet(k), u = kunits(k)[KS[k].unit - 1], st = kStats(k);
  const due = allWords(k).filter(w => KS[k].words[w.id] && KS[k].words[w.id].due <= todayK()).length;
  const newLeft = Math.max(0, KP[k].newPerDay - d.nw);
  const step = (ok, icon, title, sub, href, btn) => `<a class="kstep ${ok ? 'ok' : ''}" href="${href}"><span class="ksi">${ok ? '✅' : icon}</span><span class="kst"><b>${title}</b><small>${sub}</small></span><span class="btn ${ok ? 'soft' : 'green'} sm">${btn}</span></a>`;
  app.innerHTML = `${kidBar(k, '#kids', 'Đổi người học')}
  <section class="hero khero k-${k}"><div>
    <div class="chips"><span class="chip">${KP[k].grade}</span><span class="chip">Unit ${u.n}: ${esc(u.title)}</span><span class="chip">🔥 ${kStreak(k)} ngày</span></div>
    <h1>${KP[k].av} Chào ${esc(kname(k))}!</h1>
    <p class="sub">${d.done ? 'Con đã hoàn thành bài hôm nay. Giỏi lắm! 🎉' : 'Hôm nay con làm 3 bước nhé: ôn từ → luyện câu → đọc ngữ pháp.'}</p>
    <div class="kprog"><i style="width:${Math.round(((d.vs ? 1 : 0) + Math.min(1, d.e / KP[k].exPerDay) + (d.g ? 1 : 0)) / 3 * 100)}%"></i></div>
  </div></section>
  <div class="ksteps">
    ${step(d.vs, '🧠', 'Bước 1 · Ôn từ vựng', `${due} từ cần ôn · ${newLeft} từ mới`, `#kids-${k}-words`, d.vs ? 'Ôn thêm' : 'Bắt đầu')}
    ${step(d.e >= KP[k].exPerDay, '✍️', 'Bước 2 · Luyện câu', `${Math.min(d.e, KP[k].exPerDay)}/${KP[k].exPerDay} câu hôm nay · chạm để ghép câu`, `#kids-${k}-ex`, d.e >= KP[k].exPerDay ? 'Làm thêm' : 'Luyện ngay')}
    ${step(!!d.g, '📘', `Bước 3 · Ngữ pháp Unit ${u.n}`, KP[k].g === 'g7' ? esc(u.gname) : esc((u.points[0] || {}).pattern || u.title), `#kids-${k}-gram`, d.g ? 'Xem lại' : 'Đọc bài')}
    ${step(false, '📖', 'Đọc đoạn văn có dịch', `Unit ${u.n} · nghe và đọc theo`, `#kids-${k}-story`, 'Đọc')}
  </div>
  <section class="card" style="margin-top:18px">
    <h3>📚 Con đang học Unit nào ở trường?</h3>
    <select id="kunit" class="ksel" data-kid="${k}">${kunits(k).map(x => `<option value="${x.n}" ${x.n === KS[k].unit ? 'selected' : ''}>Unit ${x.n} – ${esc(x.title)} (${esc(x.vi)})</option>`).join('')}</select>
    <p class="muted" style="margin:10px 0 0;font-size:13.5px">Từ mới mỗi ngày lấy từ Unit này. Từ cũ vẫn được ôn lại đúng lúc sắp quên.</p>
  </section>
  <section class="card" style="margin-top:18px">
    <h3>⭐ Thành tích</h3>
    <div class="pbgrid"><div><b>${st.mastered}</b><small>từ đã thuộc</small></div><div><b>${st.learned}</b><small>từ đã học</small></div><div><b>${st.exDone}</b><small>câu làm đúng</small></div><div><b>${st.acc}%</b><small>tỉ lệ đúng</small></div></div>
    ${bars7(k)}
    <div class="row" style="margin-top:14px"><button class="btn primary sm" data-k="report" data-kid="${k}">📤 Gửi báo cáo cho bố mẹ</button></div>
  </section>`;
}

/* ================================================================ ÔN TỪ */
let VS = null;
function startWords(k) {
  const words = allWords(k), recs = KS[k].words, t = todayK(), d = dayRec(k);
  const due = shuffle(words.filter(w => recs[w.id] && recs[w.id].due <= t)).slice(0, 15);
  const cur = KS[k].unit;
  let quota = Math.max(0, KP[k].newPerDay - d.nw);
  if (d.vs && !due.length && !quota) quota = KP[k].newPerDay; // học thêm
  const fresh = words.filter(w => !recs[w.id] && w.n >= cur).sort((a, b) => a.n - b.n).slice(0, quota);
  const q = [];
  fresh.forEach(w => q.push({ w, intro: true }));
  shuffle(due.concat(fresh)).forEach(w => q.push({ w, mode: pickMode(k, w) }));
  VS = { k, q, i: 0, ok: 0, n: 0, wrong: new Map(), start: Date.now(), fresh: fresh.length };
  if (!q.length) {
    app.innerHTML = `${kidBar(k)}<section class="card kdone"><div class="kbig">🎉</div><h2>Con đã ôn hết từ rồi!</h2><p class="muted">Không còn từ nào cần ôn hôm nay. Con có thể đọc đoạn văn hoặc luyện câu.</p><div class="row" style="justify-content:center"><a class="btn green" href="#kids-${k}-ex">✍️ Luyện câu</a><a class="btn soft" href="#kids-${k}-story">📖 Đọc đoạn văn</a></div></section>`;
    d.vs = true; ksave(); return;
  }
  showWord();
}
function pickMode(k, w) {
  const canSpell = /^[a-z]{3,10}$/i.test(w.en) && (KP[k].g === 'g7' || w.en.length <= 6);
  const modes = ['mean', 'listen'].concat(canSpell ? ['spell'] : []);
  return modes[Math.floor(Math.random() * modes.length)];
}
function wordOpts(k, w, field) {
  const pool = allWords(k).filter(x => x.id !== w.id && x[field] !== w[field]);
  const near = pool.filter(x => Math.abs(x.n - w.n) <= 1);
  const pick = shuffle(near.length >= 3 ? near : pool).slice(0, KP[k].opts - 1);
  return shuffle(pick.concat([w]));
}
function showWord() {
  const { k, q, i } = VS;
  if (i >= q.length) return endWords();
  const it = q[i], w = it.w;
  const head = `${kidBar(k)}<div class="kq-top"><span>🧠 Ôn từ vựng</span><span>${i + 1}/${q.length}</span></div><div class="kprog thin"><i style="width:${Math.round(i / q.length * 100)}%"></i></div>`;
  let body = '';
  if (it.intro) {
    body = `<div class="kcardq intro" data-en="${esc(w.en)}"><span class="ktag">Từ mới · Unit ${w.n}</span>
      <div class="kemo">${w.em || '📝'}</div><div class="kword">${esc(w.en)}</div><div class="kmean">${esc(w.vi)}</div>
      <div class="row" style="justify-content:center"><button class="btn primary" data-act="say">${I.play} Nghe</button><button class="btn green" data-act="listen">${I.mic} Con đọc theo</button></div>
      <div class="res"></div></div>
      <button class="btn primary kbtn" data-k="wnext">Con nhớ rồi, tiếp →</button>`;
    setTimeout(() => say(w.en, 'T'), 250);
  } else if (it.mode === 'mean') {
    body = `<div class="kcardq" data-en="${esc(w.en)}"><span class="ktag">Chọn nghĩa đúng</span>
      <div class="kword">${esc(w.en)} <button class="ic" data-act="say">${I.play}</button></div></div>
      <div class="kopts">${wordOpts(k, w, 'vi').map(o => `<button class="kopt" data-k="wans" data-v="${esc(o.id)}">${esc(o.vi)}</button>`).join('')}</div>`;
    setTimeout(() => say(w.en, 'T'), 250);
  } else if (it.mode === 'listen') {
    body = `<div class="kcardq" data-en="${esc(w.en)}"><span class="ktag">Nghe và chọn từ đúng</span>
      <button class="kplay" data-act="say">🔊</button><div class="muted">Chạm loa để nghe lại</div></div>
      <div class="kopts">${wordOpts(k, w, 'en').map(o => `<button class="kopt" data-k="wans" data-v="${esc(o.id)}">${esc(o.en)}</button>`).join('')}</div>`;
    setTimeout(() => say(w.en, 'T'), 250);
  } else {
    const letters = w.en.toLowerCase().split('');
    const extra = 'aeioustrnl'.split('').filter(c => !letters.includes(c)).slice(0, 2);
    VS.spell = [];
    body = `<div class="kcardq"><span class="ktag">Ghép chữ thành từ</span>
      <div class="kemo">${w.em || '📝'}</div><div class="kmean">${esc(w.vi)}</div>
      <div class="kslots" id="kslots">${letters.map(() => '<span></span>').join('')}</div></div>
      <div class="ktiles" id="ktiles">${shuffle(letters.concat(extra)).map((c, j) => `<button class="ktile" data-k="letter" data-c="${c}" data-j="${j}">${c}</button>`).join('')}</div>
      <div class="row" style="justify-content:center;margin-top:10px"><button class="btn soft sm" data-k="unletter">⌫ Xóa chữ</button></div>`;
  }
  app.innerHTML = head + body + '<div id="kfb"></div>';
}
function gradeWord(ok) {
  const { k, q, i } = VS, w = q[i].w, r = KS[k].words[w.id] || { b: 0, due: todayK(), ok: 0, bad: 0 };
  const d = dayRec(k);
  d.w++; VS.n++;
  if (ok) { r.ok++; d.wc++; VS.ok++; r.b = Math.min(GAP.length - 1, (r.b || 0) + (VS.wrong.has(w.id) ? 0 : 1)); }
  else { r.bad++; r.b = 0; VS.wrong.set(w.id, w); if (!q.slice(i + 1).some(x => x.w.id === w.id)) q.push({ w, mode: 'mean' }); }
  r.due = iso(addDays(new Date(), ok ? GAP[r.b] : 0));
  KS[k].words[w.id] = r; touch(k);
  $$('.kopt,.ktile').forEach(b => b.disabled = true);
  $('#kfb').innerHTML = `<div class="kfb ${ok ? 'ok' : 'bad'}" data-en="${esc(w.en)}"><b>${ok ? '✅ Đúng rồi! Giỏi quá!' : '❌ Chưa đúng, con xem lại nhé'}</b>
    <div class="kfull"><span class="en">${w.em || ''} ${esc(w.en)}</span> = <span>${esc(w.vi)}</span> <button class="ic" data-act="say">${I.play}</button></div>
    <button class="btn primary kbtn" data-k="wnext">Tiếp →</button></div>`;
  say(w.en, 'T');
  $('#kfb').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function endWords() {
  const { k, ok, n, wrong, start, fresh } = VS, d = dayRec(k);
  d.nw += fresh; d.vs = true; touch(k, Date.now() - start); markDone(k);
  const weak = [...wrong.values()];
  app.innerHTML = `${kidBar(k)}<section class="card kdone"><div class="kbig">${ok === n ? '🏆' : '🌟'}</div>
    <h2>Xong phần ôn từ!</h2><p class="kscore">${ok}/${n} câu đúng</p>
    ${weak.length ? `<p>Con còn <b>${weak.length}</b> từ chưa thuộc: ${weak.map(w => `<span class="wk">${esc(w.en)}</span>`).join(' ')}</p>
      <button class="btn primary" data-k="more" data-kid="${k}">📖 Học thêm qua đoạn văn có dịch</button>` : '<p>Con nhớ hết các từ rồi. Tuyệt vời!</p>'}
    <div class="row" style="justify-content:center;margin-top:14px"><a class="btn green" href="#kids-${k}-ex">✍️ Sang bước 2: Luyện câu</a></div></section>`;
  VS.weak = weak;
}

/* ================================================================ ĐOẠN VĂN */
const wordRe = word => new RegExp(`\\b(${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:s|es|ed|d|ing)?)\\b`, 'i');
function exampleFor(k, w) {
  const u = kunits(k)[w.n - 1], re = wordRe(w.en), pairs = [];
  if (u.wex && u.wex[w.en]) return u.wex[w.en];
  (u.story || []).forEach(p => pairs.push(p));
  (u.points || []).forEach(p => p.ex.forEach(x => pairs.push(x)));
  u.ex.forEach(e => { const f = e.full || (e.t === 'order' || e.t === 'build' ? e.a : ''); if (f && e.vi) pairs.push([f, e.vi]); });
  kunits(k).forEach(o => (o.story || []).forEach(p => pairs.push(p)));
  return pairs.find(([en]) => re.test(en)) || null;
}
function renderStory(k, n, weak) {
  const us = kunits(k);
  const unitsToShow = weak.length ? [...new Set(weak.map(w => w.n))] : [n];
  const weakSet = new Set(weak.map(w => w.en.toLowerCase()));
  const mark = (en, u) => {
    let html = esc(en);
    (u.words || []).map(x => x[0]).sort((a, b) => b.length - a.length).forEach(word => {
      html = html.replace(wordRe(word), m => `<mark class="${weakSet.has(word.toLowerCase()) ? 'weak' : ''}">${m}</mark>`);
    });
    return html;
  };
  const blocks = unitsToShow.map(un => {
    const u = us[un - 1];
    const wk = weak.filter(w => w.n === un);
    return `<section class="sec"><div class="sec-h"><h2>📖 Unit ${u.n}: ${esc(u.title)} <span class="tag">${esc(u.vi)}</span></h2>
      <div class="row"><button class="btn primary sm" data-k="readall" data-sec="st${u.n}">${I.play} Nghe cả đoạn</button><button class="btn soft sm" data-act="stop">${I.stop} Dừng</button></div></div>
      ${wk.length ? `<div class="kwords">${wk.map(w => { const ex = exampleFor(k, w); return `<div class="kwc"><div class="kwh" data-en="${esc(w.en)}"><span class="kemo s">${w.em}</span><b>${esc(w.en)}</b><span>${esc(w.vi)}</span><button class="ic" data-act="say">${I.play}</button></div>
        ${ex ? `<div class="kwx" data-en="${esc(ex[0])}"><span class="en">${esc(ex[0]).replace(wordRe(w.en), '<u>$1</u>')}</span><span class="vi">${esc(ex[1])}</span><button class="ic" data-act="say">${I.play}</button></div>` : ''}</div>`; }).join('')}</div>` : ''}
      <div class="dialog kstory" data-story="st${u.n}">${(u.story || []).map(([en, vi]) => `<div class="kline line" data-en="${esc(en)}" data-spk="T">
        <div class="bubble"><div class="en">${mark(en, u)}</div><div class="vi">${esc(vi)}</div><div class="res"></div></div>
        <div class="acts"><button class="ic" data-act="say">${I.play}</button><button class="ic mic" data-act="listen">${I.mic}</button></div></div>`).join('')}</div>
      <div class="kvocab">${(u.words || []).map(([en, vi, em]) => `<span class="${weakSet.has(en.toLowerCase()) ? 'weak' : ''}" data-en="${esc(en)}" data-act="say">${em} <b>${esc(en)}</b> ${esc(vi)}</span>`).join('')}</div></section>`;
  }).join('');
  app.innerHTML = `${kidBar(k)}<section class="hero khero k-${k}"><div><h1>📖 ${weak.length ? 'Học thêm từ chưa thuộc' : 'Đọc đoạn văn có dịch'}</h1>
    <p class="sub">Nghe từng câu, đọc theo và bấm 🎤 để con tự nói. Từ ${weak.length ? 'tô đỏ là từ con chưa thuộc' : 'tô màu là từ vựng của bài'}.</p></div></section>
    <div class="toolbar"><div class="row"><label class="tog"><input type="checkbox" id="togVi" checked> Hiện bản dịch</label></div></div>${blocks}
    <div class="row" style="justify-content:center;margin:20px 0"><a class="btn green" href="#kids-${k}-words">🧠 Ôn lại từ</a><a class="btn soft" href="#kids-${k}">Về trang của con</a></div>`;
  touch(k);
}
async function readAll(sec) {
  stopAll(); const tk = token;
  for (const el of $$(`[data-story="${sec}"] .kline`)) {
    if (tk !== token) return;
    el.classList.add('active'); el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    await say(el.dataset.en, 'T');
    el.classList.remove('active');
    if (tk !== token) return;
    await new Promise(r => setTimeout(r, 500));
  }
}

/* ================================================================ NGỮ PHÁP */
function renderGram(k) {
  const u = kunits(k)[KS[k].unit - 1], g7 = KP[k].g === 'g7';
  const exs = g7 ? u.ex.filter(e => e.t === 'mcq' && e.full).slice(0, 4) : [];
  const sayRow = (en, vi) => `<div class="kex" data-en="${esc(en)}"><button class="ic" data-act="say">${I.play}</button><div><div class="en">${esc(en)}</div>${vi ? `<div class="vi">${esc(vi)}</div>` : ''}<div class="res"></div></div><button class="ic mic" data-act="listen">${I.mic}</button></div>`;
  const body = g7 ? `
    <section class="card kg"><h3>🧩 Cấu trúc</h3>
      <div class="ktable">${(u.table || []).map(([a, b, c]) => `<div class="ktr"><b>${esc(a)}</b><span>${esc(b)}</span><em data-en="${esc(c)}" data-act="say">🔊 ${esc(c)}</em></div>`).join('')}</div></section>
    <section class="card kg"><h3>📌 Cách dùng & dấu hiệu</h3><ul class="kul">${u.bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul></section>
    ${u.notes.length ? `<section class="card kg warn"><h3>⚠️ Lưu ý</h3>${u.notes.map(n => `<p>${esc(n)}</p>`).join('')}</section>` : ''}
    ${u.traps.length ? `<section class="card kg trap"><h3>🪤 Kiến thức then chốt & bẫy thường gặp</h3><ul class="kul">${u.traps.map(b => `<li>${esc(b).replace(/✗/g, '<b class="kx">✗</b>').replace(/^(Bẫy \d+:)/, '<b>$1</b>')}</li>`).join('')}</ul>
      <p class="muted" style="font-size:13px;margin:6px 0 0"><b class="kx">✗</b> = cách viết SAI, con tránh nhé.</p></section>` : ''}
    <section class="card kg"><h3>🗣 Ví dụ có dịch & giải thích</h3>${exs.map(e => sayRow(e.full, e.vi) + `<p class="kwhy">💡 ${esc(e.why)}</p>`).join('')}</section>`
    : `
    ${u.tip ? `<section class="card kg tipc"><h3>💡 Mẹo nhớ</h3><p class="ktip">${esc(u.tip)}</p></section>` : ''}
    ${u.points.map((p, i) => `<section class="card kg"><h3>${'①②③④⑤'[i] || ''} ${esc(p.title)}</h3>
      <div class="kpat">${esc(p.pattern)}</div><p class="kmeanp">→ ${esc(p.meaning)}</p>
      ${p.ex.map(([en, vi]) => sayRow(en, vi)).join('')}</section>`).join('')}
    ${u.notes.length ? `<section class="card kg warn"><h3>📌 Ghi nhớ</h3>${u.notes.map(n => `<p>${esc(n)}</p>`).join('')}</section>` : ''}`;
  app.innerHTML = `${kidBar(k)}<section class="hero khero k-${k}"><div>
    <div class="chips"><span class="chip">Unit ${u.n}</span><span class="chip">${esc(u.vi)}</span></div>
    <h1>📘 ${g7 ? esc(u.gname) : esc(u.title)}</h1><p class="sub">${g7 ? 'Đọc kỹ cấu trúc, lưu ý và bẫy thường gặp, rồi làm bài để nhớ lâu.' : 'Đọc mẫu câu, bấm loa nghe và nói theo nhé!'}</p></div></section>
    ${body}
    <section class="card kg"><h3>🔤 Từ vựng Unit ${u.n}</h3><div class="kvocab">${(u.words || []).map(([en, vi, em]) => `<span data-en="${esc(en)}" data-act="say">${em} <b>${esc(en)}</b> ${esc(vi)}</span>`).join('')}</div></section>
    <div class="row" style="justify-content:center;margin:20px 0"><button class="btn green" data-k="gramok" data-kid="${k}">✅ Con đã hiểu bài</button><a class="btn primary" href="#kids-${k}-ex">✍️ Luyện câu ngay</a></div>`;
  touch(k);
}

/* ================================================================ LUYỆN CÂU */
let ES = null;
function startEx(k) {
  const us = kunits(k), cur = KS[k].unit, n = KP[k].exPerDay, done = KS[k].ex;
  const key = (un, j) => `${un}-${j}`;
  const pool = [];
  us[cur - 1].ex.forEach((e, j) => { if (!(done[key(cur, j)] || {}).ok) pool.push({ un: cur, j, e }); });
  const review = [];
  us.forEach(u => u.ex.forEach((e, j) => { const r = done[key(u.n, j)]; if (r && !r.ok && u.n !== cur) review.push({ un: u.n, j, e }); }));
  let items = pool.slice(0, n - Math.min(2, review.length)).concat(shuffle(review).slice(0, 2));
  if (items.length < n) {
    const more = shuffle(us[cur - 1].ex.map((e, j) => ({ un: cur, j, e })).filter(x => !items.some(y => y.un === x.un && y.j === x.j)));
    items = items.concat(more.slice(0, n - items.length));
  }
  ES = { k, items, i: 0, ok: 0, start: Date.now() };
  showEx();
}
function exPara(un, k) {
  const p = kunits(k)[un - 1].ex.find(e => e.t === 'para');
  return p ? p.text.replace(/\((\d+)\)\s*_+/g, (m, n) => p.ans[n] || '___') : '';
}
const TYPE_LABEL = { mcq: 'Chọn đáp án đúng', fill: 'Chọn từ điền vào chỗ trống', order: 'Chạm để sắp xếp thành câu', build: 'Viết câu từ từ gợi ý – chạm để ghép', type: 'Viết dạng đúng của từ trong ngoặc', rewrite: 'Viết lại câu, nghĩa không đổi', err: 'Tìm lỗi sai (chạm A, B, C hoặc D)', tf: 'Đọc đoạn văn rồi chọn Đúng / Sai', para: 'Chọn từ điền vào đoạn văn' };
function showEx() {
  const { k, items, i } = ES;
  if (i >= items.length) return endEx();
  const { un, e } = items[i];
  const blankHTML = q => esc(q).replace(/_{2,}/g, '<span class="kblank" id="kblank">?</span>');
  let body = '';
  if (e.t === 'mcq') {
    body = `<div class="kq">${blankHTML(e.q)}</div><div class="kopts">${e.o.map((o, j) => `<button class="kopt" data-k="xans" data-v="${j}"><b>${'ABCD'[j]}</b> ${esc(o)}</button>`).join('')}</div>`;
  } else if (e.t === 'fill') {
    body = `<div class="kq">${blankHTML(e.q)}</div><div class="kchips">${e.box.map(b => `<button class="kchip2" data-k="xfill" data-v="${esc(b)}">${esc(b)}</button>`).join('')}</div>`;
  } else if (e.t === 'order' || e.t === 'build') {
    const tiles = e.t === 'order' ? e.parts : e.a.replace(/[.!?]$/, '').split(/\s+/);
    ES.built = [];
    body = `${e.t === 'build' ? `<div class="kcue">💬 ${esc(e.cue)}</div>` : ''}
      <div class="kans" id="kans"><span class="muted">Chạm vào các ô chữ bên dưới theo đúng thứ tự…</span></div>
      <div class="ktiles words" id="ktiles">${shuffle(tiles.map((t, j) => ({ t, j }))).map(({ t, j }) => `<button class="ktile w" data-k="tile" data-j="${j}">${esc(t)}</button>`).join('')}</div>
      <div class="row" style="justify-content:center;margin-top:12px"><button class="btn soft sm" data-k="untile">⌫ Bỏ chữ cuối</button><button class="btn green" data-k="xcheck">Kiểm tra</button></div>`;
    ES.tiles = tiles;
  } else if (e.t === 'type') {
    let bi = 0;
    const q = esc(e.q).replace(/\(([^)]*)\)/g, '<span class="khint">($1)</span>')
      .replace(/_{3,}/g, () => `<input class="kbin" data-b="${bi++}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="next" aria-label="Chỗ trống ${bi}">`);
    body = `<div class="kq">${q}</div>
      <p class="muted" style="font-size:13px;margin:8px 2px 0">Chạm vào ô trống để gõ.${e.bl.includes('Ø') ? ' Nếu không cần từ nào thì gõ <b>0</b>.' : ''}</p>
      <div class="row" style="justify-content:center;margin-top:12px"><button class="btn soft sm" data-k="xshow">👀 Xem đáp án</button><button class="btn green" data-k="xcheck">Kiểm tra</button></div>`;
  } else if (e.t === 'rewrite') {
    body = `<div class="kq">${esc(e.q)}</div>
      <div class="kcue">→ ${esc(e.start)} …</div>
      <textarea id="kin" class="kin" rows="2" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" placeholder="Viết tiếp phần còn lại của câu…"></textarea>
      <div class="row" style="justify-content:center;margin-top:12px"><button class="btn soft sm" data-k="xshow">👀 Xem đáp án</button><button class="btn green" data-k="xcheck">Kiểm tra</button></div>`;
  } else if (e.t === 'err') {
    const q = esc(e.q).replace(/\s([A-D])(?=\s|[.?!,]|$)/g, ' <sup class="kmk">$1</sup>');
    body = `<div class="kq">${q}</div><div class="kopts four">${'ABCD'.split('').map((c, j) => `<button class="kopt" data-k="xans" data-v="${j}"><b>${c}</b></button>`).join('')}</div>`;
  } else if (e.t === 'tf') {
    body = `<div class="kpara">${esc(exPara(un, k))}</div><div class="kq">${esc(e.q)}</div>
      <div class="kopts two"><button class="kopt" data-k="xans" data-v="1">✔ True (Đúng)</button><button class="kopt" data-k="xans" data-v="0">✘ False (Sai)</button></div>`;
  } else if (e.t === 'para') {
    ES.slots = {}; ES.sel = null;
    const html = esc(e.text).replace(/\((\d+)\)\s*_+/g, (m, n) => `<button class="kslot" data-k="slot" data-n="${n}">(${n}) ____</button>`);
    body = `<div class="kpara big">${html}</div><div class="kchips">${e.box.map(b => `<button class="kchip2" data-k="pchip" data-v="${esc(b)}">${esc(b)}</button>`).join('')}</div>
      <p class="muted" style="text-align:center;font-size:13px">Chạm từ để điền vào ô trống đầu tiên (chạm ô đã điền để xóa). Có 1 từ không dùng đến.</p>
      <div class="row" style="justify-content:center"><button class="btn green" data-k="xcheck">Kiểm tra</button></div>`;
  }
  app.innerHTML = `${kidBar(k)}<div class="kq-top"><span>✍️ Luyện câu · Unit ${un}</span><span>${i + 1}/${items.length}</span></div>
    <div class="kprog thin"><i style="width:${Math.round(i / items.length * 100)}%"></i></div>
    <div class="ktype">${TYPE_LABEL[e.t] || ''}</div>${body}<div id="kfb"></div>`;
  const inp = $('#kin'); if (inp) { inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); checkEx(); } }); }
  const bins = $$('.kbin');
  bins.forEach((b, x) => {
    b.addEventListener('input', () => { b.style.width = Math.max(4, b.value.length + 1) + 'ch'; });
    b.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); if (bins[x + 1]) bins[x + 1].focus(); else checkEx(); } });
  });
}
const EMPTY = new Set(['0', 'x', '-', 'ø', 'o', 'khong', 'không', '']);
const blankOk = (v, a) => a === 'Ø' ? EMPTY.has(normA(v)) : normA(v) === normA(a);
function checkEx(forceShow) {
  const { k, items, i } = ES, { un, j, e } = items[i];
  let ok = false;
  if (e.t === 'order' || e.t === 'build') {
    if (ES.built.length < ES.tiles.length && !forceShow) { toast('Con dùng hết các ô chữ nhé!'); return; }
    ok = normA(ES.built.map(x => ES.tiles[x]).join(' ')) === normA(e.a);
  } else if (e.t === 'type') {
    const bins = $$('.kbin');
    if (!forceShow && bins.some((b, x) => !b.value.trim() && e.bl[x] !== 'Ø')) { toast('Con điền hết các ô trống nhé!'); return; }
    ok = bins.every((b, x) => { const good = blankOk(b.value, e.bl[x]); b.classList.add(good ? 'good' : 'bad'); return good; });
  } else if (e.t === 'rewrite') {
    const v = ($('#kin').value || '').trim();
    if (!v && !forceShow) { toast('Con viết câu trước nhé!'); return; }
    ok = normA(v) === normA(e.a) || normA(v) === normA(e.full) || normA(e.start + ' ' + v) === normA(e.full);
  } else if (e.t === 'fill') {
    ok = ES.pick === e.a;
  } else if (e.t === 'para') {
    const ns = Object.keys(e.ans);
    if (ns.some(n => !ES.slots[n]) && !forceShow) { toast('Con điền hết các ô trống nhé!'); return; }
    let c = 0; ns.forEach(n => { const right = ES.slots[n] === e.ans[n]; if (right) c++; const s = $(`.kslot[data-n="${n}"]`); if (s) s.classList.add(right ? 'good' : 'bad'); });
    ok = c === ns.length;
  }
  if (forceShow) ok = false;
  finishEx(ok);
}
function finishEx(ok, chosen) {
  const { k, items, i } = ES, { un, j, e } = items[i];
  const key = `${un}-${j}`, r = KS[k].ex[key] || { ok: false, n: 0 };
  r.n++; if (ok) r.ok = true; KS[k].ex[key] = r;
  const d = dayRec(k); d.e++; if (ok) { d.ec++; ES.ok++; }
  touch(k);
  $$('.kopt,.ktile,.kchip2,.kslot,#kin,.kbin').forEach(b => b.disabled = true);
  if (e.t === 'mcq' || e.t === 'err' || e.t === 'tf') {
    const right = e.t === 'tf' ? (e.a ? 1 : 0) : e.a;
    $$('.kopt').forEach(b => { if (+b.dataset.v === right) b.classList.add('good'); else if (+b.dataset.v === chosen) b.classList.add('bad'); });
  }
  const full = fullOf(e);
  let extra = '';
  if (e.t === 'err') extra = `<div class="kfix">Lỗi ${'ABCD'[e.a]}: <s>${esc(e.wrong)}</s> → <b>${esc(e.fix)}</b></div>`;
  if (e.t === 'type') extra = `<div class="kfix">Đáp án: ${e.bl.map(x => `<b>${x === 'Ø' ? 'Ø (không cần từ)' : esc(x)}</b>`).join(' … ')}</div>`;
  if (e.t === 'rewrite') extra = `<div class="kfix">Đáp án: <b>${esc(e.full)}</b></div>`;
  if (e.t === 'para') extra = `<div class="kfix">${Object.entries(e.ans).map(([n, a]) => `(${n}) <b>${esc(a)}</b>${e.hints[n] ? ` – ${esc(e.hints[n])}` : ''}`).join('<br>')}</div>`;
  if (e.t === 'tf') extra = `<div class="kfix">Đáp án: <b>${e.a ? 'True (Đúng)' : 'False (Sai)'}</b></div>`;
  const fullText = e.t === 'tf' ? e.q : full;
  $('#kfb').innerHTML = `<div class="kfb ${ok ? 'ok' : 'bad'}"><b>${ok ? ['✅ Chính xác!', '✅ Giỏi quá!', '✅ Đúng rồi!'][Math.floor(Math.random() * 3)] : '❌ Chưa đúng – con đọc giải thích nhé'}</b>
    ${extra}
    ${fullText ? `<div class="kfull" data-en="${esc(fullText)}"><span class="en">${esc(fullText)}</span><button class="ic" data-act="say">${I.play}</button><div class="res"></div></div>` : ''}
    ${e.vi ? `<div class="kvi"><b>Dịch:</b> ${esc(e.vi)}</div>` : ''}
    ${e.why ? `<div class="kwhy">💡 <b>Vì sao?</b> ${esc(e.why)}</div>` : ''}
    <button class="btn primary kbtn" data-k="xnext">${i + 1 < items.length ? 'Câu tiếp theo →' : 'Xem kết quả'}</button></div>`;
  if (ok && fullText) say(fullText, 'T');
  $('#kfb').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function endEx() {
  const { k, ok, items, start } = ES;
  touch(k, Date.now() - start); markDone(k);
  const d = dayGet(k);
  app.innerHTML = `${kidBar(k)}<section class="card kdone"><div class="kbig">${ok === items.length ? '🏆' : ok >= items.length / 2 ? '🌟' : '💪'}</div>
    <h2>Xong phần luyện câu!</h2><p class="kscore">${ok}/${items.length} câu đúng</p>
    <p class="muted">${ok === items.length ? 'Con làm đúng hết! Xuất sắc!' : 'Câu sai sẽ được ôn lại vào những ngày sau.'}</p>
    <div class="row" style="justify-content:center;margin-top:10px">${d.g ? '' : `<a class="btn green" href="#kids-${k}-gram">📘 Sang bước 3: Ngữ pháp</a>`}<button class="btn primary" data-k="moreex" data-kid="${k}">✍️ Làm thêm ${KP[k].exPerDay} câu</button><a class="btn soft" href="#kids-${k}">Về trang của con</a></div></section>`;
}

/* ================================================================ BÁO CÁO */
function reportText(k) {
  const d = dayGet(k), st = kStats(k), u = kunits(k)[KS[k].unit - 1], weak = weakWords(k, 6);
  return `📚 EnglishBridge – Báo cáo của ${kname(k)} (${KP[k].grade}) ngày ${new Date().toLocaleDateString('vi-VN')}
${d.done ? '✅ Đã hoàn thành bài hôm nay' : '⏳ Chưa hoàn thành bài hôm nay'}
• Ôn từ: ${d.w} lượt, đúng ${d.wc}
• Luyện câu: ${d.e} câu, đúng ${d.ec}
• Ngữ pháp Unit ${u.n} (${u.title}): ${d.g ? 'đã đọc ✓' : 'chưa đọc'}
• Chuỗi ngày học: ${kStreak(k)} ngày · Từ đã thuộc: ${st.mastered}/${st.total}
${weak.length ? '• Từ chưa thuộc: ' + weak.map(w => w.en).join(', ') : ''}`.trim();
}
async function sendReport(k) {
  const text = reportText(k);
  try {
    if (navigator.share) { await navigator.share({ title: 'Báo cáo học tiếng Anh', text }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); toast('📋 Đã sao chép báo cáo – dán vào Zalo gửi bố mẹ nhé'); }
  catch (e) { prompt('Sao chép báo cáo này gửi bố mẹ:', text); }
}

/* ================================================================ SỰ KIỆN */
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-k]'); if (!b || b.disabled) return;
  const act = b.dataset.k;
  if (act === 'wnext') { VS.i++; stopAll(); return showWord(); }
  if (act === 'wans') return gradeWord(b.dataset.v === VS.q[VS.i].w.id);
  if (act === 'letter') {
    b.disabled = true; b.classList.add('used'); VS.spell.push(b);
    const slots = $$('#kslots span'); slots[VS.spell.length - 1].textContent = b.dataset.c;
    if (VS.spell.length === slots.length) gradeWord(VS.spell.map(x => x.dataset.c).join('') === VS.q[VS.i].w.en.toLowerCase());
    return;
  }
  if (act === 'unletter') { const t = VS.spell.pop(); if (t) { t.disabled = false; t.classList.remove('used'); $$('#kslots span')[VS.spell.length].textContent = ''; } return; }
  if (act === 'more') return renderStory(b.dataset.kid, KS[b.dataset.kid].unit, VS.weak || []);
  if (act === 'readall') return readAll(b.dataset.sec);
  if (act === 'gramok') { const k = b.dataset.kid; dayRec(k).g = 1; KS[k].gram[KS[k].unit] = todayK(); touch(k); markDone(k); toast('📘 Giỏi lắm! Con đã đọc xong ngữ pháp'); location.hash = '#kids-' + k; return; }
  if (act === 'report') return sendReport(b.dataset.kid);
  if (act === 'moreex') return startEx(b.dataset.kid);
  if (!ES) return;
  const e = ES.items[ES.i] && ES.items[ES.i].e;
  if (act === 'xans') {
    const v = +b.dataset.v, right = e.t === 'tf' ? (e.a ? 1 : 0) : e.a;
    return finishEx(v === right, v);
  }
  if (act === 'xfill') {
    ES.pick = b.dataset.v; const bl = $('#kblank'); if (bl) bl.textContent = b.dataset.v;
    return checkEx();
  }
  if (act === 'tile') {
    b.disabled = true; b.classList.add('used'); ES.built.push(+b.dataset.j);
    $('#kans').innerHTML = ES.built.map(x => `<span class="kw">${esc(ES.tiles[x])}</span>`).join(' ');
    return;
  }
  if (act === 'untile') {
    const j = ES.built.pop(); if (j === undefined) return;
    const t = $(`.ktile[data-j="${j}"]`); if (t) { t.disabled = false; t.classList.remove('used'); }
    $('#kans').innerHTML = ES.built.length ? ES.built.map(x => `<span class="kw">${esc(ES.tiles[x])}</span>`).join(' ') : '<span class="muted">Chạm vào các ô chữ bên dưới theo đúng thứ tự…</span>';
    return;
  }
  if (act === 'pchip') {
    const n = Object.keys(e.ans).find(n => !ES.slots[n]); if (!n) return;
    ES.slots[n] = b.dataset.v; const s = $(`.kslot[data-n="${n}"]`); s.textContent = `(${n}) ${b.dataset.v}`; s.classList.add('filled');
    return;
  }
  if (act === 'slot') { const n = b.dataset.n; if (ES.slots[n]) { delete ES.slots[n]; b.textContent = `(${n}) ____`; b.classList.remove('filled'); } return; }
  if (act === 'xcheck') return checkEx();
  if (act === 'xshow') return checkEx(true);
  if (act === 'xnext') { ES.i++; stopAll(); showEx(); window.scrollTo(0, 0); }
});
document.addEventListener('change', ev => {
  if (ev.target.id === 'kunit') {
    const k = ev.target.dataset.kid; KS[k].unit = +ev.target.value; ksave();
    toast(`📚 Đã chuyển sang Unit ${KS[k].unit}`); renderKid(k);
  }
});
