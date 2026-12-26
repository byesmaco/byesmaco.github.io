export default function init(el){
  const q=s=>el.querySelector(s),demo=q('[data-demo]'),win=q('[data-win]'),view=q('[data-view]'),site=q('[data-site]'),range=q('.we-range'),sizes=[...el.querySelectorAll('[data-size]')]
  const calm=matchMedia('(prefers-reduced-motion:reduce)'),MIN=360
  let room=0,wide=false,mode='desk',width=0,raf=0
  q('[data-ctl]').hidden=false

  // `w` is the width the site believes it has. When the room is narrower the whole window is scaled down.
  const draw=w=>{width=w
    const z=Math.min(1,room/w)
    demo.style.setProperty('--w',(z<1?room:w)+'px')
    // the phone's own tab bar takes room from the view, so it has to be there before the view is measured
    demo.classList.toggle('is-phone',w<600)
    site.style.setProperty('--v',w+'px');site.style.setProperty('--z',z);site.style.setProperty('--mh',view.clientHeight/z+'px')
    if(wide){range.value=w;range.setAttribute('aria-valuetext',`${w<600?'Telefon':w<840?'Tablet':'Bilgisayar'} düzeni, ${Math.round(w)} piksel`)
      mode=w<600?'phone':w<840?'tablet':'desk'}
    for(const b of sizes)b.setAttribute('aria-pressed',b.dataset.size===mode)}
  const target=m=>m==='phone'?Math.min(390,room):m==='tablet'?(wide?Math.min(768,room-190):768):Math.max(room,wide?0:1180)
  const go=w=>{cancelAnimationFrame(raf)
    if(calm.matches||!wide)return draw(w)
    const from=width,t0=performance.now(),step=t=>{const p=Math.min(1,Math.max(0,(t-t0)/700)),k=p<.5?4*p**3:1-(2-2*p)**3/2;draw(from+(w-from)*k);if(p<1)raf=requestAnimationFrame(step)}
    raf=requestAnimationFrame(step)}

  for(const b of sizes)b.addEventListener('click',()=>{mode=b.dataset.size;view.scrollTop=0;go(target(mode))})
  range.addEventListener('input',()=>{cancelAnimationFrame(raf);draw(+range.value)})
  // The window's own edge can be pulled too.
  const side=q('[data-side]');let grab=null
  side.addEventListener('pointerdown',e=>{cancelAnimationFrame(raf);grab=e.clientX-width;side.setPointerCapture(e.pointerId);e.preventDefault()})
  side.addEventListener('pointermove',e=>{if(grab!==null)draw(Math.min(room,Math.max(MIN,e.clientX-grab)))})
  for(const n of ['pointerup','pointercancel'])side.addEventListener(n,()=>grab=null)

  let first=true
  new ResizeObserver(([e])=>{const r=Math.floor(e.contentRect.width);if(r===room)return
    const full=first||width>=room;room=r;wide=r>=860;demo.classList.toggle('is-wide',wide);demo.style.setProperty('--tab',Math.min(768,r-190)+'px');q('[data-hint]').hidden=!wide
    range.min=MIN;range.max=r
    if(first)mode=wide?'desk':r>=600?'tablet':'phone'
    first=false;cancelAnimationFrame(raf)
    draw(wide&&!full?Math.min(width,r):target(mode))}).observe(q('.we-room'))

  // Newer Safari would take the little site as the anchor of the page and move the whole page when it scrolls.
  view.style.overflowAnchor='none'
  // The page keeps its own scroll until someone steps into the little site.
  const live=on=>win.classList.toggle('is-live',on)
  win.addEventListener('click',()=>live(true));win.addEventListener('focusin',()=>live(true))
  win.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')live(false)})
  new IntersectionObserver(([e])=>{if(!e.isIntersecting)live(false)}).observe(win)
  for(const b of el.querySelectorAll('[data-go]'))b.addEventListener('click',()=>{const t=q(`[data-at=${b.dataset.go}]`)
    view.scrollTo({top:view.scrollTop+t.getBoundingClientRect().top-view.getBoundingClientRect().top,behavior:calm.matches?'auto':'smooth'})})
  q('[data-book]').addEventListener('click',()=>{q('[data-ok]').textContent=`${q('[data-day]').value}, ${q('[data-hour]').value}, ${q('[data-people]').value}. Bu bir örnek site, kayıt alınmaz.`})
}
