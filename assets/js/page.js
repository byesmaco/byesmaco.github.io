// Service pages and the films page: the shared quote list, the contents sheet, the ground of the fixed bars, and the working example.
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)]
const KEY='byesma-teklif', reduce=matchMedia('(prefers-reduced-motion:reduce)')

/* The working example at the top is the catalogue chapter, with the catalogue's own script. */
const demo=$('main>.chapter[id]'), film=$('[data-film]')
if(demo&&!film)import(`./ch-${demo.id}.js`).then(m=>m.default?.(demo)).catch(e=>console.warn(e))

/* Quote list: the same list as in the catalogue. */
const names=new Map(Object.entries(JSON.parse(document.body.dataset.keys)).flatMap(([s,l])=>l.map((n,i)=>[`${s}:${i}`,n])))
const known=k=>names.has(k)
let list=[]
// where storage is blocked the list still holds for this page
const load=()=>{try{const l=JSON.parse(localStorage.getItem(KEY));return Array.isArray(l)?l.filter(known):[]}catch{return list}}
list=load()
function render(){
  $$('[data-count]').forEach(n=>{n.textContent=`(${list.length})`})
  $$('[data-add]').forEach(b=>b.setAttribute('aria-pressed',list.includes(b.dataset.add)))
  const box=$('[data-message]'), wa=$('[data-wa]'), mine=[...names].filter(([k])=>list.includes(k)).map(([,n])=>n)
  const text=box.dataset.base+(mine.length?` İlgilendiklerim: ${mine.join(', ')}.`:'')
  box.textContent=text;if(wa)wa.href=wa.dataset.wa+encodeURIComponent(text)
}
function toggle(k){
  const had=list.includes(k);list=had?list.filter(x=>x!==k):[...list,k]
  try{localStorage.setItem(KEY,JSON.stringify(list))}catch{}
  render()
  if(!had&&!reduce.matches)for(const n of $$('[data-count]'))n.animate([{transform:'none'},{transform:'translateY(-.3em) scale(1.25)'},{transform:'none'}],{duration:380,easing:'cubic-bezier(.2,.75,.15,1)'})
  $('[data-say]').textContent=`${names.get(k)}: ${had?'listeden çıkarıldı':'teklif listenize eklendi'}. Listede ${list.length} hizmet var.`
}
addEventListener('storage',e=>{if(e.key===KEY||e.key===null){list=load();render()}})
addEventListener('pageshow',e=>{if(e.persisted){list=load();render()}})
document.addEventListener('click',e=>{const b=e.target.closest('[data-add]');if(b)toggle(b.dataset.add)})
render()

/* Contents sheet. The buttons open it on their own where the browser can do that. Back closes it, as in the catalogue. */
const toc=$('#icindekiler'), native='commandForElement' in HTMLButtonElement.prototype
if(history.state?.toc)history.replaceState(null,'')
for(const b of $$('[commandfor=icindekiler]'))b.addEventListener('click',()=>{history.pushState({toc:1},'');if(!native)toc.showModal()})
addEventListener('popstate',()=>{const on=!!history.state?.toc;if(on!==toc.open)on?toc.showModal():toc.close()})
toc.addEventListener('close',()=>{if(history.state?.toc)history.back()})
// the next page takes the place of the open sheet, so one step back leads here again
toc.addEventListener('click',e=>{
  const a=e.target.closest('a:not([download])');if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
  e.preventDefault();a.matches('[aria-current]')?toc.close():location.replace(a.href)
})
if(!('closedBy' in HTMLDialogElement.prototype)){
  const out=e=>{const r=toc.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom};let down=false
  toc.addEventListener('pointerdown',e=>{down=out(e)});toc.addEventListener('pointerup',e=>{if(down&&out(e))toc.close()})
}
addEventListener('pagehide',()=>{if(toc.open)toc.close()})

/* The header and the phone bar take the ground they lie on. */
const top=$('.top'), bar=$('.bar'), theme=$('meta[name=theme-color]'), sheets=[...$$('main [data-ground]').filter(n=>n.matches('.chapter,.next,.next li,.rr-say')),$('footer')]
const paint=(n,g)=>{if(n.dataset.ground!==g)n.dataset.ground=g}
function locate(){
  const tops=sheets.map(n=>[n.getBoundingClientRect(),n.dataset.ground]), at=y=>(tops.findLast(([r])=>r.top<=y&&r.bottom>y)||tops.findLast(([r])=>r.top<=y)||tops[0])[1]
  paint(top,at(top.offsetHeight/2));if(bar.offsetHeight)paint(bar,at(innerHeight-bar.offsetHeight/2))
  const g=at(2);if(theme.dataset.g!==g){theme.dataset.g=g;theme.content=getComputedStyle(document.documentElement).getPropertyValue('--'+g).trim()}
}
let tick=0;const soon=()=>{tick||=requestAnimationFrame(()=>{tick=0;locate()})}
addEventListener('scroll',soon,{passive:true});addEventListener('resize',soon);locate()

/* Films: one large button on the poster, then the browser's own controls. Only one film plays at a time. */
for(const b of $$('[data-film]')){
  const v=b.previousElementSibling;v.controls=false;b.hidden=false
  b.addEventListener('click',()=>{v.controls=true;b.hidden=true;v.focus({preventScroll:true});v.play().catch(()=>{})})
  v.addEventListener('play',()=>{v.controls=true;b.hidden=true;for(const o of $$('.fm video'))if(o!==v)o.pause()})
}
