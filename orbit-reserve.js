/* The same orbital camera and real Earth/cloud maps, rendered when WebGL is unavailable.
   Work runs off the input thread when workers are available; only the newest view is queued. */
(function(){
  'use strict';
  const C=[0,-23,-58], r=28, outer=r*1.041, cloudR=r*1.0028;
  const sun=[-.442,.759,.477];
  const unit=v=>{const d=Math.hypot(...v)||1;return v.map(x=>x/d);};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const N=unit([0,23,62.7]),E=unit(cross([0,1,0],N)),U=cross(N,E);
  const a=44*Math.PI/180,b=6*Math.PI/180;
  const A=[Math.cos(a)*Math.cos(b),Math.sin(a),Math.cos(a)*Math.sin(b)];
  const L=[-Math.sin(b),0,Math.cos(b)],B=[-Math.sin(a)*Math.cos(b),Math.cos(a),-Math.sin(a)*Math.sin(b)];
  const M=A.map((_,j)=>[N[0]*A[j]+E[0]*L[j]+U[0]*B[j],N[1]*A[j]+E[1]*L[j]+U[1]*B[j],N[2]*A[j]+E[2]*L[j]+U[2]*B[j]]);
  const clamp=x=>Math.max(0,Math.min(x,1));
  const step=(a,b,t)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u);};
  const fract=x=>x-Math.floor(x);
  const noise=new Float32Array(4096);
  for(let i=0,v=271;i<noise.length;i++){v=(Math.imul(1664525,v)+1013904223)|0;noise[i]=(v>>>0)/4294967296;}
  function grain(x,y){
    const j=Math.floor(x),k=Math.floor(y),u=x-j,v=y-k,i=(k&63)*64+(j&63),n=(k+1&63)*64+(j&63);
    const su=u*u*(3-2*u),sv=v*v*(3-2*v);
    return (noise[i]+(noise[(k&63)*64+(j+1&63)]-noise[i])*su)*(1-sv)+(noise[n]+(noise[(k+1&63)*64+(j+1&63)]-noise[n])*su)*sv;
  }
  // Lookup once per sample; bilinear filtering avoids pixels enlarging into blocks.
  const typedF32=new Float32Array(256);
  for(let i=0;i<256;i++)typedF32[i]=255*Math.pow(Math.max(.002,i/255),.87);
  function tex(sample,x,y,wrap,out){
    const {w,h,d}=sample,X=clamp(x)*(w-1),Y=clamp(y)*(h-1),i=Math.floor(X),j=Math.floor(Y),u=X-i,v=Y-j;
    const k=wrap?(i+1)%w:Math.min(i+1,w-1),l=Math.min(j+1,h-1);
    const a=4*(j*w+i),b=4*(j*w+k),c=4*(l*w+i),e=4*(l*w+k);
    for(let o=0;o<out.length;o++)out[o]=(d[a+o]+(d[b+o]-d[a+o])*u)*(1-v)+(d[c+o]+(d[e+o]-d[c+o])*u)*v;
  }
  function globe(job,maps){
    const {w,h,eye,F,R,V,sx,sy,opacity,shift,fog,depth,wind,travel}=job;
    const px=new Uint8ClampedArray(w*h*4);
    const ox=eye[0]-C[0],oy=eye[1]-C[1],oz=eye[2]-C[2];
    const dist2=ox*ox+oy*oy+oz*oz, groundDisc=r*r-dist2,airDisc=outer*outer-dist2,cloudDisc=cloudR*cloudR-dist2;
    const earth=maps?.[0],clouds=maps?.[1],region=maps?.[2],near=maps?.[3];
    const al=Math.sqrt(dist2)-r,regBlend=region?1-step(18,51,al):0,nearBlend=near?1-step(3,10,al):0;
    const pxColor=new Float64Array(3),pxPatch=new Float64Array(3),pxCloud=new Float64Array(1);
    const fogDepth=depth*depth;
    for(let y=0,i=0;y<h;y++){
      const v=(1-2*(y+.5)/h)/sy;
      const xb=F[0]+V[0]*v,yb=F[1]+V[1]*v,zb=F[2]+V[2]*v;
      for(let x=0;x<w;x++,i+=4){
        const u=(2*(x+.5)/w-1)/sx;
        const inv=1/Math.sqrt(1+u*u+v*v);
        const dx=(xb+R[0]*u)*inv,dy=(yb+R[1]*u)*inv,dz=(zb+R[2]*u)*inv;
        const t0=-(ox*dx+oy*dy+oz*dz),atmos=t0*t0+airDisc;
        const tA=atmos>0?Math.sqrt(atmos):0;
        let red=0,green=0,blue=0,alpha=0;
        if(opacity>.002&&tA&&t0+tA>0){
          const hit=t0*t0+groundDisc;
          const s=hit>0?Math.sqrt(hit):Infinity,t=t0-s>0?t0-s:t0+s;
          if(hit>0&&t>0){
            const nx=(ox+dx*t)/r,ny=(oy+dy*t)/r,nz=(oz+dz*t)/r;
            const lon=Math.atan2(M[2][0]*nx+M[2][1]*ny+M[2][2]*nz,M[0][0]*nx+M[0][1]*ny+M[0][2]*nz);
            const lat=Math.asin(Math.max(-1,Math.min(1,M[1][0]*nx+M[1][1]*ny+M[1][2]*nz)));
            const mx=lon/(2*Math.PI)+.5,my=.5-lat/Math.PI;
            const sunDot=nx*sun[0]+ny*sun[1]+nz*sun[2];
            const lit=.25+.83*step(-.19,.79,sunDot);
            if(earth){
              tex(earth,mx,my,true,pxColor);
              const earthLon=lon*180/Math.PI,earthLat=lat*180/Math.PI;
              if(regBlend>.002){
                const x=(earthLon+17)/76,y=(earthLat-34)/43;
                const f=regBlend*step(0,.078,Math.min(x,1-x))*step(0,.08,Math.min(y,1-y));
                if(f>.002){
                  tex(region,x,1-y,false,pxPatch);
                  pxColor[0]+=(1.09*typedF32[Math.round(pxPatch[0])]-pxColor[0])*f;
                  pxColor[1]+=(1.115*typedF32[Math.round(pxPatch[1])]-pxColor[1])*f;
                  pxColor[2]+=(1.15*typedF32[Math.round(pxPatch[2])]-pxColor[2])*f;
                }
              }
              if(nearBlend>.002){
                const x=(earthLon-33.7)/7.8,y=(earthLat-53.9)/3.6;
                const f=nearBlend*step(0,.104,Math.min(x,1-x))*step(0,.12,Math.min(y,1-y));
                if(f>.002){
                  tex(near,x,1-y,false,pxPatch);
                  pxColor[0]+=(1.09*typedF32[Math.round(pxPatch[0])]-pxColor[0])*f;
                  pxColor[1]+=(1.115*typedF32[Math.round(pxPatch[1])]-pxColor[1])*f;
                  pxColor[2]+=(1.15*typedF32[Math.round(pxPatch[2])]-pxColor[2])*f;
                }
              }
              const luma=.2126*pxColor[0]+.7152*pxColor[1]+.0722*pxColor[2];
              red=(.83*pxColor[0]+.17*luma)*lit*.98;
              green=(.83*pxColor[1]+.17*luma)*lit*1.05;
              blue=(.83*pxColor[2]+.17*luma)*lit*.94;
            }else{
              // The procedural ocean, terminator and atmosphere are usable even before image decoding.
              red=23*lit;green=48*lit;blue=91*lit;
            }
            if(clouds){
              const cd=t0*t0+cloudDisc,tc=cd>0&&t0>Math.sqrt(cd)?t0-Math.sqrt(cd):t;
              const cx=(ox+dx*tc)/cloudR,cy=(oy+dy*tc)/cloudR,cz=(oz+dz*tc)/cloudR;
              const cu=Math.atan2(M[2][0]*cx+M[2][1]*cy+M[2][2]*cz,M[0][0]*cx+M[0][1]*cy+M[0][2]*cz)/(2*Math.PI)+.581+shift;
              const cv=.5-Math.asin(Math.max(-1,Math.min(1,M[1][0]*cx+M[1][1]*cy+M[1][2]*cz)))/Math.PI;
              tex(clouds,fract(cu),cv,true,pxCloud);
              const cover=step(.28,.92,pxCloud[0]/255)*(.54-.16*regBlend);
              red+=(194*lit-red)*cover;green+=(205*lit-green)*cover;blue+=(218*lit-blue)*cover;
            }
            const limb=Math.pow(1-Math.max(0,-nx*dx-ny*dy-nz*dz),14)*.79;
            red+=(53-red)*limb;green+=(108-green)*limb;blue+=(168-blue)*limb;alpha=opacity;
          }else{
            // A thin atmosphere follows the sphere; never a screen-space blue blob.
            red=40;green=89;blue=153;
            alpha=opacity*.64*Math.exp(-Math.max(0,Math.sqrt(Math.max(0,dist2-t0*t0))-r)/(r*.014))
                    *clamp((t0+tA-Math.max(0,t0-tA))/(r*.17));
          }
        }
        if(fog>.004){
          const qx=dx*7.7+wind*.18+1.6*travel,qy=dy*8.6+dz*2.7+wind*.095+4.1*travel;
          const n=grain(qx,qy)*.73+grain(qx*2.8+3,qy*2.4-8)*.27;
          const plume=step(.28,.78,n)*(.26+.43*step(.18,.81,travel));
          const f=clamp(fog*(plume+(1-plume)*fogDepth));
          const k=alpha*(1-f),af=k+f;
          if(af>0){
            const shade=119+84*n+18*dy;
            red=(red*k+(shade-5)*f)/af;green=(green*k+(shade+1)*f)/af;blue=(blue*k+(shade+5)*f)/af;
            alpha=af;
          }
        }
        px[i]=red;px[i+1]=green;px[i+2]=blue;px[i+3]=255*alpha;
      }
    }
    return px;
  }
  if(typeof document==='undefined'){
    const maps=[null,null,null,null];
    self.onmessage=({data})=>{
      if(data.index!==undefined){maps[data.index]=data.map;return;}
      const px=globe(data,maps);
      self.postMessage({id:data.id,at:data.at,sample:data.sample,w:data.w,h:data.h,px},[px.buffer]);
    };
    return;
  }
  const source=document.currentScript?.src;
  let embedded;
  function texture(name){
    if(!embedded)try{embedded=JSON.parse(document.getElementById('orbit-reserve-maps').textContent);}catch{embedded={};}
    return embedded[name]||'';
  }
  self.OrbitEarthReserve={
    texture,
    make(canvas,schedule){
      const ctx=canvas?.getContext('2d',{alpha:true});
      if(!ctx)return null;
      let active=false,processing=false,pending=null,version=0,worker,maps=null,requested=false,last=0,lastCam=null,moveAt=-Infinity,overload=0;
      const changed=()=>{last=0;schedule();};
      const readImage=key=>new Promise(resolve=>{
        const src=texture(key);
        if(!src){resolve(null);return;}
        const im=new Image();
        im.onload=()=>{
          try{
            const c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true});
            const w=c.width=im.naturalWidth,h=c.height=im.naturalHeight;
            x.drawImage(im,0,0);resolve({w,h,d:x.getImageData(0,0,w,h).data});
          }catch{resolve(null);}
        };
        im.onerror=()=>resolve(null);im.src=src;
      });
      const paint=({id,at,sample,w,h,px})=>{
        if(!active||id!==version)return;
        const lag=performance.now()-at;
        overload=lag>97?Math.min(overload+1,4):Math.max(0,overload-1);
        // Keep a useful previous frame for a slow stationary render, but skip a
        // completed job if a much newer scroll position has already superseded it.
        if(lag>109&&pending&&Math.abs(pending.sample-sample)>.017)return;
        if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
        ctx.putImageData(new ImageData(px,w,h),0,0);
        canvas.dataset.earthRender=maps?.[0]?'mapped':'starting';
      };
      function pump(){
        if(!active||!pending||processing)return;
        const job=pending;pending=null;
        if(worker){processing=true;worker.postMessage(job);}
        else paint({...job,px:globe(job,maps)});
      }
      function prime(){
        if(requested)return;
        requested=true;
        if(source)try{
          worker=new Worker(source);
          worker.onmessage=({data})=>{processing=false;paint(data);pump();};
          worker.onerror=event=>{
            event.preventDefault();worker?.terminate();worker=null;processing=false;changed();
          };
        }catch{}
        maps=[null,null,null,null];
        ['world','clouds','regional','near'].forEach((key,i)=>readImage(key).then(data=>{
          maps[i]=data;if(worker)worker.postMessage({index:i,map:data});changed();
        }));
      }
      function draw(cam,w,h,opacity,shift,fog,depth,wind,travel,now,sample){
        active=true;prime();
        if(cam!==lastCam){lastCam=cam;moveAt=now;}
        if(now-last<(worker?31:53))return;
        last=now;
        const moving=now-moveAt<125;
        const budget=worker?(moving?35000:76000)*(overload>=2?.72:1):(moving?27500:46000);
        const k=Math.sqrt(budget/(w*h));
        const job={id:version,at:performance.now(),sample,w:Math.max(48,Math.round(w*k)),h:Math.max(48,Math.round(h*k)),
          eye:cam.eye,F:cam.F,R:cam.R,V:cam.V,sx:cam.sx,sy:cam.sy,opacity,shift,fog,depth,wind,travel};
        pending=job;pump();
      }
      function clear(){
        if(!active)return;
        active=false;version++;pending=null;last=0;lastCam=null;
        ctx.clearRect(0,0,canvas.width,canvas.height);delete canvas.dataset.earthRender;
      }
      return {draw,clear,prime};
    }
  };
}());
