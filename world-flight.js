/* Orbital environment. Geometry and lighting rendered from the current view ray. */
(function(){
  'use strict';
  const G=[0,-23,-58],R=28.0;
  const sum=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),xsc=(a,m)=>a.map(v=>v*m);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>xsc(a,1/(Math.hypot(...a)||1)),lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const N=unit([0,23,62.7]),E=unit(cross([0,1,0],N)),U=cross(N,E);
  const lati=44*Math.PI/180,lon=6*Math.PI/180;
  const A=[Math.cos(lati)*Math.cos(lon),Math.sin(lati),Math.cos(lati)*Math.sin(lon)];
  const L=[-Math.sin(lon),0,Math.cos(lon)],B=[-Math.sin(lati)*Math.cos(lon),Math.cos(lati),-Math.sin(lati)*Math.sin(lon)];
  const toWorld=(lat,lon)=>{const a=lat*Math.PI/180,b=lon*Math.PI/180,n=[Math.cos(a)*Math.cos(b),Math.sin(a),Math.cos(a)*Math.sin(b)];return sum(xsc(N,dot(n,A)),sum(xsc(E,dot(n,L)),xsc(U,dot(n,B))));};
  const p2=v=>Math.max(0,Math.min(1,v));
  const s=(a,b,t)=>{const u=p2((t-a)/(b-a));return u*u*(3-2*u)};
  function spherical(a,b,t){
    const c=Math.max(-1,Math.min(1,dot(a,b)));
    if(c>.9995)return unit(lerp(a,b,t));
    if(c<-.9995){
      const crossAxis=unit(cross(a,Math.abs(a[1])<.9?[0,1,0]:[1,0,0]));
      return sum(xsc(a,Math.cos(Math.PI*t)),xsc(crossAxis,Math.sin(Math.PI*t)));
    }
    const a0=Math.acos(c),s0=Math.sin(a0);
    return sum(xsc(a,Math.sin((1-t)*a0)/s0),xsc(b,Math.sin(t*a0)/s0));
  }
  const anchor=P=>[
    [0,130,.0,0,.0,0],[.45,130,.0,0,.0,0],[.55,50,.08,-.255,-.38,0],[.68,12.95,.72,-.03,.024,-.015],[.79,1.17,.93,.005,.076,-.033],
    [.88,.22,1,0,.12,-.016],[.94,.075,1,0,.14,-.004],[1,.024,1,0,0,0]
  ];
  const legacyAnchor=()=>anchor().map((k,i)=>{
    if(i===4)return [.79,1.17,.93,.045,-1.23,-.16];
    if(i===5)return [.88,.22,1,.005,.12,-.09];
    if(i===6)return [.94,.075,1,0,.045,-.04];
    return k;
  });
  function curve(q,key,log=false){
    // Retain the original orbital look until the actual descent begins.
    // The old post-.68 pitch key points above the horizon and then reverses:
    // keep the new low-turn approach beyond that point without borrowing its
    // interpolation tangent for the established Earth shot.
    const c=q<=.68?legacyAnchor():anchor();
    let j=0;while(j<c.length-2&&q>c[j+1][0])j++;
    const a=c[j],b=c[j+1],m=c[Math.max(0,j-1)],n=c[Math.min(c.length-1,j+2)],x=p2((q-a[0])/(b[0]-a[0])),l=b[0]-a[0];
    const y=k=>log?Math.log(k[key]):k[key];
    const slope=(l,m,r)=>{if(l===m||m===r)return 0;const a=(y(m)-y(l))/(m[0]-l[0]),b=(y(r)-y(m))/(r[0]-m[0]);return a*b>0?2*a*b/(a+b):0;};
    let ma=slope(m,a,b);
    if(a[0]===.68&&q>.68&&key>=3){
      const old=legacyAnchor(),natural=slope(old[2],old[3],old[4]),limit=3*Math.abs((y(b)-y(a))/l);
      ma=Math.sign(natural)===Math.sign(y(b)-y(a))?Math.sign(natural)*Math.min(limit,Math.abs(natural)):0;
    }
    const out=(2*x*x*x-3*x*x+1)*y(a)+(x*x*x-2*x*x+x)*l*ma+(-2*x*x*x+3*x*x)*y(b)+(x*x*x-x*x)*l*slope(a,b,n);
    return log?Math.exp(out):out;
  }
  function path(p,cam,mobile){
    const base=unit(sub(cam.eye,G)), geoNorth=toWorld(90,0), focus=toWorld(53.3,18.3), square=toWorld(55.834323,37.622986);
    const radial=spherical(spherical(base,focus,s(.50,.69,p)),square,s(.681,.902,p));
    // Holding slightly higher on the low-turn branch keeps recognizable
    // terrain in the frame, instead of magnifying one patch before the cloud.
    const altitudeBlend=s(.68,.786,p)*(1-s(.836,.883,p));
    const alt=curve(p,1,true)*(1+.83*altitudeBlend);
    const eye=sum(G,xsc(radial,R+alt));
    const center=xsc(radial,-1);
    const right0=unit(cross(center,geoNorth));
    const up0=unit(cross(right0,center));
    const earlyAim=sum(xsc(up0,-curve(p,4)),xsc(right0,curve(p,3)*(mobile?.61:1)));
    const curveLook=unit(sum(center,earlyAim));
    const F=spherical(cam.F,curveLook,s(.45,.65,p));
    const up1=unit(lerp(cam.V,up0,s(.45,.68,p)));
    const right=unit(cross(F,up1)), up=cross(right,F), rol=curve(p,5);
    return {eye,F,R:sum(xsc(right,Math.cos(rol)),xsc(up,Math.sin(rol))),V:sum(xsc(up,Math.cos(rol)),xsc(right,-Math.sin(rol))),alt};
  }
  function makeCloud(gl){
    const frag=`
      precision highp float; varying vec2 v;
      uniform vec3 ro,cf,cr,cu;uniform vec2 lens;uniform float flight, launch,opacity,mantle,wind,raster;
      float rnd(vec2 x){vec3 p=fract(vec3(x.xyx)*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
      float nois(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rnd(i),rnd(i+vec2(1.,0.)),f.x),mix(rnd(i+vec2(0.,1.)),rnd(i+vec2(1.,1.)),f.x),f.y);}
      float fbm(vec2 x){mat2 t=mat2(.8,.6,-.6,.8);return .53*nois(x)+.24*nois(t*x*2.08)+.12*nois(x*4.25)+.07*nois(t*x*8.46)+.035*nois(x*17.71);}
      float form(vec2 p){vec2 j=vec2(nois(p*.23+10.),nois(p*.22-7.));return fbm(p+3.*j);}
      float rand3(vec3 p){
        p=fract(p*vec3(.1031,.11369,.13787));p+=dot(p,p.yzx+19.19);
        return fract((p.x+p.y)*p.z);
      }
      float noise3(vec3 p){
        vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        vec4 a=vec4(rand3(i),rand3(i+vec3(1.,0.,0.)),rand3(i+vec3(0.,1.,0.)),rand3(i+vec3(1.,1.,0.)));
        vec4 b=vec4(rand3(i+vec3(0.,0.,1.)),rand3(i+vec3(1.,0.,1.)),rand3(i+vec3(0.,1.,1.)),rand3(i+vec3(1.,1.,1.)));
        vec4 k=mix(a,b,f.z);return mix(mix(k.x,k.y,f.x),mix(k.z,k.w,f.x),f.y);
      }
      vec3 scatter(vec3 d,vec3 p,float depth){
        vec3 plume=vec3(.7*wind,3.8*flight,wind*.45+flight*10.0)+vec3(p.x*.40,0.,p.z*.34);
        float integrated=0.,shadow=0.;
        for(int i=0;i<4;i++){
          if(i>=2&&raster<.8)break;
          vec3 q=plume+d*(1.9+float(i)*.67);
          float broad=noise3(q*.95),detail=raster<.8?broad:noise3(q*2.35);
          float qd=smoothstep(.22,.83,.76*broad+.24*detail);
          shadow+=qd*(.112+float(i)*.028);
          integrated+=(1.-integrated)*qd*(.32+.25*depth);
        }
        float sunlight=smoothstep(-.4,.8,d.y*.64-d.x*.29);
        vec3 lit=mix(vec3(.47,.53,.60),vec3(.84,.86,.86),clamp(.24+sunlight*.37+shadow*.51,0.,1.));
        return mix(lit,vec3(.81,.825,.81),integrated*.22);
      }
      vec4 deck(vec3 r,float h,float scale,float seed,float cutoff,vec3 lit){
        if(r.y>=-.008)return vec4(0.);float t=(h-ro.y)/r.y; if(t<=0.||t>135.)return vec4(0.);
        vec2 p=(ro.xz+r.xz*t)*scale+vec2(seed,seed*.758);
        float f=form(p),delta=form(p+vec2(-.18,.15))-f;
        float coverage=smoothstep(cutoff,cutoff+.29,f)*smoothstep(134.,38.,t)*smoothstep(.016,.175,-r.y);
        vec3 color=mix(lit*.28,lit,clamp(.19+f*.79-delta*1.52,0.,1.));
        return vec4(color,coverage);
      }
      void main(){
        vec3 d=normalize(cf+cr*v.x/lens.x+cu*v.y/lens.y);
        float rise=smoothstep(0.,1.,launch);
        vec3 local=vec3(d.x,d.y-.45,d.z);
        vec3 pr=vec3(ro.x*.046+flight*1.57,-flight*.98,ro.z*.064+flight*6.8);
        if(launch>=0.)pr=vec3(rise*1.7,rise*2.4,.15+rise*4.3);
        if(launch<0.)local=normalize(vec3(d.x,d.y-.72,d.z));
        vec4 a=deck(local,-4.2,2.4,12.,.30,vec3(.75,.82,.92));
        vec4 b=deck(local,-1.7,4.0,41.,.33,vec3(.82,.87,.94));
        vec4 c=deck(local,-.42,5.6,71.,.40,vec3(.90,.92,.95));
        float haze=(1.-smoothstep(-.4,.9,v.y))*.18;
        if(launch>=0.){
          a.a*=1.-rise*.46;b.a*=1.-rise*.57;c.a*=1.-rise*.78;
          vec3 bg=mix(vec3(.028,.039,.060),vec3(.146,.219,.319),haze*3.1)*(1.-rise*.64);
          vec3 outc=mix(mix(mix(bg,a.rgb,a.a),b.rgb,b.a),c.rgb,c.a);
          gl_FragColor=vec4(outc,opacity);return;
        }
        float cover=smoothstep(.22,.62,flight)*(1.-smoothstep(.62,1.,flight));
        float thick=smoothstep(.38,.57,flight)*(1.-smoothstep(.61,.96,flight))*.78;
        vec3 lit=mix(mix(a.rgb,b.rgb,b.a),c.rgb,c.a);
        float cA=1.-(1.-a.a*.88)*(1.-b.a*.88)*(1.-c.a);
        float m=max(cA*mix(.97,.76,smoothstep(.45,1.,flight)),thick);
        lit=mix(lit,vec3(.63,.70,.78),thick*.33);
        float hole=(1.-smoothstep(.15,.83,length(vec2(v.x*.77,(v.y+.16)*1.12))+.17*form(pr.xz+v*3.2)))*smoothstep(.62,.87,flight);
        float w=mantle*mantle;
        vec3 vapour=lit; if(mantle>.035)vapour=scatter(d,pr,mantle);
        float a0=(m*mix(.86,1.,cover))*opacity*(1.-hole*.94);
        // Accumulated scattering; full occlusion uses the same ray field between coordinate scales.
        gl_FragColor=vec4(mix(lit,vapour,w),a0+(1.-a0)*w);
      }`.replace('h-ro.y','h-pr.y').replace('vec4 deck(vec3 r,','vec4 deck(vec3 pr,vec3 r,').replace('ro.xz+r.xz*t','pr.xz+r.xz*t').replaceAll('deck(local,','deck(pr,local,').replace('smoothstep(134.,38.,t)','(1.-smoothstep(38.,134.,t))');
    const vs='attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}';
    const prog=program(gl,vs,frag),b=gl.createBuffer(),a=gl.getAttribLocation(prog,'p');
    gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const u=Object.fromEntries(['ro','cf','cr','cu','lens','flight','launch','opacity','mantle','wind','raster'].map(k=>[k,gl.getUniformLocation(prog,k)]));
    function draw(cam,f,l,o,depth=0,breeze=0){
      if(o<.004)return;
      gl.useProgram(prog); gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND);
      gl.uniform3fv(u.ro,cam.eye);gl.uniform3fv(u.cf,cam.F);gl.uniform3fv(u.cr,cam.R);gl.uniform3fv(u.cu,cam.V);
      gl.uniform2f(u.lens,cam.sx,cam.sy);gl.uniform1f(u.flight,f);gl.uniform1f(u.launch,l);gl.uniform1f(u.opacity,o);gl.uniform1f(u.mantle,depth);gl.uniform1f(u.wind,breeze);gl.uniform1f(u.raster,window.EightPortrait?.active?.60:1);
      gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);
    }
    return {draw};
  }
  function program(gl,vert,frag){
    function sh(kind,src){const a=gl.createShader(kind);gl.shaderSource(a,src);gl.compileShader(a);if(!gl.getShaderParameter(a,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(a));return a;}
    const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,vert));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,frag));gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    return p;
  }
  function makeEarth(gl,changed){
    const vs='attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}';
    const derivatives=gl.getExtension('OES_standard_derivatives'),textureLod=gl.getExtension('EXT_shader_texture_lod');
    const gradients=false;
    const fs=[
      ...(gradients?['#extension GL_OES_standard_derivatives : enable\n#extension GL_EXT_shader_texture_lod : enable\n']:[]),
      'precision highp float;varying vec2 v;uniform vec3 ro,cf,cr,cu,sn,ee,nn,gn,ge,gu;uniform vec2 lens;uniform sampler2D map,clouds,regional,nearMap;uniform float light,regLoaded,nearLoaded,cloudShift;',
      'const float R=28.0;const vec3 sun=vec3(-.442,.759,.477);',
      'vec2 bounds(vec3 c,vec3 d,float r){float b=dot(c,d);float h=b*b-dot(c,c)+r*r;if(h<0.)return vec2(-1.);float g=sqrt(h);return vec2(-b-g,-b+g);}',
      (gradients?'vec3 sampleGlobe(sampler2D t,vec2 uv){vec2 x=dFdx(uv),y=dFdy(uv);x.x-=floor(x.x+.5);y.x-=floor(y.x+.5);return texture2DGradEXT(t,uv,x,y).rgb;}':'vec3 sampleGlobe(sampler2D t,vec2 uv){return texture2D(t,uv).rgb;}'),
      'float feather(vec2 p,vec2 e){vec2 s=smoothstep(vec2(0.),e,min(p,1.-p));return s.x*s.y;}',
      'vec3 detail(vec3 base,vec2 uv,float alt){vec2 ll=uv*vec2(360.,180.)-vec2(180.,90.);vec2 rg=(ll-vec2(-17.,34.))/vec2(76.,43.);vec2 ne=(ll-vec2(33.7,53.9))/vec2(7.8,3.6);float a=feather(rg,vec2(.078,.08))*regLoaded*(1.-smoothstep(18.,51.,alt));float b=feather(ne,vec2(.104,.12))*nearLoaded*(1.-smoothstep(3.,10.,alt));vec3 v=texture2D(regional,clamp(rg,0.,1.)).rgb;vec3 n=texture2D(nearMap,clamp(ne,0.,1.)).rgb;v=pow(max(v,vec3(.002)),vec3(.87))*vec3(1.09,1.115,1.15);n=pow(max(n,vec3(.002)),vec3(.87))*vec3(1.09,1.115,1.15);return mix(mix(base,v,a),n,b);}',
      'void main(){vec3 ray=normalize(cf+cr*v.x/lens.x+cu*v.y/lens.y);',
      'vec2 g=bounds(ro,ray,R),a=bounds(ro,ray,R*1.041);',
      'float t=g.x>0.?g.x:g.y;bool has=t>0.;if(!has&&a.y<=0.){gl_FragColor=vec4(0.);return;}',
      'vec3 rgb=vec3(0.);float talpha=0.;',
      'if(has){vec3 n=normalize(ro+ray*t);vec3 r=ge*dot(n,ee)+gu*dot(n,nn)+gn*dot(n,sn);',
      'vec2 uv=vec2(atan(r.z,r.x)*.159154943+.5,asin(clamp(r.y,-1.,1.))*.318309886+.5);',
      'vec3 tx=detail(sampleGlobe(map,uv),uv,max(0.,length(ro)-R));tx=mix(vec3(dot(tx,vec3(.2126,.7152,.0722))),tx,.83);vec2 cb=bounds(ro,ray,R*1.0028);float ct=cb.x>0.?cb.x:t;vec3 cn=normalize(ro+ray*ct);vec3 cc=ge*dot(cn,ee)+gu*dot(cn,nn)+gn*dot(cn,sn);vec2 uvCloud=vec2(atan(cc.z,cc.x)*.159154943+.5,asin(clamp(cc.y,-1.,1.))*.318309886+.5);float cloud=sampleGlobe(clouds,vec2(fract(uvCloud.x+.081+cloudShift),uvCloud.y)).r;float cover=smoothstep(.28,.92,cloud)*mix(.54,.38,regLoaded*(1.-smoothstep(18.,49.,max(0.,length(ro)-R))))*(1.-smoothstep(.88,.996,abs(r.y)));',
      'float gloss=pow(max(0.,dot(reflect(-sun,n),-ray)),34.)*smoothstep(.055,.13,tx.b-tx.g)*(1.-cover)*.45;',
      'float tint=.19+.83*smoothstep(-.18,.79,dot(n,sun));',
      'rgb=pow(max(tx,vec3(0.002)),vec3(.96))*tint*vec3(.98,1.05,.94)+vec3(.13,.21,.34)*gloss;',
      'rgb=mix(rgb,vec3(.77,.80,.83)*tint,cover);talpha=1.;}',
      'if(a.y>0.){float f=max(0.,a.x);float z=has?min(a.y,t):a.y;float l=max(0.,z-f);vec3 mid=ro+ray*(f+z)*.5;',
      'float above=max(0.,length(mid)-R);float den=exp(-above/(R*.017));',
      'float amount=1.-exp(-l/(R*.105)*den);',
      'float shine=.55+.45*max(0.,dot(normalize(mid),sun));',
      'float nearAir=1.-smoothstep(.07,1.1,length(ro)-R);',
      'vec3 haze=mix(vec3(.105,.225,.40),vec3(.324,.478,.60),nearAir*.63)*shine;',
      'if(has){float grazing=pow(1.-max(0.,dot(normalize(ro+ray*t),-ray)),14.);rgb=mix(rgb,haze,clamp(amount*.58+grazing*.47,0.,.94));}',
      'else{rgb=haze;talpha=amount*mix(.89,.99,nearAir);}}',
      'gl_FragColor=vec4(rgb,talpha*light);}'
    ].join('');
    const p=program(gl,vs,fs),a=gl.getAttribLocation(p,'p'),b=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const u=Object.fromEntries(['ro','cf','cr','cu','sn','ee','nn','gn','ge','gu','lens','map','clouds','regional','nearMap','regLoaded','nearLoaded','light','cloudShift'].map(k=>[k,gl.getUniformLocation(p,k)]));
    function makeTexture(unit,initial,isRegional=false){
      const texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(initial));
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      let ready=null;
      function load(source,alternate){return ready||(ready=new Promise(resolve=>{
        if(!source){resolve(false);return;}
        let fullReady=false,sourceFailed=false,reserveStarted=false,reserveFailed=false,timer=0;
        function upload(image){
          if(gl.isContextLost())return;
          gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,texture);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
          if((image.width&(image.width-1))===0&&(image.height&(image.height-1))===0){
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,isRegional?gl.CLAMP_TO_EDGE:gl.REPEAT);
            if(gradients||isRegional){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);}
          }else{
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
          }
          gl.activeTexture(gl.TEXTURE0);changed();resolve(true);
        }
        function reserve(){
          if(fullReady||reserveStarted)return;
          reserveStarted=true;
          const url=alternate?.();
          if(!url){reserveFailed=true;if(sourceFailed)resolve(false);return;}
          const im=new Image();
          im.onload=()=>{if(!fullReady)upload(im);};
          im.onerror=()=>{reserveFailed=true;if(sourceFailed)resolve(false);};im.src=url;
        }
        const image=new Image();
        image.onload=()=>{fullReady=true;clearTimeout(timer);upload(image);};
        image.onerror=()=>{sourceFailed=true;clearTimeout(timer);reserve();if(reserveFailed)resolve(false);};
        if(alternate)timer=setTimeout(reserve,1250);
        image.src=source;
      }));}
      return {texture,load};
    }
    const tex=makeTexture(0,[19,30,51,255]), clouds=makeTexture(1,[0,0,0,255]), reg=makeTexture(2,[0,0,0,255],true), near=makeTexture(3,[0,0,0,255],true);
    let regionOK=false,nearOK=false;
    const reserve=key=>()=>self.OrbitEarthReserve?.texture(key);
    const load=(map,cloud)=>Promise.all([tex.load(map,reserve('world')).then(ok=>{changed(ok);return ok;}),clouds.load(cloud,reserve('clouds')).then(ok=>{if(ok)changed();return ok;})]).then(a=>a[0]);
    const loadRegion=(what)=>what==='near'?near.load('assets/moscow-bmng.jpg',reserve('near')).then(ok=>{nearOK=ok;if(ok)changed();return ok}):reg.load('assets/europe-wide.jpg',reserve('regional')).then(ok=>{regionOK=ok;if(ok)changed();return ok});
    function draw(cam,alpha=1,cloudShift=0){
      gl.useProgram(p);gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex.texture);
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,clouds.texture);gl.uniform1i(u.clouds,1);
      gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,reg.texture);gl.uniform1i(u.regional,2);gl.uniform1f(u.regLoaded,regionOK?1.:0.);
      gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,near.texture);gl.uniform1i(u.nearMap,3);gl.uniform1f(u.nearLoaded,nearOK?1.:0.);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(u.map,0);gl.uniform1f(u.light,alpha);gl.uniform1f(u.cloudShift,cloudShift);
      gl.uniform3fv(u.ro,sub(cam.eye,G));gl.uniform3fv(u.cf,cam.F);
      gl.uniform3fv(u.cr,cam.R);gl.uniform3fv(u.cu,cam.V);
      gl.uniform3fv(u.sn,N);gl.uniform3fv(u.ee,E);gl.uniform3fv(u.nn,U);gl.uniform3fv(u.gn,A);gl.uniform3fv(u.ge,L);gl.uniform3fv(u.gu,B);
      gl.uniform2f(u.lens,cam.sx,cam.sy);
      gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      gl.depthMask(true);gl.enable(gl.DEPTH_TEST);
    }
    return {draw,load,loadRegion,regionState:()=>[regionOK,nearOK]};
  }
  self.OrbitEarth={makeEarth,makeCloud,path};
}());