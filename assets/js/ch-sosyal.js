// Sosyal medya: profile tabs, posts, stories and reels inside the phone, driven also by the month planner.
export default function init(root){
  if(!root||root.dataset.ready)return
  root.dataset.ready='1'
  const $=(s,r=root)=>r.querySelector(s), $$=(s,r=root)=>[...r.querySelectorAll(s)]
  const calm=matchMedia('(prefers-reduced-motion: reduce)')
  const screen=$('.screen'), profile=$('.profile'), post=$('.view.post'), reel=$('.view.reel'), story=$('.view.story'), video=$('video',reel)
  let openView=null, opener=null, visible=true
  // newer Safari would take a post as the anchor of the page and move the whole page when it scrolls
  screen.style.overflowAnchor='none'

  /* tabs */
  const tabs=$$('[role=tab]'), panels=$$('[role=tabpanel]')
  const showTab=(i,focus)=>{tabs.forEach((t,n)=>{t.setAttribute('aria-selected',n===i);t.tabIndex=n===i?0:-1;panels[n].hidden=n!==i});if(focus)tabs[i].focus()}
  showTab(0)
  tabs.forEach((t,i)=>{
    t.addEventListener('click',()=>showTab(i))
    t.addEventListener('keydown',e=>{const n={ArrowRight:1,ArrowLeft:-1}[e.key];if(n){e.preventDefault();showTab((i+n+tabs.length)%tabs.length,true)}else if(e.key==='Home'||e.key==='End'){e.preventDefault();showTab(e.key==='Home'?0:tabs.length-1,true)}})
  })
  const follow=$('.follow')
  follow.addEventListener('click',()=>follow.setAttribute('aria-pressed',follow.getAttribute('aria-pressed')!=='true'))

  /* one view at a time over the profile */
  const reveal=(view,from)=>{
    if(calm.matches||!from||!view.animate)return
    const s=view.getBoundingClientRect(), r=from.getBoundingClientRect()
    if(!s.height||r.bottom<s.top||r.top>s.bottom||r.right<s.left||r.left>s.right)return
    const c=v=>Math.max(0,v)+'px'
    view.animate([{clipPath:`inset(${c(r.top-s.top)} ${c(s.right-r.right)} ${c(s.bottom-r.bottom)} ${c(r.left-s.left)} round 6px)`},{clipPath:'inset(0 0 0 0 round 0)'}],{duration:420,easing:'cubic-bezier(.2,.75,.15,1)'})
  }
  const stop=()=>{video.pause();$('.slides',story).replaceChildren();clearProgress()}
  const show=(view,from,takeFocus)=>{
    stop();[post,reel,story].forEach(v=>v.hidden=v!==view)
    profile.inert=true;openView=view
    if(takeFocus){opener=from;$('[data-close]',view).focus({preventScroll:true})}else opener=null
    reveal(view,from)
  }
  const close=()=>{
    if(!openView)return
    const now=document.activeElement, had=openView.contains(now)||opener&&now.contains(screen);stop();openView.hidden=true;openView=null;profile.inert=false
    if(had)(opener&&opener.isConnected?opener:tabs.find(t=>t.tabIndex===0)).focus({preventScroll:true})
    opener=null
  }
  $$('[data-close]').forEach(b=>b.addEventListener('click',close))
  // Safari leaves the focus on the page when a button is clicked, so the key is heard there too
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&openView&&(e.target.contains(screen)||screen.contains(e.target)))close()})

  /* posts */
  const liked=new Set(), saved=new Set(), like=$('.like'), save=$('.save');let current
  const paintPost=()=>{
    const t=current, on=liked.has(t);like.setAttribute('aria-pressed',on);save.setAttribute('aria-pressed',saved.has(t))
    $('.likes',post).textContent=`${+t.dataset.likes+(on?1:0)} beğeni`
  }
  const openPost=(key,focus)=>{
    const t=$(`[data-post=${key}]`);current=t;showTab(0)
    const s=$('.shot',t).cloneNode(true), img=$('img',s);if(img){img.sizes='400px';img.loading='eager'}
    const box=$('.post-img');box.replaceChildren(s);box.setAttribute('role','img');box.setAttribute('aria-label',t.dataset.alt)
    $('.cap',post).textContent=t.dataset.cap;$('.date',post).textContent=t.dataset.date;paintPost()
    show(post,t,focus);post.scrollTop=0
  }
  const toggle=(set,btn)=>{set.has(current)?set.delete(current):set.add(current);paintPost();return set.has(current)}
  const pop=()=>{
    if(calm.matches)return
    const h=$('.i',like).cloneNode(true);h.setAttribute('class','pop');$('.post-img').append(h)
    h.animate([{opacity:0,transform:'scale(.5)'},{opacity:1,transform:'scale(1.12)',offset:.3},{opacity:1,transform:'scale(1)',offset:.7},{opacity:0,transform:'scale(1)'}],{duration:720,easing:'ease-out'}).finished.finally(()=>h.remove())
  }
  like.addEventListener('click',()=>{if(toggle(liked))pop()})
  save.addEventListener('click',()=>toggle(saved))
  $('.post-img').addEventListener('dblclick',()=>{if(!liked.has(current))toggle(liked);pop()})

  /* reels: one short file, each reel plays its own part of it */
  const rp=$('.pp',reel), bar=$('.r-prog i');let from=0,to=15,wants=false
  const label=(b,on)=>{b.classList.toggle('is-off',!on);b.setAttribute('aria-label',on?'Duraklat':'Oynat')}
  const play=()=>{wants=true;const p=video.play();p&&p.catch(()=>{if(openView===reel)label(rp,false)})}
  const openReel=(key,focus)=>{
    const t=$(`[data-reel=${key}]`);showTab(1);from=+t.dataset.from;to=+t.dataset.to
    if(!video.src)video.src=video.dataset.src
    video.poster=$('img',t).currentSrc||$('img',t).src;$('.cap',reel).textContent=t.dataset.cap;bar.style.scale='0 1'
    show(reel,t,focus);video.currentTime=from;play()
  }
  video.addEventListener('timeupdate',()=>{if(video.currentTime>=to)video.currentTime=from;bar.style.scale=Math.min(1,Math.max(0,(video.currentTime-from)/(to-from)))+' 1'})
  video.addEventListener('ended',()=>{if(openView===reel){video.currentTime=from;play()}})
  video.addEventListener('play',()=>label(rp,true));video.addEventListener('pause',()=>label(rp,false))
  const flip=()=>{if(video.paused)play();else{wants=false;video.pause()}}
  rp.addEventListener('click',flip);video.addEventListener('click',flip)

  /* stories: five seconds each, pausable; no timer at all with reduced motion */
  const sp=$('.pp',story), prog=$('.s-prog'), slides=$('.slides');let at=0,tick=null
  function clearProgress(){if(tick){tick.onfinish=null;tick.cancel();tick=null}}
  const go=i=>{
    const all=[...slides.children];if(i<0)i=0
    if(i>=all.length){close();return}
    clearProgress();at=i;all.forEach((s,n)=>s.hidden=n!==i);[...prog.children].forEach((b,n)=>b.className=n<i||(calm.matches&&n===i)?'done':'')
    slides.setAttribute('aria-label',`${i+1} / ${all.length}`)
    if(calm.matches)return
    const off=sp.classList.contains('is-off')
    tick=prog.children[i].firstChild.animate([{scale:'0 1'},{scale:'1 1'}],{duration:5000,fill:'forwards'})
    tick.onfinish=()=>go(at+1);if(off||!visible)tick.pause()
  }
  const openStory=(key,focus,from)=>{
    show(story,from,focus);label(sp,true);sp.hidden=calm.matches
    slides.setAttribute('role','group');slides.append($(`template[data-slides=${key}]`).content.cloneNode(true))
    prog.replaceChildren(...[...slides.children].map(()=>{const s=document.createElement('span');s.append(document.createElement('i'));return s}));go(0)
  }
  sp.addEventListener('click',()=>{const off=!sp.classList.contains('is-off');label(sp,!off);if(tick)off?tick.pause():tick.play()})
  $('.prev',story).addEventListener('click',()=>go(at-1));$('.next',story).addEventListener('click',()=>go(at+1))

  profile.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return
    if(b.dataset.post)openPost(b.dataset.post,true);else if(b.dataset.reel)openReel(b.dataset.reel,true);else if(b.dataset.story)openStory(b.dataset.story,true,b)
  })

  /* planner */
  const days=$$('[data-day]'), names=['Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi','Pazar'], kinds={post:'Gönderi',story:'Hikâye',reel:'Reels'}
  const set=(c,v)=>{$('.detail '+c).textContent=v}
  /* the chosen day is ringed by hand: the ring is drawn to the size of its cell */
  const NS='http://www.w3.org/2000/svg', ring=document.createElementNS(NS,'svg'), line=document.createElementNS(NS,'path')
  ring.setAttribute('class','ring-day');ring.setAttribute('aria-hidden','true');ring.append(line)
  const circle=(b,draw)=>{
    const band=b.parentElement.querySelector('.bd'), rem=parseFloat(getComputedStyle(document.documentElement).fontSize)
    const w=b.offsetWidth+.2*rem,h=(band?band.offsetTop-.42*rem:b.offsetHeight)+.6*rem;if(!b.offsetWidth)return
    b.append(ring);ring.setAttribute('width',w);ring.setAttribute('height',h);ring.setAttribute('viewBox',`0 0 ${w} ${h}`)
    const p=(x,y)=>`${(x*w).toFixed(1)} ${(y*h).toFixed(1)}`
    line.setAttribute('d',`M${p(.86,.05)}C${p(.62,-.04)} ${p(.03,-.12)} ${p(0,.3)}C${p(-.02,.98)} ${p(.02,1.03)} ${p(.5,1.02)}C${p(.98,1.01)} ${p(1.04,.94)} ${p(1.01,.46)}C${p(.99,.02)} ${p(.8,-.07)} ${p(.5,.03)}`)
    if(!draw||calm.matches||!line.animate)return
    const l=line.getTotalLength();line.animate([{strokeDasharray:`${l} ${l}`,strokeDashoffset:l},{strokeDasharray:`${l} ${l}`,strokeDashoffset:0}],{duration:520,easing:'cubic-bezier(.45,.05,.2,1)'})
  }
  const chosen=()=>days.find(d=>d.getAttribute('aria-pressed')==='true')
  new ResizeObserver(()=>circle(chosen())).observe($('table'))
  const pick=b=>{
    circle(b,true)
    days.forEach(d=>d.setAttribute('aria-pressed',d===b));const {day,kind,ref,title,hour,why}=b.dataset
    set('.d-day',`${day} Şubat ${names[(day-1)%7]}`);set('.d-title',title);set('.d-kind',kinds[kind]);set('.d-hour',hour);set('.d-why',why)
    kind==='post'?openPost(ref,false):kind==='reel'?openReel(ref,false):openStory(ref,false)
  }
  days.forEach(b=>b.addEventListener('click',()=>pick(b)))
  $('.d-go').addEventListener('click',()=>{const b=chosen();if(!openView)pick(b);$('.phone').scrollIntoView({block:'center',behavior:calm.matches?'auto':'smooth'});$('[data-close]',openView).focus({preventScroll:true})})

  /* nothing plays off screen */
  new IntersectionObserver(([e])=>{
    visible=e.isIntersecting
    if(openView===reel){if(!visible)video.pause();else if(wants)play()}
    if(openView===story&&tick&&!sp.classList.contains('is-off'))visible?tick.play():tick.pause()
  },{threshold:.15}).observe(screen)
}
