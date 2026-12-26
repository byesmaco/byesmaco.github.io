// Page-by-page reader. Pages rest as ordinary images; while a leaf is in the air it is drawn on one WebGL canvas.
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)]
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t
const root=document.documentElement, stage=$('.stage'), view=$('.view'), book=$('.book'), canvas=$('.leaf')
const pages=$$('.page'), imgs=pages.map(p=>$('img',p)), N=pages.length, RATIO=1754/1240
const stackL=$('.stack-l'), stackR=$('.stack-r'), prev=$('[data-step="-1"]'), next=$('[data-step="1"]')
const strip=$('.strip'), links=$$('.strip a'), bar=$('.bar'), say=$('[data-say]')
const zoomIn=$('[data-zoom="1"]'), zoomOut=$('[data-zoom="-1"]'), full=$('[data-full]')
const calm=matchMedia('(prefers-reduced-motion: reduce)')

/* ---------- state ---------- */
let spread=false, W=0, H=0, S={x:0,y:0,w:0,h:0}, cur=0   // cur: index of the open spread (or single page)
let z=1, tx=0, ty=0
let leaves=[]                                            // leaves in the air, ordered from front of book to back
const states=()=>spread?(N>>1)+1:N
const sides=s=>spread?[s>0?2*s:0, 2*s+1<=N?2*s+1:0]:[0,s+1]   // page numbers, 0 = nothing on that side
const stateOf=p=>spread?p>>1:p-1
const shown=(s=cur)=>sides(s).filter(Boolean)
const flipped=l=>l.dir>0?l.w:1-l.w
const flipAt=b=>{const l=leaves.find(l=>l.b===b);return l?flipped(l):cur>b?1:0}
const guts=n=>!spread?.55:n===1||n===N?.5:1               // how deep a page dips into the binding

/* ---------- images ---------- */
const ready=new Set
const load=n=>{
  if(!n||n>N||ready.has(n))return Promise.resolve()
  const im=imgs[n-1];im.loading='eager'
  return im.decode().catch(()=>{}).then(()=>{ready.add(n)})
}

/* ---------- geometry of one curling leaf ---------- */
const curlMax=()=>W*(spread?.17:.2)
/** Paper wraps a cylinder of radius R lying along a slanted fold; the binding edge never leaves the spine. */
function curl(l){
  const my=l.my*H, d0=2*W*clamp(l.w,0,1)
  const room=a=>W*Math.cos(a)+Math.min(my*Math.sin(a),(my-H)*Math.sin(a))
  const fits=a=>room(a)>=Math.max(.64*W,d0/Math.cos(a)/2)
  const lean=l.a*(1-l.w*l.w);let a=lean
  if(!fits(a)){let lo=0,hi=1;for(let i=0;i<14;i++){const m=(lo+hi)/2;fits(lean*m)?lo=m:hi=m}a=lean*lo}
  const d=d0/Math.cos(a), max=room(a);let R=curlMax(), s
  if(d<Math.PI*R){let lo=0,hi=Math.PI*R;for(let i=0;i<22;i++){const m=(lo+hi)/2;m-R*Math.sin(m/R)<d?lo=m:hi=m}s=(lo+hi)/2}
  else s=(d+Math.PI*R)/2
  if(s>max){s=max;R=Math.max((2*max-d)/Math.PI,1e-3)}
  const nx=Math.cos(a), ny=Math.sin(a)
  return {nx,ny,fx:W-s*nx,fy:my-s*ny,R,lift:R*(1-Math.cos(Math.min(s/R,Math.PI)))/(2*curlMax())}
}

/* ---------- WebGL ---------- */
const HEAD=`#version 300 es
precision highp float;
uniform vec2 uPage,uN,uF;uniform float uR,uDir;`
const PROJ=`uniform vec4 uBox;uniform vec4 uCam;uniform vec2 uScreen;
vec4 project(vec3 p){vec2 s=uBox.xy+p.xy*uBox.z;float w=1.-p.z*uBox.z/uCam.z;s=uCam.xy*w+(s-uCam.xy);
return vec4(s.x/uScreen.x*2.-w,w-s.y/uScreen.y*2.,-p.z/uPage.y*.8,w);}`
const VS=HEAD+PROJ+`
in vec2 aP;uniform float uLayer,uTop;out vec2 vM;out float vQ;const float PI=3.14159265;
void main(){vec2 m=aP*uPage;float q=dot(m-uF,uN),f=clamp(q/uR,0.,PI);vec3 p=vec3(m,0.);
if(q>0.){p.xy=m-uN*q+uN*(uR*sin(f)-max(q-PI*uR,0.));p.z=uR*(1.-cos(f));}
p.z+=uPage.x*(.0008+.0006*mix(uLayer,uTop+1.-uLayer,.5-.5*cos(f)));p.x*=uDir;vM=m;vQ=q;gl_Position=project(p);}`
const FS=HEAD+`
in vec2 vM;in float vQ;out vec4 o;uniform sampler2D uT;uniform float uSide,uFlip,uGut,uThru,uPx,uLift,uSoft;const float PI=3.14159265;
float box(vec2 p,vec4 r){vec2 d=max(r.xy-p,p-r.zw);return length(max(d,0.))+min(max(d.x,d.y),0.);}
void main(){vec2 uv=vM/uPage;if(uFlip>.5)uv.x=1.-uv.x;vec3 c=texture(uT,uv,-.6).rgb;
if(uThru>.5)c=mix(c,vec3(1.,.957,.965),.9);
float g=uGut*(.40*exp(-vM.x/(.012*uPage.x))+.24*exp(-vM.x/(.06*uPage.x)));c=mix(c,vec3(.10,.01,.035),g);
float f=clamp(vQ/uR,0.,PI);vec3 L=normalize(vec3(-.40,-.42,.82));vec3 n=vec3(-uN*sin(f),cos(f))*uSide;n.x*=uDir;
float l=dot(n,L)/L.z,k=smoothstep(0.,.05*uPage.x,uR);
if(uSide>0.){l=clamp(.40+.60*l,.0,1.05)*(1.-.36*smoothstep(.1,1.5,f)*k);}
else{l=clamp(.42+.58*l,.30,1.06);l+=k*(.13*exp(-pow((f-2.2)/.30,2.))-.05*exp(-pow((f-2.75)/.22,2.)));}
c*=mix(vec3(.20,.08,.115),vec3(1.),l);
// the turned part overhead shades the rising part below it; past the fold line the ground shadow takes over
if(uSide>0.&&vQ>-.35*uR&&f<1.57){vec2 m=vM-vec2(.11,.15)*2.*uR*min(uLift*1.4,1.)+uN*uR*(PI-2.*f);float w=1.1*uR+2.;
c=mix(c,vec3(.09,.0,.03),.46*uSoft*smoothstep(0.,.35,uLift)*(1.-smoothstep(-w*.35,w,box(m,vec4(0.,0.,uPage))))*smoothstep(-.35*uR,.17*uR,vQ)*(1.-smoothstep(.7,1.5,f)));}
vec2 e=min(vM,uPage-vM);float b=min(uPage.x-vM.x,e.y);c=mix(c,vec3(1.,.93,.945)*mix(.55,1.,l),.55*(1.-smoothstep(.5*uPx,1.3*uPx,b))*smoothstep(0.,.02*uPage.x,vQ));
o=vec4(c,1.);}`
const VS2=HEAD+PROJ+`
in vec2 aP;uniform float uTop;out vec2 vP;void main(){vP=(aP*vec2(3.2,1.8)-vec2(1.6,.4))*uPage;gl_Position=project(vec3(vP,uPage.x*(.0018+uTop*.0006)));vP.x*=uDir;}`
const FS2=HEAD+`
in vec2 vP;out vec4 o;uniform float uLift,uSoft;uniform vec4 uBook;const float PI=3.14159265;
float box(vec2 p,vec4 r){vec2 d=max(r.xy-p,p-r.zw);return length(max(d,0.))+min(max(d.x,d.y),0.);}
void main(){float h=2.*uR;vec2 off=vec2(.11,.15)*h*min(uLift*1.4,1.),p=vP;float q=dot(p-uF,uN);
float lead=.50*exp(-max(q-uR*.8,0.)/(uR*.75+1.))*smoothstep(.45*uR,.95*uR,q);
vec2 s=p-off;float qs=dot(s-uF,uN);vec2 m=s+uN*(uR*(PI-asin(clamp(qs/uR,0.,1.)))-qs-min(qs,0.));
float w=h*.55+2.,flap=.46*(1.-smoothstep(-w*.35,w,box(m,vec4(0.,0.,uPage))))*(1.-smoothstep(-.35*uR,.17*uR,q));
float a=(1.-(1.-lead)*(1.-flap))*smoothstep(0.,.35,uLift)*uSoft;
vec2 r=vec2(p.x*uDir,p.y);a*=exp(-max(box(r,uBook),0.)/(.05*uPage.x));
o=vec4(vec3(.09,.0,.03)*a,a);}`
const COLS=72, ROWS=44
let gl=null, P1, P2, vaoMesh, vaoQuad, blank, dpr=1, slow=0
const tex=new Map
function program(vs,fs){
  const p=gl.createProgram()
  for(const [t,s] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);gl.attachShader(p,h)}
  gl.bindAttribLocation(p,0,'aP');gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p)||'link')
  const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const x=gl.getActiveUniform(p,i).name;u[x]=gl.getUniformLocation(p,x)}
  return {p,u}
}
function boot(){
  try{
    gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'high-performance'});if(!gl)return
    P1=program(VS,FS);P2=program(VS2,FS2);tex.clear()
    const pts=[],idx=[];for(let y=0;y<=ROWS;y++)for(let x=0;x<=COLS;x++)pts.push(x/COLS,y/ROWS)
    for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){const i=y*(COLS+1)+x;idx.push(i,i+1,i+COLS+1,i+1,i+COLS+2,i+COLS+1)}
    const buf=(t,d)=>{gl.bindBuffer(t,gl.createBuffer());gl.bufferData(t,d,gl.STATIC_DRAW)}
    const attr=()=>{gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)}
    gl.bindVertexArray(vaoMesh=gl.createVertexArray());buf(gl.ARRAY_BUFFER,new Float32Array(pts));attr();buf(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx))
    gl.bindVertexArray(vaoQuad=gl.createVertexArray());buf(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]));attr()
    blank=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,blank);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,226,232,255]))
    gl.frontFace(gl.CW);gl.enable(gl.CULL_FACE);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  }catch(e){gl=null}
}
/** A loaded picture can still be refused while it is not decoded yet; it is then left out until prepare() brings it as a bitmap. */
const refused=new WeakSet
function upload(key,src){
  if(refused.has(src))return null
  gl.getError()
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src)
  if(gl.getError()){refused.add(src);gl.deleteTexture(t);return null}
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  for(const w of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,w,gl.CLAMP_TO_EDGE)
  const x=gl.getExtension('EXT_texture_filter_anisotropic');if(x)gl.texParameterf(gl.TEXTURE_2D,x.TEXTURE_MAX_ANISOTROPY_EXT,4)
  tex.set(key,t);return t
}
/** Sharpest version of a page that is ready now: the full page, its thumbnail, or plain paper. */
function texture(n,sharp){
  if(!n)return blank
  const t=tex.get(n);if(t){tex.delete(n);tex.set(n,t);return t}
  if(sharp&&imgs[n-1].complete&&imgs[n-1].naturalWidth){const full=upload(n,imgs[n-1]);if(full)return full}
  const th=tex.get('t'+n);if(th)return th
  const im=$('img',links[n-1]);if(im.complete&&im.naturalWidth)return upload('t'+n,im)||blank
  im.loading='eager';return blank
}
const near=()=>[...new Set([...shown(),...cur+1<states()?shown(cur+1):[],...cur>0?shown(cur-1):[]])]
let preparing=false
/** After each turn: decode the neighbours off the main thread and hand them to the GPU one at a time. */
async function prepare(){
  if(preparing)return;preparing=true
  for(let i=0,list=near();i<list.length;i++){
    const n=list[i];await load(n)
    if(gl&&!calm.matches&&!tex.has(n)&&imgs[n-1].naturalWidth){
      await new Promise(r=>window.requestIdleCallback?requestIdleCallback(r,{timeout:400}):setTimeout(r,30))
      try{const b=await createImageBitmap(imgs[n-1]);if(gl&&!tex.has(n))upload(n,b);b.close()}catch(e){}
    }
    const now=near();if(now.join()!==list.join()){list=now;i=-1}
  }
  const keep=near(), big=[...tex.keys()].filter(k=>typeof k==='number'&&!keep.includes(k))
  if(gl&&!leaves.length)for(const k of big.slice(0,Math.max(0,big.length-2))){gl.deleteTexture(tex.get(k));tex.delete(k)}
  preparing=false
}
function size(){
  const w=innerWidth,h=innerHeight;dpr=Math.min(devicePixelRatio||1,slow>1?1.25:2)
  const cw=Math.round(w*dpr),ch=Math.round(h*dpr);if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch}
}
const bookX=()=>{const c=S.w/2;return spread?c-W/2*(1-flipAt(0))+(N%2?0:W/2*flipAt(states()-2)):Math.round(c-W/2)}
const bookY=()=>Math.round((S.h-H)/2)
function draw(){
  size();gl.viewport(0,0,canvas.width,canvas.height);gl.disable(gl.SCISSOR_TEST);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  if(z>1.01){gl.enable(gl.SCISSOR_TEST);gl.scissor(0,(innerHeight-S.y-S.h)*dpr,innerWidth*dpr,S.h*dpr)}
  const x=S.x+tx+z*bookX(), y=S.y+ty+z*bookY(), shapes=leaves.map(curl), n=leaves.length
  const soft=n>2?.7/n:1/Math.sqrt(n)
  const common=(u,l,c)=>{
    gl.uniform1f(u.uLift,c.lift);gl.uniform1f(u.uSoft,soft);gl.uniform1f(u.uTop,n)
    gl.uniform4f(u.uBox,x,y,z,0);gl.uniform4f(u.uCam,S.x+tx+z*S.w/2,S.y+ty+z*S.h/2,2.35*H*z,0);gl.uniform2f(u.uScreen,innerWidth,innerHeight)
    gl.uniform2f(u.uPage,W,H);gl.uniform2f(u.uN,c.nx,c.ny);gl.uniform2f(u.uF,c.fx,c.fy);gl.uniform1f(u.uR,c.R);gl.uniform1f(u.uDir,l.dir)
  }
  gl.disable(gl.BLEND);gl.depthMask(true);gl.useProgram(P1.p);gl.bindVertexArray(vaoMesh)
  leaves.forEach((l,i)=>{
    const u=P1.u, right=spread?2*l.b+1:l.b+1, left=spread?2*l.b+2:0, [a,b]=l.dir>0?[right,left]:[left,right], soon=shown(), sharp=p=>n<4||soon.includes(p)
    common(u,l,shapes[i]);gl.uniform1f(u.uLayer,l.dir>0?n-i:i+1);gl.uniform1f(u.uPx,1/z)
    const side=(s,page,thru)=>{
      gl.cullFace((s>0)===(l.dir>0)?gl.BACK:gl.FRONT);gl.bindTexture(gl.TEXTURE_2D,texture(page,sharp(page)))
      gl.uniform1f(u.uSide,s);gl.uniform1f(u.uFlip,page===left&&spread?1:0);gl.uniform1f(u.uGut,guts(page));gl.uniform1f(u.uThru,thru)
      gl.drawElements(gl.TRIANGLES,COLS*ROWS*6,gl.UNSIGNED_SHORT,0)
    }
    side(1,a,0);spread?side(-1,b,0):side(-1,a,1)
  })
  gl.enable(gl.BLEND);gl.depthMask(false);gl.disable(gl.CULL_FACE);gl.useProgram(P2.p);gl.bindVertexArray(vaoQuad)
  const lo=leaves[0].b, hi=leaves[n-1].b+1, hasL=sides(lo)[0]||flipAt(lo)>.5, hasR=sides(hi)[1]||flipAt(hi-1)<.5
  leaves.forEach((l,i)=>{
    const u=P2.u;common(u,l,shapes[i]);
    gl.uniform4f(u.uBook,hasL&&spread?-W:0,0,hasR?W:0,H);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
  })
  gl.enable(gl.CULL_FACE)
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();gl=null;leaves=[];paint();canvas.style.visibility='hidden'})
canvas.addEventListener('webglcontextrestored',()=>{boot();prepare()})

/* ---------- what lies on the table ---------- */
let was=''
function paint(){
  const lo=leaves.length?leaves[0].b:cur, hi=leaves.length?leaves[leaves.length-1].b+1:cur
  const on=[sides(lo)[0],sides(hi)[1]], key=on+'|'+spread
  if(key!==was){was=key
    pages.forEach((p,i)=>{const s=on.indexOf(i+1);p.classList.toggle('on',s>=0);if(s>=0){p.classList.toggle('is-l',s===0);p.classList.toggle('is-r',s===1);p.style.setProperty('--gut',guts(i+1));if(!ready.has(i+1))p.style.backgroundImage=`url(${$('img',links[i]).src})`}})
    pile(stackL,-1,spread&&on[0]?lo:0,on[0]);pile(stackR,1,states()-1-hi,on[1])
  }
  book.style.transform=`translate(${leaves.length?bookX():Math.round(bookX())}px,${bookY()}px)`
  track()
}
/** The rest of the book, seen edge-on: one sheet per leaf, stepping out and down. */
function pile(el,s,n,has){
  el.style.visibility=has?'visible':'hidden';if(!has)return
  const k=spread?1.6:.8, out=[];n=spread?n:Math.ceil(n/2)
  for(let i=1;i<=n;i++)out.push(`${s*(i*k-.7)}px ${i*k*.55-.4}px 0 #F7D9DF`,`${s*i*k}px ${i*k*.55}px 0 #9A5A68`)
  const e=n*k;out.push(`${e*s+10}px ${e+14}px 22px rgb(18 0 5/.42)`,`${e*s+26}px ${e+38}px 70px rgb(18 0 5/.5)`)
  el.style.boxShadow=out.join()
}
/** The marker under the thumbnails stretches along with the leaf in the air. */
let spots=[]
function track(){
  if(!spots.length)return
  let at=0;for(let b=0;b<states()-1;b++)at+=flipAt(b)
  const i=Math.floor(at),f=at-i,a=spots[i],b=spots[Math.min(i+1,spots.length-1)],s=x=>x*x*(3-2*x)
  const l=lerp(a[0],b[0],s(clamp(f*1.5-.5,0,1))),r=lerp(a[1],b[1],s(clamp(f*1.5,0,1)))
  bar.style.transform=`translateX(${l}px)`;bar.style.width=r-l+'px'
}
let told=0, first=true
function label(){
  const pp=shown(), lead=pages[pp[0]-1]
  links.forEach((a,i)=>{const on=pp.includes(i+1);a.classList.toggle('on',on);i+1===pp[0]?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current')})
  $('.cap-name').textContent=lead.dataset.name;const go=$('.cap-go');go.textContent=lead.dataset.go;go.href=lead.dataset.href
  $('[data-now]').textContent=pp.join('-')
  prev.setAttribute('aria-disabled',cur===0);next.setAttribute('aria-disabled',cur===states()-1)
  const a=links[pp[0]-1],b=links[pp[pp.length-1]-1];strip.scrollTo({left:(a.offsetLeft+b.offsetLeft+b.offsetWidth-strip.clientWidth)/2,behavior:first||calm.matches?'auto':'smooth'})
  if(!first){
    history.replaceState(null,'',pp[0]===1?location.pathname+location.search:'#sayfa-'+pp[0])
    clearTimeout(told);told=setTimeout(()=>{say.textContent=`Sayfa ${pp.join(' ve ')}, ${lead.dataset.name}`},500)
  }
  first=false
}

/* ---------- motion ---------- */
let raf=0, last=0, acc=[]
const kick=()=>{if(!raf){last=0;raf=requestAnimationFrame(tick)}}
function tick(t){
  raf=0;const dt=last?Math.min((t-last)/1000,.034):.016;if(last&&t-last<200)acc.push(t-last);last=t
  let busy=false
  for(const l of leaves){
    if(l.wait>0){l.wait-=dt;busy=true;continue}
    if(l.drag){l.w+=(l.goal-l.w)*(1-Math.exp(-dt/.022));l.a+=(l.tilt-l.a)*(1-Math.exp(-dt/.07));if(Math.abs(l.goal-l.w)>.0004||Math.abs(l.tilt-l.a)>.001)busy=true;continue}
    if(l.w===l.t)continue
    // a spring that gathers pace, so a pressed button starts like a hand and not like a switch
    l.age+=dt;const o=l.pace*(l.peek?1:clamp(.35+l.age/.3,0,1)), h=dt/2, sgn=Math.sign(l.t-l.w)
    for(let i=0;i<2;i++){l.v+=(o*o*(l.t-l.w)-2*o*.94*l.v)*h;l.w+=l.v*h}
    l.a+=((l.peek?.62:l.lean)*(2*l.my-1)*1.25-l.a)*(1-Math.exp(-dt/.16))
    if(!l.peek&&Math.abs(l.t-l.w)<.06)l.w+=sgn*Math.min(.12*dt,Math.abs(l.t-l.w))
    if(Math.abs(l.t-l.w)<.0015||(l.w-l.t)*sgn>0){l.w=l.t;l.v=0}else busy=true
    l.w=clamp(l.w,0,1)
  }
  // leaves that have come to rest hand over to the plain images once those are decoded
  const done=(l,v)=>!l.drag&&!l.peek&&!(l.wait>0)&&l.w===l.t&&flipped(l)===v
  const hold=n=>{if(!n||ready.has(n))return false;load(n).then(kick);return true}
  while(leaves.length&&done(leaves[0],1)&&!hold(sides(leaves[0].b+1)[0]))leaves.shift()
  while(leaves.length&&done(leaves[leaves.length-1],0)&&!hold(sides(leaves[leaves.length-1].b)[1]))leaves.pop()
  paint()
  if(leaves.length&&gl){draw();canvas.style.visibility='visible'}
  else{canvas.style.visibility='hidden';if(acc.length>20){const m=acc.sort((a,b)=>a-b)[acc.length>>1];if(m>24)slow++}acc=[];prepare()}
  if(busy)raf=requestAnimationFrame(tick)
}
function leafAt(b,dir){
  let l=leaves.find(l=>l.b===b);if(l)return l
  l={b,dir:spread?dir:1,w:spread||dir>0?0:1,v:0,a:0,my:.86,t:0,age:0,pace:6.6,lean:.23,wait:0};l.t=l.w
  leaves.push(l);leaves.sort((x,y)=>x.b-y.b)
  // the run in the air stays unbroken, so stack order is always right
  for(let i=1;i<leaves.length;i++)if(leaves[i].b>leaves[i-1].b+1){leaves.splice(i,0,{...l,b:leaves[i-1].b+1,dir:1,w:cur>leaves[i-1].b+1?1:0,t:cur>leaves[i-1].b+1?1:0})}
  return l
}
const send=(l,flip)=>{l.t=l.dir>0?+flip:1-flip;l.drag=l.peek=false;l.age=0}
const still=()=>!gl||calm.matches
let fade=0
function go(to){
  to=clamp(to,0,states()-1);if(to===cur)return
  unpeek(to>cur?cur:cur-1)
  const from=cur, up=to>from, n=Math.abs(to-from)
  if(still()){
    cur=to;leaves=[];label();const id=++fade
    return Promise.all(shown().map(load)).then(()=>{if(id!==fade)return;paint();rest();book.animate([{opacity:0},{opacity:1}],{duration:200,easing:'ease-out'});prepare()})
  }
  const busy=leaves.filter(l=>!l.peek&&!l.drag&&l.w!==l.t).length
  for(let i=0;i<n;i++){
    const b=up?from+i:from-1-i, l=leafAt(b,up?1:-1), fresh=l.w===l.t||l.peek;send(l,up)
    l.pace=n>1?9.5:busy?8.4:6.6;l.lean=n>1?.14:.23;if(fresh&&!l.v)l.wait=i*Math.min(.085,.55/n)
  }
  cur=to;label();rest(true);kick();prepare()
}
const step=d=>go(cur+d)
function unpeek(except){for(const l of leaves)if(l.peek&&l.b!==except)send(l,l.dir<0)}
/** Lift the corner a little: on hover near the outer edge, and once on arrival. */
function peek(d,my=.93){
  if(still()||z>1.01)return;const b=d>0?cur:cur-1;if(b<0||b>states()-2||(!spread&&d<0)||leaves.some(l=>!l.peek))return
  const l=leafAt(b,d);if(l.peek&&l.b===b){l.my=my;kick();return}
  l.peek=true;l.my=my;l.t=.05;l.pace=9;l.age=0;kick()
}

/* ---------- zoom and pan ---------- */
const ZTAP=()=>clamp((innerWidth<700?2.3:1.9),1,zMax()), zMax=()=>Math.max(3,1240/W)
function bounds(){
  const [l,r]=sides(cur), c=spread?S.w/2+(l?0:-W/2)+(r?0:W/2):S.w/2-W/2, x0=(c-(l?W:0))*z, x1=(c+(r?W:0))*z, y0=bookY()*z, y1=(bookY()+H)*z, m=16
  const f=(a,b,s,mid)=>b-a+2*m<=s?[mid,mid]:[s-m-b,m-a]
  return [f(x0,x1,S.w,(S.w-x0-x1)/2),f(y0,y1,S.h,(S.h-y0-y1)/2)]
}
function place(ease){
  view.classList.toggle('ease',!!ease&&!calm.matches);view.style.transform=z===1&&!tx&&!ty?'none':`translate(${tx}px,${ty}px) scale(${z})`
  const big=z>1.01, act=document.activeElement;root.classList.toggle('zoomed',big)
  zoomOut.setAttribute('aria-disabled',!big);zoomIn.setAttribute('aria-disabled',z>=zMax()-.01)
  if((act===zoomIn||act===zoomOut)&&!act.offsetParent)(act===zoomIn?zoomOut:zoomIn).focus()
}
function zoomTo(to,x=S.w/2,y=S.h/2,ease=true){
  const k=clamp(to,1,zMax());tx=x-(x-tx)*k/z;ty=y-(y-ty)*k/z;z=k
  if(z<1.02){z=1;tx=ty=0}else fit();place(ease)
}
function fit(){const [bx,by]=bounds();tx=clamp(tx,...bx);ty=clamp(ty,...by)}
function rest(top){if(z>1){const [bx,by]=bounds();tx=clamp(top?bx[1]:tx,...bx);ty=top?by[1]:clamp(ty,...by);place(true)}}
const toggle=(x,y)=>zoomTo(z>1.01?1:ZTAP(),x,y)
let glide=0
function coast(vx,vy){
  cancelAnimationFrame(glide);let t0=performance.now()
  const f=t=>{const dt=Math.min(t-t0,34);t0=t;vx*=Math.exp(-dt/220);vy*=Math.exp(-dt/220);tx+=vx*dt;ty+=vy*dt;fit();place();if(Math.hypot(vx,vy)>.03)glide=requestAnimationFrame(f)}
  if(!calm.matches&&Math.hypot(vx,vy)>.1)glide=requestAnimationFrame(f)
}

/* ---------- pointer ---------- */
const down=new Map;let g=null, tapped=null, moved=0
const at=e=>({x:e.clientX-S.x,y:e.clientY-S.y,t:e.timeStamp})
const spine=()=>bookX()
/** Which way a tap here would turn: the outer part of each page. */
function edge(p){
  if(z>1.01)return 0
  if(!spread)return p.x>S.w*.8?1:p.x<S.w*.2?-1:0
  const x=(p.x-spine())/W, [l,r]=sides(cur);if(p.y<bookY()-20||p.y>bookY()+H+20)return 0
  return r&&x>.72||!r&&x>.1?1:l&&x<-.72||!l&&x<-.1?-1:0
}
stage.addEventListener('pointerdown',e=>{
  if(e.button||e.target.closest('a:not(.hot),button'))return
  const hot=e.target.closest('.hot');cancelAnimationFrame(glide);stage.setPointerCapture(e.pointerId);const p=at(e);down.set(e.pointerId,p);moved=1
  if(down.size===2){if(g&&g.leaf)release(true);const [a,b]=[...down.values()];g={pinch:Math.hypot(a.x-b.x,a.y-b.y)||1,z,mx:(a.x+b.x)/2,my:(a.y+b.y)/2}}
  else if(down.size===1)g={s:p,p,trail:[p],tx,ty,hot}
})
stage.addEventListener('pointermove',e=>{
  const p=at(e)
  if(!down.has(e.pointerId)){
    if(e.pointerType==='mouse'&&!down.size){const d=edge(p);stage.classList.toggle('edge',!!d&&cur+d>=0&&cur+d<states());d?peek(d,clamp((p.y-bookY())/H,0,1)>.5?.95:.05):unpeek()}
    return
  }
  down.set(e.pointerId,p);if(!g)return
  if(g.pinch){
    const [a,b]=[...down.values()];if(!b)return;const d=Math.hypot(a.x-b.x,a.y-b.y)||1,mx=(a.x+b.x)/2,my=(a.y+b.y)/2
    const k=clamp(g.z*d/g.pinch,.8,zMax()*1.1);tx=mx-(g.mx-tx)*k/z;ty=my-(g.my-ty)*k/z;z=k;g.mx=mx;g.my=my;place();return
  }
  g.p=p;g.trail.push(p);while(g.trail.length>2&&p.t-g.trail[0].t>90)g.trail.shift()
  const dx=p.x-g.s.x, dy=p.y-g.s.y
  if(!g.on){if(Math.hypot(dx,dy)<(e.pointerType==='mouse'?4:8))return;g.on=true
    if(z>1.01){g.pan=true;stage.classList.add('panning')}
    else if(Math.abs(dx)>Math.abs(dy)*.7){g.s={...p};g.d=dx<0?1:-1;grab()}
    else return void(g.dead=true)
    return
  }
  if(g.pan){tx=g.tx+dx;ty=g.ty+dy;const [bx,by]=bounds(),r=(v,[a,b])=>v<a?a-(a-v)*.3:v>b?b+(v-b)*.3:v;tx=r(tx,bx);ty=r(ty,by);place()}
  else if(g.leaf)pull(p)
  else if(g.stop)book.style.translate=`${Math.sign(dx)*18*(1-Math.exp(-Math.abs(dx)/90))}px 0`
})
function grab(){
  const b=g.d>0?cur:cur-1;if(b<0||b>states()-2){g.stop=!still();return}
  if(still()){g.swipe=true;return}
  unpeek(b);const l=leafAt(b,g.d), x=clamp((g.s.x-spine())/W*(spread?l.dir:1),0,1)
  Object.assign(l,{drag:true,peek:false,wait:0,v:0,my:clamp((g.s.y-bookY())/H,.04,.96)});l.goal=l.w;l.tilt=l.a
  g.leaf=l;g.w0=l.w;g.x0=x
  // the finger should be able to carry the free edge all the way over, wherever it took hold
  const slip=spread&&(b===0||(b===states()-2&&N%2===0))?1.5:2
  g.k=spread?clamp(2/(x+1),1,2)/slip:l.w<.5?(1+(1-x)*.7)/2:0
}
function pull(p){
  const l=g.leaf, dx=(p.x-g.s.x)/W, dy=(p.y-g.s.y)/H
  if(g.k)l.goal=clamp(g.w0-dx*g.k*(spread?l.dir:1),0,1)
  else{const r=curlMax()/W, q=v=>v<r?1-v*Math.PI/2:1-r*Math.PI/2-(v-r), inv=w=>w>1-r*Math.PI/2?(1-w)*2/Math.PI:r+1-r*Math.PI/2-w
    l.goal=clamp(q(Math.max(0,inv(g.w0)+dx*clamp(1/(1-g.x0*.8),1,2))),0,1)}
  l.tilt=clamp(.42*(2*l.my-1)*(1-l.goal)+Math.atan2(-dy*H,2*W*l.goal+.5*W)*.8,-.75,.75);kick()
}
function release(back){
  const l=g.leaf, a=g.trail[0], p=g.p, dt=Math.max(p.t-a.t,1);let v=g.trail.length>1?(p.x-a.x)/W/dt*1000:0
  v=back?0:-v*(g.k||.8)*(spread?l.dir:1);const f=l.goal+v*.2, start=g.w0<.5
  const over=back?!start:spread?f>.42:start?f>.18:f>.84
  l.v=clamp(v,-5,5);const s=l.v;send(l,l.dir>0?over:!over);l.v=s;l.age=.3;l.pace=7.2;l.lean=.2
  const to=(l.dir>0?over:!over)?l.b+1:l.b
  if(to!==cur){cur=to;shown().forEach(load);label()}
  g.leaf=null;kick()
}
function up(e){
  const had=down.delete(e.pointerId);if(!had||!g)return
  if(g.pinch){if(!down.size){g=null;if(z<1.05)zoomTo(1);else{z=Math.min(z,zMax());fit();place(true)}}else{const p=[...down.values()][0];g={s:p,p,trail:[p],tx,ty,on:true,pan:z>1.01}}return}
  const p=at(e), q=g;stage.classList.remove('panning')
  if(q.leaf)release(e.type==='pointercancel')
  else if(q.stop){book.animate([{translate:book.style.translate},{translate:'0px 0'}],{duration:380,easing:'cubic-bezier(.2,.75,.15,1)'});book.style.translate=''}
  else if(q.swipe){if(e.type==='pointerup'&&Math.abs(p.x-q.s.x)>24)step(q.d)}
  else if(q.pan){const a=q.trail[0],dt=Math.max(p.t-a.t,1);fit();place(true);coast((p.x-a.x)/dt,(p.y-a.y)/dt)}
  else if(!q.on&&e.type==='pointerup'&&p.t-q.s.t<450)small(q.hot)?q.hot.click():tap(p,e.pointerType,q.hot)
  g=null
}
/* Links printed on the page answer a tap, and a swipe may still start on them: the pointer's own click is dropped, up() gives one instead.
   A picture that fills much of the page leaves the outer edge to page turning and a double tap to zooming, see tap(). */
const small=a=>a&&a.offsetWidth*a.offsetHeight<W*H*.1
stage.addEventListener('click',e=>{
  const a=e.target.closest('.hot'), n=a&&/^#sayfa-(\d+)$/.exec(a.getAttribute('href'));if(!a)return
  if(e.isTrusted&&e.detail)e.preventDefault()
  else if(n){e.preventDefault();moved=1;go(stateOf(+n[1]))}
})
stage.addEventListener('pointerup',up);stage.addEventListener('pointercancel',up)
stage.addEventListener('pointerleave',()=>{stage.classList.remove('edge');if(!down.size)unpeek()})
function tap(p,type,link){
  const d=edge(p);clearTimeout(tap.link);if(d){step(d);tapped=null;return}
  if(z>1.01)link=null
  if(type==='mouse'){link?link.click():toggle(p.x,p.y);return}
  if(tapped&&p.t-tapped.t<320&&Math.hypot(p.x-tapped.x,p.y-tapped.y)<36){tapped=null;toggle(p.x,p.y)}else{tapped=p;if(link)tap.link=setTimeout(()=>link.click(),330)}
}
let turnWheel=0, quiet=0
stage.addEventListener('wheel',e=>{
  e.preventDefault();const p=at(e), u=e.deltaMode?18:1;moved=1
  if(e.ctrlKey||e.metaKey){zoomTo(z*Math.exp(-e.deltaY*u*.009),p.x,p.y,false);return}
  if(z>1.01){tx-=(e.shiftKey?e.deltaY:e.deltaX)*u;ty-=e.shiftKey?0:e.deltaY*u;fit();place();return}
  if(e.timeStamp<quiet)return
  turnWheel+=(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)*u;clearTimeout(tap.w);tap.w=setTimeout(()=>turnWheel=0,180)
  if(Math.abs(turnWheel)>70){step(Math.sign(turnWheel));turnWheel=0;quiet=e.timeStamp+620}
},{passive:false})

/* ---------- controls ---------- */
for(const b of [prev,next])b.addEventListener('click',()=>{moved=1;if(b.getAttribute('aria-disabled')!=='true')step(+b.dataset.step)})
for(const b of [zoomIn,zoomOut])b.addEventListener('click',()=>{if(b.getAttribute('aria-disabled')==='true')return;moved=1;unpeek()
  const d=+b.dataset.zoom;innerWidth<700?zoomTo(d>0?ZTAP():1,0,bookY()):zoomTo(d>0?z*1.5:z/1.5)})
links.forEach((a,i)=>a.addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();moved=1;go(stateOf(i+1))}))
addEventListener('hashchange',()=>{const n=fromHash();if(n)go(stateOf(n))})
addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return
  const pan=(x,y)=>{tx+=x;ty+=y;fit();place(true)}, big=z>1.01
  const k={ArrowRight:()=>big?pan(-120,0):step(1),ArrowLeft:()=>big?pan(120,0):step(-1),ArrowDown:()=>big&&pan(0,-120),ArrowUp:()=>big&&pan(0,120),PageDown:()=>step(1),PageUp:()=>step(-1),
    Home:()=>go(0),End:()=>go(states()-1),'+':()=>zoomTo(z*1.5),'=':()=>zoomTo(z*1.5),'-':()=>zoomTo(z/1.5),0:()=>zoomTo(1),Escape:()=>big&&zoomTo(1)}[e.key]
  if(k){e.preventDefault();moved=1;k()}
})
if(document.fullscreenEnabled){
  full.hidden=false;full.addEventListener('click',()=>document.fullscreenElement?document.exitFullscreen():root.requestFullscreen({navigationUI:'hide'}).catch(()=>{}))
  document.addEventListener('fullscreenchange',()=>{const on=!!document.fullscreenElement;root.classList.toggle('is-full',on);full.setAttribute('aria-label',on?'Tam ekrandan çık':'Tam ekran')})
}

/* ---------- layout ---------- */
const fromHash=()=>{const n=+(/^#sayfa-(\d+)$/.exec(location.hash)||[])[1];return n>=1&&n<=N?n:0}
function layout(){
  const r=stage.getBoundingClientRect(), page=W?shown()[0]:fromHash()||1;if(!r.width||!r.height)return
  S={x:r.left,y:r.top,w:r.width,h:r.height};spread=S.w>=440&&S.w/S.h>1.12
  const pad=spread?44:S.w<600?16:36, room=S.h-(spread?30:20)
  W=Math.floor(Math.min((S.w-2*pad)/(spread?2:1),room/RATIO));H=Math.round(W*RATIO)
  cur=stateOf(page);leaves=[];z=1;tx=ty=0;was='';root.classList.toggle('spread',spread)
  book.style.setProperty('--w',W+'px');book.style.setProperty('--h',H+'px');book.style.setProperty('left','0');book.style.setProperty('top','0')
  spots=Array.from({length:states()},(_,s)=>{const p=shown(s),a=links[p[0]-1],b=links[p[p.length-1]-1];return [a.offsetLeft,b.offsetLeft+b.offsetWidth]})
  place();canvas.style.visibility='hidden';first=true;label();paint();root.classList.remove('deep');prepare()
}
// the same dip into the binding that the moving leaf is drawn with
{const stop=x=>(.40*Math.exp(-x/.012)+.24*Math.exp(-x/.06)).toFixed(3);book.style.setProperty('--dip',[0,.004,.01,.018,.03,.05,.08,.13,.2,.3].map(x=>`rgb(26 3 9/${stop(x)}) ${x*100}%`).join())}
boot();layout()
new ResizeObserver(()=>{const r=stage.getBoundingClientRect();if(Math.abs(r.width-S.w)>1||Math.abs(r.height-S.h)>1||Math.abs(r.top-S.y)>1)layout()}).observe(stage)
document.fonts?.ready.then(()=>{const r=stage.getBoundingClientRect();if(Math.abs(r.height-S.h)>1)layout()})
calm.addEventListener('change',()=>{leaves=[];canvas.style.visibility='hidden';paint();prepare()})
if(!still()&&cur===0)setTimeout(async()=>{await load(2);await load(3);if(!moved&&cur===0&&!leaves.length&&!document.hidden){peek(1);setTimeout(()=>unpeek(),900)}},1400)
