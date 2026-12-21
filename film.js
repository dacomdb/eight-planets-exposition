'use strict';
const $=id=>document.getElementById(id);
const route=$('route'),stage=$('stage'),flight=$('world'),sc=$('stars'), sky=sc.getContext('2d',{alpha:true});
const pref=matchMedia('(prefers-reduced-motion: reduce)'),mobileQ=matchMedia('(max-width:729px)');
const data={
  urn:{name:'Урна',copy:'Верхний край оставлен гладким, чтобы вынимать внутреннюю вставку.',base:[-.64,.354],rate:1.04},
  bench:{name:'Скамейка',copy:'Под деревянным сиденьем видна рифлёная бетонная кромка.',base:[-1.0,.43],rate:1.40}
};
const ids=Object.keys(data), params=new URLSearchParams(location.search);
const test=params.has('qa'),forceStill=params.has('still');
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v)),mix=(a,b,t)=>a+(b-a)*t;
const step=(a,b,x)=>{const s=clamp((x-a)/(b-a));return s*s*(3-2*s)};
const soft=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*u*(10.+u*(6.*u-15.));};
const unit=v=>{const vl=Math.hypot(...v)||1;return v.map(x=>x/vl)};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const Y=[0,1,0];
const plus=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,n)=>a.map(v=>v*n);
const QIDENT=[0,0,0,1];
function qn(q){const d=Math.hypot(...q)||1;return q.map(v=>v/d);}
function qm(a,b){const x=a[0],y=a[1],z=a[2],w=a[3],u=b[0],v=b[1],t=b[2],s=b[3];return [w*u+x*s+y*t-z*v,w*v-x*t+y*s+z*u,w*t+x*v-y*u+z*s,w*s-x*u-y*v-z*t];}
function qa(axis,rad){const v=unit(axis),s=Math.sin(rad*.5);return [v[0]*s,v[1]*s,v[2]*s,Math.cos(rad*.5)];}
function qr(q,p){const a=q.slice(0,3),t=mul(cross(a,p),2);return plus(plus(p,mul(t,q[3])),cross(a,t));}
function qdot(a,b){return a.reduce((s,v,i)=>s+v*b[i],0);}
function qs(a,b,f){const s=qdot(a,b)<0?-1:1;return qn(a.map((v,i)=>mix(v,b[i]*s,f)));}
function dragQ(q,dx,dy,k=.0068){return qn(qm(q,qa([dy,-dx,0],Math.hypot(dx,dy)*k)));}

let width=0,height=0,dpr=1,mobile=true,range=1,raf=0,mode='',selected=null,orient=QIDENT.slice(),scale=1,rendered=false,lastTrigger=null,skyStamp=null,launch=false,started=0,phase=0,worldPose=null,visible=true,dirtyModels=false,prepPhoto=false,startedStars=false,nearPhoto=false,endFocus=0;
const meshSources=new Map(), requested=new Map(), shots=new Map();
const mounts = Object.fromEntries(ids.map(id=>[id,$(id)]));
const hasAuthoredDesign=stage.hasAttribute('data-pavilion-glb');
let legacyGroundAlpha=0,landMantle=0,landProgress=0,stageMeshLocked=false,authoredSite=false,wind=0;
let arrivalMedium='',arrivalWaitAt=0,arrivalVideoMode='',arrivalSources=[],arrivalWanted=0,arrivalFresh=false,arrivalPainted=false;
const arrivalFlight=$('arrival-flight'),arrivalReserve=$('arrival-reserve'),isRender=Boolean(test&&params.has('render3d'));
let arrivalReserveReady=false,arrivalReserveMode='',arrivalReserveFull=false,arrivalReserveRequest=false,arrivalPromoteAt=0;
function prewarmArrivalReserve(){
  const mode=arrivalProfile();
  if(!arrivalReserve||!mode)return;
  if(arrivalReserveMode!==mode){
    arrivalReserveMode=mode;arrivalReserveReady=false;arrivalReserveFull=false;arrivalReserveRequest=false;
    let tiny='';
    try{tiny=JSON.parse($('v9-arrival-reserve')?.textContent||'{}')[mode]}catch{}
    arrivalReserve.onload=()=>{if(mode===arrivalReserveMode){arrivalReserveReady=Boolean(arrivalReserve.naturalWidth);schedule();}};
    // The exact small opening frame survives a blocked external JPEG, and
    // mobile need not download a second image while the proper video loads.
    if(tiny)arrivalReserve.src=tiny;
  }
  if(arrivalReserveRequest||mode==='portrait'&&arrivalMedium!=='geometry')return;
  arrivalReserveRequest=true;
  const full=new Image();full.decoding='async';
  full.onload=()=>{
    if(!full.naturalWidth)return;
    const take=()=>{
      if(mode!==arrivalReserveMode)return;
      arrivalReserve.src=full.src;arrivalReserveFull=true;schedule();
    };
    if(full.decode)full.decode().then(take,take);else take();
  };
  full.src=mode==='portrait'?arrivalReserve.dataset.phoneSrc:arrivalReserve.dataset.src;
}
const touchArrival=matchMedia('(pointer:coarse)');
const tabletArrival=matchMedia('(pointer:coarse) and (orientation:portrait) and (min-width:730px) and (max-width:1024px)');
function arrivalProfile(){
  if(!arrivalFlight||isRender||test&&params.has('live3d'))return '';
  if(portraitActive||tabletArrival.matches)return arrivalFlight.dataset.src?'portrait':'';
  return arrivalFlight.dataset.wideSrc?'wide':'';
}
const useArrivalMovie=()=>Boolean(arrivalProfile());
function selectArrivalSource(){
  const next=arrivalSources.shift();
  if(!next)return false;
  arrivalFresh=false;
  arrivalFlight.src=next;arrivalFlight.load();return true;
}
if(arrivalFlight){
  arrivalFlight.defaultMuted=arrivalFlight.muted=true;arrivalFlight.playsInline=true;
  arrivalFlight.setAttribute('webkit-playsinline','');
  arrivalFlight.addEventListener('loadedmetadata',()=>{
    try{if(arrivalFlight.readyState<2)arrivalFlight.currentTime=.002;}catch{}
  });
  const ready=()=>{if(arrivalFlight.readyState>=2){arrivalFresh=true;schedule();}};
  arrivalFlight.addEventListener('loadeddata',ready);arrivalFlight.addEventListener('canplay',ready);
  arrivalFlight.addEventListener('seeked',()=>{
    ready();
    if(arrivalMedium==='movie'){paintArrivalSample();schedule();}
  });
  arrivalFlight.addEventListener('error',()=>{
    arrivalFresh=false;
    if(selectArrivalSource()){
      if(arrivalMedium==='movie'){arrivalMedium='';arrivalPainted=false;}
      schedule();return;
    }
    prewarmArrivalReserve();
    if(arrivalMedium==='movie'){arrivalMedium='geometry';arrivalPainted=false;stage.removeAttribute('data-arrival-movie');}
    schedule();
  });
}
function landingMovie(){
  const mode=arrivalProfile();
  if(!mode||arrivalVideoMode===mode)return;
  arrivalVideoMode=mode;arrivalFresh=false;arrivalPainted=false;arrivalMedium='';arrivalWaitAt=0;
  arrivalFlight.preload='auto';
  const file=arrivalFlight.dataset;
  if(mode==='portrait')arrivalSources=[file.src];
  else {
    const top=(!touchArrival.matches&&innerWidth>=1100&&(window.Motion60?.profile()||'1080p')==='2160p')?file.wideUltra:'';
    arrivalSources=[top,file.wideSrc].filter(Boolean);
  }
  selectArrivalSource();
}
function paintArrivalSample(){
  if(!arrivalFresh||arrivalFlight.seeking||!Number.isFinite(arrivalFlight.duration))return;
  const time=clamp(arrivalWanted,0,Math.max(0,arrivalFlight.duration-.033));
  if(Math.abs(time-arrivalFlight.currentTime)>.034){
    // Coalesce to the latest wanted frame. No concurrent queue of seeks,
    // autoplay, rewind at a caption change, or intercepted touch scrolling.
    if(!arrivalPainted)arrivalPainted=true;
    try{arrivalFlight.currentTime=time;}catch{}
  }else arrivalPainted=true;
}
function liveLanding(){return !pref.matches&&(useArrivalMovie()||Boolean(engine?.siteTris));}
window.EightLanding={get active(){return liveLanding()},get portrait(){return arrivalProfile()==='portrait'}};

let routeAnchor=0;
const y0=()=>routeAnchor;
function prog(gl,vs,fs){
  function sh(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
  const p=gl.createProgram();const v=sh(gl.VERTEX_SHADER,vs),f=sh(gl.FRAGMENT_SHADER,fs);
  gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;
}
function makeGL(){
  if(forceStill)return null;
  try{
    const revision=++contextRevision;
    const gl=flight.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:false,powerPreference:'low-power'});
    if(!gl)return null;
    const earth=self.OrbitEarth.makeEarth(gl,ok=>{
      if(revision!==contextRevision)return;
      if(typeof ok==='boolean'){gpuOrbitReady=ok;stage.dataset.earth=ok?'ready':'fallback';}
      schedule();
    });
    const clouds=self.OrbitEarth.makeCloud(gl);
    let site=null,authored=null;
    try{site=self.SiteWorld.build(prog,gl);authored=self.V8Square?.build(prog,gl);}catch(e){console.warn('Резервная геометрия площадки',e);}
    const flightTiles={};
    const loadRegion=k=>flightTiles[k]||(flightTiles[k]=earth.loadRegion(k));
    let earthP=null;
    const loadEarth=()=>earthP||(earthP=earth.load('assets/earth-world.png','assets/earth-clouds-source.jpg'));
    const vs='attribute vec3 p,n;attribute float m;uniform mat4 v;uniform mat3 r;uniform vec3 o;uniform float z;varying vec3 P,N;varying float M;void main(){P=p;N=r*n;M=m;gl_Position=v*vec4(r*p*z+o,1.0);}';
    const fs=[
      'precision mediump float;uniform float opacity;uniform highp mat3 r;varying vec3 P,N;varying float M;',
      'float hash(vec3 p){p=fract(p*.3183099+vec3(.11,.23,.43));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}',
      'float grit(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=mix(hash(i),hash(i+vec3(1.,0.,0.)),f.x),b=mix(hash(i+vec3(0.,1.,0.)),hash(i+vec3(1.,1.,0.)),f.x);float c=mix(hash(i+vec3(0.,0.,1.)),hash(i+vec3(1.,0.,1.)),f.x),d=mix(hash(i+vec3(0.,1.,1.)),hash(i+vec3(1.,1.,1.)),f.x);return mix(mix(a,b,f.y),mix(c,d,f.y),f.z);}',
      'void main(){vec3 n=normalize(N);if(!gl_FrontFacing)n=-n;vec3 L=normalize(vec3(-.52,.83,.49)),F=normalize(vec3(.64,.18,.43)),B=normalize(vec3(.34,.45,-.66));',
      'vec3 base=vec3(.385,.402,.411);float rib=0.;float rough=.78;',
      'if(M<.5){rib=1.;}else if(M<1.5){base=vec3(.08,.091,.108);rough=.40;}else if(M<2.5){base=vec3(.24,.255,.265);}',
      'else if(M<3.5){base=vec3(.29,.295,.286);rib=1.;}else if(M<4.5){base=vec3(.24,.178,.13);rough=.66;}else {base=vec3(.09,.097,.106);}',
      'float e=1.-abs(dot(n,r[1]));float line=P.y*(M<2.?219.:540.)+.22*sin(P.z*12.);float wave=cos(line);',
      'vec3 pr=n+r[1]*rib*e*wave*.105;n=normalize(pr);',
      'float p1=grit(P*107.),p2=grit(P*313.),w=grit(P*vec3(15.,91.,146.));',
      'float l=.22+.78*max(dot(n,L),0.)+.15*max(dot(n,F),0.)+.22*max(dot(n,B),0.);',
      'float glint=pow(max(0.,dot(n,normalize(vec3(-.22,.39,1.)))),mix(30.,7.,rough))*(1.-rough)*.07;',
      'vec3 lambert=base*l*(.93+(p1-.5)*.24+(p2-.5)*.11+rib*e*(.09*sin(line)-.034)+(M>3.5&&M<4.5?(w-.5)*.35:0.));',
      'vec3 rgb=pow(max(vec3(.002),lambert+glint),vec3(.49));gl_FragColor=vec4(rgb,opacity);}'
    ].join('');
    const p=prog(gl,vs,fs);
    const a=Object.fromEntries(['p','n','m'].map(k=>[k,gl.getAttribLocation(p,k)]));
    const u=Object.fromEntries(['v','r','o','z','opacity'].map(k=>[k,gl.getUniformLocation(p,k)]));
    const models=new Map();
    gl.clearColor(0,0,0,0);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const register=(k,raw)=>{const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,raw,gl.STATIC_DRAW);models.set(k,{buf,n:raw.byteLength/10});};
    function cleanAttribs(){for(const k of Object.values(a))gl.disableVertexAttribArray(k);}
    function begin(cam,earthAlpha,cloudShift=0){
      gl.viewport(0,0,flight.width,flight.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.depthFunc(gl.LEQUAL);cleanAttribs();
      if(earthAlpha>.002)earth.draw(cam,earthAlpha,cloudShift);

    }
    function render(id,cam,pos,rot,size,opacity){
      const o=models.get(id);if(!o||opacity<.004)return;
      gl.useProgram(p);gl.enable(gl.DEPTH_TEST);gl.uniformMatrix4fv(u.v,false,cam.mat);
      gl.uniformMatrix3fv(u.r,false,new Float32Array([...qr(rot,[1,0,0]),...qr(rot,[0,1,0]),...qr(rot,[0,0,1])]));
      gl.uniform3fv(u.o,pos);gl.uniform1f(u.z,size);gl.uniform1f(u.opacity,opacity);
      gl.bindBuffer(gl.ARRAY_BUFFER,o.buf);
      gl.enableVertexAttribArray(a.p);gl.vertexAttribPointer(a.p,3,gl.SHORT,true,10,0);
      gl.enableVertexAttribArray(a.n);gl.vertexAttribPointer(a.n,3,gl.BYTE,true,10,6);
      gl.enableVertexAttribArray(a.m);gl.vertexAttribPointer(a.m,1,gl.BYTE,false,10,9);
      gl.drawArrays(gl.TRIANGLES,0,o.n);
    }
    let sheet=null;
    function mobileCloud(cam,fl,t,alpha,mantle){
      // These low-frequency wisps do not require a multi-noise fragment
      // evaluation at every physical pixel. Upsample the premultiplied sheet.
      const W=flight.width,H=flight.height,w=Math.max(1,Math.ceil(W*.58)),h=Math.max(1,Math.ceil(H*.58));
      if(!sheet){
        const sp=prog(gl,'attribute vec2 xy;varying vec2 uv;void main(){uv=xy*.5+.5;gl_Position=vec4(xy,0.,1.);}',
          'precision mediump float;varying vec2 uv;uniform sampler2D plate;void main(){gl_FragColor=texture2D(plate,uv);}');
        const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
        sheet={sp,b,xy:gl.getAttribLocation(sp,'xy'),uni:gl.getUniformLocation(sp,'plate'),tex:gl.createTexture(),fb:gl.createFramebuffer(),w:0,h:0,ok:false};
        gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,sheet.tex);
        for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
      }
      gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,sheet.tex);
      gl.bindFramebuffer(gl.FRAMEBUFFER,sheet.fb);
      if(sheet.w!==w||sheet.h!==h){
        sheet.w=w;sheet.h=h;gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,sheet.tex,0);
        sheet.ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
      }
      gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);
      if(!sheet.ok){gl.bindFramebuffer(gl.FRAMEBUFFER,null);clouds.draw(cam,fl,t,alpha,mantle,wind);return;}
      gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT);clouds.draw(cam,fl,t,alpha,mantle,wind);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);
      gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.useProgram(sheet.sp);
      gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,sheet.tex);gl.uniform1i(sheet.uni,4);
      gl.bindBuffer(gl.ARRAY_BUFFER,sheet.b);gl.enableVertexAttribArray(sheet.xy);gl.vertexAttribPointer(sheet.xy,2,gl.FLOAT,false,0,0);
      gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.disableVertexAttribArray(sheet.xy);gl.activeTexture(gl.TEXTURE0);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);
    }
    const cloudRaster=()=>sheet?.ok?[sheet.w,sheet.h,flight.width,flight.height]:null;
    const cloudPass=(cam,fl,t,alpha,mantle=0)=>{
      cleanAttribs();if(alpha>.003){if(portraitActive&&t<0)mobileCloud(cam,fl,t,alpha,mantle);else clouds.draw(cam,fl,t,alpha,mantle,wind);}
    };
    const ground=(cam,alpha,hero)=>{
      if(!site)return;cleanAttribs();
      if(hero&&authored?.ready){site.drawSky(cam,1);authored.draw(cam);return;}
      site.draw(cam,alpha);
      for(const id of ids){const data=self.SiteWorld.layout[id];const key=models.has(id+'-high')?id+'-high':id+'-low';if(models.has(key))render(key,cam,data.pos,qa([0,1,0],data.yaw),data.scale,alpha);}
      cleanAttribs();
    };
    return {begin,render,register,loadEarth,loadRegion,regionState:earth.regionState,models,ground,cloudPass,cloudRaster,
      capture:cam=>{begin(cam,0);ground(cam,1,true);return flight.toDataURL('image/jpeg',.94);},
      loadAuthored:()=>authored?.load(portraitActive&&!isRender&&stage.hasAttribute('data-pavilion-lod')?'assets/motion/v8/pavilion-mobile.glb':'assets/motion/v8/pavilion.glb',schedule),
      get authored(){return Boolean(authored?.ready)},get authoredTriangles(){return authored?.triangles||0;},loadScreen:()=>site?.loadScreen(schedule),siteTris:site?.triangles||0};
  }catch(e){console.warn('Режим без WebGL',e);return null;}
}
let orbitReserve=null,orbitRecovering=false,gpuOrbitReady=false,contextRevision=0;
let engine=document.documentElement.classList.contains('motion-intro')?null:makeGL();
window.addEventListener('motion:intro-prime',()=>{if(!engine&&!forceStill){engine=makeGL();restore();}},{once:true});
function showOrbitRecovery(on){
  orbitRecovering=on;stage.toggleAttribute('data-orbit-recovering',on);
}
function restore(recovered=false){
  gpuOrbitReady=false;delete stage.dataset.earth;
  showOrbitRecovery(Boolean(recovered&&engine&&phase>.47&&phase<.881));
  stage.dataset.engine=engine?'webgl':'none';
  dispatchEvent(new Event('motion:live-landing'));stage.dataset.models=engine?'live':'still';
  if(engine){
    for(const [k,v] of meshSources)engine.register(k,v);
    if(phase>.35)engine.loadEarth();
  }
  rendered=false;schedule();
}
flight.addEventListener('webglcontextlost',e=>{e.preventDefault();contextRevision++;engine=null;restore();});
flight.addEventListener('webglcontextrestored',()=>{engine=makeGL();restore(true);});
function loadMesh(key){
  if(!engine)return Promise.resolve(false);
  if(!requested.has(key)){
    const network=fetch('assets/'+key+'.bin').then(r=>{if(!r.ok)throw Error(key);return r.arrayBuffer()})
      .then(buf=>{if(!buf.byteLength||buf.byteLength%30)throw Error(key);meshSources.set(key,buf);if(engine)engine.register(key,buf);schedule();return true})
      .catch(()=>{requested.delete(key);schedule();return false});
    requested.set(key,network);
  }
  return requested.get(key);
}
function shot(id){
  if(!shots.has(id)){const im=new Image();im.decoding='async';im.src='assets/study-'+id+'-form-3840.png';shots.set(id,im);}
  return shots.get(id);
}
function background(name,fn){const script=document.createElement('script');script.src='assets/'+name;script.onload=fn;document.head.append(script);}
function prepare(p){
  if(!startedStars){startedStars=true;background('stars.js',()=>{skyStamp=null;schedule()});}
  if(p>.025||pref.matches)loadMesh('urn-low');
  if(p>.065||pref.matches)loadMesh('bench-low');
  if(p>.115&&p<.51&&selected)shot('urn');
  if(p>.23&&p<.51&&selected)shot('bench');
  if(p>.29){
    if(engine)engine.loadEarth();
    else (orbitReserve||(orbitReserve=self.OrbitEarthReserve?.make($('fallback'),schedule)))?.prime();
  }
  if(p>.41)engine?.loadRegion('regional');
  if(p>.63)engine?.loadRegion('near');
  if(p>.07&&!pref.matches)landingMovie();
  if(p>.38&&!arrivalFresh)prewarmArrivalReserve();
  // Do not race a video download with GLB decompression on a phone. A
  // registered image is already in the document for normal cold starts.
  const movieSet=useArrivalMovie();
  const needsGeometry=!movieSet||arrivalMedium==='geometry'&&!arrivalReserveReady;
  if(hasAuthoredDesign&&needsGeometry&&p>(movieSet?.60:.10))engine?.loadAuthored();
  if(p>.74&&needsGeometry&&!engine?.authored)engine?.loadScreen();
  if(p>.6&&!liveLanding()){
    // Reduced motion gets the same real site, not the old generic square.
    const picture=portraitActive||tabletArrival.matches?arrivalReserve.dataset.phoneSrc:arrivalReserve.dataset.src;
    if(picture&&prepPhoto!==picture){
      prepPhoto=picture;nearPhoto=false;const im=new Image();
      function ready(){
        if(prepPhoto===picture&&im.naturalWidth){
          nearPhoto=true;$('archive').style.backgroundImage='url("'+im.src+'")';schedule();
        }
      }
      im.onload=ready;
      im.onerror=()=>{
        im.onerror=null;
        const mode=portraitActive||tabletArrival.matches?'portrait':'wide';
        try{im.src=JSON.parse($('v9-arrival-reserve').textContent)[mode]||'';}catch{}
      };
      im.src=picture;
    }
  }
}
function camera(q,distance,target){
  const eye=plus(target,mul(qr(q,[0,0,1]),distance));
  return pose(eye,qr(q,[0,0,-1]),qr(q,[1,0,0]),qr(q,[0,1,0]));
}
function pose(eye,F,R,V,near=.13,far=220,fov=.38){
  const factor=1/Math.tan(fov),sy=factor,sx=factor/(width/height);
  const zx=-(far+near)/(far-near),zw=-2*far*near/(far-near);
  const mat=new Float32Array([
    R[0]*sx,V[0]*sy,-F[0]*zx,F[0],
    R[1]*sx,V[1]*sy,-F[1]*zx,F[1],
    R[2]*sx,V[2]*sy,-F[2]*zx,F[2],
    -dot(R,eye)*sx,-dot(V,eye)*sy,dot(F,eye)*zx+zw,-dot(F,eye)
  ]);
  return {eye,F,R,V,sx,sy,mat};
}
function project(cam,point){
  const p=sub(point,cam.eye), d=dot(cam.F,p);
  return {x:(.5+.5*dot(cam.R,p)*cam.sx/d)*width,y:(.5-.5*dot(cam.V,p)*cam.sy/d)*height,z:d,px:height*cam.sy*.5/d};
}
function drawSky(cam,o){
  const stamp=[width,height,...cam.F.map(x=>x.toFixed(5)),o.toFixed(3)].join(',');
  if(!sky||stamp===skyStamp)return;
  skyStamp=stamp;sky.setTransform(dpr,0,0,dpr,0,0);sky.clearRect(0,0,width,height);
  if(o<.005)return;
  const catalog=self.HYG||[];
  const halfX=width/2,halfY=height/2,F=cam.F,R=cam.R,V=cam.V;
  const divisorX=cam.sx*halfX,divisorY=cam.sy*halfY;
  for(let i=0;i<catalog.length;i+=5){
    const x=catalog[i],y=catalog[i+1],z=catalog[i+2],z0=F[0]*x+F[1]*y+F[2]*z;
    if(z0<.19)continue;
    const X=halfX+(R[0]*x+R[1]*y+R[2]*z)*divisorX/z0;
    const H=halfY-(V[0]*x+V[1]*y+V[2]*z)*divisorY/z0;
    if(X<0||X>width||H<0||H>height)continue;
    const mag=catalog[i+3],ci=catalog[i+4],b=clamp((6.3-mag)/5),size=.34+b*.98;
    sky.globalAlpha=o*(.24+.67*b);
    sky.fillStyle=ci<.1?'#dae7ff':ci>1.17?'#ffe9d3':'#f3f5ff';
    sky.fillRect(Math.round(X*dpr)/dpr,Math.round(H*dpr)/dpr,size,size);
    if(b>.72 && !mobile){sky.globalAlpha=o*.1*b;sky.fillRect(X-.65,H-.65,size+1.3,size+1.3);}
  }
  sky.globalAlpha=1;
}

function coords(x,y,z,cam){const d=cam.eye[2]-z;return [(x*2-1)*d/cam.sx,(1-y*2)*d/cam.sy,z];}
function orient0(id){const [yaw,pitch]=data[id].base;return qm(qa([1,0,0],pitch),qa([0,1,0],yaw));}
// iOS browser controls and the Tilda frame can change height without a layout rotation.
const portraitViewport=matchMedia('(max-width:729px) and (orientation:portrait)');
let paintRaf=0,paintIdle=0,lastPaintInner=0,lastPaintVisual=0,awaitingVisualGrowth=null;
function paintPhoneWindow(){
  if(!portraitActive)return;
  const vv=window.visualViewport;
  if(vv&&Math.abs(vv.scale-1)>.025)return;
  // Telegram alters its iframe height as the browser UI moves. Some WebKit
  // views keep the old dvh during a growth, even while visualViewport is live.
  const inner=Math.round(innerHeight), visual=Math.round(vv?.height||innerHeight);
  if(visual<=0||inner<=0)return;
  // The host can report one completed grow on innerHeight before WebKit has
  // delivered the corresponding visualViewport event. Paint that expanse now;
  // all visual-only changes and any zoom still follow the real visual viewport.
  if(lastPaintInner&&inner>lastPaintInner&&visual===lastPaintVisual&&visual<inner){
    awaitingVisualGrowth={inner,visual};
  }else if(awaitingVisualGrowth&&(inner!==awaitingVisualGrowth.inner||visual!==awaitingVisualGrowth.visual)){
    awaitingVisualGrowth=null;
  }
  lastPaintInner=inner;lastPaintVisual=visual;
  const h=awaitingVisualGrowth?inner:visual;
  const root=document.documentElement;
  const top=Math.max(0,Math.round(vv?.offsetTop||0));
  const size=h+'px',offset=top+'px';
  if(root.style.getPropertyValue('--phone-paint-h')!==size)root.style.setProperty('--phone-paint-h',size);
  if(root.style.getPropertyValue('--phone-paint-top')!==offset)root.style.setProperty('--phone-paint-top',offset);
}
function refreshPhoneWindow(){
  if(!portraitActive)return;
  paintPhoneWindow();
  cancelAnimationFrame(paintRaf);clearTimeout(paintIdle);
  paintRaf=requestAnimationFrame(paintPhoneWindow);
  // A second read catches panels which report their final size after the event.
  paintIdle=setTimeout(paintPhoneWindow,130);
}
let portraitWidth=-1,portraitOrientation='',portraitActive=false,portraitVersion=0;
function stabilizePortrait(force=false){
  const root=document.documentElement;
  // Some embedded desktop-style phone shells reserve an opaque scrollbar rail.
  // Change only a measured classic gutter; true overlay indicators stay native.
  if(innerWidth<=729&&innerWidth-root.clientWidth>3)root.dataset.phoneGutter='classic';
  else if(innerWidth>729)delete root.dataset.phoneGutter;
  const w=root.clientWidth;
  const physical=typeof window.orientation==='number'?window.orientation:null;
  const axis=physical===null?String(screen.orientation?.type||''):String(physical);
  if(!force&&portraitWidth===w&&portraitOrientation===axis)return;
  portraitWidth=w;portraitOrientation=axis;
  // iOS reports actual handset rotation even if an embedded viewport is temporarily short.
  const next=w<=729&&(physical===null?portraitViewport.matches:Math.abs(physical)%180===0);
  if(!next){
    delete root.dataset.phonePaintReady;
    lastPaintInner=0;lastPaintVisual=0;awaitingVisualGrowth=null;
    if(portraitActive){delete root.dataset.mobileStory;root.style.removeProperty('--phone-stage-h');root.style.removeProperty('--phone-paint-h');root.style.removeProperty('--phone-paint-top');portraitVersion++;}
    portraitActive=false;return;
  }
  const probe=document.createElement('div');
  probe.style.cssText='position:fixed;inset:auto auto 0 0;width:0;height:100vh;visibility:hidden;pointer-events:none';
  if(CSS.supports('height','100svh'))probe.style.height='100svh';
  document.body.append(probe);
  const h=Math.round(probe.getBoundingClientRect().height)||root.clientHeight;
  probe.remove();
  if(h<1)return;
  root.style.setProperty('--phone-stage-h',h+'px');root.dataset.mobileStory='portrait';
  portraitActive=true;portraitVersion++;refreshPhoneWindow();
  delete root.dataset.phonePaintReady;
  const openingVersion=portraitVersion;
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(portraitActive&&portraitVersion===openingVersion)root.dataset.phonePaintReady='true';
  }));
}
window.EightPortrait={get active(){return portraitActive},get revision(){return portraitVersion}};
function rescale(forcePortrait=false){
  stabilizePortrait(forcePortrait===true);
  const formerWidth=width,formerHeight=height,formerDpr=dpr;
  width=stage.clientWidth;height=stage.clientHeight;mobile=mobileQ.matches;
  // Desktop keeps its finished landing pinned under the next viewport. Do not
  // count that extra viewport as flight: the original camera timing is unchanged.
  const stickyTail=!pref.matches?(portraitActive||!mobile?2*height:height):0;
  range=Math.max(1,route.scrollHeight-height-stickyTail);
  routeAnchor=route.getBoundingClientRect().top+scrollY;
  const maxDpr=mobile?1.55:1.65;
  dpr=Math.max(.65,Math.min(Math.max(1.2,devicePixelRatio||1),maxDpr,Math.sqrt((mobile?1750000:3100000)/(Math.max(1,width*height)))));
  if(portraitActive&&formerWidth===width&&formerHeight===height&&formerDpr===dpr){schedule();return;}
  for(const canvas of [sc,flight]){const k=canvas===flight&&mobileRasterReduced&&portraitActive?.63:1;canvas.width=Math.round(width*dpr*k);canvas.height=Math.round(height*dpr*k);}
  skyStamp=null;schedule();
}
function show(id,on){const x=$(id);if(x.hidden===on)x.hidden=!on;}
function fade(id,n){const o=clamp(n).toFixed(3),x=$(id);if(x.style.opacity!==o)x.style.opacity=o;}
function to(t,mode=undefined){scrollTo({top:y0()+range*t,behavior:mode||(pref.matches?'instant':'smooth')});}
function schedule(){if(!raf&&visible)raf=requestAnimationFrame(draw);}
function label(id,x,y,w,h,has){
  const n=mounts[id];n.style.setProperty('--x',x.toFixed(2)+'px');n.style.setProperty('--y',y.toFixed(2)+'px');
  n.style.setProperty('--w',w.toFixed(2)+'px');n.style.setProperty('--h',h.toFixed(2)+'px');
  n.dataset.missing=String(!has);
}
let floatCheck=null, cloudCycle=0,previousCloud=0,stageNotified=false,camMemo=null;
let visualP=null,visualTime=0,mobileRasterReduced=false;
function fitRaster(low){
  if(!portraitActive)low=false;
  if(mobileRasterReduced===low)return;
  mobileRasterReduced=low;
  const scale=low?.63:1;
  flight.width=Math.round(width*dpr*scale);flight.height=Math.round(height*dpr*scale);
}
// Input stays entirely native. Sample only the visual camera with a short
// time-based filter. Never accumulate a virtual scrollbar or delay anchor jumps.
function cameraSample(raw,now){
  const dt=now-visualTime;visualTime=now;
  if(!portraitActive||pref.matches||selected||launch||document.hidden||visualP===null||dt>200||
     raw<.11||raw>1.18||Math.abs(raw-visualP)>.12){visualP=raw;return raw;}
  const dx=raw-visualP;
  if(Math.abs(dx)*range<(raw>.856?1.35:.30)){visualP=raw;return raw;}
  // Cap lag to 46 CSS px even when the OS hands us a high-velocity fling.
  const k=-Math.expm1(-clamp(dt,4,80)/48);
  visualP=raw-clamp(dx*(1-k),-46/range,46/range);schedule();return visualP;
}
let skyMemo=null;
const viewTelemetry=[];
function makeCameras(p){
  if(camMemo?.p===p&&camMemo.w===width&&camMemo.h===height&&camMemo.mobile===mobile)return camMemo;
  const base=camera(QIDENT,4.7,[0,0,0]);
  const c0=self.OrbitEarth.path(p,base,mobile);
  const fov=.38+.12*soft(.680,.782,p)*(1-soft(.826,.881,p));
  const cam=pose(c0.eye,c0.F,c0.R,c0.V,.006,350,fov);
  return camMemo={p,w:width,h:height,mobile,base,cam,site:null};
}
function draw(now){
  raf=0;if(!width||!height)return;
  const raw=(scrollY-y0())/range, live=liveLanding();
  phase=clamp(raw);prepare(phase);
  const reduce=pref.matches;
  if(launch&&(!started||now-started>2950))stopLaunch();
  const t=launch?clamp((now-started)/2950):-1;
  const visual=cameraSample(clamp(raw,0,1.18),now),p=clamp(visual);
  const kind=p<.13?'title':p<.50?'objects':p<.955?'flight':'square';
  mode=kind;if(stage.dataset.phase!==kind)stage.dataset.phase=kind;
  if(selected&&kind!=='objects')closeDetail(false);
  show('takeoff',launch);
  show('hero',!launch&&p<.16);
  show('explore',!launch&&p<.124);
  show('objects',!launch&&!selected&&p>.12&&p<.505);
  show('focus',Boolean(selected&&!launch));
  const earlyTitle=live?(1-step(.982,1.0,raw)):1;

  fade('hero',1-step(.076,.147,p));
  fade('explore',1-step(.075,.118,p));
  fade('vdnkh',earlyTitle*step(.948,.966,p));

  // The regional and square frames use unrelated units. Exchange them once,
  // at optical depth where the foreground volume completely occludes both.
  // Progress never depends on direction, elapsed time or the video autoplay.
  const square=live&&p>=.881;
  const movieEligible=useArrivalMovie()&&live;
  if(!movieEligible||p<.870){arrivalMedium='';arrivalWaitAt=0;arrivalPainted=false;arrivalPromoteAt=0;}
  // If the exact opening frame stood guard on a slow first visit, start
  // motion under that same frame, then converge gently to the current
  // scroll position without cutting to a new angle.
  if(square&&movieEligible&&arrivalMedium==='geometry'&&arrivalFresh&&
     arrivalReserveReady&&stage.hasAttribute('data-arrival-reserve')&&!arrivalFlight.seeking){
    arrivalMedium='movie';arrivalPromoteAt=now;arrivalPainted=true;
  }
  if(movieEligible&&square&&!arrivalMedium){
    if(arrivalFresh)arrivalMedium='movie';
    else {
      if(!arrivalWaitAt)arrivalWaitAt=now;
      if(arrivalFlight.error||now-arrivalWaitAt>1450){
        arrivalMedium='geometry';prewarmArrivalReserve();
      }
      else schedule();
    }
  }
  const movingMovie=arrivalMedium==='movie'&&movieEligible&&square;
  const waitingMovie=movieEligible&&square&&!arrivalMedium;
  // Close-up uses indexed geometry, but does not require the orbital globe's
  // higher DPR. Enter/leave inside moving cloud so the reallocation is covered.
  if(p>=.870)fitRaster(true);else if(p<.857)fitRaster(false);
  // Never swap scenes beneath a visible pavilion if the mesh arrives late.
  if(p<.858){stageMeshLocked=false;authoredSite=Boolean(engine?.authored);}
  if(square&&!stageMeshLocked){stageMeshLocked=true;authoredSite=Boolean(engine?.authored);}
  // Only for actual failed/slow native video: the exact rendered opening
  // frame is a still reserve, never presented as a moving scene. Do not put
  // the exhibition title over unregistered, generic SiteWorld geometry.
  const usingStill=movieEligible&&square&&arrivalMedium==='geometry'&&arrivalReserveReady&&(!arrivalFlight.error||!authoredSite);
  stage.toggleAttribute('data-arrival-reserve',usingStill);
  const mantle=waitingMovie?1:live?soft(.858,.880,p)*(1-soft(.883,.913,p)):0;
  landMantle=mantle;
  const shotP=reduce ? (p<.52?p:p<.72?.60:p<.925?.78:p<.958?.909:1) : p;
  const views=makeCameras(shotP),{base,cam}=views;
  const reveal=clamp((visual-.870)/.256);
  if(movingMovie){
    const moviePhase=clamp((visual-.881)/.245);
    const approach=arrivalPromoteAt?soft(0,320,now-arrivalPromoteAt):1;
    arrivalWanted=moviePhase*(arrivalFlight.duration||4)*approach;
    if(approach<1)schedule();else arrivalPromoteAt=0;
    paintArrivalSample();
  }
  const hasProjectView=movingMovie&&arrivalPainted||usingStill||square&&authoredSite;
  show('vdnkh',p>.948&&earlyTitle>.01&&hasProjectView);
  stage.toggleAttribute('data-arrival-movie',movingMovie&&arrivalPainted);
  landProgress=live?reveal:0;
  let siteCam=null;
  if(square&&!movingMovie&&!waitingMovie&&!usingStill&&(!movieEligible||authoredSite&&engine?.authored)||!reduce&&!live&&engine?.siteTris&&shotP>.875){
    const s=authoredSite&&engine.authored?self.SiteWorld.authoredPath(reveal,portraitActive):self.SiteWorld.path(.846+.154*reveal,mobile);
    const zoom=portraitActive&&authoredSite?clamp((width/height)/.5,1,1.12):1;
    siteCam=pose(s.eye,s.F,s.R,s.V,.035,480,Math.atan(Math.tan(s.fov)/zoom));
  }
  worldPose=siteCam||cam;
  const archiveAlpha=!live&&nearPhoto&&(reduce||!engine?.siteTris)?step(.855,.95,shotP):0;
  const earthVis=square?0:step(.49,.558,shotP)*(1-step(.862,.917,shotP))*(1-(reduce?archiveAlpha:0));
  if(!reduce&&(earthVis>.018||mantle>.02)&&!launch){
    if(previousCloud){
      const dt=Math.min(96,now-previousCloud);
      cloudCycle=(cloudCycle+dt*.00000059)%1;wind=(wind+dt*.00016)%100;
    }
    previousCloud=now;schedule();
  }else previousCloud=0;
  const cloudTravel=clamp((shotP-.735)/.23);
  // The planet's own moving cloud layer remains untouched. Delay the added
  // near-camera deck so coastline and textured land stay readable until .84;
  // only the short registered landing bridge fully closes the view.
  const approachClarity=.47+.12*step(.810,.850,p)+.41*step(.850,.880,p);
  const cloudAlpha=launch?1:(square?1-soft(.886,.925,p):step(.745,.802,shotP)*approachClarity)*(reduce?.65:1);
  const siteAlpha=siteCam?(live?1:step(.875,.939,shotP)):0;legacyGroundAlpha=siteAlpha;
  show('archive',archiveAlpha>.0001);fade('archive',archiveAlpha);
  const videoLayer=window.spaceMotion?.update(p,selected);
  stage.toggleAttribute('data-mobile-landing',portraitActive&&phase>.839&&!reduce);
  stage.toggleAttribute('data-mobile-flight',portraitActive&&phase>=.49&&!reduce);
  const spaceMovie=videoLayer==='objects';
  if(!spaceMovie){
    const skyAlpha=(launch?0:1-step(.64,.811,shotP))*(selected?.54:1);
    if(!skyStamp||skyMemo?.cam!==cam||skyMemo.opacity!==skyAlpha){drawSky(cam,skyAlpha);skyMemo={cam,opacity:skyAlpha};}
  }
  const missingMedia=movieEligible&&square&&!movingMovie&&!usingStill&&!siteCam;
  const totalCloud=Math.max(cloudAlpha,mantle,missingMedia?.88:0);
  stage.toggleAttribute('data-arrival-clear',(movingMovie||usingStill)&&totalCloud<=.004);
  if(engine&&!spaceMovie&&(!(movingMovie||usingStill)||totalCloud>.004)){
    engine.begin(launch?base:cam,launch||mantle>=.9999?0:earthVis,reduce?0:cloudCycle);
    if(!launch&&mantle<.955&&siteAlpha>.004)engine.ground(siteCam,siteAlpha,authoredSite);
    // Evaluate the bridge volume using the continuously interpolated orbital
    // view direction on *both* sides, so fog itself cannot jump at the exchange.
    if(totalCloud>.004)engine.cloudPass(launch?base:cam,cloudTravel,t,totalCloud,mantle);
  }
  // Keep the software view through context recovery until textured WebGL has
  // actually drawn this view. A restored context alone is not a painted globe.
  if(orbitRecovering&&(gpuOrbitReady||earthVis<.002))showOrbitRecovery(false);
  if((!engine||orbitRecovering)&&!spaceMovie&&!launch&&(earthVis>.002||totalCloud>.004)){
    orbitReserve?.draw(cam,width,height,mantle>=.9999?0:earthVis,reduce?0:cloudCycle,totalCloud,mantle,wind,cloudTravel,now,shotP);
  }else orbitReserve?.clear();
  if(test&&earthVis>.018&&!spaceMovie&&!pref.matches&&!document.hidden) {
    if(viewTelemetry.length===360)viewTelemetry.shift();
    viewTelemetry.push({at:now,phase:p,cloud:cloudCycle});
  }
  if(!launch&&p>.10&&p<.515&&!selected){
    const showObject=soft(.106,.195,p)*(1-soft(.437,.511,p));
    fade('objects',showObject);
    floatCheck={}; const age=reduce?0:now/1000;
    if(!reduce&&showObject>.004)schedule();
    ids.forEach((id,i)=>{
      const pinned=videoLayer==='objects'?window.spaceMotion?.place(id,width,height):null;
      if(pinned){label(id,...pinned,true);if(test)floatCheck[id]={screen:pinned};return;}
      const isUrn=i===0;
      const x=mobile?(isUrn?.35:.63):(isUrn?.392:.606);
      const y=mobile?(isUrn?.36:.60):(isUrn?.433:.562);
      const depth=isUrn?.32:-.32;
      const w=mobile?(isUrn?.29:.48):(isUrn?.125:.205);
      const screen=width*w;
      const low=engine?.models.has(id+'-low');
      const t=age*(isUrn?.54:.38)+i*2.35; const motion=reduce?0:showObject; const fx=x+(Math.sin(t*.73)-Math.sin(i*2.35*.73))*.026*motion, fy=y+(Math.sin(t)-Math.sin(i*2.35))*.032*motion;
      const dz=(Math.cos(t*.62)-Math.cos(i*2.35*.62))*.15*motion;
      const lean=qa(isUrn?[.40,.1,.76]:[.30,.65,.16],(Math.sin(t*.67)-Math.sin(i*2.35*.67))*.21*motion);
      const az=qa([0,1,0],(Math.sin(t*.48)-Math.sin(i*2.35*.48))*.32*motion);
      const attitude=qm(az,qm(lean,orient0(id))); const pos=coords(fx,fy,depth+dz,base);
      floatCheck[id]={pos,attitude};
      const pixel=project(base,pos).px;
      const projectedW=clamp(screen,isUrn?102:162,isUrn?height*.32:height*.43);
      const size=projectedW/pixel*(isUrn?.51:.56);
      const objectH=projectedW*(isUrn?.99:.48);
      label(id,fx*width,fy*height,projectedW,objectH,Boolean(low));
      if(engine&&low&&!spaceMovie)engine.render(id+'-low',base,pos,attitude,size,showObject);
    });
  }
  if(selected){
    const id=selected,high=engine?.models.has(id+'-high');
    const master=$('master');
    $('rotate').dataset.interactive=String(Boolean(high));
    $('rotate').setAttribute('tabindex',high?'0':'-1');
    show('zoom',Boolean(high));$('minus').disabled=scale<=.66;$('plus').disabled=scale>=1.55;
    const y=height<500?.45:.417, perc=mobile?.84:.695;
    const screen=Math.min(width*(id==='urn'&&mobile?.73:perc),height*(id==='urn'?.53:.87));
    const pos=coords(.5,y,0,base);
    const size=screen/project(base,pos).px*(id==='urn'?.46:.57)*scale;
    let mixLive=0;
    if(high){
      if(!endFocus)endFocus=now;
      mixLive=reduce?1:step(0,260,now-endFocus);
      engine.render(id+'-high',base,pos,qm(orient,orient0(id)),size,mixLive);
      if(mixLive<1)schedule();
    }
    master.style.opacity=(high?1-mixLive:1).toFixed(3);
    if(high&&mixLive>=1){master.setAttribute('aria-hidden','true');}
  }
  if(launch)schedule();
  if(!stageNotified){stageNotified=true;requestAnimationFrame(()=>dispatchEvent(new Event('motion:stage-ready')));}
}
function choose(id){
  if(past()||!data[id]||selected===id)return;
  lastTrigger=mounts[id];selected=id;orient=QIDENT.slice();scale=1;endFocus=0;
  const m=$('master'),im=shot(id);
  m.removeAttribute('aria-hidden');m.src=im.src;m.alt='Рендер: '+data[id].name;m.style.opacity='1';
  $('focus-title').textContent=data[id].name;$('focus-copy').textContent=data[id].copy;
  show('focus',true);show('objects',false);$('close').focus({preventScroll:true});
  loadMesh(id+'-high');schedule();
}
function closeDetail(focus=true){
  if(!selected)return;
  selected=null;endFocus=0;show('focus',false);
  if(focus&&lastTrigger){show('objects',true);lastTrigger.focus({preventScroll:true});}
  schedule();
}
function past(){return phase<.11||phase>.51;}
function zoomBy(delta){scale=clamp(scale+delta,.66,1.55);endFocus=performance.now()-360;schedule();}
for(const id of ids)mounts[id].addEventListener('click',()=>choose(id));
$('close').addEventListener('click',()=>closeDetail());
$('plus').addEventListener('click',()=>zoomBy(.14));$('minus').addEventListener('click',()=>zoomBy(-.14));
let gesture=null;
$('rotate').addEventListener('pointerdown',e=>{
  if(!selected||!engine?.models.has(selected+'-high')||e.button>0||!e.isPrimary)return;
  gesture={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,kind:e.pointerType,drag:false};
  if(e.pointerType==='mouse')$('rotate').setPointerCapture(e.pointerId);
});
$('rotate').addEventListener('pointermove',e=>{
  const g=gesture;if(!g||g.id!==e.pointerId)return;
  const dx=e.clientX-g.x,dy=e.clientY-g.y;
  if(!g.drag){
    if(Math.hypot(dx,dy)<7)return;
    if(g.kind==='touch'&&Math.abs(dy)>Math.abs(dx)*.88){gesture=null;return;}
    g.drag=true;$('rotate').classList.add('dragging');
    if(g.kind==='touch')try{$('rotate').setPointerCapture(e.pointerId)}catch(e){}
  }
  orient=dragQ(orient,e.clientX-g.lastX,e.clientY-g.lastY,.0086);
  g.lastX=e.clientX;g.lastY=e.clientY;endFocus=performance.now()-360;schedule();
});
for(const evt of ['pointerup','pointercancel','lostpointercapture'])$('rotate').addEventListener(evt,e=>{if(gesture?.id===e.pointerId){gesture=null;$('rotate').classList.remove('dragging');}});
$('rotate').addEventListener('keydown',e=>{
  if(!selected||!engine?.models.has(selected+'-high'))return;
  const a={ArrowLeft:[-22,0],ArrowRight:[22,0],ArrowUp:[0,-22],ArrowDown:[0,22]}[e.key];
  if(a){orient=dragQ(orient,...a,.009);e.preventDefault();endFocus=performance.now()-360;schedule()}
  if(e.key==='+'||e.key==='='){e.preventDefault();zoomBy(.14);}
  if(e.key==='-'){e.preventDefault();zoomBy(-.14);}
  if(e.key==='Home'){e.preventDefault();orient=QIDENT.slice();scale=1;schedule();}
});
function stopLaunch(){
  if(!launch)return;launch=false;try{sessionStorage.setItem('eight-intro','seen')}catch(e){} prepStars();schedule();
}
function prepStars(){prepare(phase);}
for(const evt of ['wheel','touchstart','pointerdown'])window.addEventListener(evt,e=>{if(e.isTrusted)stopLaunch()},{passive:true,capture:true});
window.addEventListener('keydown',e=>{if(e.isTrusted)stopLaunch();if(e.key==='Escape')closeDetail();});
window.addEventListener('scroll',()=>{if(launch&&scrollY>2)stopLaunch();schedule()},{passive:true});
window.addEventListener('resize',rescale,{passive:true});
window.addEventListener('resize',refreshPhoneWindow,{passive:true});
window.visualViewport?.addEventListener('resize',refreshPhoneWindow,{passive:true});
window.visualViewport?.addEventListener('scroll',paintPhoneWindow,{passive:true});
let rotateRaf=0;
function rotated(){
  cancelAnimationFrame(rotateRaf);
  rotateRaf=requestAnimationFrame(()=>{rotateRaf=requestAnimationFrame(()=>rescale(true));});
}
window.addEventListener('orientationchange',rotated,{passive:true});
screen.orientation?.addEventListener?.('change',rotated);
let routeView=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)schedule();},{rootMargin:'100px'});
routeView.observe(route);
window.addEventListener('pageshow',rescale);
pref.addEventListener('change',()=>{if(pref.matches)stopLaunch();rescale();});
function hash(force=false){
  const k=location.hash;
  if(!force&&!k)return;
  if(k==='#objects')to(.32,'instant');
  else if(k==='#vdnkh')to(1,'instant');
  else if(k==='#start')to(0,'instant');
  else if(k==='#urn'||k==='#bench'){to(.32,'instant');requestAnimationFrame(()=>{phase=.32;choose(k.slice(1));})}
}
$('explore').addEventListener('click',e=>{e.preventDefault();stopLaunch();history.pushState(null,'','#objects');to(.32);});
window.addEventListener('hashchange',()=>hash());
started=performance.now();restore();rescale();requestAnimationFrame(()=>hash(false));
const primeLanding=()=>{
  if(pref.matches)return;
  if(useArrivalMovie()){landingMovie();if(arrivalProfile()==='wide')prewarmArrivalReserve();}
  else if(hasAuthoredDesign)engine?.loadAuthored();
};
// Keep startup video and poster first. Prime the arrival decoder just before
// the intro releases input, or as idle work after a returning visitor's first paint.
if(document.documentElement.classList.contains('motion-intro')){
  window.addEventListener('motion:intro-prime',primeLanding,{once:true});
}else if(typeof requestIdleCallback==='function'){
  requestIdleCallback(primeLanding,{timeout:850});
}else setTimeout(primeLanding,360);
if(test)self.filmQA={
  ...(params.has('render3d')?{capture:(p)=>{
    if(!engine?.authored)return null;
    if(flight.width!==width||flight.height!==height){flight.width=width;flight.height=height;}
    const v=self.SiteWorld.authoredPath(.47+.53*p,true);
    return engine.capture(pose(v.eye,v.F,v.R,v.V,.035,480,v.fov));
  }}:{}),
  read:()=>({p:phase,sample:visualP,depth:landMantle,landingProgress:landProgress,siteLive:liveLanding(),authoredSite,authoredTriangles:engine?.authoredTriangles||0,
    arrivalMedium,arrivalReady:arrivalFresh,arrivalWanted,arrivalAt:arrivalFlight?.currentTime||0,
    arrivalSource:arrivalFlight?.currentSrc.split('/').pop(),reserveReady:arrivalReserveReady,reserveFull:arrivalReserveFull,reserveMode:arrivalReserveMode,reserveShown:stage.hasAttribute('data-arrival-reserve'),arrivalMode:getComputedStyle(arrivalFlight).visibility,cloudRaster:engine?.cloudRaster?.()||null,kind:mode,selected,orient:orient.slice(),scale,launch,engine:Boolean(engine),camera:worldPose?.eye,forward:worldPose?.F,rotation:mobile,dimensions:[width,height],mesh:[...(engine?.models.keys()||[])],archive:nearPhoto,site:engine?.siteTris,legacyGroundAlpha,geodata:engine?.regionState(),earth:stage.dataset.earth||'',earthReserve:$('fallback').dataset.earthRender||'',reduced:pref.matches,float:floatCheck,cloud:pref.matches?0:cloudCycle,story:document.getElementById('about')?.dataset.scene}),
  go:p=>to(p,'instant'),earthFrames:()=>viewTelemetry.slice()
};
