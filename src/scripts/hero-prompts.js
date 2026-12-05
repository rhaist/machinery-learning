// Real next-token data for the start-page demo, the sampler and "One word at a time".
// Measured once with scripts/next-token-probs.py; the numbers live in src/data/next-token-probs.json.
import D from '../data/next-token-probs.json';
import { esc, vis, chips, pct } from './util.js';
const of=id=>D.prompts.find(x=>x.id===id);
// p: prompt · toks: the model's own split of the prompt · c: its most likely next tokens as [text, logit, probability, raw token]
const ex=(id,l)=>{const d=of(id);return{l,p:d.prompt,toks:d.prompt_tokens,c:d.top.slice(0,8).map(t=>[t.token.trim()||t.token,t.logit,t.p,t.token])}};
// layers: num_hidden_layers in the model's config.json at the revision in next-token-probs.json (SmolLM2-360M: 32)
export const MODEL={name:D.model.split('/').pop(),vocab:D.vocabulary,layers:32};
export const P=[ex('firewall','Firewall'),ex('python','Python'),ex('australia','Capital')];
// chapter 1: three possible first words with their real probability, and what the model writes after each
const au=of('australia');
export const NW={start:au.prompt,others:au.top.filter(t=>!au.candidates.some(c=>c.word===t.token.trim())).slice(0,2).map(t=>[t.token.trim(),t.p]),
 opts:au.candidates.map(c=>({word:c.word,p:c.first_token_p,cont:(au.forced.find(f=>f.first_word===c.word)||{}).continuation||''}))};
// start-page demo markup, used by HeroPipeline.astro at build time and by demos.js when the example changes
export const heroStack = () => '<div class="lay end" style="--i:0"><b>embed</b><span>ID → vector</span></div>' + '<div class="lay" style="--i:1"><b>block 1</b><span>attention</span><span>MLP</span></div>' + '<div class="lay lay-more lay-gap" aria-hidden="true"><b>⋯</b></div>' + '<div class="lay lay-more" style="--i:2"><b>block ' + MODEL.layers + '</b><span>attention</span><span>MLP</span></div>' + '<div class="lay end" style="--i:3"><b>unembed</b><span>vector → logits</span></div>';
// every example is rendered once and stacked in one grid cell, so the panel keeps the height of the tallest
export const heroPrompts = () => P.map((p, i) => `<div class="lp${i === 0 ? ' on' : ''}"><div class="prompt">"${esc(p.p)}"</div><div class="toks">${chips(p.toks)}</div></div>`).join('');
const mx = Math.max(...P.flatMap(q => q.c.map(c => c[2])));
export const heroBars = p => p.c.map(c => `<div class="bar"><span class="bl">${vis(c[3])}</span><span class="bt"><i style="width:${(c[2] / mx * 100).toFixed(1)}%"></i></span><span class="bv">${pct(c[2])}</span></div>`).join('');
