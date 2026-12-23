// Voxel scenes, drawn at build time as SVG: the guide's illustrations (DESIGN.md › Voxel scenes).
// Axes: x runs down to the right, y down to the left, z up. The light comes from the upper left.
// Colours: b = what the model is given, y = the model and what it produces, r = untrusted or wrong; p, n, m, w, k = plate, greys, white, ink; c, d = planned, not built yet.
//
// In a true isometric view every face is two triangles of one grid, and each triangle shows only the nearest face. So hidden parts are
// never drawn, nothing has to be sorted, and each colour becomes a few paths.
const A = Math.sqrt(3) / 2, S = 10;
const FACES = { // origin and two edges in voxel units; seen from +x, +y, +z
  t: [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
  l: [[0, 1, 0], [1, 0, 0], [0, 0, 1]],
  r: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
};
const add = (a, b) => a.map((v, i) => v + b[i]);
const uv = ([x, y, z]) => [x - z, y - z];
const n1 = v => String(Math.round(v * 10) / 10);

export function scene(build) {
  const V = new Map(), key = (x, y, z) => `${x},${y},${z}`;
  const has = (x, y, z) => V.has(key(x, y, z));
  const put = (x, y, z, c) => { c ? V.set(key(x, y, z), c) : V.delete(key(x, y, z)); };
  const box = (x, y, z, w, d, h, c) => { for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) for (let k = 0; k < h; k++) put(x + i, y + j, z + k, typeof c === 'function' ? c(i, j, k) : c); };
  build({ put, box, has });

  const near = new Map(); // screen triangle → nearest face
  for (const [id, c] of V) {
    const at = id.split(',').map(Number), [x, y, z] = at;
    for (const f of ['t', 'l', 'r']) {
      if (f === 't' ? has(x, y, z + 1) : f === 'l' ? has(x, y + 1, z) : has(x + 1, y, z)) continue;
      const [o, e1, e2] = FACES[f], a = add(at, o), b = add(a, e1), d = add(a, e2), q = add(b, e2);
      const depth = a[0] + a[1] + a[2] + q[0] + q[1] + q[2];
      // the diagonal of the triangle grid joins a and q on every face
      for (const third of [b, d]) {
        const tri = [a, q, third].map(uv), k = `${tri[0][0] + tri[1][0] + tri[2][0]},${tri[0][1] + tri[1][1] + tri[2][1]}`;
        if (!(near.get(k)?.depth >= depth)) near.set(k, { depth, c, f, at, a, b, d, q, third });
      }
    }
  }
  const lit = ([x, y, z]) => { for (let k = 1; k < 30; k++) if (has(x - k, y, z + Math.ceil(k * 1.3))) return false; return true; };
  // Paths stay in whole grid units (u, v) and one matrix tilts them, so they are short; faces and edges in a row are drawn as one.
  const faces = new Map(), rows = new Map(), lines = new Map(), groups = {};
  const into = (map, k, v) => map.has(k) ? map.get(k).push(v) : map.set(k, [v]);
  const runs = list => { const out = []; for (const n of [...new Set(list)].sort((a, b) => a - b)) { const r = out.at(-1); if (r && r[0] + r[1] === n) r[1]++; else out.push([n, 1]); } return out; };
  const draw = (c, tone, d) => ((groups[c] ??= {})[tone] ??= []).push(d);
  const edge = (p, q) => { // three directions: along u, along v, along both
    const [[a, b], [c, d]] = [uv(p), uv(q)].sort((m, n) => m[0] - n[0] || m[1] - n[1]);
    const dir = d === b ? 'h' : c === a ? 'v' : 'l'; into(lines, `${dir}${dir === 'h' ? b : dir === 'v' ? a : a - b}`, dir === 'v' ? b : a);
  };
  for (const t of near.values()) into(faces, t.at + t.f, t);
  for (const ts of faces.values()) {
    const { c, f, at, a, q } = ts[0], tone = f === 't' ? (lit(at) ? 't' : 's') : f, [u, v] = uv(a);
    if (ts.length === 2) into(rows, [c, tone, f, f === 'r' ? u : v].join(), f === 'r' ? v : u);
    else { const [m, n] = uv(ts[0].third), [g, h] = uv(q); draw(c, tone, `M${u} ${v}L${m} ${n} ${g} ${h}z`); }
    for (const t of ts) { edge(a, t.third); edge(t.third, q); }
  }
  for (const [k, list] of rows) {
    const [c, tone, f, at] = k.split(',');
    for (const [n, l] of runs(list)) draw(c, tone, f === 't' ? `M${n} ${at}h${l}v1h-${l}z` : f === 'l' ? `M${n} ${at}h${l}l-1-1h-${l}z` : `M${at} ${n}v${l}l-1-1v-${l}z`);
  }
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const { a, b, d, q } of near.values()) for (const p of [a, b, d, q]) { const [u, v] = uv(p), x = (u - v) * A * S, y = (u + v) * S / 2; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const grid = [...lines].map(([k, list]) => { const d = k[0], at = +k.slice(1); return runs(list).map(([n, l]) => d === 'h' ? `M${n} ${at}h${l}` : d === 'v' ? `M${at} ${n}v${l}` : `M${n} ${n - at}l${l} ${l}`).join(''); }).join('');
  const body = Object.entries(groups).map(([c, tones]) => `<g class="vx-${c}">${Object.entries(tones).map(([t, d]) => `<path class="vx vf-${t}" d="${d.join('')}"/>`).join('')}</g>`).join('');
  return { viewBox: [x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4].map(n1).join(' '), body: `<g transform="matrix(${(A * S).toFixed(2)} 5 -${(A * S).toFixed(2)} 5 0 0)">${body}<path class="vx-e" d="${grid}"/></g>` };
}

// A whole SVG with fixed colours, for places without the site's style sheet: the share images (dark) and the book (light). The colours repeat the tokens in global.css.
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const PAINT = {
  light: { bg: '#fafaf9', hi: '#ffffff', b: '#3a49c9', y: '#f0a71f', r: '#c2361f', p: '#ecece8', n: '#cfd1ca', m: '#8b919a', w: '#ffffff', k: '#2b303a' },
  dark: { bg: '#0d1014', hi: '#8fa0b5', b: '#7d8bff', y: '#f5b544', r: '#ff6b57', p: '#1a2027', n: '#4a535e', m: '#76808c', w: '#e4e7ea', k: '#414b58' },
};
for (const t of Object.values(PAINT)) { t.c = mix(t.bg, t.b, .45); t.d = mix(t.bg, t.b, .2); }
export function paintedScene(name, theme) {
  const C = PAINT[theme], tones = { t: [C.hi, .16], l: ['#000000', .06], r: ['#000000', .24], s: ['#000000', .14] };
  const { viewBox, body } = scene(scenes[name]), [w, h] = viewBox.split(' ').slice(2).map(Number);
  const inner = body.replace(/<g class="vx-(.)">(.*?)<\/g>/g, (_, c, paths) => paths.replace(/class="vx vf-(.)"/g, (_, t) => { const f = mix(C[c], ...tones[t]); return `fill="${f}" stroke="${f}" stroke-width=".05"`; }))
    .replace('class="vx-e"', 'fill="none" stroke="#000" stroke-opacity=".09" stroke-width=".06"');
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${w}" height="${h}">${inner}</svg>`, w, h };
}

// ---- parts that return in several scenes ----
const plate = ({ box }, w, d) => { box(0, 0, 0, w, d, 1, 'p'); box(0, 0, -1, w, d, 1, 'm'); };
// a conveyor along x (or along y), 5 wide, its surface at z = 4
const belt = ({ box }, x, y, len, along = 'x') => {
  const b = (i, j, z, l, w, h, c) => along === 'x' ? box(x + i, y + j, z, l, w, h, c) : box(x + j, y + i, z, w, l, h, c);
  for (let i = 1; i < len; i += 7) { b(i, 0, 1, 1, 1, 2, 'm'); b(i, 4, 1, 1, 1, 2, 'm'); }
  b(0, 0, 3, len, 5, 1, (i, j) => { const run = along === 'x' ? i : j, side = along === 'x' ? j : i; return side === 0 || side === 4 ? 'm' : run % 3 === 0 ? 'm' : 'k'; });
};
// two round eyes on a face that looks down to the left, each 3 x 3
const eyes = ({ box }, x, y, z, gap = 4) => { for (const e of [0, gap]) { box(x + e, y, z, 3, 1, 3, 'w'); box(x + e, y, z, 2, 1, 2, 'k'); } };
// the model: a small machine with a screen for a face; parts 1 to 5 build it up from the legs
const robot = ({ box }, x, y, z, parts = 5) => {
  box(x + 1, y + 1, z, 2, 3, 2, 'k'); box(x + 5, y + 1, z, 2, 3, 2, 'k');
  if (parts > 1) { box(x, y, z + 2, 8, 5, 5, 'y'); box(x + 2, y + 4, z + 4, 4, 1, 1, 'k'); }
  if (parts > 2) { box(x + 2, y + 1, z + 7, 4, 3, 1, 'm'); box(x - 1, y - 1, z + 8, 10, 7, 7, 'y'); box(x, y + 5, z + 9, 8, 1, 5, 'k'); }
  if (parts > 3) for (const e of [1, 5]) box(x + e, y + 5, z + 11, 2, 1, 2, 'w');
  if (parts > 4) {
    for (const a of [x - 2, x + 8]) { box(a, y + 1, z + 4, 2, 3, 2, 'm'); box(a, y + 4, z + 4, 2, 3, 2, 'm'); }
    box(x + 4, y + 2, z + 15, 1, 1, 2, 'm'); box(x + 4, y + 2, z + 17, 1, 1, 1, 'r');
  }
};
// a small model: one block on legs
const mini = ({ box }, x, y, z, c = 'y') => { box(x + 1, y + 1, z, 1, 2, 1, 'k'); box(x + 4, y + 1, z, 1, 2, 1, 'k'); box(x, y, z + 1, 6, 5, 5, c); box(x, y + 4, z + 2, 6, 1, 3, 'k'); for (const e of [1, 4]) box(x + e, y + 4, z + 3, 1, 1, 1, 'w'); };
// a person; back = seen from behind
const person = ({ box }, x, y, z, c, { hair = 'k', back = false } = {}) => {
  box(x, y, z, 4, 2, 3, 'k'); box(x, y, z + 3, 4, 2, 4, c); box(x - 1, y, z + 4, 1, 2, 3, c); box(x + 4, y, z + 4, 1, 2, 3, c);
  box(x, y - 1, z + 7, 4, 3, 4, back ? hair : 'w'); box(x, y - 1, z + 10, 4, 3, 1, hair); box(x, y - 1, z + 8, 4, 1, 3, hair);
  if (!back) for (const e of [0, 2]) box(x + e, y + 1, z + 8, 1, 1, 1, 'k');
};
const pile = ({ box }, x, y, z, c = 'b') => { box(x, y, z, 4, 4, 3, c); box(x + 5, y + 1, z, 3, 3, 3, c); box(x + 1, y, z + 3, 3, 3, 3, c); };
const rack = ({ box }, x, y, h = 14) => { box(x, y, 1, 6, 5, h, 'k'); for (let z = 3; z < h; z += 3) { box(x + 1, y + 4, z, 3, 1, 1, 'b'); box(x + 5, y + 1, z, 1, 2, 1, 'b'); } };
const tree = ({ box }, x, y, h = 0) => { box(x + 2, y + 2, 1, 1, 1, 3 + h, 'm'); box(x, y, 3 + h, 5, 5, 4, 'n'); box(x + 1, y + 1, 7 + h, 3, 3, 2, 'n'); };
// what someone said: a white board with lines, its tail at (x, y, z)
const bubble = ({ box }, x, y, z, w, lines, c) => { box(x, y, z, 2, 1, 2, 'w'); box(x - 1, y, z + 2, w, 1, lines * 2 + 1, 'w'); for (let i = 0; i < lines; i++) box(x, y, z + 3 + i * 2, i % 2 ? w - 4 : w - 2, 1, 1, c); };

// where a voxel corner lands in a scene, as fractions of its picture: for labels that HTML puts on top
export const spot = (viewBox, x, y, z) => { const [x0, y0, w, h] = viewBox.split(' ').map(Number), [u, v] = uv([x, y, z]); return [((u - v) * A * S - x0) / w, ((u + v) * S / 2 - y0) / h]; };

// the sandbox demo: your keys, the agent with the project, the outside; each wall can be taken down
export const walls = (files, net) => v => {
  const { box } = v;
  plate(v, 57, 28);
  // the keys' safe, the project files, a registry the agent may use, and an attacker's server
  box(2, 9, 1, 7, 7, 7, 'm'); box(3, 15, 2, 5, 1, 5, 'n'); box(6, 15, 4, 1, 1, 1, 'k'); box(2, 9, 8, 7, 7, 1, 'k');
  pile(v, 18, 20, 1);
  box(49, 18, 1, 6, 6, 7, 'n'); box(49, 18, 8, 6, 6, 1, 'b'); box(50, 23, 3, 4, 1, 3, 'b');
  box(49, 3, 1, 6, 5, 13, 'k'); for (const z of [3, 6, 9, 12]) { box(50, 7, z, 3, 1, 1, 'r'); box(54, 4, z, 1, 2, 1, 'r'); }
  box(31, 20, 1, 18, 2, 1, 'b'); box(34, 20, 2, 2, 2, 2, 'b');
  if (!files) { box(9, 11, 1, 9, 2, 1, 'r'); box(13, 11, 2, 2, 2, 2, 'r'); }
  if (!net) { box(30, 5, 1, 19, 2, 1, files ? 'b' : 'r'); for (const x of [33, 42]) box(x, 5, 2, 2, 2, 2, files ? 'b' : 'r'); }
  else if (!files) { box(30, 5, 1, 12, 2, 1, 'r'); box(33, 5, 2, 2, 2, 2, 'r'); }
  const wall = x => { box(x, 0, 1, 2, 28, 6, 'w'); for (let y = 0; y < 28; y += 4) box(x, y, 7, 2, 2, 1, 'w'); };
  if (files) wall(13);
  if (net) { wall(42); box(42, 19, 1, 2, 4, 7, null); box(42, 20, 1, 2, 2, 1, 'b'); box(42, 18, 1, 2, 1, 9, 'm'); box(42, 23, 1, 2, 1, 9, 'm'); }
  robot(v, 20, 8, 1);
};

export const scenes = {
  // text goes in as blocks, passes through the layers, and the next word comes out
  'start-here': v => {
    const { box } = v;
    plate(v, 66, 32); belt(v, 0, 13, 66);
    let x = 1; for (const [l, h] of [[4, 3], [7, 3], [3, 3], [6, 3]]) { box(x, 14, 4, l, 3, h, 'b'); x += l + 1; }
    // the machine: a stack of layers between two end plates
    box(26, 8, 1, 20, 15, 3, 'm');
    for (let i = 0; i < 9; i++) { box(27 + i * 2, 9, 4, 1, 13, 14, 'w'); box(28 + i * 2, 10, 4, 1, 11, 12, 'n'); }
    box(26, 8, 4, 1, 15, 15, 'y'); box(45, 8, 4, 1, 15, 15, 'y'); box(26, 8, 19, 20, 15, 1, 'y');
    box(45, 13, 4, 1, 5, 5, 'k'); box(46, 12, 9, 2, 7, 1, 'm');
    box(30, 11, 20, 4, 4, 5, 'm'); box(31, 12, 25, 2, 2, 1, 'k'); box(38, 11, 20, 4, 4, 3, 'm'); box(39, 12, 23, 2, 2, 1, 'k');
    box(31, 11, 28, 3, 3, 2, 'w'); box(33, 9, 32, 4, 4, 2, 'w'); box(37, 8, 36, 2, 2, 1, 'w');
    // its screen: the guesses for the next word
    box(29, 22, 7, 14, 1, 8, 'k'); [3, 6, 2, 4, 1, 2].forEach((h, i) => box(30 + i * 2, 22, 8, 1, 1, h, i === 1 ? 'y' : 'b'));
    box(54, 14, 4, 6, 3, 3, 'y');
    person(v, 50, 26, 1, 'b'); tree(v, 3, 3, 1); tree(v, 11, 4); tree(v, 57, 3, 1);
    pile(v, 6, 24, 1);
  },
  // the last word turns round to the earlier ones; each sends its meaning over on a track, wider for the ones that matter more
  attention: v => {
    const { box } = v;
    plate(v, 40, 62);
    // words in reading order, first one in front: [length, track width]
    const words = [[5, 1], [7, 2], [6, 1], [8, 4], [6, 1]], X = 6, W = 7;
    box(X - 2, 2, 1, W + 3, 16, 2, 'm');
    box(X - 1, 5, 3, W + 2, 9, 11, 'b'); eyes(v, X, 13, 9);
    let y = 60, lane = X + W + 22, enter = 3;
    for (const [l, w] of words) {
      y -= l; box(X, y, 1, W, l, 5, 'b');
      const at = y + Math.floor((l - w) / 2), c = w > 1 ? 'y' : 'n'; lane -= w;
      box(X + W, at, 1, lane + w - X - W, w, 1, c); box(lane, enter, 1, w, at + w - enter, 1, c); box(X + W + 1, enter, 1, lane + w - X - W - 1, w, 1, c);
      const s = Math.min(w, 3), o = Math.floor((w - s) / 2);
      if (w > 1) for (let q = at - 4; q > enter + 4; q -= w > 2 ? 7 : 11) box(lane + o, q, 2, s, s, s, 'b');
      else box(lane, Math.floor((at + enter) / 2), 2, 1, 1, 1, 'b');
      enter += w + 1; lane -= 2; y -= 2;
    }
  },
  // think, act, look, again: work goes round and the model stands in the middle
  'agent-loop': v => {
    const { box } = v;
    plate(v, 48, 44);
    belt(v, 4, 4, 40); belt(v, 4, 35, 40); belt(v, 4, 9, 26, 'y'); belt(v, 39, 9, 26, 'y');
    [[8, 5, 'b'], [20, 5, 'y'], [32, 5, 'b'], [10, 36, 'b'], [20, 36, 'y']].forEach(([x, y, c]) => box(x, y, 4, 5, 3, 3, c));
    [[40, 12, 'y'], [40, 24, 'b'], [5, 14, 'y'], [5, 26, 'b']].forEach(([x, y, c]) => box(x, y, 4, 3, 5, 3, c));
    box(18, 13, 1, 14, 14, 1, 'n'); robot(v, 21, 16, 2);
    // the tools: a terminal, a file cabinet, a press over the line
    box(12, 25, 1, 2, 3, 2, 'm'); box(12, 21, 3, 2, 11, 8, 'k'); [[6, 'b'], [3, 'y'], [5, 'b']].forEach(([l, c], i) => box(13, 31 - l, 9 - i * 2, 1, l, 1, c));
    box(33, 12, 1, 4, 5, 9, 'w'); for (const z of [3, 6, 9]) { box(33, 16, z, 4, 1, 1, 'n'); box(34, 16, z, 2, 1, 1, 'm'); }
    for (const x of [29, 37]) { box(x, 34, 1, 1, 1, 9, 'm'); box(x, 40, 1, 1, 1, 9, 'm'); } box(29, 34, 10, 9, 7, 2, 'w'); box(31, 36, 7, 5, 3, 3, 'm'); box(31, 36, 4, 5, 3, 2, 'y');
  },
  // parcels from outside go through the gate; one of them is not what it says
  'prompt-injection': v => {
    const { box } = v;
    plate(v, 60, 38);
    belt(v, 0, 15, 41);
    box(25, 0, 1, 3, 38, 11, 'n'); box(25, 14, 4, 3, 7, 7, null); for (let y = 0; y < 38; y += 4) box(25, y, 12, 3, 2, 2, 'n');
    box(25, 13, 1, 4, 1, 12, 'm'); box(25, 21, 1, 4, 1, 12, 'm'); box(25, 13, 12, 4, 9, 1, 'm');
    const parcel = (x, y, z) => { box(x, y, z, 6, 4, 4, 'w'); box(x + 2, y, z, 2, 4, 4, 'n'); };
    parcel(1, 15, 4); parcel(10, 15, 4); parcel(33, 15, 4);
    box(34, 16, 7, 4, 2, 1, 'k'); box(33, 14, 8, 6, 1, 3, 'n'); // the lid is open
    box(34, 15, 8, 4, 3, 5, 'r'); for (const e of [34, 36]) box(e, 17, 10, 1, 1, 2, 'w');
    robot(v, 48, 14, 1);
    // what it could give away
    box(31, 28, 1, 12, 7, 1, 'm'); box(32, 29, 2, 4, 4, 3, 'b'); box(37, 29, 2, 4, 4, 3, 'b'); box(34, 29, 5, 4, 4, 3, 'b');
    person(v, 48, 30, 1, 'b'); tree(v, 3, 3, 1); tree(v, 13, 6); tree(v, 4, 28, 1); tree(v, 15, 30);
  },
  // solid steps, then planned ones; a crane brings the next block
  frontier: v => {
    const { box } = v;
    plate(v, 62, 28);
    for (let i = 0; i < 7; i++) box(42 - i * 6, 9, 1, 6, 10, 2 + i * 2, i < 4 ? 'b' : i < 6 ? 'c' : 'd');
    const x = 53, y = 12;
    box(x - 2, y - 2, 1, 7, 7, 2, 'm');
    box(x, y, 3, 3, 3, 25, (a, b, c) => { const h = c % 6, on = q => q === (h < 3 ? h : 5 - h); return (b === 2 && !on(a)) || (a === 2 && !on(b)) ? (a === 2 && b === 2 ? 'y' : 'm') : 'y'; });
    box(x - 1, y - 1, 24, 5, 5, 4, 'w'); box(x - 1, y + 3, 25, 4, 1, 2, 'k');
    box(6, y, 28, 55, 3, 1, 'y'); for (let i = 6; i < 60; i += 3) box(i, y + 1, 29, 1, 1, 1, 'y'); box(7, y + 1, 30, 48, 1, 1, 'y'); box(57, y - 1, 25, 4, 5, 3, 'k');
    box(9, y + 1, 24, 1, 1, 4, 'k'); box(6, y - 2, 18, 6, 7, 6, 'y');
    person(v, 32, 13, 7, 'n'); person(v, 44, 22, 1, 'b'); pile(v, 20, 22, 1); tree(v, 3, 21); tree(v, 55, 2);
  },
  // a meeting: whoever speaks next has listened to those before; what matters most is written largest
  meeting: v => {
    const { box } = v;
    plate(v, 50, 32);
    box(8, 13, 6, 34, 9, 1, 'w'); box(9, 14, 5, 32, 7, 1, 'n'); box(12, 15, 1, 3, 5, 4, 'm'); box(35, 15, 1, 3, 5, 4, 'm');
    for (const x of [11, 19, 27]) { box(x - 1, 7, 1, 6, 4, 1, 'm'); box(x - 1, 6, 1, 6, 1, 7, 'm'); }
    person(v, 11, 8, 2, 'b'); person(v, 19, 8, 2, 'b', { hair: 'm' }); person(v, 27, 8, 2, 'b'); person(v, 36, 9, 1, 'y');
    bubble(v, 11, 8, 14, 7, 1, 'm'); bubble(v, 19, 8, 14, 9, 3, 'y'); bubble(v, 29, 8, 14, 7, 1, 'm');
    for (const [x, h] of [[13, 'k'], [23, 'm'], [33, 'k']]) { person(v, x, 25, 1, 'n', { hair: h, back: true }); box(x - 1, 27, 1, 6, 1, 5, 'm'); }
    for (const x of [14, 23, 32]) box(x, 16, 7, 4, 3, 1, 'n');
  },
  // one long text goes under the cutter and leaves as numbered pieces
  tokens: v => {
    const { box } = v;
    plate(v, 68, 24); belt(v, 0, 9, 68);
    box(0, 10, 4, 28, 3, 4, 'n');
    let x = 33; for (const l of [6, 4, 8, 5]) { box(x, 10, 4, l, 3, 4, 'b'); box(x + 1, 13, 5, Math.min(l - 2, 3), 1, 2, 'w'); x += l + 3; }
    for (const y of [6, 16]) box(26, y, 1, 5, 2, 20, 'm'); box(25, 5, 21, 7, 14, 4, 'y'); box(27, 9, 12, 3, 5, 9, 'm'); box(28, 8, 9, 1, 7, 4, 'w');
    person(v, 4, 19, 1, 'b', { back: true }); tree(v, 4, 1); tree(v, 58, 1, 1);
  },
  // floor on floor, the same two rooms: look around (blue), then think (amber)
  'inside-the-stack': v => {
    const { box } = v;
    plate(v, 44, 34);
    for (let f = 0; f < 6; f++) {
      const z = 1 + f * 7; box(8, 8, z, 26, 16, 1, 'm'); box(8, 8, z + 1, 26, 1, 6, 'w'); box(8, 8, z + 1, 1, 16, 6, 'w'); box(20, 8, z + 1, 1, 16, 6, 'w');
      for (const x of [11, 15]) box(x, 13, z + 1, 3, 8, 3, 'b'); box(12, 17, z + 4, 5, 2, 1, 'b');
      box(23, 12, z + 1, 8, 9, 4, 'y'); box(25, 14, z + 5, 2, 2, 1, 'm');
    }
    box(8, 8, 43, 26, 16, 1, 'm'); box(24, 11, 44, 6, 6, 3, 'y'); box(26, 13, 47, 1, 1, 5, 'm'); box(26, 13, 52, 1, 1, 1, 'r');
    box(37, 14, 1, 1, 1, 44, 'm'); box(37, 20, 1, 1, 1, 44, 'm'); box(35, 14, 45, 4, 7, 1, 'm'); box(35, 15, 22, 5, 5, 4, 'b'); box(37, 17, 26, 1, 1, 19, 'k');
    person(v, 14, 28, 1, 'b', { back: true }); tree(v, 2, 26); tree(v, 37, 26, 1);
  },
  // the sentence so far, and a loaded die for the next word
  generating: v => {
    const { box } = v;
    plate(v, 58, 34);
    let x = 3; for (const l of [5, 8, 4, 7]) { box(x, 20, 1, l, 6, 4, 'b'); x += l + 2; }
    box(x, 20, 1, 7, 6, 1, 'd');
    [12, 7, 4, 2, 1].forEach((h, i) => { box(6 + i * 6, 6, 1, 4, 4, 1, 'm'); box(6 + i * 6, 6, 2, 4, 4, h, i ? 'n' : 'y'); });
    const d = 13, X = 40, Y = 9, Z = 3; box(X + 1, Y + 1, 1, d - 2, d - 2, 2, 'm'); box(X, Y, Z, d, d, d, 'y');
    for (const [a, b] of [[2, 2], [2, 8], [8, 2], [8, 8], [5, 5]]) box(X + a, Y + d - 1, Z + b, 3, 1, 3, 'w');
    for (const [a, b] of [[2, 8], [5, 5], [8, 2]]) box(X + d - 1, Y + a, Z + b, 1, 3, 3, 'w');
    for (const a of [2, 8]) for (const b of [1, 5, 9]) box(X + a, Y + b, Z + d - 1, 3, 3, 1, 'w');
  },
  // an assembly line with five stages; each adds something to the machine before it
  training: v => {
    const { box } = v;
    plate(v, 82, 24);
    box(0, 7, 1, 82, 9, 2, 'm'); box(0, 8, 3, 82, 7, 1, a => a % 4 ? 'k' : 'm');
    for (let i = 0; i < 5; i++) robot(v, 5 + i * 16, 9, 4, i + 1);
    for (let i = 0; i < 4; i++) { const x = 17 + i * 16; box(x, 3, 1, 2, 2, 24, 'm'); box(x, 3, 25, 2, 9, 2, 'm'); box(x, 10, 21, 2, 2, 4, ['b', 'y', 'w', 'k'][i]); }
    pile(v, 6, 19, 1); pile(v, 24, 19, 1);
  },
  // the counter hands out one word at a time; the works behind it are much larger
  'beyond-autocomplete': v => {
    const { box } = v;
    plate(v, 54, 48);
    box(4, 4, 1, 34, 26, 16, 'w'); box(4, 4, 17, 34, 26, 1, 'm'); for (let i = 0; i < 5; i++) box(7 + i * 6, 29, 9, 4, 1, 5, 'k');
    for (let i = 0; i < 4; i++) box(37, 7 + i * 6, 9, 1, 4, 5, 'k');
    box(8, 8, 18, 9, 9, 7, 'b'); box(10, 10, 25, 5, 5, 4, 'b'); box(21, 7, 18, 13, 8, 5, 'y'); box(23, 9, 23, 4, 4, 9, 'y'); box(29, 9, 23, 3, 3, 5, 'm');
    box(10, 20, 18, 7, 7, 4, 'm'); box(12, 22, 22, 3, 3, 6, 'm'); box(23, 19, 18, 10, 8, 3, 'n');
    box(18, 30, 1, 12, 8, 1, 'm'); box(18, 30, 2, 12, 5, 3, 'y'); box(18, 30, 5, 1, 5, 6, 'y'); box(29, 30, 5, 1, 5, 6, 'y'); box(17, 29, 11, 14, 8, 1, (a, b) => a % 4 < 2 ? 'y' : 'w'); box(22, 32, 5, 4, 2, 2, 'y');
    person(v, 22, 41, 1, 'b', { back: true }); tree(v, 44, 6, 1); tree(v, 46, 18); tree(v, 4, 38);
  },
  // rough ground: high in some places, a hole right beside them, and no slope in between
  'strengths-and-limits': v => {
    const { box } = v;
    plate(v, 65, 30);
    [[17, 14, 19, 1, 13, 16, 12, 1, 9], [14, 11, 13, 1, 1, 12, 9, 7, 1], [1, 8, 10, 6, 1, 1, 7, 1, 5], [4, 1, 5, 1, 4, 1, 1, 3, 1]]
      .forEach((row, j) => row.forEach((h, i) => box(1 + i * 7, 1 + j * 7, 1, 7, 7, h, h === 1 ? 'r' : 'b')));
    mini(v, 36, 2, 17); person(v, 9, 11, 12, 'w'); box(18, 3, 20, 1, 1, 9, 'm'); box(19, 3, 25, 6, 1, 4, 'y');
  },
  // a desk of fixed size: what is on it can be read, the rest is in the cabinet or on the floor
  'context-and-memory': v => {
    const { box } = v;
    plate(v, 52, 40);
    robot(v, 21, 8, 1);
    box(8, 16, 8, 34, 13, 1, 'w'); for (const [x, y] of [[9, 17], [39, 17], [9, 27], [39, 27]]) box(x, y, 1, 2, 1, 7, 'm');
    [[9, 17, 6, 5, 4], [16, 18, 5, 4, 2], [9, 23, 7, 5, 3], [17, 23, 6, 5, 5], [24, 22, 5, 6, 2], [30, 17, 5, 5, 3], [30, 23, 6, 5, 4], [36, 17, 5, 5, 5], [37, 23, 4, 5, 2]].forEach(([x, y, w, d, h]) => box(x, y, 9, w, d, h, 'b'));
    box(3, 32, 1, 5, 4, 2, 'c'); box(12, 34, 1, 4, 4, 2, 'c'); box(22, 33, 1, 6, 4, 2, 'c');
    box(40, 3, 1, 9, 8, 19, 'm'); for (let i = 0; i < 3; i++) { box(41, 10, 2 + i * 6, 7, 1, 5, 'w'); box(43, 10, 4 + i * 6, 3, 1, 1, 'm'); } box(41, 11, 14, 7, 4, 4, 'w'); box(42, 11, 17, 5, 3, 2, 'b');
  },
  // a room of ordinary software; in it a decision model at the gate, one large model and two small helpers, all along one line
  'around-the-model': v => {
    const { box } = v;
    plate(v, 60, 42);
    box(3, 3, 1, 54, 36, 1, 'n'); box(3, 3, 2, 54, 1, 15, 'w'); box(3, 3, 2, 1, 36, 15, 'w'); box(3, 22, 2, 1, 7, 9, null);
    box(3, 38, 2, 54, 1, 2, 'm'); box(56, 3, 2, 1, 36, 2, 'm'); box(56, 22, 2, 1, 7, 2, null);
    belt(v, 0, 23, 60);
    [[1, 'b'], [7, 'b'], [30, 'b'], [44, 'y'], [52, 'y']].forEach(([x, c]) => box(x, 24, 4, 4, 3, 3, c));
    for (const y of [21, 28]) box(15, y, 2, 2, 2, 12, 'y'); box(14, 21, 14, 4, 9, 4, 'y'); box(17, 23, 15, 1, 2, 2, 'w'); box(17, 26, 15, 1, 2, 2, 'k'); box(15, 29, 15, 2, 1, 2, 'k');
    robot(v, 29, 11, 2); mini(v, 26, 31, 2); mini(v, 38, 31, 2);
    box(8, 4, 7, 12, 1, 8, 'k'); for (const [z, l] of [[13, 8], [11, 5], [9, 7]]) box(9, 4, z, l, 1, 1, 'b'); rack(v, 47, 5, 11);
  },
  // three jobs of growing length; the longest is not finished
  'agents-at-work': v => {
    const { box } = v;
    plate(v, 70, 42);
    const lane = (y, done, to) => {
      box(2, y, 1, to + 4, 8, 1, 'n'); box(3, y + 2, 2, done, 4, 1, 'y'); if (to > done) box(3 + done, y + 2, 2, to - done, 4, 1, a => a % 4 < 2 ? 'y' : null);
      box(to + 3, y, 1, 2, 8, 1, (a, b) => (a + (b >> 1)) % 2 ? 'k' : 'w'); box(to + 6, y, 1, 1, 1, 15, 'm'); box(to + 7, y, 10, 6, 1, 6, (a, b, c) => ((a >> 1) + (c >> 1)) % 2 ? 'k' : 'w');
    };
    lane(3, 14, 14); lane(16, 32, 32); lane(29, 36, 55); mini(v, 11, 4, 3); mini(v, 29, 17, 3); mini(v, 33, 30, 3);
    tree(v, 42, 4, 1); tree(v, 52, 9); tree(v, 60, 3, 1);
  },
  // the crack is still there; the agent paints over it and ticks the job off
  'agent-failures': v => {
    const { box } = v;
    plate(v, 64, 32);
    box(4, 8, 1, 54, 4, 23, 'n'); box(4, 8, 24, 54, 4, 1, 'm'); box(4, 8, 1, 54, 4, 2, 'm');
    [18, 17, 17, 15, 14, 14, 15, 13, 12, 10, 10, 11, 9, 8, 8, 6, 5].forEach((z, i) => box(29 + i * 1.5 | 0, 11, z, 2, 1, 3, 'r'));
    [[38, 9], [37, 7], [36, 6], [45, 13], [47, 15], [49, 16], [50, 18]].forEach(([x, z]) => box(x, 11, z, 2, 1, 2, 'r'));
    box(6, 11, 3, 25, 1, 20, 'w'); [[31, 5, 14], [33, 12, 6]].forEach(([x, z, h]) => box(x, 11, z, 2, 1, h, 'w'));
    for (const [x, z] of [[8, 19], [8, 15], [8, 11]]) { box(x, 11, z, 2, 1, 2, 'y'); box(x + 4, 11, z, 9, 1, 1, 'm'); }
    robot(v, 28, 18, 1); box(38, 20, 5, 1, 1, 13, 'm'); box(38, 14, 17, 1, 7, 1, 'm'); box(36, 12, 15, 5, 2, 4, 'y');
    box(44, 22, 1, 5, 5, 4, 'm'); box(45, 23, 4, 3, 3, 1, 'w'); tree(v, 57, 24); tree(v, 3, 24);
  },
  // the agent works in a small fenced yard; the vaults stand outside
  'agents-permissions': v => {
    const { box } = v;
    plate(v, 60, 46);
    const vault = (x, y) => { box(x, y, 1, 10, 8, 12, 'm'); box(x + 1, y + 7, 2, 8, 1, 10, 'n'); box(x + 4, y + 7, 5, 3, 1, 3, 'k'); };
    vault(4, 3); vault(18, 3); vault(32, 3); vault(46, 3);
    box(14, 18, 1, 32, 22, 1, 'n');
    for (let x = 14; x < 46; x += 3) { box(x, 18, 2, 1, 1, 6, 'w'); if (x < 26 || x > 34) box(x, 39, 2, 1, 1, 6, 'w'); } for (let y = 18; y < 40; y += 3) { box(14, y, 2, 1, 1, 6, 'w'); box(45, y, 2, 1, 1, 6, 'w'); }
    for (const z of [3, 6]) { box(14, 18, z, 32, 1, 1, 'w'); box(14, 39, z, 12, 1, 1, 'w'); box(35, 39, z, 11, 1, 1, 'w'); box(14, 18, z, 1, 22, 1, 'w'); box(45, 18, z, 1, 22, 1, 'w'); }
    robot(v, 21, 24, 2); pile(v, 34, 27, 2);
    box(26, 39, 2, 1, 1, 8, 'y'); box(34, 39, 2, 1, 1, 8, 'y'); person(v, 40, 42, 1, 'b', { back: true }); tree(v, 3, 30); tree(v, 52, 32, 1);
  },
  // many ingredients on the shelf, one of them bad, all go into one product
  'supply-chain': v => {
    const { box } = v;
    plate(v, 64, 34);
    for (let q = 0; q < 3; q++) box(4, 5, 1 + q * 7, 34, 6, 1, 'm'); for (const x of [4, 37]) box(x, 5, 1, 1, 6, 21, 'm'); box(4, 5, 22, 34, 6, 1, 'm');
    for (let q = 0; q < 3; q++) for (let i = 0; i < 5; i++) if (q !== 1 || i !== 1) box(6 + i * 6, 6, 2 + q * 7, 5, 5, 4 + (i + q) % 2, q === 0 && i === 3 ? 'r' : 'b');
    belt(v, 4, 19, 42); [[7, 'b'], [15, 'b'], [23, 'r'], [31, 'b']].forEach(([x, c]) => box(x, 20, 4, 5, 3, 4, c));
    robot(v, 50, 18, 1); person(v, 6, 30, 1, 'b', { back: true }); tree(v, 54, 2, 1);
  },
  // words leave the chat: into storage, and some of them into a later model
  'your-data': v => {
    const { box } = v;
    plate(v, 54, 32);
    person(v, 4, 20, 1, 'b'); bubble(v, 4, 20, 14, 9, 2, 'b');
    box(10, 21, 1, 32, 3, 1, 'm'); box(23, 9, 1, 3, 12, 1, 'm'); [11, 17, 28, 34].forEach(x => box(x, 21, 2, 3, 3, 3, 'b')); box(23, 12, 2, 3, 3, 3, 'b');
    for (const x of [13, 21, 29]) rack(v, x, 3);
    robot(v, 42, 18, 1); box(44, 22, 4, 4, 1, 3, 'b'); tree(v, 44, 3, 1);
  },
  // holes are found much faster than they are closed
  'patch-gap': v => {
    const { box } = v;
    plate(v, 66, 34);
    box(3, 8, 1, 60, 5, 20, 'n'); for (let x = 3; x < 63; x += 6) box(x, 8, 21, 3, 5, 2, 'n');
    for (let q = 0; q < 3; q++) for (let i = 0; i < 9; i++) { const x = 5 + i * 6 + (q % 2) * 3; box(x, 12, 3 + q * 6, 4, 1, 4, 'k'); box(x, 12, 3 + q * 6, 4, 1, 4, i < 2 && q < 2 ? 'b' : 'r'); }
    person(v, 9, 22, 1, 'b', { back: true }); pile(v, 16, 22, 1);
    mini(v, 34, 19, 1); mini(v, 44, 19, 1); mini(v, 54, 19, 1); tree(v, 3, 27);
  },
  // the claim is a huge cardboard front held up by props; the real thing stands beside it, next to a ruler
  'judging-claims': v => {
    const { box } = v;
    plate(v, 56, 34);
    const card = (x, z, w, h, c) => box(4 + x * 2, 21, 1 + z * 2, w * 2, 1, h * 2, c), back = (x, z, w, h) => box(4 + x * 2, 20, 1 + z * 2, w * 2, 1, h * 2, 'n');
    for (const [x, z, w, h, c] of [[2, 0, 2, 2, 'k'], [6, 0, 2, 2, 'k'], [1, 2, 8, 5, 'y'], [3, 4, 4, 1, 'k'], [3, 7, 4, 1, 'm'], [0, 8, 10, 7, 'y'], [1, 9, 8, 5, 'k'], [2, 11, 2, 2, 'w'], [6, 11, 2, 2, 'w']]) { back(x, z, w, h); card(x, z, w, h, c); }
    for (const x of [6, 21]) for (let i = 0; i < 18; i++) box(x, 19 - i, 1, 2, 1, i === 17 ? 3 : 1, 'm');
    for (let i = 0; i < 18; i++) box(21, 19 - i, 24 - Math.round(i * 1.3), 2, 1, 2, 'm');
    box(33, 11, 1, 12, 11, 2, 'm'); mini(v, 36, 14, 3);
    box(47, 14, 1, 1, 4, 32, (a, b, c) => c % 4 === 3 ? 'k' : 'w'); box(36, 19, 9, 12, 1, 1, 'r');
    person(v, 25, 28, 1, 'b', { back: true });
  },
  // six turning points along one road, up to the machine that acts
  'how-we-got-here': v => {
    const { box } = v;
    plate(v, 90, 22); box(0, 14, 1, 90, 4, 1, 'n'); for (let x = 2; x < 90; x += 6) box(x, 15, 1, 3, 1, 1, 'w');
    for (let i = 0; i < 6; i++) box(4 + i * 15, 4, 1, 10, 8, 2 + i, 'm');
    box(5, 7, 3, 8, 1, 9, 'w'); box(6, 7, 4, 6, 1, 7, (a, b, c) => c < 2 + a % 3 ? 'b' : 'n'); // a picture
    box(21, 6, 4, 6, 4, 4, 'b'); box(22, 6, 8, 4, 4, 3, 'b'); // a stack of words
    for (const x of [35, 41]) box(x, 7, 5, 2, 2, 5, 'b'); box(35, 7, 10, 8, 2, 2, 'y'); // attention
    bubble(v, 51, 7, 6, 8, 2, 'b'); // a chat
    box(65, 6, 7, 8, 3, 6, 'k'); box(66, 8, 11, 5, 1, 1, 'b'); box(66, 8, 9, 3, 1, 1, 'y'); // a terminal
    robot(v, 80, 5, 8); person(v, 40, 18, 1, 'b', { back: true });
  },
  // the whole guide as a pop-up book, one block for each chapter
  'wrap-up': v => {
    const { box } = v;
    plate(v, 60, 42);
    box(5, 5, 1, 50, 32, 1, 'b'); box(6, 6, 2, 23, 30, 2, 'w'); box(31, 6, 2, 23, 30, 2, 'w'); box(29, 6, 2, 2, 30, 1, 'n');
    const h = [6, 9, 5, 12, 8, 10, 7, 6];
    for (let i = 0; i < 8; i++) box(8 + i % 4 * 5, 8 + (i >> 2) * 6, 4, 4, 4, h[i], 'b');
    for (let i = 0; i < 5; i++) box(33 + i % 4 * 5, 8 + (i >> 2) * 6, 4, 4, 4, h[7 - i], 'y');
    for (let i = 0; i < 6; i++) box(8 + i % 3 * 6, 22 + (i > 2 ? 6 : 0), 4, 4, 4, h[(i + 3) % 8] - 3, 'r');
    for (let i = 0; i < 2; i++) box(33 + i * 6, 22, 4, 4, 4, 4 + i * 3, 'n'); for (const y of [29, 31, 33]) box(33, y, 3, y === 33 ? 12 : 18, 1, 1, 'm');
  },

  // ---- small scenes beside an analogy (<Note art="…">) ----
  // common words are one large brick, rare ones are built from several small ones
  bricks: v => {
    const { box } = v;
    plate(v, 46, 32);
    const brick = (x, y, z, w, d, c) => { box(x, y, z, w * 4, d * 4, 4, c); for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) box(x + 1 + i * 4, y + 1 + j * 4, z + 4, 2, 2, 1, c); };
    brick(4, 4, 1, 6, 2, 'b'); brick(4, 19, 1, 1, 2, 'b'); brick(10, 19, 1, 2, 2, 'b'); brick(20, 19, 1, 1, 2, 'b');
    box(30, 3, 1, 14, 14, 6, 'n'); box(31, 4, 2, 12, 12, 5, null); brick(31, 4, 2, 2, 2, 'w'); brick(39, 5, 3, 1, 2, 'm'); brick(32, 11, 3, 2, 1, 'b'); brick(33, 6, 7, 1, 2, 'w');
    mini(v, 34, 21, 1);
  },
  // extraordinarily well read, and never outside the library
  library: v => {
    const { box } = v;
    plate(v, 38, 34);
    const tones = 'bbnwbkmbnbwbbmnbkb';
    const shelf = (n, at) => { at(0, 0, n, 5, 25, 'm'); for (let q = 0; q < 3; q++) { at(1, 2 + q * 8, n - 2, 5, 6, null, 1); for (let i = 0; i < n - 2; i++) if ((i * 7 + q * 5) % 11) at(1 + i, 2 + q * 8, 1, 3, 4 + (i * 5 + q) % 3, tones[(i * 3 + q * 7) % 18], 1); } };
    shelf(30, (a, z, w, d, h, c, o = 0) => box(6 + a, 2 + o, 1 + z, w, d - o, h, c));
    shelf(24, (a, z, w, d, h, c, o = 0) => box(2 + o, 8 + a, 1 + z, d - o, w, h, c));
    box(18, 19, 1, 2, 6, 5, 'm'); box(28, 19, 1, 2, 6, 5, 'm'); box(16, 18, 6, 16, 8, 1, 'w'); box(20, 20, 7, 4, 4, 1, 'b'); box(24, 20, 7, 4, 4, 1, 'b'); box(21, 21, 8, 3, 3, 1, 'w'); box(25, 21, 8, 3, 3, 1, 'w');
    person(v, 22, 14, 1, 'y'); pile(v, 8, 26, 1);
  },
  // a large firm: each question goes to a few of its many desks
  consultancy: v => {
    const { box } = v;
    plate(v, 48, 42);
    const on = ['1,0', '3,1'];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) { const x = 4 + i * 8, y = 3 + j * 9, y2 = on.includes(`${i},${j}`); box(x, y, 1, 7, 1, 3, 'w'); box(x, y, 1, 1, 6, 3, 'w'); if (y2) mini(v, x + 1, y + 1, 1); else box(x + 2, y + 2, 1, 4, 3, 2, 'n'); }
    box(10, 33, 1, 24, 1, 1, 'b'); box(10, 9, 1, 1, 24, 1, 'b'); box(33, 18, 1, 1, 16, 1, 'b');
    box(18, 32, 1, 7, 5, 4, 'm'); box(20, 33, 5, 3, 3, 3, 'b');
  },
  // the person at the desk only has a phone and a notepad; the cabinet is out of reach
  intern: v => {
    const { box } = v;
    plate(v, 40, 32);
    person(v, 13, 9, 1, 'y'); box(12, 7, 1, 6, 1, 9, 'm');
    box(5, 14, 6, 21, 10, 1, 'w'); for (const [x, y] of [[6, 15], [23, 15], [6, 21], [23, 21]]) box(x, y, 1, 2, 2, 5, 'm');
    box(7, 17, 7, 6, 4, 2, 'k'); box(6, 18, 9, 8, 2, 1, 'k'); box(6, 18, 8, 2, 2, 1, 'k'); box(12, 18, 8, 2, 2, 1, 'k');
    box(17, 16, 7, 7, 6, 1, (a, b) => b % 2 && a > 0 && a < 6 ? 'b' : 'n');
    box(31, 5, 1, 7, 7, 18, 'm'); for (let i = 0; i < 3; i++) { box(32, 11, 2 + i * 6, 5, 1, 5, 'w'); box(33, 11, 4 + i * 6, 3, 1, 1, 'm'); }
    tree(v, 32, 23);
  },
  // the attendant gets a key that starts the car, and nothing else
  'valet-key': v => {
    const { box } = v;
    plate(v, 50, 34);
    box(3, 6, 3, 28, 12, 5, 'b'); box(9, 7, 8, 15, 10, 5, 'k'); box(9, 7, 13, 15, 10, 1, 'b'); for (const x of [9, 16, 23]) { box(x, 16, 8, 1, 1, 5, 'b'); box(x, 7, 8, 1, 1, 5, 'b'); }
    for (const x of [6, 23]) for (const y of [5, 16]) { box(x, y, 1, 5, 3, 5, 'k'); if (y > 9) box(x + 2, y + 2, 3, 1, 1, 1, 'w'); }
    box(30, 7, 5, 1, 2, 2, 'w'); box(30, 15, 5, 1, 2, 2, 'w'); box(16, 17, 6, 3, 1, 1, 'w');
    robot(v, 38, 9, 1);
    box(18, 25, 1, 7, 6, 1, 'y'); box(20, 27, 1, 3, 2, 1, null); box(25, 27, 1, 12, 2, 1, 'y'); box(32, 29, 1, 2, 2, 1, 'y'); box(35, 29, 1, 2, 3, 1, 'y');
  },
  // keys, notes under the door, and a phone: the three things that go wrong together
  'house-sitter': v => {
    const { box } = v;
    plate(v, 50, 36);
    box(5, 5, 1, 26, 14, 13, 'w'); for (let i = 0; i < 8; i++) box(4, 4 + i, 14 + i, 28, 16 - i * 2, 1, 'm'); box(25, 7, 18, 4, 4, 7, 'n');
    box(15, 18, 1, 6, 1, 9, 'k'); box(19, 18, 5, 1, 1, 1, 'y'); for (const x of [8, 24]) { box(x, 18, 6, 5, 1, 5, 'b'); box(x + 2, 18, 6, 1, 1, 5, 'w'); } box(30, 9, 6, 1, 5, 5, 'b');
    box(15, 21, 1, 5, 3, 1, 'r'); box(9, 23, 1, 5, 3, 1, 'n'); box(17, 27, 1, 5, 3, 1, 'n');
    robot(v, 38, 10, 1); box(28, 29, 1, 6, 1, 10, 'k'); box(29, 29, 3, 4, 1, 7, 'b'); box(38, 28, 1, 5, 5, 1, 'y'); box(39, 30, 1, 2, 1, 1, null); box(43, 30, 1, 5, 1, 1, 'y'); box(46, 31, 1, 1, 1, 1, 'y');
  },
  // one box assembles itself, extra step included; the other holds plain parts
  'flat-pack': v => {
    const { box } = v;
    plate(v, 52, 28);
    const carton = (x, y, w, d, h) => { box(x, y, 1, w, d, h, 'n'); box(x + 1, y + 1, 2, w - 2, d - 2, h, null); box(x, y - 3, h, w, 3, 1, 'n'); box(x + w, y, h, 3, d, 1, 'n'); };
    carton(5, 8, 15, 12, 7); robot(v, 8, 11, 3); box(19, 13, 8, 4, 4, 4, 'r'); box(19, 16, 9, 1, 1, 2, 'w'); box(21, 16, 9, 1, 1, 2, 'w');
    carton(30, 8, 15, 12, 7); for (let i = 0; i < 4; i++) box(32 + i * 3, 10, 2, 2, 8, 8, 'b'); person(v, 28, 23, 1, 'b', { back: true });
  },
  // a postcard, a sealed envelope and a notebook with a lock
  postcard: v => {
    const { box } = v;
    plate(v, 60, 24);
    for (const x of [3, 22, 42]) box(x, 9, 1, 16, 5, 2, 'm');
    box(4, 11, 3, 14, 1, 10, 'w'); box(14, 11, 9, 3, 1, 3, 'b'); for (const z of [10, 8, 6]) box(5, 11, z, z === 10 ? 7 : 5, 1, 1, 'k'); box(11, 11, 4, 1, 1, 8, 'n');
    box(23, 11, 3, 14, 1, 10, 'w'); for (let i = 0; i < 7; i++) { box(23 + i, 11, 12 - i, 1, 1, 1, 'm'); box(36 - i, 11, 12 - i, 1, 1, 1, 'm'); } box(28, 11, 5, 4, 1, 3, 'y');
    box(44, 9, 3, 12, 4, 13, 'b'); box(45, 9, 3, 12, 3, 13, 'w'); box(44, 12, 3, 13, 1, 13, 'b'); box(44, 12, 3, 2, 1, 13, 'k'); box(53, 12, 7, 3, 1, 3, 'y'); box(54, 12, 10, 1, 1, 1, 'k');
  },
  // the drone finds a thousand problems overnight; the repair crew has not grown
  drone: v => {
    const { box } = v;
    plate(v, 44, 34);
    box(5, 5, 1, 26, 14, 22, 'n'); box(4, 4, 23, 28, 16, 1, 'm');
    for (let q = 0; q < 4; q++) { for (let i = 0; i < 5; i++) box(7 + i * 5, 18, 3 + q * 5, 3, 1, 3, (i * 3 + q * 5) % 7 < 5 ? 'r' : 'k'); for (let i = 0; i < 2; i++) box(30, 8 + i * 5, 3 + q * 5, 1, 3, 3, (i + q) % 3 ? 'r' : 'k'); }
    box(17, 15, 39, 8, 6, 3, 'y'); box(18, 20, 39, 6, 1, 3, 'k'); box(19, 20, 40, 1, 1, 1, 'w'); box(22, 20, 40, 1, 1, 1, 'w');
    for (const x of [13, 27]) for (const y of [12, 22]) { box(x, y, 41, 2, 2, 2, 'm'); box(x - 2, y, 43, 6, 2, 1, 'k'); } box(14, 13, 41, 14, 1, 1, 'm'); box(14, 23, 41, 14, 1, 1, 'm'); box(20, 13, 41, 1, 10, 1, 'm');
    person(v, 36, 24, 1, 'b'); pile(v, 24, 26, 1);
  },
};
