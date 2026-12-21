/* Pavilion reconstructed on the measured base after missing Archicad Morph records. */
(function(){
'use strict';
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,n)=>a.map(v=>v*n);
const dt=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>mul(a,1/(Math.hypot(...a)||1)),lim=(x,a,b)=>Math.max(a,Math.min(x,b));
function ss(a,b,v){const t=lim((v-a)/(b-a),0,1);return t*t*(3-2*t);}
const mix=(a,b,p)=>a+(b-a)*p,lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
function path(p,mobile){
 const k=lim((p-.846)/.154,0,1), turn=ss(.07,1,k);
 const a=[-21.2,28.5,37],b=mobile?[4.4,6.9,27.5]:[6.15,5.45,17.2];
 const eye=lerp(a,b,turn);eye[1]=Math.exp(mix(Math.log(a[1]),Math.log(b[1]),ss(0,1,k)));
 const goal=lerp([-.9,.2,-.4],[.22,1.53,2.50],ss(.03,1,k));
 const f=norm(sub(goal,eye)),r=norm(cr(f,[0,1,0])),v=cr(r,f);
 return {eye,F:f,R:r,V:v,fov:mobile?.52:.43,progress:k};
}
// Keyframes from the actual Blender cameras after coordinates have been converted to glTF axes.
// The native scroll sampler traverses them in both directions. No video decoder drives arrival.
const cameraKeys={"desktop":[[2.75,4.55,15.9,2.569843,4.361682,14.934557,0.534219],[2.708036,4.501025,15.831583,2.529442,4.314989,14.865408,0.534219],[2.589489,4.366222,15.642428,2.415513,4.186541,14.67421,0.534219],[2.405372,4.163774,15.356681,2.238982,3.993793,14.385383,0.534219],[2.166702,3.911862,14.998487,2.010784,3.7542,14.02338,0.534219],[1.884492,3.628669,14.59199,1.741848,3.485211,13.612667,0.534219],[1.569758,3.332377,14.161334,1.443095,3.204271,13.177695,0.534219],[1.233516,3.041168,13.730668,1.125422,2.928816,12.742896,0.534219],[0.886779,2.773225,13.324132,0.799707,2.676276,12.332659,0.534226],[0.540547,2.542618,12.961094,0.476573,2.460078,11.966561,0.535828],[0.205769,2.349949,12.645266,0.165854,2.28054,11.648477,0.539748],[-0.106616,2.193066,12.377154,-0.122784,2.135301,11.378955,0.545276],[-0.38567,2.069814,12.157268,-0.379679,2.022001,11.158429,0.551685],[-0.620455,1.978041,11.986112,-0.595166,1.938282,10.987223,0.558186],[-0.800031,1.915591,11.864196,-0.759566,1.881786,10.865587,0.563918],[-0.91346,1.880313,11.792027,-0.863187,1.850155,10.793747,0.567959],[-0.95,1.87,11.77,-0.896512,1.840989,10.771853,0.569364]],"mobile":[[2.56,4.8,14.5,2.342237,4.576689,13.549889,1.768622],[2.510602,4.754134,14.436769,2.295312,4.532794,13.485634,1.768622],[2.373125,4.626956,14.261556,2.164884,4.41119,13.307574,1.768622],[2.163641,4.434095,13.996079,1.966496,4.227009,13.037827,1.768622],[1.898224,4.19118,13.66206,1.715707,3.995382,12.69855,1.768622],[1.592947,3.913842,13.281218,1.428065,3.731441,12.311916,1.768622],[1.263883,3.61771,12.875269,1.119096,3.450313,11.900069,1.768622],[0.927105,3.318412,12.465937,0.804292,3.167117,11.485107,1.768622],[0.598687,3.031578,12.074939,0.499112,2.896966,11.089056,1.768634],[0.292296,2.770063,11.720036,0.216532,2.652191,10.729901,1.771371],[0.01372,2.537627,11.406017,-0.038526,2.436009,10.412567,1.778022],[-0.232868,2.33617,11.13502,-0.2628,2.24977,10.13921,1.787306],[-0.443293,2.167593,10.909179,-0.453031,2.094825,9.911878,1.797925],[-0.61338,2.033797,10.730633,-0.605957,1.972522,9.732539,1.808544],[-0.738956,1.936681,10.601519,-0.718304,1.884211,9.603109,1.817781],[-0.815845,1.878147,10.52397,-0.786786,1.831246,9.525493,1.824222],[-0.84,1.86,10.5,-0.808221,1.814894,9.501523,1.826448]]};
function authoredPath(p,mobile){
 const k=lim(p,0,1), auth=mobile?cameraKeys.mobile:cameraKeys.desktop, shoulder=.47;
 let eye,forward,fov;
 if(k<shoulder){
   const t=ss(0,shoulder,k),first=auth[0],end=first.slice(0,3),start=[-9.2,15.2,24.3],a=[-7,9.5,20.2],b=[1.0,5.9,17.2];
   eye=start.map((x,i)=>(1-t)**3*x+3*(1-t)**2*t*a[i]+3*(1-t)*t*t*b[i]+t**3*end[i]);
   const approach=norm(sub([.12,1.3,.15],eye));
   forward=norm(lerp(approach,norm(sub(first.slice(3,6),end)),ss(.17,.95,t)));
   fov=mix(mobile?.65:.40,first[6]*.5,t);
 }else{
   const i=(k-shoulder)/(1-shoulder)*(auth.length-1),a=auth[Math.floor(i)],b=auth[Math.ceil(i)],x=lerp(a,b,i-Math.floor(i));
   eye=x.slice(0,3);forward=norm(sub(x.slice(3,6),eye));fov=x[6]*.5;
 }
 const r=norm(cr(forward,[0,1,0])),v=cr(r,forward);
 return {eye,F:forward,R:r,V:v,fov};
}
const layout={
 bench:{pos:[-2.23,.414,6.82],yaw:1.415,scale:1.23},
 urn:{pos:[.34,.338,7.00],yaw:-.34,scale:.32}
};
function build(prog,gl) {
 const Q=[];
 const push=(p,n,m)=>Q.push(...p,...n,m);
 function tri(a,b,c,m,na,nb,nc){const n=norm(cr(sub(b,a),sub(c,a)));push(a,na||n,m);push(b,nb||n,m);push(c,nc||n,m);}
 function quad(a,b,c,d,m,n){tri(a,b,c,m,n,n,n);tri(a,c,d,m,n,n,n);}
 function box(x0,y0,z0,x1,y1,z1,m) {
  const a=[x0,y0,z0],b=[x1,y0,z0],c=[x1,y1,z0],d=[x0,y1,z0],e=[x0,y0,z1],f=[x1,y0,z1],g=[x1,y1,z1],h=[x0,y1,z1];
  quad(e,f,g,h,m,[0,0,1]);quad(b,a,d,c,m,[0,0,-1]);quad(a,e,h,d,m,[-1,0,0]);quad(f,b,c,g,m,[1,0,0]);quad(d,h,g,c,m,[0,1,0]);
 }
 function rim(cx,cz,rx,rz,r0,w,y,m){
   for(let j=0;j<90;j++){const a=j*Math.PI/45,b=(j+1)*Math.PI/45,pt=(s,t)=>[cx+Math.cos(s)*rx*t,y,cz+Math.sin(s)*rz*t];quad(pt(a,r0),pt(a,r0+w),pt(b,r0+w),pt(b,r0),m,[0,1,0]);}
 }
 const roof=x=>.16+3.16*ss(-4.94,-.25,x)-.085*ss(2.2,4.94,x);
 const slope=x=>(roof(x+.017)-roof(x-.017))/.034;
 const width=x=>2.17+.025*ss(-4.94,-1,x);
 const rp=(x,z,off=0)=>[x,roof(x)+off,z*width(x)-.54];
 const S=88;
 for(let j=0;j<S;j++){
   const x=-5+(10.11*j/S),xx=-5+10.11*(j+1)/S;
   const xn=norm([-slope(x),1,0]),nn=norm([-slope(xx),1,0]);
   const rows=[[-1,-.84,1],[-.84,.77,4],[.77,1,1]];
   for(const [za,zb,v] of rows){
      const o=v===4?.031:0;
      const a=rp(x,za,o),b=rp(x,zb,o),c=rp(xx,zb,o),d=rp(xx,za,o);
      tri(a,b,c,v,xn,xn,nn);tri(a,c,d,v,xn,nn,nn);
   }
   for(const z of [-1,1]){
     const a=rp(x,z),b=rp(xx,z),c=rp(xx,z,-.247),d=rp(x,z,-.247);
     quad(a,b,c,d,1,[0,0,z]);
   }
   quad(rp(x,-.98,-.25),rp(x,.98,-.25),rp(xx,.98,-.25),rp(xx,-.98,-.25),1,[0,-1,0]);
   // Solid rising return wall, traced from the current design profile.
   const wallFront=x=>1-ss(-1.48,.93,x), wallBack=x=>1-ss(.2,2.1,x);
   const v1=wallFront(x),v2=wallFront(xx);
   if(v1>.01||v2>.01){
      const a=rp(x,.97,-.21),b=rp(xx,.97,-.21),c=[b[0],mix(b[1]-.02,.13,v2),b[2]],d=[a[0],mix(a[1]-.02,.13,v1),a[2]];
      quad(a,b,c,d,1,[0,0,1]);
   }
   const wb1=wallBack(x),wb2=wallBack(xx);
   if(wb1>.01||wb2>.01){
      const a=rp(x,-.97,-.21),b=rp(xx,-.97,-.21),c=[b[0],mix(b[1]-.02,.13,wb2),b[2]],d=[a[0],mix(a[1]-.02,.13,wb1),a[2]];
      quad(a,b,c,d,1,[0,0,-1]);
   }
 }
 quad(rp(5.11,-1),rp(5.11,1),rp(5.11,1,-.247),rp(5.11,-1,-.247),1,[1,0,0]);
 box(-4.61,.025,-2.91,5.12,.154,1.96,2);
 box(-4.53,.145,-2.7,-.90,1.96,1.60,5);
 box(-.71,.15,-2.52,5.00,2.84,-2.37,5);
 box(.75,.16,-1.23,1.96,.98,-.38,1);box(2.93,.16,-1.8,4.24,.81,-.97,1);box(1.0,.980,-1.19,1.74,1.020,-.5,2);
 box(2.92,.81,-1.70,3.54,1.15,-1.57,2);box(3.43,1.15,-1.70,3.73,1.25,-1.60,1);
 box(4.98,.14,-2.51,5.07,2.72,-.38,1);
 box(1.69,.815,-2.30,4.00,2.38,-2.245,6); quad([1.727,.860,-2.239],[3.967,.860,-2.239],[3.967,2.418,-2.239],[1.727,2.418,-2.239],10,[0,0,1]);
 const mz=1.65;
 const l=-1.34,r=5.02, y0=.17,top=x=>roof(x)-.263;
 // Glass and slender frames; no claims about glazing specs.
 for(let i=0;i<60;i++){
   const a=mix(l,r,i/60),b=mix(l,r,(i+1)/60);
   quad([a,y0,mz],[b,y0,mz],[b,top(b),mz],[a,top(a),mz],3,[0,0,1]);
 }
 for(let i=0;i<=7;i++){const x=mix(l,r,i/7);box(x-.022,y0,mz+.005,x+.022,top(x),mz+.055,6);}
 box(l,.174,mz-.06,r,.218,mz+.056,6); box(-.36,1.024,mz+.063,-.331,1.265,mz+.111,6);box(.708,1.024,mz+.063,.737,1.265,mz+.111,6);
 for(let i=0;i<4;i++){const z=mix(-.39,mz,i/3);box(5.022,y0,z-.023,5.072,2.954,z+.025,6);}
 quad([5.031,y0,-.39],[5.031,y0,mz],[5.031,2.91,mz],[5.031,2.91,-.39],3,[1,0,0]);
 // Selected ground contours from the slot and the adjacent curved public strip. No surrounding building stand-ins.
 quad([-280,-.026,-280],[280,-.026,-280],[280,-.026,280],[-280,-.026,280],0,[0,1,0]);
 rim(-16.5,-8.6,14.2,11.0,.90,.029,.041,2);
 rim(-16.5,-8.6,14.2,11.0,.929,.058,.050,2);
 rim(-16.5,-8.6,14.2,11.0,.0,.895,.009,7);
 // Low clipped roof and rim vegetation, subordinate to the shell.
 let seed=594271;
 const rand=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};
 for(let i=0;i<1500;i++){
   const x=mix(-4.15,4.91,rand()),u=mix(-.78,.74,rand());
   if(rand()<(x<-1.85?.25:.0))continue;
   const p=rp(x,u,.033),j=rand()*6.28318,b=mix(.017,.046,rand()),d=mix(.035,.145,rand()),vx=Math.cos(j),vz=Math.sin(j),n=[0,1,0];
   tri([p[0]-vz*b,p[1],p[2]+vx*b],[p[0]+vz*b,p[1],p[2]-vx*b],[p[0]+vx*.078,p[1]+d,p[2]+vz*.078],8+(i%3)*.25,n,n,n);
 }
 for(let i=0;i<1150;i++){
   let x=mix(7.0,20.0,rand()),z=mix(-13.5,3.8,rand());
   if((x-13.2)**2/55+(z+7.0)**2/61>1.0)continue;
   const th=rand()*6.28,dx=Math.sin(th),dz=Math.cos(th),b=mix(.028,.12,rand()),d=mix(.11,.47,rand());
   tri([x-dz*b,0,z+dx*b],[x+dz*b,0,z-dx*b],[x+dx*.17,d,z+dz*.17],8.25,[0,1,0],[0,1,0],[0,1,0]);
 }
 // Rows of existing-style planting provide scale; no invented pavilion facades in the background.
 function crown(cx,cy,cz,rx,ry,rz,mat,spin){
 const k=13,lines=8;
 const sp=(i,j)=>{const a=i/(k)*6.283185307+spin,b=j/lines*3.1415926536;
   const radial=1.+.075*Math.sin(a*3.5+b*9.12)+.053*Math.cos(a*7+b*14.);
   const n=[Math.cos(a)*Math.sin(b),Math.cos(b),Math.sin(a)*Math.sin(b)];
   return [[cx+n[0]*rx*radial,cy+n[1]*ry*radial,cz+n[2]*rz*radial],norm([n[0]/rx,n[1]/ry,n[2]/rz])];
 };
 for(let i=0;i<k;i++)for(let j=0;j<lines;j++){
  const [a,an]=sp(i,j),[b,bn]=sp(i+1,j),[c,cn]=sp(i+1,j+1),[d,dn]=sp(i,j+1);
  tri(a,b,c,mat,an,bn,cn);tri(a,c,d,mat,an,cn,dn);
 }
 }
 const groves=[[-20.2,-28.8,9.3],[-15.6,-29.3,6.8],[-8.3,-31,6.75],[-4.7,-31.8,8.3],[3.3,-33.5,7.2],[11.3,-28.3,7.1],[12.9,-29.1,7.8],[17.7,-24.4,7.55],[27.2,-31.7,8.2],[-31.8,-29.5,7.6],[-42,-33,7.2],[35,-26.4,9.5]];
 for(const [x,z,height] of groves){
   if(((x+16.5)/15.4)**2+((z+8.6)/12.1)**2<1.10)continue;
   const r=.125;
   box(x-r,0,z-r,x+r,height*.68,z+r,9.3);
   for(let j=0;j<9;j++){const a=j/9*6.28,off=(j<8?.86:0);const v=height*.19;crown(x+Math.cos(a)*off*v,height*(.64+.23*rand()),z+Math.sin(a)*off*v,v*(.66+.3*rand()),v*(.65+.54*rand()),v*(.70+.3*rand()),9+(j%3)*.10,a);}
 }
 // Dark slices in the outer concrete return are relief, not painted stripes.
 for(let i=1;i<13;i++){
   const yy=.23+i*.097,x=mix(-3.01,-1.62,ss(.1,1.45,yy));
   for(let j=0;j<17;j++){
    const t=j/17,t2=(j+1)/17,span=1.25,za=(u)=>1.806+.016*Math.cos(u*6.28);
    const ya=yy+.07*ss(.37,.80,t),yb=yy+.07*ss(.37,.80,t2);
    quad([x-span*t,ya,za(t)],[x-span*t2,yb,za(t2)],[x-span*t2,yb+.008,za(t2)],[x-span*t,ya+.008,za(t)],1.52,[0,0,1]);
   }
 }
 const mesh=new Float32Array(Q),buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.STATIC_DRAW);
 const vs='attribute vec3 p,n;attribute float m;uniform mat4 v;varying vec3 P,N;varying float M;void main(){P=p;N=n;M=m;gl_Position=v*vec4(p,1.);}';
 const der=gl.getExtension('OES_standard_derivatives');
 const fs=(der?'#extension GL_OES_standard_derivatives : enable\n':'')+`
 precision highp float; uniform vec3 eye;uniform float alpha,screenReady;uniform sampler2D screenArt;varying vec3 P,N;varying float M;
 float hn(vec2 v){vec3 a=fract(vec3(v.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float no(vec2 x){vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(hn(i),hn(i+vec2(1.,0.)),f.x),mix(hn(i+vec2(0.,1.)),hn(i+1.),f.x),f.y);}
 float band(float y){${der?'return .5+(.5*cos(y))*exp(-.15*pow(fwidth(y),2.));':'return .5+.5*cos(y);'}}
 float sdBox(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
 void main(){
  if(M>9.9){vec2 uv=vec2((P.x-1.727)/2.240,(2.418-P.y)/1.558);vec3 pix=mix(vec3(.045,.048,.045),texture2D(screenArt,uv).rgb*.82,screenReady);gl_FragColor=vec4(pix,alpha);return;}
  vec3 n=normalize(N), d=normalize(eye-P), light=normalize(vec3(-.44,.76,.56));
  vec3 env=vec3(.595,.629,.636), c=vec3(.31,.28,.234);
  float dif=.47+.57*max(0.,dot(n,light))+.09*max(0.,dot(n,normalize(vec3(.33,.51,-.63))));
  vec2 st=P.xz;
  float large=no(st*.42), small=no(st*7.7), grain=no(st*76.);
  if(M<.5){
    vec2 l=mat2(.947,.321,-.321,.947)*st;
    vec2 s=l/vec2(.73,.41);s.x+=floor(s.y)*.5;
    float seam=(1.-smoothstep(.007,.032,abs(fract(s.x)-.5)))+(1.-smoothstep(.007,.034,abs(fract(s.y)-.5)));
    float beds=(1.-smoothstep(.84,1.07,length((st-vec2(13.2,-7.0))/vec2(7.4,8.0))));
    float lawn=1.-smoothstep(.95,1.07,length((st-vec2(-7.5,-13.8))/vec2(8.9,3.3)));
    float pavers=1.-clamp(seam,0.,1.)*.22 + (hn(floor(s+.5))-.5)*.11;
    c=vec3(.332,.301,.250)*pavers*(.86+.25*large+.07*grain);
    c=mix(c,vec3(.094,.128,.057)*(.54+.43*large+.19*small),max(beds,lawn));
    float pathShadow=sdBox(st-vec2(.15,-.15),vec2(5.47,2.65));
    float canopySoft=1.-smoothstep(-.30,1.58,pathShadow);
    vec2 bp0=(st-vec2(-3.27,6.89))/vec2(.32,.44),bp1=(st-vec2(-1.22,6.75))/vec2(.34,.44);
    vec2 body=(st-vec2(-2.29,6.63))/vec2(1.47,.66),base=(st-vec2(.37,6.97))/vec2(.34,.32),softCast=(st-vec2(.56,6.69))/vec2(.49,.53);
    float bench=.59*(exp(-dot(bp0,bp0)*1.8)+exp(-dot(bp1,bp1)*1.82))+.23*exp(-dot(body,body)*1.08);
    float urn=.55*exp(-dot(base,base)*1.53)+.22*exp(-dot(softCast,softCast)*1.22);
    c*=max(.18,1.-.54*canopySoft-bench-urn);
  }else if(M<1.53){
    float angle=1.-abs(n.y);vec2 face=mix(P.xy,P.zy,abs(n.x));float track=band(P.y*141.0+P.x*.22+no(face*1.1)*.39);float rough=no(face*13.)*.10+no(face*85.)*.21;
    c=vec3(.56,.506,.426)*(.88+rough-.15*angle*track);
    if(M>1.50)c*=.72;
  }else if(M<2.5){c=vec3(.41,.37,.31)*(.86+.20*small+.10*grain);
  }else if(M<3.5){
    float g=pow(1.-clamp(dot(n,d),0.,1.),2.);
    float glassCloud=.28+.38*no(vec2(d.x*3.1,d.y*3.1)+vec2(st.x*.065,0.));
    float banding=.015*cos(P.x*2.7);
    c=mix(vec3(.036,.054,.056)+glassCloud*vec3(.13,.16,.17),vec3(.28,.37,.40)*(.81+.28*glassCloud),.36+g*.63);
    c+=vec3(.12,.08,.048)*(.16+.064*cos(P.x*1.7))*smoothstep(.4,2.4,P.y);
    c+=banding*.2;
    dif=1.;
  }else if(M<4.5){
    float a=no(st*2.7), b=no(st*12.7), g=no(st*96.);
    c=vec3(.14,.183,.072)*(.64+.46*a+.26*b+.15*g);
  }else if(M<5.5){c=vec3(.165,.147,.122)*(.92+.17*large);
  }else if(M<6.5){c=vec3(.092,.091,.081);
  }else if(M<7.5){
    float r=band((st.x*.7+st.y*.26)*44.+no(st*4.)*2.4);
    c=vec3(.075,.119,.133)*(.80+r*.22)+vec3(.026,.039,.043)*pow(1.-max(0.,d.y),2.3);
  }else{
    c=mix(vec3(.077,.110,.041),vec3(.22,.235,.093),clamp((M-8.)*1.61+hn(st*.14)*.23,0.,1.));
  }
  if(M>=8.95&&M<9.29){float fleck=no(P.xz*4.6+P.yy*.67)+no(P.xy*31.)*.28;c=vec3(.09,.135,.043)*(.61+fleck+max(0.,dot(n,light))*.39);}
  if(M>=9.29){c=vec3(.176,.138,.101)*(.82+.16*no(P.xy*7.));}
  float dist=length(eye-P);float mist=1.-exp(-dist*.009);
  vec3 rgb=mix(pow(max(c*dif,vec3(.0003)),vec3(.54)),env,mist*.9);
  float glassAlpha=(M>2.5&&M<3.5)?mix(.69,.95,pow(1.-clamp(dot(n,d),0.,1.),1.8)):1.;gl_FragColor=vec4(rgb,alpha*glassAlpha);
 }
 `;
 const pr=prog(gl,vs,fs), attrs=Object.fromEntries(['p','n','m'].map(k=>[k,gl.getAttribLocation(pr,k)]));
 const u=Object.fromEntries(['v','eye','alpha','screenReady','screenArt'].map(k=>[k,gl.getUniformLocation(pr,k)]));
 const skyVert='attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}';
 const skyFrag=`precision highp float;varying vec2 v;uniform vec3 cf,cr,cu;uniform vec2 lens;uniform float opacity;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float noi(vec2 x){vec2 a=floor(x),b=fract(x);b=b*b*(3.-2.*b);return mix(mix(h(a),h(a+vec2(1.,0.)),b.x),mix(h(a+vec2(0.,1.)),h(a+1.),b.x),b.y);}
  void main(){vec3 r=normalize(cf+cr*v.x/lens.x+cu*v.y/lens.y);float y=smoothstep(-.1,.64,r.y);vec2 p=r.xz/(max(.027,r.y+.07))*1.6;float d=.51*noi(p)+.25*noi(p*2.2)+.18*noi(p*4.4);vec3 c=mix(vec3(.71,.71,.64),vec3(.25,.42,.56),y);
  float light=pow(max(0.,dot(r,normalize(vec3(-.63,.40,.66)))),19.);c=mix(c,vec3(.91,.85,.73),smoothstep(.40,.81,d)*smoothstep(-.07,.21,r.y)*.34+light*.28);gl_FragColor=vec4(c,opacity);}`;
 const spr=prog(gl,skyVert,skyFrag),sb=gl.createBuffer(),sa=gl.getAttribLocation(spr,'p');
 gl.bindBuffer(gl.ARRAY_BUFFER,sb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
 const su=Object.fromEntries(['cf','cr','cu','lens','opacity'].map(k=>[k,gl.getUniformLocation(spr,k)]));
 const tv=gl.createTexture();let loaded=false,screenPending=false; gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,tv);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.activeTexture(gl.TEXTURE0);function loadScreen(done){if(screenPending)return;screenPending=true;const im=new Image();im.onload=()=>{gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,tv);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);loaded=true;gl.activeTexture(gl.TEXTURE0);if(done)done();};im.src="assets/pavilion-screen.jpg";}
 function drawSky(cam,alpha){
   if(alpha<.005)return;
   gl.useProgram(spr);gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.uniform3fv(su.cf,cam.F);
   gl.uniform3fv(su.cr,cam.R);gl.uniform3fv(su.cu,cam.V);gl.uniform2f(su.lens,cam.sx,cam.sy);gl.uniform1f(su.opacity,alpha);
   gl.bindBuffer(gl.ARRAY_BUFFER,sb);gl.enableVertexAttribArray(sa); gl.vertexAttribPointer(sa,2,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.disableVertexAttribArray(sa);
 }
 function draw(cam,alpha){
   if(alpha<.005)return;
   drawSky(cam,alpha);
   gl.useProgram(pr);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);
   gl.uniformMatrix4fv(u.v,false,cam.mat);gl.uniform3fv(u.eye,cam.eye);gl.uniform1f(u.alpha,alpha);gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,tv);gl.uniform1i(u.screenArt,4);gl.uniform1f(u.screenReady,loaded?1:0);gl.activeTexture(gl.TEXTURE0);
   gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.enableVertexAttribArray(attrs.p);gl.vertexAttribPointer(attrs.p,3,gl.FLOAT,false,28,0);
   gl.enableVertexAttribArray(attrs.n);gl.vertexAttribPointer(attrs.n,3,gl.FLOAT,false,28,12);
   gl.enableVertexAttribArray(attrs.m);gl.vertexAttribPointer(attrs.m,1,gl.FLOAT,false,28,24);
   gl.drawArrays(gl.TRIANGLES,0,mesh.length/7); for(const n of Object.values(attrs))gl.disableVertexAttribArray(n);
 }
 return {draw,drawSky,loadScreen,triangles:mesh.length/21};
}
self.SiteWorld={build,path,authoredPath,layout};
}());
