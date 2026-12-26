export default function init(el){
  const q=s=>el.querySelector(s),photo=q('[data-photo]'),range=q('.et-range')
  const set=v=>{photo.style.setProperty('--x',v+'%')
    range.setAttribute('aria-valuetext',v<=1?'Tamamı sonra':v>=99?'Tamamı önce':`Yüzde ${Math.round(v)} önce, yüzde ${Math.round(100-v)} sonra`)}
  range.addEventListener('input',()=>set(+range.value));set(+range.value)

  // Dragging works from anywhere on the photo, in every browser: phones differ in which part of a native slider can be held.
  // The slider itself stays for the keyboard and screen readers.
  let taken=()=>{},held=null
  range.style.pointerEvents='none';photo.style.touchAction='pan-y';photo.style.cursor='ew-resize'
  const at=e=>{const r=photo.getBoundingClientRect(),v=Math.min(100,Math.max(0,(e.clientX-r.left)/r.width*100));range.value=v;set(v)}
  photo.addEventListener('pointerdown',e=>{if(e.button||held!==null)return;taken();held=e.pointerId;try{photo.setPointerCapture(held)}catch{};if(e.pointerType==='mouse')e.preventDefault();at(e)})
  photo.addEventListener('pointermove',e=>{if(e.pointerId===held)at(e)})
  for(const n of ['pointerup','pointercancel','lostpointercapture'])photo.addEventListener(n,e=>{if(e.pointerId===held)held=null})
  photo.addEventListener('dragstart',e=>e.preventDefault())

  // The untouched shot is wiped once when the photo comes into view. Any input takes over.
  if('IntersectionObserver' in window&&matchMedia('(prefers-reduced-motion:no-preference)').matches){
    let raf=0
    const io=new IntersectionObserver(e=>{if(!e.some(x=>x.isIntersecting))return;io.disconnect()
      const t0=performance.now(),step=t=>{const p=Math.min(1,Math.max(0,(t-t0)/1500)),v=100-54*(1-(1-p)**4);set(v);range.value=v;if(p<1)raf=requestAnimationFrame(step)}
      raf=requestAnimationFrame(step)},{threshold:.45})
    io.observe(photo)
    const stop=()=>{cancelAnimationFrame(raf);io.disconnect()}
    taken=stop;range.addEventListener('keydown',stop,{once:true})
  }

  const qty=q('[data-qty]'),cart=q('[data-cart]'),price=q('[data-price]'),add=q('[data-cart-add]');let n=1,total=0,timer
  const show=()=>{price.textContent=(+q('[name=et-paket]:checked').value*n).toLocaleString('tr-TR');qty.textContent=n}
  el.querySelectorAll('[name=et-paket]').forEach(r=>r.addEventListener('change',show))
  el.querySelectorAll('[data-q]').forEach(b=>b.addEventListener('click',()=>{n=Math.min(9,Math.max(1,n+ +b.dataset.q));show()}))
  add.addEventListener('click',()=>{total+=n;cart.textContent=total;add.textContent='Sepete eklendi';clearTimeout(timer);timer=setTimeout(()=>add.textContent='Sepete ekle',1800)})
}
