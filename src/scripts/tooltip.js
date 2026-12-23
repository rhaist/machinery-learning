// Glossary tooltip for <Term> on every page.
import {$,esc} from './util.js';
const tip=$('#tip');let tipFor=null,G=null,loading=null;
// Fetched once, on the first term the reader points at; a failed fetch is retried on the next one.
const load=()=>loading??=fetch(tip.dataset.src).then(r=>r.ok?r.json():Promise.reject()).then(j=>{G=j},()=>{loading=null});
// screen readers get the definition as the term's description while the tip is open
function describe(el){const old=document.querySelector('.g[aria-describedby]');if(old===el)return;if(old)old.removeAttribute('aria-describedby');if(el)el.setAttribute('aria-describedby','tip')}
function showTip(el){if(!G){tipFor=el;load().then(()=>{if(G&&tipFor===el)showTip(el)});return}const d=G[el.dataset.k];if(!d)return;tipFor=el;tip.innerHTML='<b>'+esc(d.term)+'</b>'+esc(d.def);tip.hidden=false;describe(el);const tw=Math.min(330,innerWidth-32);tip.style.width=tw+'px';const r=el.getBoundingClientRect();let x=r.left+r.width/2-tw/2;x=Math.max(16,Math.min(x,innerWidth-tw-16));tip.style.left=x+'px';const th=tip.offsetHeight;let y=r.bottom+8;if(y+th>innerHeight-8)y=r.top-th-8;tip.style.top=Math.max(8,y)+'px'}
function hideTip(){tip.hidden=true;describe(null);tipFor=null}
document.addEventListener('mouseover',e=>{const g=e.target.closest('.g');if(g)showTip(g)});
document.addEventListener('mouseout',e=>{const g=e.target.closest('.g');if(g&&!g.contains(e.relatedTarget))hideTip()});
document.addEventListener('focusin',e=>{const g=e.target.closest('.g');if(g)showTip(g)});
document.addEventListener('focusout',e=>{if(e.target.closest('.g'))hideTip()});
// A tap fires emulated hover and focus (which open the tip) before click, so decide on the state at pointerdown.
let tipWasOpen=false;
document.addEventListener('pointerdown',e=>{const g=e.target.closest('.g');tipWasOpen=!!g&&tipFor===g},true);
document.addEventListener('click',e=>{const g=e.target.closest('.g');if(g){if(tipWasOpen)hideTip();else showTip(g);tipWasOpen=false}else if(tipFor)hideTip()});
// Follow the term while scrolling (phones scroll a little around most taps); close once it leaves the screen.
let tipRaf=0;
addEventListener('scroll',()=>{if(!tipFor||tipRaf)return;tipRaf=requestAnimationFrame(()=>{tipRaf=0;if(!tipFor)return;const r=tipFor.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)hideTip();else showTip(tipFor)})},{passive:true});
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideTip()});
