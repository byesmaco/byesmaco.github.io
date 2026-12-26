export default function init(el){
  const demo=el.querySelector('[data-demo]'),lay=demo.querySelector('.ra-lay'),photo=demo.querySelector('[data-photo]'),pic=photo.querySelector('img'),bits=[...demo.querySelectorAll('[data-m]')],radios=[...demo.querySelectorAll('[name=ra-yer]')]
  const calm=matchMedia('(prefers-reduced-motion:reduce)')
  let running=[],last=null

  // What is visible of a clipped box right now, also in the middle of a morph.
  const seen=n=>{const r=n.getBoundingClientRect(),m=/inset\(([^)r]+)/.exec(getComputedStyle(n).clipPath),v=m?m[1].trim().split(/\s+/).map(parseFloat):[0],[t,ri=t,b=t,l=ri]=v
    return {x:r.left+l,y:r.top+t,r:r.right-ri,b:r.bottom-b}}
  const measure=()=>{const o=demo.querySelector('.ra-stage').getBoundingClientRect(),rel=b=>({x:b.x-o.left,y:b.y-o.top,r:(b.r??b.right)-o.left,b:(b.b??b.bottom)-o.top})
    return {lay:rel(seen(lay)),photo:rel(seen(photo)),pic:rel(pic.getBoundingClientRect()),bits:bits.map(b=>{const r=b.getBoundingClientRect();return {...rel(r),size:parseFloat(getComputedStyle(b).fontSize)*r.height/b.offsetHeight}})}}
  const stop=()=>{running.forEach(a=>a.cancel());running=[]}

  // First, last, invert, play: only clip-path and transform move.
  const morph=from=>{
    const to=measure(),o={duration:760,easing:'cubic-bezier(.6,.05,.15,1)'}
    const clip=(n,a,b,round)=>running.push(n.animate({clipPath:[`inset(${a.y-b.y}px ${b.r-a.r}px ${b.b-a.b}px ${a.x-b.x}px${round})`,`inset(0px 0px 0px 0px${round})`]},o))
    const move=(n,a,b)=>running.push(n.animate({transform:[`translate(${a.x-b.x}px,${a.y-b.y}px) scale(${a.size?a.size/b.size:(a.b-a.y)/(b.b-b.y)})`,'none']},o))
    clip(lay,from.lay,to.lay,' round 16px');clip(photo,from.photo,to.photo,'');move(pic,from.pic,to.pic)
    // The brand name changes ends, so it leaves and returns instead of crossing the headline.
    bits.forEach((n,i)=>n.className==='ra-logo'&&Math.abs(from.bits[i].y-to.bits[i].y)>120?running.push(n.animate({opacity:[0,0,1]},o)):move(n,from.bits[i],to.bits[i]))
  }
  // The ad is set anew before it moves. Otherwise the browser reads its new layout as content jumping about on the page.
  const ad=demo.querySelector('[data-ad]'),anew=()=>{ad.style.display='none';ad.offsetWidth;ad.style.display=''}
  const change=()=>{const from=last;stop();if(calm.matches||!from)return;anew();morph(from)}
  // The state before a change has to be read before the radio flips: pointer and key events come first.
  const note=()=>last=measure()
  demo.addEventListener('pointerdown',note);demo.addEventListener('keydown',note)
  for(const r of radios)r.addEventListener('change',()=>{change();last=null})

  // The ad walks through its placements once, comes back to the first, then waits for the visitor.
  if('IntersectionObserver' in window&&!calm.matches){
    let timer,i=0
    const halt=()=>{clearTimeout(timer);io.disconnect()}
    const next=()=>{if(++i>radios.length)return;note();radios[i%radios.length].checked=true;change();last=null;timer=setTimeout(next,1350)}
    const io=new IntersectionObserver(e=>{if(e.some(x=>x.isIntersecting)){io.disconnect();timer=setTimeout(next,900)}},{threshold:.6})
    io.observe(demo.querySelector('.ra-stage'));for(const n of ['pointerdown','keydown'])demo.addEventListener(n,halt,{once:true})
  }
}
