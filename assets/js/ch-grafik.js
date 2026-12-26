// Grafik tasarım: the table leans a little towards the pointer, and every piece can be picked up.
export default function init(root){
  if(!root||root.dataset.ready)return
  root.dataset.ready='1'
  const $=(s,r=root)=>r.querySelector(s), $$=(s,r=root)=>[...r.querySelectorAll(s)]
  const calm=matchMedia('(prefers-reduced-motion: reduce)')

  /* lean */
  const scene=$('.scene'), lean=$('.lean');let tx=0,ty=0,x=0,y=0,raf=0
  const step=()=>{
    x+=(tx-x)*.09;y+=(ty-y)*.09
    if(Math.abs(tx-x)+Math.abs(ty-y)<.004){x=tx;y=ty;raf=0}else raf=requestAnimationFrame(step)
    lean.style.transform=`rotateX(${(-y*3.2).toFixed(3)}deg) rotateY(${(x*4).toFixed(3)}deg)`
  }
  const aim=(a,b)=>{tx=a;ty=b;if(!raf)raf=requestAnimationFrame(step)}
  scene.addEventListener('pointermove',e=>{
    if(calm.matches||e.pointerType==='touch')return
    const r=scene.getBoundingClientRect();aim((e.clientX-r.left)/r.width*2-1,(e.clientY-r.top)/r.height*2-1)
  })
  scene.addEventListener('pointerleave',()=>aim(0,0))

  /* The table top lies in the same 3D space as the pieces and would swallow many of their clicks. */
  for(const n of [lean.parentElement,lean])n.style.pointerEvents='none'
  $$('[data-piece]').forEach(b=>{b.style.pointerEvents='auto'})

  /* pick up */
  const look=$('.look'), stage=$('.look-s'), title=$('#gr-look-t')
  const keys=[...new Set($$('[data-piece]').map(b=>b.dataset.piece))];let at=0
  const show=i=>{
    at=(i+keys.length)%keys.length
    const src=$$(`[data-piece=${keys[at]}]`).sort((a,b)=>a.classList.contains('is-back')-b.classList.contains('is-back'))
    title.textContent=src[0].getAttribute('aria-label').split(':')[0]
    stage.replaceChildren(...src.map(b=>{const d=document.createElement('div');d.className=b.className;d.style.cssText=b.style.cssText;d.append(b.firstElementChild.cloneNode(true));return d}))
    stage.className=`look-s n${src.length}`
    if(!calm.matches)[...stage.children].forEach((d,n)=>d.animate([{transform:'translateY(2.5rem) rotate(-5deg) scale(.94)',opacity:0},{transform:'none',opacity:1}],{duration:480,delay:n*70,easing:'cubic-bezier(.2,.75,.15,1)',fill:'backwards'}))
  }
  $$('[data-piece]').forEach(b=>b.addEventListener('click',()=>{show(keys.indexOf(b.dataset.piece));look.showModal()}))
  $$('[data-step]').forEach(b=>b.addEventListener('click',()=>show(at+ +b.dataset.step)))
  look.addEventListener('keydown',e=>{const n={ArrowRight:1,ArrowLeft:-1}[e.key];if(n){e.preventDefault();show(at+n)}})
  if(!('closedBy' in HTMLDialogElement.prototype)){
    const out=e=>{const r=look.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom};let down=false
    look.addEventListener('pointerdown',e=>{down=out(e)});look.addEventListener('pointerup',e=>{if(down&&out(e))look.close()})
  }
}
