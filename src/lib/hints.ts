// Header hints and the brand mark, as SVG markup made of flat blocks. Used by the chapter header, the site header and the share images.
// One idea per chapter. No words, no numbers; anything to read belongs in a figure in the text (DESIGN.md › Header hints).
// blue = what the model is given, amber = what the model produces, red = untrusted or wrong, grey = everything else. Opacity = weight.
type Tone = 'b' | 'y' | 'r' | 'n';
const blk = (x: number, y: number, w: number, h: number, tone: Tone, o = 1) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" class="h-${tone}"${o < 1 ? ` opacity="${o}"` : ''}/>`;
// a row of blocks; each item is [width, tone, opacity?, height?] and sits on the row's baseline
type Item = [number, Tone, number?, number?];
const row = (items: Item[], x: number, y: number, h: number, gap = 4) => { let out = ''; for (const [w, t, o = 1, bh = h] of items) { out += blk(x, y + h - bh, w, bh, t, o); x += w + gap; } return out; };
const rep = (n: number, f: (i: number) => Item): Item[] => Array.from({ length: n }, (_, i) => f(i));
export const hints: Record<string, string> = {
  // text so far, the next piece, and what is still open
  'start-here': row([[56, 'b'], [104, 'b'], [44, 'b'], [128, 'b'], [38, 'b'], [96, 'y'], [70, 'n'], [76, 'n', 0.5]], 0, 24, 40),
  // one stretch of text, cut into pieces
  tokens: blk(0, 8, 300, 32, 'n') + row([[96, 'b'], [84, 'b'], [112, 'b']], 0, 48, 32),
  // the last word draws on the earlier ones, some more than others
  attention: row([[48, 'b', 0.2], [84, 'b', 0.48], [104, 'b', 0.28], [44, 'b', 0.16], [96, 'b'], [104, 'b', 0.34], [40, 'y']], 0, 24, 40, 12),
  // one two-part step, look around then think, repeated layer after layer
  'inside-the-stack': blk(0, 8, 72, 24, 'b') + blk(0, 36, 72, 44, 'y') + blk(80, 8, 72, 24, 'b') + blk(80, 36, 72, 44, 'y') + blk(160, 8, 72, 24, 'b') + blk(160, 36, 72, 44, 'y') + blk(240, 8, 72, 24, 'b') + blk(240, 36, 72, 44, 'y') + blk(320, 8, 72, 24, 'b') + blk(320, 36, 72, 44, 'y') + blk(400, 8, 72, 24, 'b') + blk(400, 36, 72, 44, 'y') + blk(480, 8, 72, 24, 'b', 0.5) + blk(480, 36, 72, 44, 'y', 0.5) + blk(560, 8, 72, 24, 'b', 0.25) + blk(560, 36, 72, 44, 'y', 0.25),
  // several candidates with different weights; one is drawn
  generating: row([[56, 'b'], [104, 'b'], [44, 'b'], [128, 'b']], 0, 24, 40) + row([[44, 'y', 0.35, 64], [44, 'y', 1, 44], [44, 'y', 0.35, 26], [44, 'y', 0.35, 14], [44, 'y', 0.35, 8]], 372, 12, 64, 8),
  // five stages, each building on the last
  training: row(rep(5, i => [112, i === 4 ? 'y' : 'b', i === 4 ? 1 : 0.35 + i * 0.2, 16 + i * 14]), 0, 8, 72, 20),
  // a small output resting on a large inside: a picture of the task, trained goals, tools
  'beyond-autocomplete': blk(296, 6, 48, 16, 'y') + row([[208, 'b'], [208, 'y', 0.55], [208, 'n']], 4, 32, 48, 8),
  // strong in some places, weak in others, with no smooth edge between
  'strengths-and-limits': row([[64, 'b', 1, 64], [64, 'b', 1, 56], [64, 'r', 1, 16], [64, 'b', 1, 64], [64, 'r', 1, 10], [64, 'b', 1, 50], [64, 'b', 1, 60], [64, 'r', 1, 20], [64, 'b', 1, 44]], 0, 12, 64, 8),
  // model, tool, model, tool
  'agent-loop': row([[120, 'b'], ...Array.from({ length: 4 }, (): Item[] => [[72, 'y'], [40, 'b']]).flat(), [44, 'y']], 0, 24, 40),
  // a window of fixed size that fills up
  'context-and-memory': blk(0, 24, 640, 40, 'n', 0.6) + row([[150, 'b'], [70, 'b'], [110, 'b'], [56, 'b'], [96, 'b']], 0, 24, 40),
  // plain software holds a team: one large model, two small ones, a decision model, the policy in code
  'around-the-model': blk(0, 4, 640, 80, 'n', 0.3) + blk(16, 16, 280, 56, 'y') + blk(312, 16, 96, 24, 'y', 0.8) + blk(312, 48, 96, 24, 'y', 0.8) + blk(424, 16, 120, 16, 'y') + blk(424, 36, 48, 16, 'y', 0.4) + blk(424, 56, 24, 16, 'y', 0.3) + blk(560, 16, 64, 56, 'n', 0.9),
  // jobs of growing length; the longest is not finished
  'agents-at-work': row([[80, 'y']], 0, 6, 20) + row([[220, 'y']], 0, 34, 20) + row([[380, 'y'], [120, 'y', 0.4], [132, 'y', 0.2]], 0, 62, 20),
  // what was reported, and what happened
  'agent-failures': row(rep(5, () => [124, 'y']), 0, 8, 32, 5) + row([[124, 'y'], [124, 'y'], [124, 'r'], [124, 'n', 0.6], [124, 'n', 0.6]], 0, 48, 32, 5),
  // trusted text and fetched text in one line, with an order hidden in the fetched part
  'prompt-injection': row([[234, 'b'], [150, 'n'], [150, 'r'], [106, 'n']], 0, 24, 40, 0),
  // everything there is, the part the agent may touch, and the agent
  'agents-permissions': blk(0, 24, 640, 40, 'n', 0.6) + blk(250, 24, 150, 40, 'b') + blk(292, 34, 66, 20, 'y'),
  // many ingredients, one of them bad, one product
  'supply-chain': [0, 1].map(j => row(rep(6, i => [44, j === 1 && i === 3 ? 'r' : 'b']), 0, 10 + j * 38, 30, 8)).join('') + blk(360, 10, 280, 68, 'y'),
  // the model stays the same during the chat; the words can turn up inside a later one
  'your-data': blk(0, 16, 120, 56, 'y') + blk(136, 28, 56, 32, 'b') + blk(200, 28, 40, 32, 'b') + blk(248, 28, 72, 32, 'b') + blk(336, 32, 152, 24, 'n', 0.35) + blk(504, 16, 136, 56, 'y') + blk(520, 32, 56, 24, 'b'),
  // found, and fixed
  'patch-gap': row(rep(13, () => [44, 'r']), 0, 8, 32, 5.6) + row(rep(4, () => [44, 'b']), 0, 48, 32, 5.6),
  // what is claimed, and what holds up when checked
  'judging-claims': blk(0, 8, 560, 32, 'y') + blk(0, 48, 250, 32, 'b') + blk(254, 48, 306, 32, 'n', 0.5),
  // solid ground, then less and less certain
  frontier: row([[110, 'b'], [100, 'b', 0.75], [92, 'b', 0.5], [84, 'b', 0.3], [76, 'b', 0.2], [70, 'b', 0.12], [60, 'y']], 0, 24, 40, 8),
  // six turning points on one line, the latest in amber
  'how-we-got-here': blk(0, 40, 640, 8, 'n') + row([...rep(5, () => [40, 'b'] as Item), [40, 'y']], 20, 24, 40, 72),
  // every chapter as one block, in reading order
  'wrap-up': row(rep(20, i => [28, i < 8 ? 'b' : i < 13 ? 'y' : i < 19 ? 'r' : 'n']), 2, 30, 28, 4),
};

// The brand mark on a 32 x 32 grid: three lines of text, the last piece in amber (the next word).
export const mark = blk(4, 6, 24, 5, 'b') + blk(4, 13.5, 10, 5, 'b') + blk(16, 13.5, 12, 5, 'b') + blk(4, 21, 13, 5, 'b') + blk(19, 21, 9, 5, 'y');
// The same markup with fixed colours, for places without the site's style sheet (share images, icons).
export const painted = (svg: string, c: Record<Tone, string>) => svg.replace(/class="h-([byrn])"/g, (_, t: Tone) => `fill="${c[t]}"`);
