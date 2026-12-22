/* art — the drawings: a classroom seen from its last row, three students, the bag the phone comes out of. Thin navy
   lines and flat colour, to sit next to the student drawn for the midterm deck (img/person.png). */
const ART = (() => {
  const INK = '#22323d', SKIN = '#f3d9c4', CREAM = '#f5ecdb', NAVY = '#2d404d';
  const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
  // −1 hot … 0 … +1 cold
  const feel = f => f < 0 ? mix(CREAM, '#ec8a5c', -f) : mix(CREAM, '#6fa3c2', f);

  /* someone sitting with their back to us, by the middle of their shoulders */
  function back(x, y, s, f, hair) {
    const c = feel(f), hot = f < -0.6, cold = f > 0.6;
    const cut = hair === 1 ? 'M-27 -20C-29 -52 -14 -62 0 -62C15 -62 30 -52 28 -20C29 -2 26 12 21 20C10 25 -11 25 -21 20C-26 11 -28 -3 -27 -20Z'
      : hair === 2 ? 'M-25 -22C-28 -50 -14 -61 1 -61C17 -61 28 -49 26 -23C25 -6 15 4 0 4C-14 4 -23 -6 -25 -22ZM-6 -60C-10 -76 12 -78 9 -60'
      : 'M-25 -23C-29 -50 -15 -62 1 -61C18 -62 28 -49 25 -23C25 -6 14 3 0 3C-14 3 -24 -6 -25 -23Z';
    return `<g transform="translate(${x} ${y}) scale(${s})" stroke="${INK}" stroke-width="${2.6 / s ** 0.6}" stroke-linejoin="round" stroke-linecap="round">
      <path d="M-9 -8V14H10V-8" fill="${SKIN}"/>
      <path d="M-56 96C-58 42 -44 20 -17 11C-8 17 8 17 17 11C44 20 58 42 56 96Z" fill="${c}"/>
      ${cold ? `<path d="M-24 14C-22 1 22 1 24 14C24 25 -24 25 -24 14ZM10 20L19 58L31 54L21 18" fill="#dcebf2"/>` : `<path d="M-17 11C-8 19 8 19 17 11" fill="none"/>`}
      <path d="M-42 58L-39 96M42 58L39 96" fill="none" stroke-width="1.6"/>
      ${hair === 1 ? '' : `<path d="M-25 -21C-32 -23 -32 -9 -24 -11M26 -21C33 -23 32 -9 24 -11" fill="${SKIN}"/>`}
      <path d="${cut}" fill="${hair === 2 ? '#3b3330' : NAVY}"/>
      <path d="M-9 -54C-3 -57 7 -56 11 -52" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="2.4"/>
      ${hot ? `<g fill="#fff"><path d="M38 -44C44 -35 45 -29 38 -28C31 -29 32 -35 38 -44Z"/><path d="M50 -20C54 -13 55 -9 50 -8C45 -9 46 -13 50 -20Z"/></g>` : ''}
      ${cold ? `<path d="M-46 -30q-7 5 0 10t0 10M44 -30q7 5 0 10t0 10" fill="none" stroke="#4a87a7"/>` : ''}
    </g>`;
  }
  function bubble(x, y, text, color, tail) {
    return `<g class="bub" style="--c:${color}"><path d="M${x - 92} ${y - 44}h184a22 22 0 0 1 22 22v32a22 22 0 0 1 -22 22h${tail > 0 ? -110 : -34}l${tail > 0 ? -6 : 4} 30l-26 -30h${tail > 0 ? -42 : -120}a22 22 0 0 1 -22 -22v-32a22 22 0 0 1 22 -22z" fill="#fff" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
      <text x="${x}" y="${y + 13}" text-anchor="middle" font-size="44" font-weight="900" fill="${color}">${text}</text></g>`;
  }
  /* the room: sun through the windows on the left, the air conditioner on the right */
  function classroom() {
    const rows = [[318, 0.46, 8], [386, 0.60, 7], [480, 0.80, 6], [612, 1.08, 5]], out = [];
    rows.forEach(([y, s, n], r) => {
      const span = 330 + r * 132, x0 = 430 - span * 0.9, x1 = 430 + span * 0.9;
      out.push(`<path d="M${x0} ${y + 8 * s}H${x1}L${x1 + 14 * s} ${y + 34 * s}H${x0 - 14 * s}Z" fill="#e9dcc3" stroke="${INK}" stroke-width="${1.4 + s}" stroke-linejoin="round"/>`);
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n * 2 - 1, x = 430 + u * span * 0.86, wob = [0, 0.14, -0.12, 0.1, -0.06][(i * 3 + r * 2) % 5];
        out.push(back(x.toFixed(1), y + 26 * s, s, Math.max(-1, Math.min(1, u * 1.08 + wob)), (i * 2 + r) % 3));
      }
      out.push(`<path d="M${x0 + 8 * s} ${y + 92 * s}H${x1 - 8 * s}V${y + 128 * s}H${x0 + 8 * s}Z" fill="#fbf6ea" stroke="${INK}" stroke-width="${1.4 + s}" stroke-linejoin="round"/>`);
    });
    const win = [0, 1, 2].map(i => { const a = 16 + i * 62, b = a + 50, top = u => 40 + u * 0.42, bot = u => 330 - u * 0.36; return `<path d="M${a} ${top(a)}L${b} ${top(b)}V${bot(b)}L${a} ${bot(a)}Z" fill="#ffe6bd" stroke="${INK}" stroke-width="2.4"/><path d="M${(a + b) / 2} ${top((a + b) / 2)}V${bot((a + b) / 2)}" stroke="${INK}" stroke-width="1.6"/>`; }).join('');
    return `<svg viewBox="0 0 860 740" class="art-room" aria-hidden="true"><defs>
        <clipPath id="rmc"><path d="M0 0H860V740H0Z"/></clipPath>
        <linearGradient id="sun" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f08a4b" stop-opacity=".46"/><stop offset=".48" stop-color="#f08a4b" stop-opacity="0"/><stop offset=".56" stop-color="#4a87a7" stop-opacity="0"/><stop offset="1" stop-color="#4a87a7" stop-opacity=".46"/></linearGradient></defs>
      <g clip-path="url(#rmc)"><path d="M0 0H860V740H0Z" fill="#fbf6ea"/>
      <path d="M212 104H648V290H212Z" fill="#fffdf6" stroke="${INK}" stroke-width="2.4"/><path d="M0 14L212 104M860 14L648 104M212 290L0 384M648 290L860 384" stroke="${INK}" stroke-width="2.4" fill="none"/>
      <path d="M268 138H592V236H268Z" fill="#31505a" stroke="${INK}" stroke-width="3"/><path d="M300 168C330 160 352 176 384 166M300 192H352M420 182C450 170 470 196 506 180" stroke="#e8efe9" stroke-opacity=".7" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      ${win}
      <g><path d="M690 96L836 40V104L690 146Z" fill="#fff" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M700 132L828 92" stroke="${INK}" stroke-width="2"/>
        <g class="wind" fill="none" stroke="#4a87a7" stroke-width="4" stroke-linecap="round"><path d="M706 172C690 206 716 222 696 262"/><path d="M752 158C734 196 764 220 742 270"/><path d="M800 146C780 190 812 220 788 282"/></g></g>
      ${out.join('')}
      <path d="M0 0H860V740H0Z" fill="url(#sun)" style="mix-blend-mode:multiply"/></g>
      <path d="M1.5 1.5H858.5V738.5H1.5Z" fill="none" stroke="${INK}" stroke-width="3"/>
      ${bubble(176, 440, '暑い', '#d9582a', 1)}${bubble(686, 404, '寒い', '#2f7096', -1)}</svg>`;
  }

  /* a student from the front, to the chest */
  function face(o) {
    return `<g stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" transform="translate(${o.x} ${o.y})">
      <path d="M-104 168C-104 104 -74 86 -30 76C-14 92 14 92 30 76C74 86 104 104 104 168Z" fill="${o.cloth}"/>
      <path d="M-20 44V78C-10 90 10 90 20 78V44" fill="${SKIN}"/><path d="M-30 76C-14 92 14 92 30 76" fill="none"/>
      <path d="M-50 -14C-52 34 -28 60 0 60C28 60 52 34 50 -14C50 -52 -50 -52 -50 -14Z" fill="${SKIN}"/>
      <path d="M-50 -4C-62 -8 -62 20 -48 18M50 -4C62 -8 62 20 48 18" fill="${SKIN}"/>
      <path d="${o.long ? 'M-54 64C-66 20 -64 -34 -48 -56C-26 -82 30 -82 50 -54C64 -32 66 22 54 64C46 66 42 60 42 50C50 20 48 -4 40 -20C20 -14 -14 -14 -32 -26C-46 -6 -48 24 -42 50C-42 60 -46 66 -54 64Z' : 'M-52 4C-62 -30 -52 -60 -28 -68C-6 -80 34 -76 48 -52C58 -36 56 -12 51 4C48 -10 44 -20 36 -28C14 -18 -18 -22 -32 -34C-42 -24 -48 -12 -52 4Z'}" fill="${o.hair ?? NAVY}"/>
      <g fill="${INK}" stroke="none"><ellipse cx="${-19 + o.look}" cy="8" rx="4" ry="5.4"/><ellipse cx="${19 + o.look}" cy="8" rx="4" ry="5.4"/></g>
      <path d="M-28 ${-8 + o.brow}L-12 ${-8 - o.brow}M28 ${-8 + o.brow}L12 ${-8 - o.brow}" fill="none" stroke-width="2.6"/>
      <path d="${o.mouth}" fill="none"/>${o.more ?? ''}</g>`;
  }
  const three = {
    // the words stay in: a hand half up
    say: `<svg viewBox="0 0 400 330" aria-hidden="true">${face({ x: 172, y: 142, cloth: CREAM, look: 5, brow: 4, mouth: 'M-9 34C-4 30 5 30 9 34', more: '<path d="M-28 28q5 4 10 0" stroke="#e08a68" stroke-width="2.4" fill="none"/>' })}
      <g stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><path d="M262 330C262 300 270 276 276 250L316 254C318 288 312 312 306 330Z" fill="${CREAM}"/><path d="M268 292C282 298 298 298 314 294" fill="none"/><path d="M270 236C262 218 266 204 274 206L280 220V194C280 184 292 184 293 194V188C294 179 305 180 306 189V196C308 189 318 191 318 199V206C322 202 330 205 329 213C330 232 320 250 304 254C290 256 276 250 270 236Z" fill="${SKIN}"/></g>
      <g fill="#fff" stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-dasharray="9 8"><path d="M262 34H352A22 22 0 0 1 374 56V96A22 22 0 0 1 352 118H292L262 140L266 118A22 22 0 0 1 240 96V56A22 22 0 0 1 262 34Z"/></g>
      <g fill="#a9b3b6"><circle cx="282" cy="77" r="6"/><circle cx="307" cy="77" r="6"/><circle cx="332" cy="77" r="6"/></g></svg>`,
    // which seat? the plan of a room, no colours yet
    where: `<svg viewBox="0 0 400 330" aria-hidden="true">${face({ x: 128, y: 142, cloth: '#dfe7e4', long: true, hair: '#3b3330', look: 9, brow: 3, mouth: 'M-7 34H8' })}
      <g stroke="${INK}" stroke-width="3" stroke-linejoin="round"><path d="M232 74H386V262H232Z" fill="#fffdf6"/><path d="M276 88H342V98H276Z" fill="${INK}"/>
      ${[0, 1, 2, 3].flatMap(r => [0, 1, 2].map(c => `<rect x="${246 + c * 44}" y="${112 + r * 36}" width="38" height="28" rx="5" fill="#eef0ea" stroke-width="2.4"/>`)).join('')}</g>
      <text x="309" y="222" text-anchor="middle" font-size="104" font-weight="900" fill="#e76f39" stroke="#f7f7f3" stroke-width="12" paint-order="stroke">？</text></svg>`,
    // a coat, or not?
    prepare: `<svg viewBox="0 0 416 330" aria-hidden="true">${face({ x: 128, y: 142, cloth: '#f6f3ea', hair: '#46362c', look: 8, brow: 5, mouth: 'M-8 36C-3 31 4 31 8 36' })}
      <g stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><path d="M310 58C310 42 332 44 328 58C326 66 316 66 316 78" fill="none"/><path d="M316 78L262 112H370Z" fill="none"/>
      <path d="M288 96C262 104 246 116 240 138L228 238C226 248 250 254 254 244L262 176V286H370V176L378 244C382 254 406 248 404 238L392 138C386 116 370 104 344 96C334 112 298 112 288 96Z" transform="translate(12.6 0) scale(.96 1)" fill="#7f9fae"/>
      <path d="M316 110V286" fill="none"/><path d="M280 226H298M334 226H352" fill="none"/></g>
      <text x="232" y="86" text-anchor="middle" font-size="84" font-weight="900" fill="#4a87a7">？</text></svg>`,
  };

  /* the bag: nothing but its shadow — solid black, one white line for the zip. In two layers, the phone rises between
     them. o: how far the pull has run (0.07–0.96); behind it the bag stands open and the light comes through */
  const zipAt = u => [(1 - u) ** 2 * 96 + 2 * (1 - u) * u * 350 + u * u * 604, (1 - u) ** 2 * 236 + 2 * (1 - u) * u * 262 + u * u * 236];
  const BODY = 'M96 236Q350 262 604 236L626 632C632 700 604 726 548 726H152C96 726 68 700 74 632Z', DOME = 'M96 236C100 122 196 78 350 78S600 122 604 236Q350 262 96 236Z';
  const STRAPS = '<path d="M282 92C282 18 418 18 418 92" fill="none" stroke="#000" stroke-width="17"/><path d="M104 306C50 344 40 520 72 652M596 306C650 344 660 520 628 652" fill="none" stroke="#000" stroke-width="25" stroke-linecap="round"/>';
  const bagBack = o => { const [x, y] = zipAt(o), mx = (96 + x) / 2, my = (236 + y) / 2;
    return `<svg viewBox="0 0 700 760">${STRAPS}<path d="${DOME}"/>${o > 0.071 ? `<path d="M96 236Q${96 + 254 * o} ${236 + 26 * o} ${x} ${y}Q${mx} ${my - 240 * (o - 0.07)} 96 236Z" fill="#fff"/>` : ''}</svg>`; };
  const bagFront = o => { const [x, y] = zipAt(o), u = 1 - o;   // the line that is left to open
    return `<svg viewBox="0 0 700 760"><path d="${BODY}"/>${u > 0.004 ? `<path d="M${x} ${y}Q${604 - 254 * u} ${236 + 26 * u} 604 236" fill="none" stroke="#fff" stroke-width="3.6"/>` : ''}
      <g transform="translate(${x} ${y}) rotate(${(-16 * Math.sin((o - 0.07) / 0.89 * Math.PI)).toFixed(1)})" fill="#fff"><circle r="8.5"/><path d="M-5 6H5L6.5 50A6.5 6.5 0 0 1 -6.5 50Z"/></g></svg>`; };
  // the long shadow it throws on the floor, towards us
  const bagShadow = `<svg viewBox="0 0 1000 1000"><defs><linearGradient id="bsh" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs><g transform="matrix(1 0 -.72 -.3 ${(726 * 0.72).toFixed(1)} ${(726 * 1.3).toFixed(1)})"><path d="M74 632C68 700 96 726 152 726H548C604 726 632 700 626 632L604 236C600 122 504 78 350 78S100 122 96 236Z" fill="url(#bsh)"/></g></svg>`;

  return { classroom, three, bagBack, bagFront, bagShadow };
})();
