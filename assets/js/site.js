const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)]
const data=JSON.parse($('#veri').textContent), root=document.documentElement
const reduce=matchMedia('(prefers-reduced-motion:reduce)')
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}}
const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n}
const say=t=>{$('[data-say]').textContent=t}

/* Motion: one switch for the cover, the film loops and anything that listens to "motionchange". */
const saved=store.get('byesma-hareket')
let motion=saved?saved==='acik':!reduce.matches&&!navigator.connection?.saveData
let hero=null, heroStill=false, heroSeen=true, heroBusy=false
const seen=new Set(), busy=()=>!!$('dialog[open]')
function syncMotion(){
  const on=motion&&!busy()&&!document.hidden
  root.dataset.motionState=motion?'on':'off'
  if(motion&&hero&&heroStill){hero.destroy?.();hero=null;startHero()}
  hero?.[on&&heroSeen?'resume':'pause']?.()
  for(const v of $$('video[data-loop]')) on&&seen.has(v)?v.play().catch(()=>{}):v.pause()
  for(const b of $$('[data-motion]')){b.hidden=false;b.dataset.state=motion?'on':'off';$('[data-label]',b).textContent=motion?'Hareketi durdur':'Hareketi başlat'}
}
function setMotion(on,keep){
  motion=on;if(keep)store.set('byesma-hareket',on?'acik':'kapali')
  syncMotion();document.dispatchEvent(new CustomEvent('motionchange',{detail:{on}}))
}
reduce.addEventListener('change',e=>setMotion(!e.matches))
document.addEventListener('visibilitychange',syncMotion)
const loops=new IntersectionObserver(es=>{for(const e of es)e.isIntersecting?seen.add(e.target):seen.delete(e.target);syncMotion()},{threshold:.35})
$$('video[data-loop]').forEach(v=>loops.observe(v))
const cover=$('#kapak'), scene=$('#hero'), top=$('.top')
new IntersectionObserver(([e])=>{heroSeen=e.isIntersecting;syncMotion()}).observe(cover)

/* The scene fills the cover, but its prints must hang above the headline. The size of the word follows from the room
   there is; the reach of the prints above and below it is in units of the lettering (556 wide, 130 high). */
const area={x:0,y:0,w:1,h:1}, still=$('.cover-poster')
function focusArea(){
  const s=scene.getBoundingClientRect(), room=$('.cover-text').getBoundingClientRect().top-s.top, edge=parseFloat(getComputedStyle($('.cover-in')).paddingLeft)
  const t=Math.min(1,Math.max(0,(s.width/s.height-1.05)/.45)), k=t*t*(3-2*t), mix=(a,b)=>a+(b-a)*k
  // from here on the header is solid and holds the menu, so the word stays under it
  const menu=innerWidth>=1232?top.offsetHeight+10:0
  const wide=innerWidth>=1024, full=wide?s.width-2*edge:s.width*.91
  // in a low window the word and its still shrink together towards the headline, so the word is never cut off
  const most=full*mix(1,.79)/556, u=Math.min(most,wide?(room-22)/300:(room+95)/575,menu?(room-menu-14)/(mix(335,204)+72):9), w=556*u, h=130*u, left=wide?edge:(s.width-556*most*mix(1,1.27))/2
  const cy=room-mix(24*u,14)-mix(311,204)*u, x=s.width/2+(left-s.width/2)*u/most
  still?.style.setProperty('scale',u/most)
  top.classList.toggle('crowded',cy-mix(264,160)*u<56)
  return Object.assign(area,{x:x/s.width,y:(cy-h*1.25)/s.height,w:w/s.width,h:h*2.5/s.height})
}
addEventListener('resize',focusArea);focusArea();document.fonts.ready.then(focusArea)
/* Without a scene the still has to show the finished word. */
const finished=()=>{for(const n of $$('.cover-poster [data-word]'))n[n.localName==='img'?'src':'srcset']=n.dataset.word}
async function startHero(){
  if(heroBusy)return
  if(navigator.connection?.saveData&&!motion)return finished()
  heroBusy=true
  try{
    const [m]=await Promise.all([import('./hero.js'),document.fonts.ready])
    heroStill=!motion
    hero=(m.mount||m.default)(scene,{video:'assets/video/hero.mp4',reducedMotion:heroStill,poster:$('.cover-poster img')||$('.wall'),focus:focusArea()})||null
  }catch{hero=null;finished()}
  heroBusy=false;syncMotion()
}
const idle=window.requestIdleCallback||(f=>setTimeout(f,200))
const afterPaint=()=>requestAnimationFrame(()=>setTimeout(()=>idle(startHero,{timeout:1200})))
document.readyState==='complete'?afterPaint():addEventListener('load',afterPaint,{once:true})

/* Chapter scripts load shortly before they are needed. */
const waiting=new Set, wake=n=>{
  if(!waiting.delete(n))return
  lazy.unobserve(n);import(`./ch-${n.id}.js`).then(m=>m.default?.(n)).catch(err=>console.warn(err))
}
const lazy=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting)wake(e.target)},{rootMargin:'1600px 0px'})
data.services.forEach(s=>{const n=document.getElementById(s.id);if(n){waiting.add(n);lazy.observe(n)}})

/* Where are we: thumb index, contents, and the ground that the fixed bars take on. */
const chapters=$$('[data-chapter]'), bar=$('.bar'), now=$('[data-now]'), theme=$('meta[name=theme-color]')
let current
const ground=(n,c)=>{if(n.dataset.ground!==c.dataset.ground)n.dataset.ground=c.dataset.ground}
function locate(){
  const at=y=>chapters.findLast(c=>c.getBoundingClientRect().top<=y)||chapters[0]
  const head=at(top.offsetHeight/2), a=at(innerHeight*.45)
  ground(top,head);top.classList.toggle('on-cover',head===cover)
  if(bar.offsetHeight)ground(bar,at(innerHeight-bar.offsetHeight/2))
  const first=at(2);if(first.dataset.ground!==theme.dataset.g){theme.dataset.g=first.dataset.ground;theme.content=getComputedStyle(first).backgroundColor}
  if(a!==current){
    current=a;now.textContent=a.dataset.chapter
    for(const l of $$('[data-spy]')) l.hash==='#'+a.id?l.setAttribute('aria-current','true'):l.removeAttribute('aria-current')
  }
}
let tick=0
const onScroll=()=>{tick||=requestAnimationFrame(()=>{tick=0;locate()})}
addEventListener('scroll',onScroll,{passive:true});addEventListener('resize',onScroll);locate()

/* Dialogs and history. The address bar is the source of truth, so Back closes whatever is open. */
const player=$('#film'), film=$('video',player), toc=$('#icindekiler')
const filmId=()=>{const id=location.hash.replace(/^#is-/,'');return location.hash.startsWith('#is-')&&data.works.some(w=>w.id===id)?id:null}
const bare=()=>location.pathname+location.search
let shown=null
function showFilm(id){
  if(shown===id&&player.open)return
  const w=data.works.find(w=>w.id===id);shown=id
  $('h2',player).textContent=w.title;$('.player-kind',player).textContent=w.kind;$('.player-desc',player).textContent=w.text
  film.width=w.w;film.height=w.h;player.style.setProperty('--ar',w.w/w.h);film.poster=`assets/img/${w.poster}-540.webp`;film.setAttribute('aria-label',w.title)
  film.src=`assets/video/${id}.mp4`
  for(const b of $$('[data-play]',player))b.dataset.play===id?b.setAttribute('aria-current','true'):b.removeAttribute('aria-current')
  if(!player.open)player.showModal()
  player.scrollTop=0;syncMotion()
  film.play().catch(()=>{})
}
function sync(){
  const id=filmId()
  if(id){if(toc.open)toc.close();showFilm(id)}
  else if(player.open)player.close()
  if(history.state?.toc){if(!toc.open){toc.showModal();syncMotion()}}else if(toc.open)toc.close()
}
addEventListener('popstate',()=>{free();sync()})
player.addEventListener('close',()=>{
  film.pause();film.removeAttribute('src');film.load();shown=null
  if(filmId())history.state?.film?history.back():history.replaceState(null,'',bare())
  syncMotion()
})
toc.addEventListener('close',()=>{if(history.state?.toc)history.back();syncMotion()})
if(!('closedBy' in HTMLDialogElement.prototype)){
  const outside=e=>{const r=toc.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom}
  let pressed=false
  toc.addEventListener('pointerdown',e=>{pressed=outside(e)})
  toc.addEventListener('pointerup',e=>{if(pressed&&outside(e))toc.close()})
}
/* Arriving at a chapter. Chapters above it can still grow when a font or their script comes in, which would push it away,
   so the target is held in place until the visitor moves. A link from outside lands at once, without a ride through the catalogue. */
let held=null, landing=false, grew=false, calmed=0, over=0
const put=()=>held?.scrollIntoView({behavior:'instant'})
const free=()=>{held=null;landing=false;clearTimeout(over);clearTimeout(calmed);root.style.scrollBehavior=''}
const hold=n=>{held=n;grew=false;clearTimeout(over);if(!landing)over=setTimeout(free,4000)}
const settle=()=>{if(held&&grew&&!landing){clearTimeout(calmed);calmed=setTimeout(()=>{grew=false;put()},140)}}
new ResizeObserver(()=>{if(landing)put();else{grew=true;settle()}}).observe($('main'))
addEventListener('scroll',settle,{passive:true})
for(const n of ['wheel','touchstart','pointerdown','keydown'])addEventListener(n,free,{passive:true,capture:true})
function go(hash){const t=document.getElementById(hash.slice(1));if(!t)return;t.scrollIntoView();t.focus({preventScroll:true});hold(t)}
/* Coming back to an address with a chapter in it. Without its page cache Safari returns to the chapter start, not to the place that was left. */
const LEFT='byesma-yer'
addEventListener('pagehide',()=>{try{sessionStorage.setItem(LEFT,JSON.stringify([location.href,scrollY]))}catch{}})
function comeBack(){
  let was;try{was=JSON.parse(sessionStorage.getItem(LEFT))}catch{}
  if(was?.[0]!==location.href)return free()
  landing=true;held={scrollIntoView(){if(Math.abs(scrollY-was[1])>1)scrollTo({top:was[1],behavior:'instant'})}}
  const stay=()=>landing?put():removeEventListener('scroll',stay)
  addEventListener('scroll',stay,{passive:true});put();over=setTimeout(free,2500)
}
function land(){
  const t=location.hash&&(filmId()?$('#isler'):document.getElementById(location.hash.slice(1)))
  const type=performance.getEntriesByType('navigation')[0]?.type
  if(t&&type==='back_forward'&&!filmId())return comeBack()
  if(!t||type!=='navigate')return free()
  landing=true;hold(t);put()
  // what stands above gets its script now, so nothing grows there later while the visitor scrolls back up
  for(const n of [...waiting])if(n.compareDocumentPosition(t)&Node.DOCUMENT_POSITION_FOLLOWING)wake(n)
  const last=()=>{put();over=setTimeout(free,2500)}
  document.readyState==='complete'?last():addEventListener('load',()=>requestAnimationFrame(last),{once:true})
}
/* While the next sheet rises over a chapter its content stands still underneath, so a control reached by keyboard could be covered. */
document.addEventListener('focusin',({target:t})=>{
  const c=t.closest('.chapter,.cover');if(!c||!t.matches(':focus-visible'))return
  const end=c.getBoundingClientRect().bottom-parseFloat(getComputedStyle(c).paddingBottom)
  if(end<innerHeight&&t.getBoundingClientRect().bottom>end)scrollBy({top:c.getBoundingClientRect().bottom-innerHeight,behavior:'instant'})
})

/* Quote list */
const names=new Map(data.services.flatMap(s=>s.items.map((n,i)=>[`${s.id}:${i}`,n])))
const read=t=>{try{const l=JSON.parse(t);return Array.isArray(l)?l.filter(k=>names.has(k)):[]}catch{return []}}
let list=read(store.get('byesma-teklif'))
const listBox=$('[data-list]'), empty=[...listBox.childNodes], nameIn=$('#ad'), noteIn=$('#not'), out=$('[data-message]')
const groups=()=>data.services.map(s=>({s,items:s.items.map((n,i)=>[`${s.id}:${i}`,n]).filter(([k])=>list.includes(k))})).filter(g=>g.items.length)
function message(){
  const who=nameIn.value.replace(/[.\s]+$/,'').trim(), note=noteIn.value.trim(), g=groups()
  const hi=who?`Merhaba, ben ${who}.`:'Merhaba.'
  const ask=g.length?`Kataloğunuzdan ${list.length>1?'şu hizmetler':'şu hizmet'} için teklif almak istiyorum:\n\n${g.map(({s,items})=>`${s.title}: ${items.map(i=>i[1]).join(', ')}`).join('\n')}`:'Hizmetleriniz hakkında bilgi almak istiyorum.'
  return `${hi} ${ask}${note?`\n\n${note}`:''}`
}
function write(){
  const m=message(), t=encodeURIComponent(m);out.textContent=m
  const wa=$('[data-send=wa]');if(wa)wa.href=`https://wa.me/${data.wa}?text=${t}`
  $('[data-send=mail]').href=`mailto:${data.mail}?subject=${encodeURIComponent('Teklif talebi')}&body=${encodeURIComponent(m.replace(/\n/g,'\r\n'))}`
}
function render(){
  $$('[data-count]').forEach(n=>{n.textContent=`(${list.length})`})
  $$('[data-add]').forEach(b=>b.setAttribute('aria-pressed',list.includes(b.dataset.add)))
  const g=groups()
  listBox.replaceChildren(...(g.length?g.map(({s,items})=>el('section',{className:'picked'},el('h4',{},el('a',{href:'#'+s.id,textContent:s.title})),
    el('ul',{},...items.map(([k,n])=>{const b=el('button',{type:'button',className:'drop',textContent:'Çıkar'});b.dataset.drop=k;b.setAttribute('aria-label',`Çıkar: ${n}`);return el('li',{},el('span',{textContent:n}),b)})))):empty))
  write()
}
function toggle(k){
  if(!names.has(k))return
  const had=list.includes(k);list=had?list.filter(x=>x!==k):[...list,k]
  store.set('byesma-teklif',JSON.stringify(list));render()
  if(!had&&!reduce.matches)for(const n of $$('[data-count]'))n.animate([{transform:'none'},{transform:'translateY(-.3em) scale(1.25)'},{transform:'none'}],{duration:380,easing:'cubic-bezier(.2,.75,.15,1)'})
  say(`${names.get(k)}: ${had?'listeden çıkarıldı':'teklif listenize eklendi'}. Listede ${list.length} hizmet var.`)
}
addEventListener('storage',e=>{if(e.key==='byesma-teklif'){list=read(e.newValue);render()}})
// coming back to the page, the browser fills the fields in again without an input event
addEventListener('pageshow',e=>{const l=e.persisted&&store.get('byesma-teklif');if(l){list=read(l);render()}else write()})
nameIn.addEventListener('input',write);noteIn.addEventListener('input',write)
$('.letter').addEventListener('submit',e=>e.preventDefault())
function copyNow(t){
  const a=el('textarea',{value:t,readOnly:true});a.style.cssText='position:fixed;top:0;opacity:0;font-size:16px';document.body.append(a);a.select()
  let ok=false;try{ok=document.execCommand('copy')}catch{}a.remove();return ok
}
async function copy(){
  const m=message(), focus=document.activeElement;let ok=copyNow(m);focus?.focus?.({preventScroll:true})
  if(!ok)try{await navigator.clipboard.writeText(m);ok=true}catch{}
  $('[data-sent]').textContent=ok?'Mesajınız kopyalandı. Sohbete yapıştırıp gönderebilirsiniz.':'Kopyalanamadı. Mesajı seçip elle kopyalayabilirsiniz.'
}

document.addEventListener('click',e=>{
  const t=e.target.closest('[data-add],[data-drop],[data-motion],[data-film],[data-play],[data-open],[data-send],a[href^="#"]');if(!t)return
  const plain=!(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)
  if(t.dataset.add)toggle(t.dataset.add)
  else if(t.dataset.drop){
    const all=$$('[data-drop]',listBox),i=all.indexOf(t);toggle(t.dataset.drop)
    const left=$$('[data-drop]',listBox);(left[Math.min(i,left.length-1)]||$('#liste-baslik')).focus()
  }
  else if('motion' in t.dataset)setMotion(!motion,true)
  else if(t.dataset.film&&plain){e.preventDefault();history.pushState({film:1},'','#is-'+t.dataset.film);showFilm(t.dataset.film)}
  else if(t.dataset.play){history.replaceState(history.state,'','#is-'+t.dataset.play);showFilm(t.dataset.play)}
  else if(t.dataset.open){history.pushState({toc:1},'');toc.showModal();syncMotion()}
  else if(t.dataset.send){if(t.dataset.send==='copy'||t.dataset.send==='dm')copy()}
  else if(t.hash&&plain&&!e.defaultPrevented&&document.getElementById(t.hash.slice(1))){
    e.preventDefault()
    if(toc.contains(t)){history.replaceState(null,'',t.hash);toc.close()}else if(t.hash!==location.hash)history.pushState(null,'',t.hash)
    go(t.hash)
  }
})
if(history.state?.toc)history.replaceState(null,'')
render();syncMotion();sync();land()
