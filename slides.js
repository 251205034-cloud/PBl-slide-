/* slides — the running of the talk. A beat is one press of →: a scene and a step in it. What a step adds on the calm
   slides is CSS (k0 k1 … on the section); the film scenes are drawn from the time since the beat began (run), so they
   can be paused, jumped to, and frozen for the PDF. ?pdf lays the still pictures out one to a page. */
(() => {
const stage = $('#stage'), body = document.body, SECS = $$('.sc');
const secOf = s => SECS.find(e => e.dataset.s.split(' ').includes(String(s)));
const query = new URLSearchParams(location.search), PDF = query.has('pdf');

/* ───────── time and shapes ───────── */
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), seg = (t, a, b) => cl((t - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k;
const outE = x => 1 - (1 - x) ** 4, inE = x => x ** 3, ioE = x => x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2, backE = x => 1 + 2.1 * (x - 1) ** 3 + 1.1 * (x - 1) ** 2;
const seeded = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };   // the same scatter every time
const show = (el, o, tf, blur) => { el.style.opacity = o.toFixed(3); if (tf !== undefined) el.style.transform = tf; if (blur !== undefined) el.style.filter = blur > 0.15 ? `blur(${blur.toFixed(1)}px)` : 'none'; };

const els = new Elements($('#elements')), motes = new Motes($('#motes')), U = els.u;
const calm = () => Object.assign(U, { fire: 0, ice: 0, split: 0, x: 0.5, open: 0, gain: 1 });
let T = 0, bt = 0, prevT = 0, cur = -1, paused = false;
const at = x => prevT < x && bt >= x;   // true on the one frame that passes x seconds into the beat
const shake = (amp) => { $('#shake').style.transform = amp > 0.2 ? `translate(${(Math.sin(T * 71) * amp).toFixed(1)}px,${(Math.cos(T * 93) * amp).toFixed(1)}px)` : ''; };

/* ───────── what is filled in: content.js, and the 設定 of this browser ───────── */
const saved = k => (store.get('slides-' + k) || '').trim();
const roomNow = () => { const r = (query.get('room') || saved('room') || CONTENT.room || '').trim().toUpperCase(); return /^[A-Z]\d?-\d{3}$/.test(r) ? r : null; };
const voteUrl = () => CONTENT.appUrl + (roomNow() ? `?room=${roomNow()}` : '');
const todo = s => `<span class="todo">［未入力］${esc(s)}</span>`;
const orTodo = (v, s) => v ? esc(v) : todo(s);

/* ───────── the votes: the DB's own count for this room and time slot (one vote a browser, so also the people).
   The slot is fixed when the QR code goes up: a talk that runs over the end of a slot keeps its count ───────── */
const live = { n: null, err: '', lock: null, timer: 0, off: null };
try { live.lock = JSON.parse(sessionStorage.getItem('slides-lock')); } catch (e) {}
const slotOf = () => live.lock ?? { date: todayJST(), slot: slotNow() };
const baseKey = () => { const l = slotOf(); return `base-${roomNow()}-${l.date}-${l.slot}`; };
const people = () => { const m = parseInt(query.get('n') || saved('n'), 10); return m >= 0 ? m : live.n == null ? null : Math.max(0, live.n - (parseInt(saved(baseKey()), 10) || 0)); };
async function poll() {
  const room = roomNow(), l = slotOf();
  if (!room || !l.slot) { live.n = null; live.err = room ? 'いまは投票の時間外（受付は 9:10〜19:40）' : '教室がまだ決まっていない'; return liveShow(); }
  try {
    const rows = await roomSummaries(l.date, l.slot), row = rows.find(r => r.room_id === room);
    live.err = row ? '' : `${room} は教室マップにない教室`; live.n = row ? Number(row.vote_count) : null;
  } catch (e) { live.err = '票数を取れなかった（通信をたしかめて）'; }   // the last count stays
  liveShow();
}
function liveShow() {
  const n = people(), el = $('#liveN'), was = el.textContent, now = n == null ? '—' : String(n);
  if (was !== now) { el.textContent = now; if (+now > +was) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); if (BEATS[cur]?.s === 9) Sound.play('bell'); } }
  const l = slotOf();
  $('#liveInfo').innerHTML = `教室：<b>${roomNow() ?? '未設定'}</b>　票数：<b>${now}</b>${live.n != null ? `（この時間帯の全部 ${live.n}）` : ''}　${esc(live.err)}<br>QR の行き先：${esc(voteUrl())}　時間帯：${l.slot ? `${l.date} の ${['1・2限', '3・4限', '5限'][l.slot - 1]}` : '時間外'}`;
}
function watch(on) {
  clearInterval(live.timer); live.off?.(); live.off = null;
  if (!on || PDF) return;
  poll(); live.timer = setInterval(poll, 6000);
  if (roomNow()) live.off = watchVotes(roomNow(), () => setTimeout(poll, 250));
}

/* ───────── the real app in the phone ───────── */
function openApp(id, view) {
  const f = $(id), src = `app.html?${roomNow() ? `room=${roomNow()}` : ''}#${view}`;
  if (PDF || f.dataset.src === src) return;
  store.set('app-coach-seen', '1'); f.dataset.src = src; f.src = src;
  f.onload = () => { f.contentWindow.addEventListener('keydown', e => { if (!/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) keys(e); if (e.defaultPrevented) e.stopImmediatePropagation(); }, true); if (id === '#app') appMode(BEATS[cur].s === 9 && BEATS[cur].k > 3 ? 'heat' : 'vote'); };
}
function appMode(m) { try { $('#app').contentWindow.eval(`typeof setMode === 'function' && setMode('${m}')`); } catch (e) { console.warn('slides: the app is not ready', e); } }

/* a finger on the app in one of the phones: finding what is on its screen, moving there, pressing. x and y are the phone's */
function Hand(dot, id) {
  let x = 460, y = 800, x0 = 0, y0 = 0; const frame = $(id);
  const H = {
    o: 0, ring: 1, doc: () => frame.contentDocument,
    run: s => { try { return frame.contentWindow.eval(s); } catch (e) { return null; } },
    box: e => { const r = e?.getBoundingClientRect(); return r?.width ? { e, x: r.left + r.width / 2 + 10, y: r.top + r.height / 2 + 10, w: r.width } : null; },
    find: s => H.box(H.doc()?.querySelector(s)),
    put: p => { x = p.x; y = p.y; },
    go: (t, p, a, b) => { if (at(a) || t === 0) { x0 = x; y0 = y; } const m = ioE(seg(t, a, b)); if (p) { x = lerp(x0, p.x, m); y = lerp(y0, p.y, m); } },
    tap: (t, a, f) => { if (at(a)) { Sound.play('tick'); f?.(); if (document.activeElement === frame) stage.focus({ preventScroll: true }); } if (t >= a && t < a + 0.5) H.ring = seg(t, a, a + 0.5); },
    // one press after another: [when, where, what it does]
    path: (t, list) => { list.forEach(([a, to, f], i) => { const s = i ? list[i - 1][0] + 0.3 : 0; if (t >= s && t <= a) H.go(t, to(), s, a - 0.12); H.tap(t, a, f); }); const end = list.at(-1)[0]; H.o = seg(t, 0, 0.3) * (1 - seg(t, end + 0.5, end + 0.9)); },
    draw: () => { dot.style.opacity = H.o; dot.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${H.ring < 0.4 ? 0.86 : 1})`; dot.style.setProperty('--ring', H.ring < 1 ? (1 - H.ring).toFixed(2) : 0); dot.style.setProperty('--grow', (1 + H.ring * 0.9).toFixed(2)); H.o = 0; H.ring = 1; },
  };
  return H;
}
const glide = (e, ms) => { e.style.willChange = 'transform'; clearTimeout(e.t); e.t = setTimeout(() => { e.style.willChange = ''; }, ms); };   // smooth while it moves, sharp once it stands

/* ───────── 09 the presenter's vote, done for them: a finger on the real app picks a seat by the board, pulls the circle to
   あつい and presses 投票する. The app does everything it does for a hand, except that this vote is not sent: the deck is a
   public page, and whoever turned to this slide, or rehearsed it, would be voting in the real count ───────── */
const hand = Hand($('#finger'), '#app'), appDo = hand.run;
function demoSeat() {   // the front row, a little left of the middle
  const z = $$('#rmZones .zone', hand.doc()).map(e => ({ e, r: e.getBoundingClientRect() })), top = Math.min(...z.map(a => a.r.top)), row = z.filter(a => a.r.top < top + 8).sort((a, b) => a.r.left - b.r.left);
  return hand.box(row[Math.floor((row.length - 1) / 2)].e);
}
function demoVote() {   // 投票する, with the one call that would send it left out
  appDo(`if (roomEl.classList.contains('asking')) { const send = api.vote; api.vote = async () => null; try { document.querySelector('#rmAskYes').click(); } finally { api.vote = send; } }`); stage.focus({ preventScroll: true });
}
const demoAsk = () => { appDo(`trackEl.classList.remove('dragging'); { const no = liveVoteRefused; liveVoteRefused = () => false; try { askVote(); } finally { liveVoteRefused = no; } }`); stage.focus({ preventScroll: true }); };   // rehearsed out of hours, it still shows the vote
const demoReset = () => appDo('askHide(); delete SEATS[keyOf(ROOM)]; delete VOTES[keyOf(ROOM)]; LV = LV_MID; roomUpdate(); 1');
function demo(k, t) {
  const H = hand;
  if (!PDF && (k === 1 || k === 2) && appDo('typeof askVote') === 'function' && appDo('ROOM && zonesEl.children.length')) {
    if (k === 1) { if (t === 0) H.put({ x: 330, y: 640 }); H.go(t, demoSeat(), 0.1, 0.95); H.o = seg(t, 0, 0.3); H.tap(t, 1.05, () => demoSeat().e.click()); }
    else {
      const tr = H.find('#rmTrack'), m = ioE(seg(t, 1.05, 1.85)), knob = { x: tr.x - tr.w * 3 / 7 * m, y: tr.y }; H.o = 1 - seg(t, 3.5, 3.9);
      if (t === 0 && appDo('seatOf()') < 0) demoSeat().e.click();
      if (t < 1.05) H.go(t, knob, 0, 0.8); else if (t < 2.4) H.put(knob);
      H.tap(t, 0.9, () => appDo(`trackEl.classList.add('dragging')`)); if (t > 1.05 && t < 2.1) appDo(`setLv(${3 - Math.round(3 * m)})`); if (at(2.05)) { appDo('setLv(0)'); demoAsk(); }
      const yes = t >= 2.4 && H.find('#rmAskYes'); if (yes) H.go(t, yes, 2.4, 3); H.tap(t, 3.15, demoVote);
    }
  }
  H.draw();
}

/* ───────── 14 what the app does with a vote (act 5): the finger goes round ホーム, 空き教室リサーチ and 今日の時間割 on the
   real app. It never votes. A step first puts the app where the step before leaves it, so → at any moment, going back
   and jumping in all show the same; the words beside the phone are read from the app's own screen ───────── */
const guide = Hand($('#finger2'), '#app2');
const TO_HOME = `ttClose(); if (OPEN) setOpen(OPEN); showView('home');`, RAIL_TAP = id => () => guide.run(`onRailTap(RAIL.find(i => i.id === '${id}'))`);
const SR_PICK = `([...srDock.children].find(b => b.textContent === 'どこでも') ?? srDock.children[0])`;
// the class to look at: the next one that has votes to show, or else the latest that has (not in this room, whose map has been seen)
const TT_CLASS = `(() => { const has = c => predictions.some(x => x.p === c.p && Number.isFinite(x.score)), late = [...MY_CLASSES].reverse(); return MY_CLASSES.find(c => c.p > NOW_P && has(c)) ?? late.find(c => has(c) && c.room !== '${roomNow()}') ?? late.find(has) ?? late[0]; })()`;
const LEAVES = {   // how each step leaves the app; the others leave it at ホーム
  3: `ttClose(); showView('home'); if (OPEN !== 'a') setOpen('a');`,
  4: `ttClose(); showView('home'); if (OPEN !== 'b') setOpen('b');`,
  5: `ttClose(); if (OPEN) setOpen(OPEN); showView('search'); for (let i = 0; i < 3 && !('b' in SR); i++) ${SR_PICK}?.click();`,
  6: `ttClose(); if (!(VIEW === 'room' && ROOM.tt)) { const c = ${TT_CLASS}; roomShow({ ...c, tt: true }, 'heat'); showView('room'); }`,
};
const press = s => [() => guide.find(s), () => guide.find(s)?.e.click()], pickOne = [() => guide.box(guide.run(SR_PICK)), () => guide.run(`${SR_PICK}?.click()`)];
const classRow = () => `.tt-row[data-p="${guide.run(TT_CLASS + '.p')}"]`;
const PATHS = {   // the finger: when it presses, where, and what that does
  2: [[1.3, () => { const c = guide.find('#cloud'); return c && { x: c.x + c.w * 0.4, y: c.y + 30 }; }]],
  3: [[1.1, ...press('#bandList .rk-b')]],
  4: [[0.9, ...press('#rkClose')], [2.2, ...press('#panelList .rk-b')]],
  5: [[0.9, () => guide.find('#rail-search'), RAIL_TAP('search')], [2.2, ...pickOne], [3.4, ...pickOne], [4.6, ...pickOne]],
  6: [[0.9, () => guide.find('#rail-room'), RAIL_TAP('room')], [2.6, () => guide.find(classRow()), () => guide.find(classRow())?.e.click()]],
  7: [[0.9, () => guide.find('#rail-home'), RAIL_TAP('home')]],
};
let tourAt = -1, tourLate = false;
function tour(k, t) {
  if (t === 0) tourAt = -1;
  if (!PDF && k > 0 && tourAt !== k) {
    if (guide.run(`typeof setOpen === 'function' && !!VIEW && ${k !== 6 || t > 3 || 'predictions.length > 0'}`) === true) {
      tourAt = k; tourLate = t > 0.3;   // the app came late: straight to how the step ends
      guide.run(LEAVES[tourLate ? k : k - 1] ?? TO_HOME); if (k === 5 && !tourLate) guide.run(`if ('p' in SR) srStart(true)`);
    } else { const im = guide.doc()?.querySelector('body > img'); if (im) { tourAt = k; tourLate = true; im.src = `img/${LEAVES[k] ? 'tour' + k : 'home'}.webp`; } }   // no connection: the photographs
  }
  if (tourAt === k && !tourLate && PATHS[k]) guide.path(t, PATHS[k]);
  guide.draw(); if (!PDF && k > 1 && (t === 0 || Math.floor(t * 5) !== Math.floor(prevT * 5))) tourWords(k);
}
function tourWords(k) {
  const d = guide.doc(), all = s => d ? $$(s, d).map(e => esc(e.textContent.trim())) : [], tx = s => all(s)[0] ?? '', on = guide.run('VIEW');
  const put = (id, html) => { const e = $(id); if (e.was !== html) e.innerHTML = e.was = html; };
  const top1 = (rows, what) => !rows ? '' : rows[0]?.[1]?.endsWith('%') ? `<small>いま、いちばん満足度が高い${what}</small><div class="top1"><b>${esc(rows[0][0])}</b><i>${esc(rows[0][1])}</i></div>` : '<small>3票集まると、順位がつく</small>';
  if (k === 2) { const n = guide.run('SATISFACTION'); put('#lv2', n != null ? `<b>${n}%</b>` : on ? '<small>3票集まると、数字が出る</small>' : ''); }
  if (k === 3) { const r = all('#bandList .rk-t'), v = all('#bandList .rk-v'); put('#lv3', on ? top1(r.length ? [[r[0], v[0]]] : [], '教室') : ''); }
  if (k === 4) put('#lv4', top1(guide.run('RANK_B'), '棟'));
  if (k === 5) { const a = all('.sr-u'), r = all('.sr-card .sr-room').slice(0, 3); put('#lv5', on ? `<dl class="qa">${['いつ使う？', '暑いのと寒いの、どっちが苦手？', 'どのあたりがいい？'].map((q, i) => `<dt>${q}</dt><dd>${a[i] ?? ''}</dd>`).join('')}</dl>${r.length ? `<small>授業の予定がない教室</small><div class="found">${r.map(x => `<span>${x}</span>`).join('')}</div>` : ''}` : ''); }
  if (k === 6) put('#lv6', on === 'room' ? `<small>${tx('#rmWhen')}</small><div class="top1"><b>${tx('#rmName')}</b></div><p class="say">${tx('#talkMain')}</p><small>いまの時間割は、見本のデータ</small>` : '');
  if (k === 7) { put('#lv7a', tx('#fitM') && `<b>${tx('#fitM')}</b><small>${tx('#fitS')}</small>`); put('#lv7b', tx('#wxM') && `<b>${tx('#wxM')}</b><small>${tx('#wxNow b')}　${tx('#wxNum')}</small>`); }
}

/* ───────── 03 the digest ───────── */
const CPS = [['坂がきつい', 210, 150, 58], ['忘れ物がどこに行ったか分からない', 810, 104, 40], ['学食が高い', 1240, 226, 62], ['学食がおいしくない', 90, 330, 46], ['移動が多い', 650, 236, 54],
  ['課題が多い', 1190, 384, 66], ['学費が高い', 400, 456, 64], ['変な人が多い', 1300, 640, 44], ['サークルが面白くない', 90, 606, 42], ['出会いがない', 960, 724, 54], ['就活が不安', 440, 736, 58],
  ['教室が|暑い', 580, 338, 66, 'hot'], ['教室が|寒い', 780, 532, 66, 'cold']].map(([text, x, y, size, key], i) => {
  const el = document.createElement('span'), [a, b] = text.split('|'); el.className = 'cp';
  el.innerHTML = b ? `<i>${a}</i>${b}` : a; el.style.fontSize = (key ? 170 : size) + 'px'; $('#complaints').append(el);
  return { el, x, y, size, key, i, pre: el.querySelector('i') };
});
const SWARM = Array.from({ length: 150 }, (_, i) => {
  const el = document.createElement('span'), c = CPS[i % 11]; el.textContent = c.el.textContent;
  const size = 20 + seeded(i) * 46; el.style.cssText = `font-size:${size}px;left:${-120 + seeded(i + 200) * 1640}px;top:${-10 + seeded(i + 400) * 880}px`; $('#swarm').append(el);
  return { el, a: 2.75 + seeded(i + 600) * 1.05, o: 0.25 + seeded(i + 800) * 0.6, z: 4.05 + seeded(i + 900) * 0.35 };
});
function digest(t) {
  const zoom = 1 + 0.10 * ioE(seg(t, 1, 4)) - 0.10 * ioE(seg(t, 4.1, 5.2)); $('#complaints').style.transform = `scale(${zoom})`; $('#swarm').style.transform = `scale(${1 + 0.22 * seg(t, 2.7, 4.5)})`;
  SWARM.forEach(s => { s.el.style.opacity = t < s.a || t > s.z ? 0 : (s.o * seg(t, s.a, s.a + 0.08)).toFixed(2); });
  for (const c of CPS) {
    const a = 0.95 + c.i * 0.15, inn = seg(t, a, a + 0.5), y = c.y + (1 - outE(inn)) * 60 + Math.sin(t * 0.9 + c.i * 2) * 5;
    if (!c.key) { const dim = 1 - 0.72 * seg(t, 4, 4.4), gone = seg(t, 4.9 + c.i * 0.05, 5.5 + c.i * 0.05); show(c.el, inn * dim * (1 - gone) * 0.9, `translate(${c.x}px,${y - gone * 46}px)`, gone * 12); continue; }
    c.w ??= c.pre.offsetWidth;
    const mv = ioE(seg(t, 5.1, 6.15)), hot = c.key === 'hot', fade = seg(t, 8.35, 8.85);
    const k0 = c.size / 170 * (1 + 0.22 * outE(seg(t, 4, 4.5))), x = lerp(c.x, hot ? 400 : 860, mv), yy = lerp(y, 520, mv);
    c.pre.style.width = `${c.w * (1 - ioE(seg(t, 4.85, 5.4)))}px`;
    c.el.style.color = `color-mix(in srgb, ${hot ? '#f08a52' : '#86c3e6'} ${100 * seg(t, 4, 4.4)}%, #f6f4ef)`; c.el.style.fontWeight = t > 4 ? 900 : 500;
    show(c.el, inn * (1 - fade), `translate(${x}px,${yy - fade * 30}px) scale(${lerp(k0, 1, mv)})`, fade * 10);
  }
  const ti = seg(t, 6.05, 6.6), tz = seg(t, 8.35, 8.85); show($('#dg-title'), ti * (1 - tz), `translateY(${(1 - outE(ti)) * 34 - tz * 30}px)`, (1 - ti) * 8 + tz * 10);
  const d = seg(t, 9, 9.22), burn = seg(t, 11.05, 11.6), decl = $('#dg-decl');
  show(decl, d * (1 - burn), `scale(${(1.6 - 0.6 * outE(seg(t, 9, 9.5)) + 0.035 * seg(t, 9.5, 11.6) + burn * 0.12).toFixed(4)})`, burn * 14);
  U.fire = t < 11.78 ? 0.02 + 0.30 * outE(seg(t, 7.9, 9)) * (t > 7.9) + 0.16 * seg(t, 9, 9.4) + 0.95 * inE(seg(t, 10.7, 11.75)) : 0; if (t < 7.9) U.fire = 0;
  motes.want.ember = t > 8 && t < 11.78 ? 70 : 0; if (t >= 11.78) motes.clear();
  shake(t < 9 ? 0 : 13 * (1 - seg(t, 9, 9.6)) + (t < 11.78 ? 7 * seg(t, 10.9, 11.7) : 0));
  CPS.forEach(c => at(0.95 + c.i * 0.15) && Sound.play('tick'));
  if (at(2.6)) Sound.play('rise'); if (at(4.05)) Sound.play('hit'); if (at(6.1)) Sound.play('boom'); if (at(7.9)) { Sound.play('flame'); Sound.loop('fire', true, 0.3); }
  if (at(9)) { Sound.play('boom'); Sound.play('hit'); } if (at(10.2)) Sound.play('flame', 0.5); if (at(11.78)) Sound.cut();
}

/* ───────── 05・22 a title out of the dark ───────── */
function title(el, t) {
  const k = seg(t, 0.15, 2.7); show(el, k ** 1.4, `scale(${(0.6 + 0.4 * outE(seg(t, 0, 3.1)) + 0.0045 * t).toFixed(4)})`, 18 * (1 - outE(k)));
  motes.want.ember = t > 2.5 ? 64 : 22; shake(6 * (1 - seg(t, 2.55, 3.2)) * (t > 2.55));
  if (at(0.05)) Sound.play('rise'); if (at(2.55)) Sound.play('boom');
}

/* ───────── 06 the bag and the phone, in black and white: the zip opens, the phone comes out, the bag's black swallows
   the picture, and the only light left is the phone's — which ends exactly on the QR slide ───────── */
const bagB = $('#bagB'), bagF = $('#bagF'), bagS = $('.bag-shadow'), ph = $('#ph3'), phIn = $('.ph3-in');
bagS.innerHTML = ART.bagShadow; $('.ph3-back').style.transform = 'translateZ(-22px) rotateY(180deg)';
for (let i = 1; i < 11; i++) { const e = document.createElement('i'); e.className = 'edge'; e.style.transform = `translateZ(${-22 + i * 2}px)`; $('.ph3-face').before(e); }
let bagO = -1;
function bag(t) {
  const o = 0.07 + 0.89 * ioE(seg(t, 1.1, 1.95)), inn = seg(t, 0.1, 0.9), up = ioE(seg(t, 2.05, 3.1)), burst = inE(seg(t, 3.1, 3.8));
  if (o !== bagO) { bagO = o; bagB.innerHTML = ART.bagBack(o); bagF.innerHTML = ART.bagFront(o); }
  const by = (1 - backE(inn)) * 830 + 195 * up, wob = Math.sin(t * 34) * 0.5 * seg(t, 1.1, 1.2) * (1 - seg(t, 1.85, 2));
  bagB.style.transform = bagF.style.transform = `translateY(${by.toFixed(1)}px) rotate(${wob.toFixed(2)}deg) scale(${(1 + 5.4 * burst).toFixed(3)})`;
  show(bagS, seg(t, 0.45, 0.95) * (1 - seg(t, 2.1, 2.7)), `translateY(${by.toFixed(1)}px)`); $('#s-bag').style.background = burst >= 1 ? '#000' : '';
  const mid = ioE(seg(t, 3.1, 4.4)), zoom = ioE(seg(t, 6.15, 7.3));
  const y = lerp(up > 0 ? lerp(525, 314, up) : 525 + by, 450, mid), s = lerp(lerp(0.6, 1.12, mid), 860 / 170, zoom), float = Math.sin(t * 1.7) * 5 * mid * (1 - seg(t, 5.6, 6.15));
  ph.style.transform = `translateY(${(y - 450 + float).toFixed(2)}px) scale(${s.toFixed(4)})`; ph.style.zIndex = t > 3.1 ? 4 : 2; ph.style.opacity = inn > 0.9 ? 1 : 0;
  const turnY = 174 + 22 * up * (1 - mid) + 186 * mid, front = Math.cos(turnY * Math.PI / 180) > 0, face = $('.ph3-face');   // said outright: a PDF does not hide back faces
  face.style.visibility = front ? '' : 'hidden'; if (PDF) $$('.edge').forEach(e => { e.style.visibility = front ? '' : 'hidden'; });
  phIn.style.transform = zoom >= 1 ? 'none' : `rotateZ(${(Math.sin(up * Math.PI) * -6 * (1 - mid)).toFixed(2)}deg) rotateX(${(Math.sin(mid * Math.PI) * 14).toFixed(2)}deg) rotateY(${turnY.toFixed(2)}deg)`;
  const lit = seg(t, 4.55, 4.7), look = seg(t, 5.0, 5.35), lock = outE(seg(t, 5.35, 5.8));
  $('.cam').style.opacity = lit; face.style.setProperty('--lit', (lit * (1 - seg(t, 6.15, 6.5))).toFixed(2)); face.style.background = zoom > 0.6 ? `rgb(${Array(3).fill(Math.round(255 * seg(zoom, 0.75, 0.97)))})` : '';
  $('.cam-qr').style.opacity = look; $('.cam-qr').style.filter = look < 1 ? `blur(${6 * (1 - look)}px)` : 'none';
  $$('.br').forEach((b, i) => { const d = (1 - lock) * 26, sx = i % 2 ? 1 : -1, sy = i > 1 ? 1 : -1; show(b, look * (1 - seg(t, 6.15, 6.5)), `translate(${sx * d}px,${sy * d}px)`); });
  $('.shutter').style.opacity = lit * (1 - seg(t, 6.15, 6.4));
  if (at(0.7)) Sound.play('hit'); if (at(1.1)) Sound.play('zip'); if (at(3.55)) Sound.play('boom'); if (at(4.55)) Sound.play('bell'); if (at(5.75)) { Sound.play('tick'); Sound.play('tick', 0.09); }
}

/* ───────── 08 hot, or cold? ───────── */
const hotEl = $('.cry.hot'), hotT = $('.cry.hot span'), coldEl = $('.cry.cold');
const frostEl = $('.cry .frost'), flameEl = $('.cry .flame'), shardC = $('#shards').getContext('2d');
const SHARDS = Array.from({ length: 26 }, (_, i) => {   // 暑い。 broken into wedges around its middle, near and far
  const n = 13, a = (i % n) / n * Math.PI * 2 + (i >= n ? 0.24 : 0), b = a + Math.PI * 2 / n, m = (a + b) / 2, far = i >= n, near = 190 + seeded(i % n) * 170, p = (r, w) => [800 + Math.cos(w) * r, 450 + Math.sin(w) * r * 0.62];
  return { pts: far ? [p(near, a), p(1500, a), p(1500, b), p(near, b)] : [[800, 450], p(near, a), p(near, b)], cx: 800 + Math.cos(m) * (far ? 480 : 130), cy: 450 + Math.sin(m) * (far ? 180 : 70), dx: Math.cos(m) * (380 + seeded(i + 50) * 620), dy: Math.sin(m) * (280 + seeded(i + 90) * 420), r: (seeded(i + 130) - 0.5) * 2.2 };
});
let wordPic = null;
function word() {   // the frozen 暑い。 as a picture, once
  if (wordPic) return wordPic; const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 900; const c = cv.getContext('2d');
  c.font = '900 400px "Noto Sans JP"'; c.letterSpacing = '-16px'; c.fillStyle = '#e6f5fd'; const m = c.measureText('暑い。');
  c.fillText('暑い。', hotT.offsetLeft + 72, hotT.offsetTop + 200 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2); return wordPic = cv;
}
function shatter(t) {
  shardC.clearRect(0, 0, 1600, 900); if (t < 0 || t > 0.95) return; const pic = word(), b = outE(seg(t, 0, 1.1)); shardC.globalAlpha = 1 - seg(t, 0.2, 0.9);
  for (const s of SHARDS) { shardC.save(); shardC.translate(s.cx + s.dx * b, s.cy + s.dy * b + 300 * t * t); shardC.rotate(s.r * b); shardC.translate(-s.cx, -s.cy); shardC.beginPath(); s.pts.forEach(([x, y], i) => i ? shardC.lineTo(x, y) : shardC.moveTo(x, y)); shardC.closePath(); shardC.clip(); shardC.drawImage(pic, 0, 0); shardC.restore(); }
  shardC.globalAlpha = 1;
}
function ask(k, t) {
  const pulse = $('.pulse'), flash = $('.flash');
  if (k === 1) { const p = t % 1.02; if (t === 0 || Math.floor(prevT / 1.02) !== Math.floor(t / 1.02)) Sound.play('beat'); pulse.style.opacity = (Math.exp(-p * 6) * 0.9 + Math.exp(-Math.abs(p - 0.25) * 11) * 0.5).toFixed(3); } else pulse.style.opacity = 0;
  const cool = k < 3 ? 0 : k === 3 ? t : 9; frostEl.style.opacity = seg(cool, 0.1, 0.7); flameEl.style.opacity = 1 - seg(cool, 0.45, 1.15); shatter(k === 4 ? t : -1);
  U.fire = k < 2 ? 0 : k === 2 ? 0.62 * outE(seg(t, 0, 0.55)) + 0.035 * Math.sin(T * 1.3) : 0.62;
  U.ice = k < 3 ? 0 : k === 3 ? outE(seg(t, 0, 1.5)) : 1; U.split = k === 5 ? 1 : 0;
  motes.want.ember = k === 2 ? 120 : k === 5 && t < 1.9 ? 60 : 0; motes.want.frost = k === 3 || k === 4 ? 60 : 0; if (k === 3 && prevT === 0) motes.list = motes.list.filter(p => p.k !== 'ember' || Math.random() < 0.3);
  if (k === 2) { const i = seg(t, 0, 0.09); show(hotEl, i, `scale(${(1 + 0.75 * (1 - outE(seg(t, 0, 0.45))) + 0.012 * Math.sin(T * 5) + 0.01 * t / 3).toFixed(4)})`); flash.style.opacity = 0.75 * (1 - seg(t, 0, 0.28)); flash.style.background = '#ffd9a0'; shake(20 * (1 - seg(t, 0, 0.8)) + 1.4); }
  else if (k === 3) { show(hotEl, 1, 'scale(1)'); flash.style.opacity = 0; shake(3 * (1 - seg(t, 0, 0.2))); }
  else if (k === 4) {
    hotEl.style.opacity = 0;
    show(coldEl, seg(t, 0.05, 0.16), `scale(${(1 + 0.55 * (1 - outE(seg(t, 0.04, 0.6))) + 0.006 * t).toFixed(4)})`); flash.style.background = '#e9f7ff'; flash.style.opacity = 0.85 * (1 - seg(t, 0, 0.35)); shake(16 * (1 - seg(t, 0, 0.6)));
  } else if (k === 5) {
    hotEl.style.opacity = 0; show(coldEl, 1 - seg(t, 0, 0.3), `scale(${1.02 + 0.6 * inE(seg(t, 0, 0.35))})`);
    U.fire = 0.95; U.x = t < 0.55 ? lerp(-0.12, 0.6, inE(seg(t, 0.05, 0.55))) : 0.5 + 0.10 * Math.cos((t - 0.55) * 9) * Math.exp(-(t - 0.55) * 2.6); U.open = 1.12 * ioE(seg(t, 1.75, 3.1));
    flash.style.background = '#fff'; flash.style.opacity = t < 0.5 ? 0 : 0.9 * (1 - seg(t, 0.52, 0.95)); shake(t < 0.5 ? 0 : 22 * (1 - seg(t, 0.5, 1.5)) + 2.5 * (1 - seg(t, 1.5, 2.6)));
    stage.classList.add('opening'); motes.cv.style.opacity = 1 - seg(t, 2.2, 2.9);
  }
  // the words, the pieces and the app behind the ice are painted before they are needed: no stutter when they come
  if (k === 4 || (k === 3 && t > 1.7)) stage.classList.add('opening');
  if (k < 2) { hotEl.style.opacity = k ? 0.002 : 0; flash.style.opacity = 0; } if (k < 4) coldEl.style.opacity = k > 1 ? 0.002 : 0; if (k === 3 && prevT < 1.3 && t >= 1.3) word();
  if (k === 5) { if (at(0.05)) Sound.play('flame'); if (at(0.5)) { Sound.play('boom'); Sound.play('crack'); } if (at(1.75)) Sound.play('rise'); }
}

/* ───────── 12 the votes gather into the map ───────── */
const HZ = [[17.4, 285.2], [90.1, 285.2], [162.8, 285.2], [235.5, 285.2], [17.4, 347.6], [90.1, 347.6], [162.8, 347.6], [235.5, 347.6], [17.4, 410], [90.1, 410], [162.8, 410], [235.5, 410], [17.4, 472.3], [90.1, 472.3], [162.8, 472.3], [235.5, 472.3]];   // the zones in img/heat.webp (390 wide)
// mostly cold, as that day's votes in the picture were
const DOTS = Array.from({ length: 96 }, (_, i) => { const z = i % 16, a = seeded(i + 11) * Math.PI * 2; return { z, x0: 1115 + Math.cos(a) * (560 + seeded(i) * 420), y0: 420 + Math.sin(a) * (420 + seeded(i + 40) * 260), a: 0.35 + seeded(i + 70) * 1.25, r: 5 + seeded(i + 5) * 5, c: seeded(i + 77) < (z === 11 ? 0.5 : 0.2) ? '#ee8a5a' : ['#4a87a7', '#7d9fd0', '#8fbbd1'][i % 3], jx: (seeded(i + 21) - 0.5) * 44, jy: (seeded(i + 31) - 0.5) * 34 }; });
let paperC = null;
function solve(t) {
  $$('#s-solve h1 span').forEach((e, i) => { const k = seg(t, [0.2, 1.7, 3.0][i], [0.2, 1.7, 3.0][i] + 0.6); show(e, k, `translateY(${(1 - outE(k)) * 30}px)`); });
  const side = outE(seg(t, 3.0, 4.0)), inn = outE(seg(t, 0, 0.7));
  show($('.sh-c'), inn, `translateY(${(1 - inn) * 60}px)`); show($('.sh-l'), side, `translate(${-262 * side}px,46px) scale(.86)`); show($('.sh-r'), side, `translate(${262 * side}px,46px) scale(.86)`);
  const cv = $('#cover').getContext('2d'), img = $('.sh-c img');
  if (!paperC && img.complete && img.naturalWidth) { const p = document.createElement('canvas'); p.width = p.height = 1; const q = p.getContext('2d'); q.drawImage(img, 540, 1450, 1, 1, 0, 0, 1, 1); const [r, g, b] = q.getImageData(0, 0, 1, 1).data; paperC = `rgb(${r},${g},${b})`; }
  cv.clearRect(0, 0, 390, 800); cv.fillStyle = paperC ?? '#fdfaef';
  HZ.forEach(([x, y], i) => { cv.globalAlpha = 1 - seg(t, 1.75 + i * 0.055, 2.15 + i * 0.055); cv.beginPath(); cv.roundRect(x + 2, y + 2, 63.1, 51.4, 4); cv.fill(); });
  cv.globalAlpha = 1 - seg(t, 2.6, 3); cv.fillRect(18, 722, 280, 58); cv.globalAlpha = 1;
  const g = $('#gather').getContext('2d'); g.clearRect(0, 0, 1600, 900); const s = 332 / 390;
  DOTS.forEach(d => { const k = ioE(seg(t, d.a, d.a + 0.95)), gone = seg(t, 1.85 + d.z * 0.055, 2.3 + d.z * 0.055); if (t < d.a || gone >= 1) return;
    const x1 = 949 + (HZ[d.z][0] + 33) * s + d.jx, y1 = 66 + (HZ[d.z][1] + 28) * s + d.jy; g.globalAlpha = seg(t, d.a, d.a + 0.2) * (1 - gone); g.fillStyle = d.c;
    g.beginPath(); g.arc(lerp(d.x0, x1, k), lerp(d.y0, y1, k) - Math.sin(k * Math.PI) * 50, d.r, 0, 7); g.fill(); });
  g.globalAlpha = 1;
}

/* ───────── 14 one vote ───────── */
function oneVote(k, t) {
  const el = $('.one'), up = outE(seg(t, 0, 2)), go = inE(seg(t, 0, 0.6));
  if (k === 0) show(el, up, `translate(${Math.sin(t * 0.8) * 14}px,${(1 - up) * 420 + Math.sin(t * 1.3) * 9}px) scale(${1 + 0.09 * Math.sin(t * 2.6)})`);
  else show(el, k > 1 ? 0 : 1 - seg(t, 0.5, 1.0), `scale(${lerp(1, 2.6, go)})`);
}

/* ───────── 15・16 the system: one picture throughout. A step leaves what is being talked about and pales the rest.
   The boxes are in the picture's own pixels (img/system.webp, 2000 × 1125): x, y, right, bottom ───────── */
const BOX = {
  student: [60, 372, 294, 597], access: [284, 440, 394, 506], app: [414, 174, 784, 803], pages: [383, 102, 815, 821], langs: [446, 322, 752, 516], lib: [496, 560, 704, 656],
  vote: [774, 324, 1050, 388], fetch: [774, 418, 1050, 480], fn: [1040, 288, 1565, 540], use: [1280, 530, 1430, 584], db: [1040, 574, 1565, 696],
  event: [1280, 246, 1440, 300], live: [1040, 175, 1565, 254], push: [774, 172, 1050, 232], weather: [774, 712, 1050, 772], edge: [1040, 702, 1565, 804], ask: [1554, 712, 1740, 772], meteo: [1727, 685, 1940, 821],
};
const SPOTS = { '15.1': ['student', 'access', 'app', 'vote', 'fn'], '15.2': ['fn', 'use', 'db'], '15.3': ['fn', 'event', 'live', 'push', 'fetch', 'app'], '15.4': ['app', 'weather', 'edge', 'ask', 'meteo'], '16.0': ['langs'], '16.1': ['fn', 'use', 'db', 'edge'], '16.2': ['lib', 'push', 'live'] };
$('#spot').innerHTML = Object.entries(SPOTS).map(([k, on], i) => `<mask id="sp${i}"><path fill="#fff" d="M0 0H2000V1125H0z"/>${on.map(n => { const [x, y, x2, y2] = BOX[n]; return `<rect x="${x}" y="${y}" width="${x2 - x}" height="${y2 - y}" rx="18"/>`; }).join('')}</mask><rect class="dim" data-k="${k}" width="2000" height="1125" mask="url(#sp${i})"/>`).join('');
const spot = key => $$('#spot .dim').forEach(e => e.classList.toggle('lit', e.dataset.k === key));

/* ───────── 20〜23 the finale ───────── */
function again(k, t) {
  const el = $('#s-again h2'); motes.want.ember = k === 1 ? 26 : 0;
  if (k === 0) return show(el, 0); if (k === 1) { const o = seg(t, 0, 0.9); show(el, o, `scale(${(0.96 + 0.04 * outE(o) + 0.004 * t).toFixed(4)})`, 9 * (1 - outE(o))); if (at(0.1)) Sound.play('boom'); }
  else { const o = ioE(seg(t, 0, 2.2)); show(el, 1 - o, `translateY(${-o * 26}px)`, o * 11); }
}
let countTo = null;
function count(t) {
  const big = $('#cntN'); if (countTo == null && people() != null) { SCENES[21].enter(); bt = 0; }   // the number came late
  const n = countTo, k = seg(t, 0.9, 3.3), e = 1 - (1 - k) ** 3; show($('#cntL'), seg(t, 0.1, 0.8)); const pop = 1 + 0.10 * (1 - outE(seg(t, 3.3, 3.9))) * (t > 3.3);
  show($('.cnt'), seg(t, 0.6, 0.9), `scale(${pop.toFixed(4)})`); if (n == null) return;
  const v = String(Math.round(n * e)); if (big.textContent !== v) { big.textContent = v; Sound.play('tick'); }
  if (at(3.3)) Sound.play('boom'); shake(t > 3.3 ? 8 * (1 - seg(t, 3.3, 3.9)) : 0);
}
const turn = $('.turn'), wasEl = $('.turn .was'), nowEl = $('.turn .now');
[wasEl, nowEl].forEach(e => { e.innerHTML = [...e.textContent].map(c => `<span class="c">${c}</span>`).join(''); });
function vow(k, t) {
  const el = $('#t-vote');
  if (k === 0) { show(el, 0); motes.want.ember = 0; return; }
  if (k === 1) title(el, t); else { show(el, 1, 'scale(1.015)', 0); motes.want.ember = 64; if (at(0.05)) Sound.play('rise'); if (at(1.5)) Sound.play('boom'); }
  turn.style.width = `${(k === 2 ? nowEl : wasEl).offsetWidth}px`;
  $$('.c', wasEl).forEach((c, i) => { const o = k < 2 ? 0 : seg(t, i * 0.12, 0.7 + i * 0.12); show(c, 1 - o, `translateY(${-o * 24}px)`, o * 14); });
  $$('.c', nowEl).forEach((c, i) => { const o = k < 2 ? 0 : seg(t, 0.75 + i * 0.16, 1.6 + i * 0.16); show(c, o, `translateY(${(1 - outE(o)) * 24}px)`, (1 - o) * 14); });
}
function reiwa(k, t) {
  const t0 = k ? 99 : t, a = seg(t0, 0.1, 1.3), b = seg(t0, 1.1, 2.9), c = k ? seg(t, 0.1, 1.7) : 0, el = $('.rw-l');
  show($('.rw-s'), a, `translateY(${(1 - outE(a)) * 14}px)`, 6 * (1 - a)); show(el, b, `scale(${(0.93 + 0.07 * outE(b)).toFixed(4)})`, 12 * (1 - outE(b))); show($('.rw-e'), c, '', 7 * (1 - c));
  const m = outE(seg(t0, 0.6, 5)), w = Math.sin(T * 0.5) * 24; show($('.beam.r'), m, `translateX(${-300 + 420 * m + w}px) rotate(-5deg)`); show($('.beam.b'), m, `translateX(${300 - 420 * m - w}px) rotate(5deg)`);
  motes.want.ember = 26; if (!k && at(1.2)) Sound.play('boom');
}

/* ───────── the scenes: how many steps, what runs, which steps go on by themselves (after so many seconds) ───────── */
const SCENES = {
  1: { n: 1 }, 2: { n: 1 },
  3: { n: 1, auto: { 0: 12.1 }, say: 8.9, run: (k, t) => digest(t) },
  4: { n: 1, loop: ['drone', 0.05] },
  5: { n: 1, loop: ['drone', 0.10], run: (k, t) => title($('#t-you'), t) },
  6: { n: 1, auto: { 0: 7.35 }, run: (k, t) => bag(t) },
  7: { n: 1 },
  8: { n: 6, auto: { 5: 3.15 }, run: ask, enter: k => { if (k === 2) { Sound.play('flame'); Sound.play('boom'); Sound.loop('fire', true, 0.34); } if (k === 3) { U.tf = T; Sound.cut(); Sound.play('freeze'); Sound.loop('wind', true, 0.05); } if (k === 4) Sound.play('crack'); if (k === 5) Sound.quiet(); } },
  9: { n: 5, run: demo, enter: k => { if (k < 2) demoReset(); if (k > 2) demoVote(); appMode(k === 4 ? 'heat' : 'vote'); glide($('#dev'), 1350); } },
  10: { n: 2 }, 11: { n: 4 }, 12: { n: 1, run: (k, t) => solve(t) }, 13: { n: 5 },
  14: { n: 8, run: (k, t) => { oneVote(k, t); tour(k, t); }, enter: k => { const s = $('#s-one'); s.dataset.goal = k < 2 ? 0 : k < 3 ? 1 : k < 6 ? 2 : 3; $$('.ft', s).forEach(e => e.classList.toggle('now', +e.dataset.k === k)); if (k) glide($('#dev2'), k === 7 ? 2500 : 1500); } },
  15: { n: 5, enter: k => spot(`15.${k}`) }, 16: { n: 4, enter: k => spot(`16.${k}`) }, 17: { n: 1 }, 18: { n: 2 }, 19: { n: 1 },
  20: { n: 3, loop: ['drone', 0.07], run: again },
  21: { n: 1, loop: ['drone', 0.07], run: (k, t) => count(t), enter: () => { countTo = people(); const has = countTo != null; $('#cntN').textContent = has ? '0' : ''; $('#cntU').innerHTML = has ? '名' : todo('教室を決めると、当日の人数が出る'); motes.clear(); if (has) motes.points(Math.min(countTo, 240)); } },
  22: { n: 3, loop: ['drone', 0.09], run: vow },
  23: { n: 2, loop: ['drone', 0.09], run: reiwa },
  24: { n: 1 },
};
const BEATS = Object.entries(SCENES).flatMap(([s, c]) => Array.from({ length: c.n }, (_, k) => ({ s: +s, k, auto: c.auto?.[k] })));
const beatOf = (s, k = 0) => BEATS.findIndex(b => b.s === s && b.k === k);
const CUT = new Set([3, 4, 7, 8, 9]);   // these come at once; the others fade

function go(i, jump) {
  const b = BEATS[i]; if (!b) return; const prev = BEATS[cur], c = SCENES[b.s], sec = secOf(b.s), old = prev && secOf(prev.s), same = old === sec && !jump;   // 15 and 16 are one picture
  cur = i; bt = 0; prevT = 0; landed = false; stage.dataset.s = b.s; if (!same || b.k < 3) stage.classList.remove('opening'); $('#veil').style.opacity = 0; motes.cv.style.opacity = ''; shake(0);
  stage.classList.toggle('cut', CUT.has(b.s) || !!jump);
  if (!same) {
    calm(); if (b.s !== 9 || jump) motes.clear(); motes.want = { ember: 0, frost: 0 };
    if (jump) Sound.quiet(); else Object.keys(Sound.loops).forEach(n => n !== c.loop?.[0] && Sound.loop(n, false));
    SECS.forEach(e => e.classList.remove('leaving', 'on')); if (!jump && old && old !== sec && sec.matches('.paper')) { old.classList.add('leaving'); setTimeout(() => old.classList.remove('leaving'), 640); }
    sec.classList.add('reset');
  }
  sec.dataset.now = b.s; sec.dataset.step = b.k; for (let k = 0; k < 8; k++) sec.classList.toggle('k' + k, k <= b.k);
  c.run?.(b.k, 0); void sec.offsetWidth; sec.classList.remove('reset'); void sec.offsetWidth; sec.classList.add('on');
  if (c.loop) Sound.loop(c.loop[0], true, c.loop[1]);
  c.enter?.(b.k);
  // the app and the count get ready one slide early
  if (b.s >= 6 && b.s <= 9) openApp('#app', 'room'); if (b.s === 13 || b.s === 14) openApp('#app2', 'home');
  if (!same) { if (b.s === 7 && !PDF && slotNow()) { live.lock = { date: todayJST(), slot: slotNow() }; try { sessionStorage.setItem('slides-lock', JSON.stringify(live.lock)); } catch (e) {} } if (b.s >= 7 && b.s <= 9) { if (!live.on) { live.on = true; watch(true); } } else if (live.on) { live.on = false; watch(false); poll(); } if (b.s === 20 || (b.s === 21 && jump)) poll(); }
  if (!PDF) history.replaceState(null, '', `#${b.s}.${b.k}`);
  $('#barName').textContent = `${SCRIPT[b.s][0]}　${b.k + 1}/${c.n}`; line = 0; capShow();
}

/* the script as subtitles (P): the one line to say now, in a strip of its own under the slide. While they show, → goes
   to the next line, and turns the slide after the last one; a scene that runs by itself is not held up by its lines */
const cap = $('#cap'); let line = 0;
function capLines(b) {   // what is said in this step, each line with what to do before and after it
  const out = [], first = [];
  for (const l of SCRIPT[b.s][b.k + 1].split('\n')) {
    const [, draft, who, text] = l.match(/^[\d-]*\s*(〔案〕)?\s*(A・B|A|B)?(.*)$/);
    if (who) out.push({ who, text: text.trim().replace(/^「([^]*)」$/, '$1'), draft: !!draft, pre: out.length ? [] : first, post: [] }); else (out.length ? out.at(-1).post : first).push(text.trim().replace(/^［([^]*)］$/, '$1'));
  }
  return out.length ? out : [{ who: '', text: '', pre: [], post: first }];
}
function capShow() {
  if (cap.hidden) return; const b = BEATS[cur], ls = capLines(b), l = ls[line], end = line === ls.length - 1, does = [...l.post];
  if (b.auto) does.push('自動で進む'); else if (end && cur < BEATS.length - 1 && !does.some(x => x.includes('→'))) does.push('→ 次の画面');
  const [who, say] = cap.firstElementChild.children; who.textContent = l.who; who.className = l.who ? 'w' + l.who[0] : ''; say.textContent = l.text;
  cap.lastElementChild.innerHTML = [...l.pre.map(x => `先に：${esc(x)}`), ...does.map(esc)].join('　／　') + (l.draft ? '<em>案</em>' : '');
  cap.classList.toggle('mute', !l.text); cap.style.setProperty('--k', 1); for (let k = 1; cap.scrollHeight > cap.clientHeight && k > 0.5; k -= 0.05) cap.style.setProperty('--k', k.toFixed(2));
}
let landed = false;   // the slide came by itself a moment ago: a → meant for the one before must not skip its first line
function next() { const b = BEATS[cur]; if (landed && bt < 0.4) return; if (!cap.hidden && !b.auto && line < capLines(b).length - 1) { line++; capShow(); } else go(cur + 1); }
function back() {
  if (!cap.hidden && line > 0) { line--; return capShow(); }
  let i = cur - 1; while (i > 0 && BEATS[i].auto) i--; go(Math.max(0, i), true); if (!cap.hidden) { line = capLines(BEATS[cur]).length - 1; capShow(); }
}

function tick(dt) {
  const b = BEATS[cur]; if (!b) return; T += dt; prevT = bt; bt += dt;
  SCENES[b.s].run?.(b.k, bt); els.draw(T, dt); motes.draw(T, dt);
  cap.classList.toggle('wait', bt < (SCENES[b.s].say ?? 0));   // its moment is still to come
  if (b.auto && bt >= b.auto && !PDF) { go(cur + 1); landed = true; }
}
let last = performance.now(), clock0 = 0;
function frame(now) { const dt = Math.min(0.1, (now - last) / 1000); last = now; if (!paused) tick(dt); if (clock0) { const s = Math.floor((now - clock0) / 1000); $('#clock').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; } requestAnimationFrame(frame); }

/* ───────── what content.js fills in ───────── */
function fill() {
  $('#qr').innerHTML = $('.cam-qr').innerHTML = qrSvg(voteUrl());
  $('#reqName').textContent = saved('req') || CONTENT.requester || 'T3';
  $('#reqQuote').innerHTML = orTodo(CONTENT.requesterQuote, 'T3 の要望の言葉');
  const r = CONTENT.review;
  $('#rvN').innerHTML = r.people == null ? todo('人数') : `${esc(r.people)}<small>名</small>`; $('#rvWho').innerHTML = orTodo(r.who, '検証対象'); $('#rvHow').innerHTML = orTodo(r.method, '検証方法');
  $('#rvGoals').innerHTML = r.goals.map(g => `<div><h3>${esc(g.goal)}<span>${esc(g.ask)}</span><b>${g.value == null ? todo('結果') : `${esc(g.value)}%`}</b></h3><div class="rv-bar${g.value == null ? ' none' : ''}"><i data-w="${g.value ?? 0}" style="width:${+g.value || 0}%"></i></div></div>`).join('');
  $('#rvVoice').innerHTML = orTodo(r.voice, '実際の意見');
  $('#fbSaid').innerHTML = orTodo(CONTENT.feedback.said, '実際にもらった言葉'); $('#fbDone').innerHTML = orTodo(CONTENT.feedback.done, '進めたこと');
  $('#nx').innerHTML = CONTENT.next.map(n => `<li><b>${esc(n.issue)}</b><i></i><span>${esc(n.plan)}</span></li>`).join('');
}
$('.bk-room').innerHTML = ART.classroom(); $$('.fig').forEach(e => { e.innerHTML = ART.three[e.dataset.art]; });
const fit = () => document.documentElement.style.setProperty('--scale', Math.min(innerWidth / 1600, (innerHeight - cap.offsetHeight) / 900));
addEventListener('resize', () => { fit(); if (cur >= 0) capShow(); }); fit(); fill();

/* ───────── the presenter ───────── */
const menu = $('#menu');
const ACT = {
  next, prev: back, restart: () => { menu.close(); go(0, true); clock0 = 0; $('#clock').textContent = '0:00'; },
  pause: () => { paused = !paused; $('[data-do=pause]').textContent = paused ? '続ける' : '一時停止'; if (Sound.ac) paused ? Sound.ac.suspend() : Sound.ac.resume(); },
  sound: () => { Sound.mute(!Sound.muted); $('[data-do=sound]').textContent = Sound.muted ? '音を出す' : '音を切る'; },
  cap: () => { cap.hidden = !cap.hidden; body.classList.toggle('cap', !cap.hidden); line = 0; fit(); capShow(); },
  menu: () => { if (menu.open) return menu.close(); $('#inRoom').value = saved('room') || CONTENT.room || ''; $('#inReq').value = saved('req'); $('#inN').value = saved('n'); poll(); menu.showModal(); },
  full: () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(),
  blank: () => body.classList.toggle('blank'),
};
const KEYS = { ArrowRight: 'next', ' ': 'next', PageDown: 'next', Enter: 'next', ArrowLeft: 'prev', PageUp: 'prev', Backspace: 'prev', m: 'pause', s: 'sound', p: 'cap', o: 'menu', f: 'full', b: 'blank', Home: 'restart' };
function keys(e) {
  if (menu.open || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
  const a = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (!a || (e.repeat && a !== 'next')) return;
  if (e.repeat) return e.preventDefault(); if (e.target.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) return;
  e.preventDefault(); act(a);
}
function act(a) { Sound.start(); if (a === 'next' && !clock0) clock0 = performance.now(); if ((a === 'next' || a === 'prev') && body.classList.contains('blank')) return ACT.blank(); ACT[a](); }
if (!PDF) {
  addEventListener('keydown', keys);
  document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) { act(b.dataset.do); b.blur(); return; } if (e.target.closest('#stage') && !e.target.closest('.device')) act('next'); });
  document.addEventListener('fullscreenchange', () => body.classList.toggle('show', !!document.fullscreenElement));
  document.addEventListener('mousemove', e => body.classList.toggle('near', e.clientY > innerHeight - 110));
  const keep = (id, k) => $(id).addEventListener('change', e => { store.set('slides-' + k, e.target.value.trim()); fill(); $('#app').dataset.src = $('#app2').dataset.src = ''; live.n = null; poll(); });
  keep('#inRoom', 'room'); keep('#inReq', 'req'); keep('#inN', 'n');
  $('#btnBase').onclick = async () => { await poll(); store.set('slides-' + baseKey(), String(live.n ?? 0)); liveShow(); };
  $('#scenes').innerHTML = Object.keys(SCENES).map(s => `<button data-go="${s}">${String(s).padStart(2, '0')}　${esc(SCRIPT[s][0])}</button>`).join('');
  $('#scenes').onclick = e => { const s = e.target.dataset.go; if (s) { menu.close(); Sound.start(); go(beatOf(+s), true); } };
}

/* ───────── the PDF: one still for each thing the talk shows ───────── */
const STILLS = [[1, 0, 1], [2, 0, 1], [3, 0, 3.95], [3, 0, 7.4], [3, 0, 10.4], [5, 0, 4.5], [6, 0, 2.75], [6, 0, 5.95], [7, 0, 0.1], [8, 2, 1.6], [8, 3, 0.75], [8, 4, 1.5], [8, 5, 1.35], [9, 0, 1], [9, 4, 1], [10, 1, 2], [11, 3, 2], [12, 0, 5], [13, 3, 2], [13, 4, 2],
  [14, 0, 2], [14, 2, 2], [14, 3, 2], [14, 4, 2], [14, 5, 2], [14, 6, 2], [14, 7, 3], [15, 0, 2], [17, 0, 2], [18, 1, 2], [19, 0, 2], [20, 1, 2.5], [21, 0, 5], [22, 1, 4], [22, 2, 4], [23, 1, 3], [24, 0, 3]];
function still(s, k, t) { go(beatOf(s, k), true); if (s === 8 && k > 3) U.tf = T; const n = Math.max(1, Math.round(t * 30)); for (let i = 0; i < n; i++) { T += t / n; prevT = bt; bt += t / n; SCENES[s].run?.(k, bt); motes.draw(T, t / n); } els.draw(T, 0); }
function pages() {
  const out = document.createElement('div'); out.id = 'pages'; els.size(1600, 900); stage.classList.add('reset'); $('#liveN').textContent = people() ?? '—';
  for (const [s, k, t] of STILLS) {
    still(s, k, t); const page = document.createElement('div'); page.className = 'page';
    const sec = secOf(s), copy = sec.cloneNode(true), src = $$('canvas', sec);
    $$('canvas', copy).forEach((c, i) => c.getContext('2d').drawImage(src[i], 0, 0));
    $$('iframe', copy).forEach(f => { const im = new Image(); im.src = `img/${f.id === 'app2' ? (LEAVES[k] ? 'tour' + k : 'home') : k === 4 ? 'heat' : 'vote'}.webp`; im.className = 'app-still'; f.replaceWith(im); });
    if (sec.matches('.film') && (els.on || motes.list.length)) {   // the flames and lights, as one photograph
      const d = document.createElement('canvas'), c = d.getContext('2d'); d.width = 1600; d.height = 900; c.fillStyle = '#050608'; c.fillRect(0, 0, 1600, 900);
      if (els.on) c.drawImage(els.cv, -40, -22.5, 1680, 945); c.drawImage(motes.cv, 0, 0); const im = new Image(); im.src = d.toDataURL('image/jpeg', 0.9); im.className = 'fx-still'; page.append(im);
    }
    page.append(copy); out.append(page);
  }
  body.classList.add('pdf'); stage.remove(); $('#bar').remove(); body.append(out);
  Promise.all($$('img', out).map(i => i.decode().catch(() => {}))).then(() => { document.title = 'PBL概論_最終発表_T1_瀬戸内レモンシュー'; body.dataset.ready = '1'; });
}

window.DECK = { go: (s, k = 0) => go(beatOf(s, k), true), still: (s, k, t) => { paused = true; still(s, k, t); }, next, beats: BEATS, stills: STILLS, state: () => ({ ...BEATS[cur], bt, n: people() }), live };
document.fonts.ready.then(async () => {
  await Promise.all(['900 170px "Noto Sans JP"', '700 40px "Noto Sans JP"', '500 40px "Noto Sans JP"', '800 118px "Shippori Mincho B1"', '600 50px "Shippori Mincho B1"'].map(f => document.fonts.load(f, '暑い寒い学生運動を起こします。あなたと共に一票で令和の座ったままでも参加できる、まずは温度から').catch(() => {})));
  Object.assign(U, { fire: 0.5, ice: 0.5, gain: 0.004 }); els.draw(1, 0); calm();   // the shader is ready before the first flame
  if (PDF) { await Promise.all($$('img').map(i => i.decode().catch(() => {}))); return pages(); }
  const [s, k] = location.hash.slice(1).split('.').map(Number), i = beatOf(s, k || 0); go(i > 0 && !BEATS[i].auto ? i : i > 0 ? beatOf(s, 0) : 0, true); last = performance.now(); requestAnimationFrame(frame); stage.focus();
});
})();
