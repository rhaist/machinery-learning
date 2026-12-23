// The brand mark as SVG markup made of flat blocks, for the site header, the share images, the icons and the files under /brand/.
type Tone = 'b' | 'y';
const blk = (x: number, y: number, w: number, h: number, tone: Tone) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" class="h-${tone}"/>`;

// The brand mark on a 32 x 32 grid: three lines of text, the last piece in amber (the next word).
export const mark = blk(4, 6, 24, 5, 'b') + blk(4, 13.5, 10, 5, 'b') + blk(16, 13.5, 12, 5, 'b') + blk(4, 21, 13, 5, 'b') + blk(19, 21, 9, 5, 'y');
// The same markup with fixed colours, for places without the site's style sheet (share images, icons).
export const painted = (svg: string, c: Record<Tone, string>) => svg.replace(/class="h-([by])"/g, (_, t: Tone) => `fill="${c[t]}"`);
