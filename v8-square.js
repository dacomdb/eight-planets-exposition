/* Render actual exported Blender geometry, preserving indices, normals and UVs.
   Assets are deliberately not required to draw the orbital flight or the footer. */
(() => {
 'use strict';
 const map={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4}, dim={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
 const mul=(a,b)=>{const c=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)c[4*i+j]+=a[4*k+j]*b[4*i+k];return c};
 const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
 function matrix(node){
   if(node.matrix)return node.matrix;
   const [x,y,z,w]=node.rotation||[0,0,0,1],[i,j,k]=node.scale||[1,1,1],[a,b,c]=node.translation||[0,0,0];
   return [(1-2*y*y-2*z*z)*i,2*(x*y+z*w)*i,2*(x*z-y*w)*i,0,2*(x*y-z*w)*j,(1-2*x*x-2*z*z)*j,2*(y*z+x*w)*j,0,2*(x*z+y*w)*k,2*(y*z-x*w)*k,(1-2*x*x-2*y*y)*k,0,a,b,c,1];
 }
 function normalMat(m){const u=[m[0],m[1],m[2]],v=[m[4],m[5],m[6]],w=[m[8],m[9],m[10]],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];const q=cross(v,w),t=u.reduce((a,x,i)=>a+x*q[i],0);return [...q,...cross(w,u),...cross(u,v)].map(x=>x/(t||1));}
 function unpack(bytes){
   const b=new DataView(bytes);
   if(b.getUint32(0,true)!==0x46546c67||b.getUint32(4,true)!==2||b.getUint32(8,true)!==bytes.byteLength)throw Error('Blender GLB header');
   let offset=12,j=null,bin=null;
   while(offset+8<=bytes.byteLength){const n=b.getUint32(offset,true),id=b.getUint32(offset+4,true);offset+=8;if(offset+n>bytes.byteLength)throw Error('Blender GLB chunk');
     if(id===0x4e4f534a)j=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,offset,n)));else if(id===0x004e4942)bin=new Uint8Array(bytes,offset,n);offset+=n;}
   if(!j||!bin)throw Error('Blender GLB contents');
   return [j,bin];
 }
 function build(pgm,gl){
   let stored=null,loading=null;
   const ext=gl.getExtension('OES_element_index_uint');
   const shadows=1024,light=[-.56,.61,.56],target=[0,1.1,1.5];
   const normalize=x=>{const n=Math.hypot(...x)||1;return x.map(v=>v/n);};
   const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
   const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
   const dir=normalize(light),side=normalize(cross([0,1,0],dir)),top=cross(dir,side),z=dir.map(x=>-x);
   const length=24,clip=24;
   const sunFrame=new Float32Array([
      side[0]/clip,top[0]/clip,z[0]/length,0,side[1]/clip,top[1]/clip,z[1]/length,0,
      side[2]/clip,top[2]/clip,z[2]/length,0,-dot(side,target)/clip,-dot(top,target)/clip,-dot(z,target)/length,1
   ]);
   const depthProgram=pgm(gl,`attribute vec3 p;uniform mat4 lightFrame,model;
     void main(){gl_Position=lightFrame*model*vec4(p,1.0);}`,
     `precision highp float;void main(){float v=clamp(gl_FragCoord.z,0.,.99999);
     float n=v*255.;gl_FragColor=vec4(floor(n)/255.,fract(n),0.,1.);}`);
   const depthAttr=gl.getAttribLocation(depthProgram,'p'),depthProj=gl.getUniformLocation(depthProgram,'lightFrame'),depthModel=gl.getUniformLocation(depthProgram,'model');
   let shadowMap=null;
   const p=pgm(gl,`
    attribute vec3 p,n; attribute vec2 uv; attribute vec4 vc;
    uniform mat4 view,model;uniform mat3 nm;
    varying vec3 P,N; varying vec2 T; varying vec4 C;
    void main(){vec4 w=model*vec4(p,1.0);P=w.xyz;N=nm*n;T=uv;C=vc;gl_Position=view*w;}`,`
    precision mediump float;
    uniform vec3 eye,emit;uniform vec4 base;uniform float glass,rough,metal,alphaCut,useArt,section;
    uniform sampler2D art,dmap;uniform mat4 lightFrame;uniform float hasShad,wide;varying vec3 P,N;varying vec2 T;varying vec4 C;
    float hash(vec2 p){return fract(sin(dot(mod(p,127.),vec2(12.9898,78.233)))*4375.45);}
    float lamp(vec3 world,float nDot){
      if(hasShad<.5)return 1.;
      vec3 uvw=(lightFrame*vec4(world,1.)).xyz*.5+.5;
      if(uvw.x<.003||uvw.y<.003||uvw.x>.997||uvw.y>.997||uvw.z>=1.||uvw.z<=0.)return 1.;
      float visible=0.;float bias=.00145+(1.-nDot)*.00185;
      if(wide<.5){
        vec2 d=texture2D(dmap,uvw.xy).rg;return .16+.84*smoothstep(-.0008,.0008,d.r+d.g/255.-uvw.z+bias);
      }
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
        vec2 st=uvw.xy+vec2(float(x),float(y))*.00119;
        vec2 d=texture2D(dmap,st).rg;float modelZ=d.r+d.g/255.;
        visible+=step(uvw.z-bias,modelZ);
      }
      return visible*.11111;
    }
    void main(){
      vec4 bitmap=mix(vec4(1.),texture2D(art,T),useArt);vec4 albedo=base*C;
      albedo.rgb*=pow(bitmap.rgb,vec3(2.2));albedo.a*=bitmap.a;
      if(albedo.a<alphaCut)discard;
      if(section>2.5){gl_FragColor=vec4((bitmap.rgb*.94+.02)*vec3(1.,.992,.957),1.);return;}
      vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.),v=normalize(eye-P), l=normalize(vec3(-.56,.61,.56));
      vec3 h=normalize(v+l);float facing=max(dot(n,v),0.),sun=max(0.,dot(n,l));
      float ao=clamp(.65+P.y*.18,.58,1.);
      if(section<.5&&P.y<.2){vec2 s=vec2(P.x,P.z);float garage=max(abs(s.x)-4.5,abs(s.y)-2.);ao*=.64+.36*smoothstep(-1.,1.4,garage);}
      float daylight=lamp(P,sun);
      vec3 rgb=albedo.rgb*(mix(vec3(.43,.47,.54),vec3(.75,.68,.55),n.y*.5+.5)*ao + vec3(1.0,.73,.47)*sun*daylight*.98);
      float sparkle=pow(max(0.,dot(n,h)),mix(12.,112.,1.-rough))*(.045+metal*.33)*daylight;
      if(section>.5&&section<1.5){float rib=.5+.5*cos(P.y*152.+P.x*.19);float front=1.-abs(n.y);rgb*=1.-rib*.11*front;}
      if(section>1.5&&section<2.5)rgb*=.84+.23*hash(floor(P.xy*56.)+floor(P.z*56.));
      float room=smoothstep(-1.85,-1.30,P.x)*(1.-smoothstep(4.5,5.02,P.x))*
                 smoothstep(-2.8,-2.15,P.z)*(1.-smoothstep(1.02,1.62,P.z))*
                 smoothstep(-.04,.15,P.y)*(1.-smoothstep(2.84,3.10,P.y));
      vec3 lumDistance=P-vec3(1.22,2.52,.05);
      float indoorLight=room/(1.+dot(lumDistance,lumDistance)*.38);
      rgb+=emit+sparkle*vec3(1.0,.78,.46)+indoorLight*vec3(.29,.146,.047);
      float fr=pow(1.-facing,3.);
      if(glass>0.){rgb=mix(rgb,vec3(.37,.54,.67),.08+fr*.42);albedo.a=max(albedo.a,.17+fr*.30);}
      float haze=1.-exp(-distance(eye,P)*.006);
      rgb=mix(rgb,vec3(.51,.54,.55),haze*.50);
      rgb=pow(max(rgb,vec3(.001)),vec3(.47));
      gl_FragColor=vec4(rgb,albedo.a);
    }`);
   const A=Object.fromEntries(['p','n','uv','vc'].map(k=>[k,gl.getAttribLocation(p,k)]));
   const U=Object.fromEntries(['view','model','nm','eye','emit','base','glass','rough','metal','alphaCut','useArt','section','art','dmap','lightFrame','hasShad','wide'].map(k=>[k,gl.getUniformLocation(p,k)]));
   const blank=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,blank);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
   function bakeShadow(objects){
     const f=gl.createFramebuffer(),r=gl.createRenderbuffer(),tex=gl.createTexture();
     const saved=gl.getParameter(gl.VIEWPORT);
     gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tex);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,shadows,shadows,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
     gl.bindRenderbuffer(gl.RENDERBUFFER,r);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,shadows,shadows);
     gl.bindFramebuffer(gl.FRAMEBUFFER,f);
     gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,r);
     gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
     if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE){
       gl.viewport(0,0,shadows,shadows);gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clearColor(1,1,1,1);
       gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(depthProgram);gl.uniformMatrix4fv(depthProj,false,sunFrame);
       gl.enableVertexAttribArray(depthAttr);
       for(const o of objects){
         if(o.alpha||o.cutoff>0)continue;
         gl.uniformMatrix4fv(depthModel,false,o.m);gl.bindBuffer(gl.ARRAY_BUFFER,o.pos.b);
         gl.vertexAttribPointer(depthAttr,o.pos.width,o.pos.type,o.pos.normalized,o.pos.stride,o.pos.o);
         if(o.ix){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,o.ix.b);gl.drawElements(gl.TRIANGLES,o.ix.count,o.ix.type,o.ix.o);}else gl.drawArrays(gl.TRIANGLES,0,o.pos.count);
       }
       gl.disableVertexAttribArray(depthAttr);shadowMap=tex;
     }else gl.deleteTexture(tex);
     gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(f);gl.deleteRenderbuffer(r);gl.bindRenderbuffer(gl.RENDERBUFFER,null);
     gl.activeTexture(gl.TEXTURE0);gl.viewport(...saved);gl.clearColor(0,0,0,0);gl.enable(gl.BLEND);
   }
   function install(bytes,changed){
     const [j,bin]=unpack(bytes), uploaded=new Map(), rendered=[], textures=[];
     function texture(t){
       if(!Number.isInteger(t))return null;if(textures[t])return textures[t];
       const im=j.images[j.textures[t]?.source];if(!im||!Number.isInteger(im.bufferView))return null;
       const data=j.bufferViews[im.bufferView], tex=gl.createTexture(), entry={ok:false,tex};
       textures[t]=entry;
       const blob=new Blob([bin.subarray(data.byteOffset||0,(data.byteOffset||0)+data.byteLength)],{type:im.mimeType||'image/jpeg'});
       const img=new Image(), url=URL.createObjectURL(blob);
       img.onerror=()=>URL.revokeObjectURL(url);
       img.onload=()=>{
         try{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
           gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
           gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
           gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
           entry.ok=true;changed();
         }finally{URL.revokeObjectURL(url);}
       };img.src=url;
       return entry;
     }
     function fetchAttribute(index,target){
       const a=j.accessors[index],v=j.bufferViews[a?.bufferView],width=dim[a?.type],n=map[a?.componentType];
       if(!v||!width||!n||a.sparse||v.extensions||v.buffer!==0)return null;
       const at=v.byteOffset||0,len=v.byteLength,o=a.byteOffset||0,stride=v.byteStride||0;
       if(at<0||o<0||at+len>bin.length||(Math.max(0,a.count-1)*(stride||width*n)+o+width*n)>len)return null;
       const key=target+':'+a.bufferView;let b=uploaded.get(key);
       if(!b){b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,bin.subarray(at,at+len),gl.STATIC_DRAW);uploaded.set(key,b);}
       return {b,o,width,count:a.count,stride,type:a.componentType,normalized:a.normalized===true};
     }
     function visit(i,parent,depth=0){
       if(depth>32||!j.nodes[i])return;
       const node=j.nodes[i], m=mul(parent,matrix(node)), nm=normalMat(m);
       for(const face of j.meshes[node.mesh]?.primitives||[]){
         if(face.mode!==undefined&&face.mode!==4)continue;
         const ts=face.attributes, pos=fetchAttribute(ts.POSITION,gl.ARRAY_BUFFER), norm=fetchAttribute(ts.NORMAL,gl.ARRAY_BUFFER);
         const ix=fetchAttribute(face.indices,gl.ELEMENT_ARRAY_BUFFER);
         if(!pos||!norm||face.indices!==undefined&&!ix||ix?.type===5125&&!ext)continue;
         const mat=j.materials[face.material]||{}, core=mat.pbrMetallicRoughness||{}, name=(node.name+' '+mat.name).toLowerCase();
         const base=[...(core.baseColorFactor||[1,1,1,1])], emission=(mat.emissiveFactor||[0,0,0]).map(x=>x*Math.min(2.,mat.extensions?.KHR_materials_emissive_strength?.emissiveStrength||1));
         const glass=Boolean(mat.extensions?.KHR_materials_transmission?.transmissionFactor)||/glass|glazing|остекл|стекл/.test(name);
         if(glass&&base[3]>=.999)base[3]=.23;
         const alpha=glass||mat.alphaMode==='BLEND', cutoff=mat.alphaMode==='MASK'?mat.alphaCutoff??.5:0;
         const kind=/concrete|mortar|shell|бето/.test(name)?1:/leaf|tree|grass|plant|foliage|лист|трав/.test(name)?2:0;
         rendered.push({pos,norm,uv:fetchAttribute(ts.TEXCOORD_0,gl.ARRAY_BUFFER),vc:fetchAttribute(ts.COLOR_0,gl.ARRAY_BUFFER),ix,base,emission,glass,alpha,cutoff,kind,rough:core.roughnessFactor??.80,metal:core.metallicFactor??0,m,nm,tex:texture(core.baseColorTexture?.index)});
       }
       for(const k of node.children||[])visit(k,m,depth+1);
     }
     const scene=j.scenes[j.scene??0];if(!scene||!j.nodes||!j.meshes||!j.accessors||!j.bufferViews)throw Error('Blender GLB scene');
     for(const i of scene.nodes||[])visit(i,identity);
     if(!rendered.length)throw Error('No supported Blender geometry');
     // Display content authored by the team; placed on the exported wall plane.
     // The 5mm forward offset only addresses coplanar depth fighting.
     function vertices(raw,width){
       const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(raw),gl.STATIC_DRAW);
       return {b,o:0,stride:0,width,type:gl.FLOAT,count:raw.length/width,normalized:false};
     }
     function installScreen(){
       const picture=new Image();picture.decoding='async';
       picture.onload=()=>{
         const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
         gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,picture);
         gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
         gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
         const t=[1.771,.862,-1.993],z=[3.898,.862,-1.993],q=[3.898,2.342,-1.993],w=[1.771,2.342,-1.993];
         const face={pos:vertices([...t,...z,...q,...t,...q,...w],3),
           norm:vertices(Array.from({length:6},()=>[0,0,1]).flat(),3),
           uv:vertices([0,1,1,1,1,0,0,1,1,0,0,0],2),kind:3,
           glass:false,alpha:false,cutoff:0,rough:1,metal:0,base:[1,1,1,1],emission:[0,0,0],
           m:identity,nm:[1,0,0,0,1,0,0,0,1],tex:{ok:true,tex}};
         stored.unshift(face);changed();
       };
       picture.src='assets/pavilion-screen.jpg';
     }
     stored=rendered.sort((a,b)=>Number(a.alpha)-Number(b.alpha));if(!window.EightPortrait?.active||location.search.includes('render3d'))bakeShadow(stored);installScreen();changed();
   }
   function load(url,changed){
     if(!loading){
       const get=async(compressed)=>{
         const r=await fetch(url+(compressed?'.gz':''),{priority:'low'});
         if(!r.ok)throw Error('Blender geometry unavailable');
         if(compressed&&r.body)return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
         return r.arrayBuffer();
       };
       loading=(typeof DecompressionStream==='function'?get(true).catch(()=>get(false)):get(false))
         .then(b=>install(b,changed)).catch(()=>null);
     }
     return loading;
   }
   function draw(cam){
     if(!stored)return false;
     gl.useProgram(p);gl.enable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.uniformMatrix4fv(U.view,false,cam.mat);gl.uniform3fv(U.eye,cam.eye);gl.uniform1i(U.art,0);gl.uniform1i(U.dmap,1);gl.uniform1f(U.hasShad,shadowMap?1:0);gl.uniform1f(U.wide,window.EightPortrait?.active?0:1);gl.uniformMatrix4fv(U.lightFrame,false,sunFrame);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,shadowMap||blank);gl.activeTexture(gl.TEXTURE0);
     function attr(loc,a,def){if(!a){gl.disableVertexAttribArray(loc);gl.vertexAttrib4f(loc,...def);return;}
       gl.bindBuffer(gl.ARRAY_BUFFER,a.b);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,a.width,a.type,a.normalized,a.stride,a.o);}
     for(const o of stored){
       gl.depthMask(!o.alpha);gl.uniformMatrix4fv(U.model,false,o.m);gl.uniformMatrix3fv(U.nm,false,o.nm);
       gl.uniform4fv(U.base,o.base);gl.uniform3fv(U.emit,o.emission);gl.uniform1f(U.glass,o.glass?1:0);gl.uniform1f(U.rough,o.rough);gl.uniform1f(U.metal,o.metal);gl.uniform1f(U.alphaCut,o.cutoff);gl.uniform1f(U.section,o.kind);
       gl.uniform1f(U.useArt,o.tex?.ok?1:0);gl.bindTexture(gl.TEXTURE_2D,o.tex?.ok?o.tex.tex:blank);
       attr(A.p,o.pos,[0,0,0,1]);attr(A.n,o.norm,[0,1,0,0]);attr(A.uv,o.uv,[0,0,0,1]);attr(A.vc,o.vc,[1,1,1,1]);
       if(o.ix){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,o.ix.b);gl.drawElements(gl.TRIANGLES,o.ix.count,o.ix.type,o.ix.o);}else gl.drawArrays(gl.TRIANGLES,0,o.pos.count);
     }
     Object.values(A).forEach(i=>gl.disableVertexAttribArray(i));gl.depthMask(true);
     return true;
   }
   return {draw,load,get ready(){return Boolean(stored)},get triangles(){return stored?.reduce((a,o)=>a+(o.ix?.count??o.pos.count)/3,0)||0}};
 }
 window.V8Square={build};
})();
