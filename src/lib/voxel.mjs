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

// ---- parts that return in several scenes ----
const plate = ({ box }, w, d) => box(0, 0, 0, w, d, 1, 'p');
// a conveyor along x (or along y), 5 wide, its surface at z = 4
const belt = ({ box }, x, y, len, along = 'x') => {
  const b = (i, j, z, l, w, h, c) => along === 'x' ? box(x + i, y + j, z, l, w, h, c) : box(x + j, y + i, z, w, l, h, c);
  for (let i = 1; i < len; i += 7) { b(i, 0, 1, 1, 1, 2, 'm'); b(i, 4, 1, 1, 1, 2, 'm'); }
  b(0, 0, 3, len, 5, 1, (i, j) => { const run = along === 'x' ? i : j, side = along === 'x' ? j : i; return side === 0 || side === 4 ? 'm' : run % 3 === 0 ? 'm' : 'k'; });
};
// the model: a small machine with a screen for a face, looking down to the left ('l') or to the right ('r')
const robot = ({ box, put }, x, y, z, look = 'l') => {
  box(x + 1, y + 1, z, 2, 3, 2, 'k'); box(x + 5, y + 1, z, 2, 3, 2, 'k');
  box(x, y, z + 2, 8, 5, 5, 'y'); box(x - 1, y + 1, z + 3, 1, 3, 3, 'm'); box(x + 8, y + 1, z + 3, 1, 3, 3, 'm');
  box(x + 2, y + 1, z + 7, 4, 3, 1, 'm');
  box(x - 1, y - 1, z + 8, 10, 7, 7, 'y');
  if (look === 'l') { box(x, y + 5, z + 9, 8, 1, 5, 'k'); for (const e of [1, 5]) box(x + e, y + 5, z + 11, 2, 1, 2, 'w'); box(x + 2, y + 4, z + 4, 4, 1, 1, 'k'); }
  else { box(x + 8, y, z + 9, 1, 5, 5, 'k'); for (const e of [0, 3]) box(x + 8, y + e, z + 11, 1, 2, 2, 'w'); }
  put(x + 4, y + 2, z + 15, 'm'); put(x + 4, y + 2, z + 16, 'm'); box(x + 4, y + 2, z + 17, 1, 1, 1, 'r');
};
const person = ({ box }, x, y, z, c, hair = 'k') => {
  box(x, y, z, 3, 2, 3, 'k'); box(x, y, z + 3, 3, 2, 4, c); box(x - 1, y, z + 4, 1, 2, 3, c); box(x + 3, y, z + 4, 1, 2, 3, c);
  box(x, y, z + 7, 3, 2, 3, 'w'); box(x, y, z + 9, 3, 2, 1, hair); box(x, y - 1, z + 7, 3, 1, 3, hair);
};
const tree = ({ box }, x, y) => { box(x + 1, y + 1, 1, 1, 1, 3, 'm'); box(x, y, 4, 3, 3, 3, 'n'); box(x + 1, y + 1, 7, 1, 1, 1, 'n'); };

export const scenes = {
  // text goes in as blocks, passes through the layers, and the next word comes out
  'start-here': v => {
    const { box, put } = v;
    plate(v, 62, 30); belt(v, 0, 13, 62);
    let x = 1; for (const [l, h] of [[4, 3], [7, 3], [3, 3], [6, 3]]) { box(x, 14, 4, l, 3, h, 'b'); x += l + 1; }
    // the machine: a tall stack of layers between two end plates
    box(26, 8, 1, 20, 15, 3, 'm');
    for (let i = 0; i < 9; i++) box(27 + i * 2, 9, 4, 1, 13, 14, 'w'), box(28 + i * 2, 10, 4, 1, 11, 12, 'n');
    box(26, 8, 4, 1, 15, 15, 'y'); box(45, 8, 4, 1, 15, 15, 'y');
    box(45, 13, 4, 1, 5, 5, 'k'); box(26, 8, 19, 20, 15, 1, 'y');
    box(30, 11, 20, 4, 4, 5, 'm'); box(31, 12, 25, 2, 2, 1, 'k'); box(38, 11, 20, 4, 4, 3, 'm'); box(39, 12, 23, 2, 2, 1, 'k');
    box(31, 11, 28, 3, 3, 2, 'w'); box(33, 9, 32, 4, 4, 2, 'w'); box(37, 8, 36, 2, 2, 1, 'w');
    box(30, 22, 8, 12, 1, 6, 'k'); [2, 5, 3, 1, 4, 2].forEach((h, i) => box(30 + i * 2, 22, 8, 1, 1, h, i === 1 ? 'y' : 'b'));
    box(50, 14, 4, 6, 3, 3, 'y');
    person(v, 52, 22, 1, 'b'); tree(v, 3, 3); tree(v, 9, 5); tree(v, 54, 3);
    box(6, 23, 1, 4, 4, 3, 'b'); box(11, 24, 1, 3, 3, 3, 'b'); box(7, 24, 4, 3, 3, 3, 'b'); put(57, 4, 1, 'n');
  },
  // the last word looks back at the earlier ones; thicker cable = more attention
  attention: v => {
    const { box } = v;
    plate(v, 66, 20);
    const words = [[2, 5], [10, 7], [20, 6], [29, 4], [36, 8], [47, 5], [56, 6]], last = words.length - 1, weight = [1, 2, 1, 1, 4, 1];
    words.forEach(([x, l], i) => box(x, 8, 1, l, 5, i === last ? 7 : 4, 'b'));
    const mid = i => words[i][0] + words[i][1] / 2;
    weight.forEach((w, i) => {
      const a = mid(i), b = mid(last), top = 7 + (b - a) * 0.3, from = i === last ? 8 : 5, y0 = 11 - Math.ceil(w / 2);
      let prev = null;
      for (let x = Math.floor(a); x <= Math.floor(b); x++) {
        const t = (x + .5 - a) / (b - a), z = Math.round(5 + 3 * Math.max(0, t) + (top - 5) * 4 * Math.max(0, t) * Math.min(1, 1 - t));
        const lo = prev === null ? from : Math.min(prev, z), hi = prev === null ? z : Math.max(prev, z);
        box(x, y0, lo, 1, w, hi - lo + (w > 2 ? 2 : 1), w > 1 ? 'y' : 'n'); prev = z;
      }
    });
  },
  // think, act, look, again: work goes round and the model stands in the middle
  'agent-loop': v => {
    const { box } = v;
    plate(v, 48, 44);
    belt(v, 4, 4, 40); belt(v, 4, 35, 40); belt(v, 4, 9, 26, 'y'); belt(v, 39, 9, 26, 'y');
    [[8, 5], [20, 5], [33, 5]].forEach(([x, y], i) => box(x, y, 4, 5, 3, 3, i % 2 ? 'y' : 'b'));
    [[7, 36], [31, 36]].forEach(([x, y], i) => box(x, y, 4, 5, 3, 3, i % 2 ? 'y' : 'b'));
    box(40, 13, 4, 3, 5, 3, 'b'); box(40, 25, 4, 3, 5, 3, 'y'); box(5, 22, 4, 3, 5, 3, 'y');
    box(18, 16, 1, 14, 12, 1, 'n'); robot(v, 21, 19, 2);
    // three stations over the line: a terminal, a file box, a press
    box(17, 34, 1, 1, 7, 10, 'm'); box(27, 34, 1, 1, 7, 10, 'm'); box(17, 34, 11, 11, 7, 2, 'w'); box(20, 36, 7, 5, 3, 4, 'm');
    box(12, 11, 1, 8, 2, 2, 'm'); box(11, 11, 3, 10, 2, 7, 'k'); [6, 3, 5].forEach((l, i) => box(12, 12, 8 - i * 2, l, 1, 1, i === 1 ? 'y' : 'b'));
    box(33, 12, 1, 4, 5, 9, 'w'); for (const z of [3, 6, 9]) box(33, 16, z, 4, 1, 1, 'm');
  },
  // parcels from outside go through the gate; one of them is not what it says
  'prompt-injection': v => {
    const { box } = v;
    plate(v, 58, 36);
    belt(v, 0, 15, 40);
    box(25, 0, 1, 3, 36, 11, 'n'); box(25, 14, 4, 3, 7, 7, null); for (let y = 0; y < 36; y += 4) box(25, y, 12, 3, 2, 2, 'n');
    box(25, 13, 1, 4, 1, 12, 'm'); box(25, 21, 1, 4, 1, 12, 'm'); box(25, 13, 12, 4, 9, 1, 'm'); box(25, 15, 4, 3, 5, 1, null);
    const parcel = (x, y, z, c) => { box(x, y, z, 6, 4, 4, 'w'); box(x + 2, y, z, 2, 4, 4, 'n'); if (c) { box(x + 1, y, z + 3, 4, 4, 1, 'k'); box(x + 1, y, z + 4, 4, 3, 4, c); box(x + 1, y + 2, z + 6, 1, 1, 1, 'w'); box(x + 3, y + 2, z + 6, 1, 1, 1, 'w'); } };
    parcel(1, 15, 4); parcel(10, 15, 4); parcel(32, 15, 4, 'r');
    robot(v, 46, 14, 1);
    box(33, 27, 1, 10, 6, 1, 'm'); box(34, 28, 2, 3, 4, 3, 'b'); box(38, 28, 2, 4, 4, 3, 'b'); box(35, 28, 5, 5, 4, 3, 'b');
    person(v, 48, 27, 1, 'b'); tree(v, 4, 4); tree(v, 12, 6); tree(v, 5, 27); tree(v, 14, 29);
  },
  // solid steps, then planned ones; a crane sets the next block
  frontier: v => {
    const { box } = v;
    plate(v, 58, 28);
    for (let i = 0; i < 7; i++) box(43 - i * 6, 11, 1, 6, 10, 2 + i * 2, i < 4 ? 'b' : i < 6 ? 'c' : 'd');
    box(3, 1, 1, 7, 7, 2, 'm'); box(5, 3, 3, 3, 3, 26, (a, b, c) => c % 4 === 0 || (a + b + c) % 2 ? 'y' : 'm');
    box(1, 3, 27, 44, 3, 1, 'y'); for (let i = 0; i < 44; i += 2) box(1 + i, 4, 28, 1, 1, 1, 'y'); box(1, 4, 29, 40, 1, 1, 'y'); box(0, 2, 24, 5, 5, 3, 'k'); box(9, 3, 23, 4, 4, 4, 'w');
    box(33, 4, 19, 1, 1, 8, 'k'); box(30, 2, 14, 7, 6, 5, 'y');
    person(v, 32, 15, 5, 'n'); person(v, 51, 14, 1, 'b'); box(26, 23, 1, 4, 4, 3, 'b'); box(31, 24, 1, 3, 3, 3, 'b'); box(27, 23, 4, 3, 3, 3, 'b'); tree(v, 4, 23); tree(v, 51, 3);
  },
  // a meeting: everyone listens back to those who have spoken
  meeting: v => {
    const { box } = v;
    plate(v, 46, 34);
    for (let x = 0; x < 28; x++) for (let y = 0; y < 14; y++) { const dx = Math.max(0, 4 - x, x - 23), dy = Math.max(0, 4 - y, y - 9); if (dx + dy < 6) box(9 + x, 11 + y, 6, 1, 1, 1, 'w'); }
    box(15, 16, 1, 3, 4, 5, 'm'); box(28, 16, 1, 3, 4, 5, 'm');
    [[11, 'b'], [18, 'n'], [25, 'y'], [32, 'b']].forEach(([x, c], i) => person(v, x, 7, i === 2 ? 4 : 2, c, i % 2 ? 'm' : 'k'));
    [[14, 5, 4], [22, 14, 3], [30, 17, 4]].forEach(([x, y, w]) => box(x, 14, 7, w, 3, 1, 'n'));
    box(24, 5, 18, 9, 1, 6, 'w'); box(26, 5, 17, 2, 1, 1, 'w'); [6, 4].forEach((l, i) => box(25, 5, 22 - i * 2, l, 1, 1, 'y'));
    for (const [x, c] of [[13, 'n'], [21, 'b'], [29, 'm']]) { box(x, 26, 1, 3, 2, 3, 'k'); box(x - 1, 26, 4, 5, 2, 4, c); box(x, 26, 8, 3, 2, 3, 'k'); }
  },
};
