(() => {
 'use strict';
 const layer=document.querySelector('#space-plate'),stage=document.querySelector('#stage');
 if(!layer||!stage)return;
 const pref=matchMedia('(prefers-reduced-motion: reduce)'),mobile=matchMedia('(max-width:729px)');
 let active=null,warm=null,wanted='';
 let details=false, assets=null, anchors=null,lastLoopTime=null,changedLoopAt=-Infinity;
 const force4k=new URLSearchParams(location.search).has('force4k');
 const profile=()=>!force4k&&(mobile.matches||navigator.connection?.saveData||window.eightVideo1080)?'1080p':'2160p';
 const motionDir='assets/motion/';
 function retire(r){
   if(!r)return;
   r.abort.abort();r.video.pause();window.Motion60?.end(r.video);r.video.removeAttribute('src');r.video.load();
   r.video.remove();
 }
 function fit(r){
   const f=r.video;
   f.style.objectFit=r.name==='objects'?'contain':'cover';
   f.style.background=r.name==='objects'?'#050608':'#101317';
 }
 function prepare(name){
   const video=document.createElement('video');video.muted=video.defaultMuted=true;video.playsInline=true;video.preload='metadata';
   video.loop=name==='objects';video.disablePictureInPicture=true;video.setAttribute('disableRemotePlayback','');video.tabIndex=-1;
   const abort=new AbortController(), {signal}=abort;
   const q=window.Motion60?.profile()||profile();
   const options=window.Motion60?.order(name==='objects'&&mobile.matches)||[q,'1080p','720p','2160p'];
   const possible=options.filter(x=>!assets||!Array.isArray(assets[name])||assets[name].includes(x));
   const r={name,video,quality:q,ready:false,abort,showing:false};
   let i=0;
   const load=()=>{if(signal.aborted)return;if(i<possible.length){r.quality=possible[i++];video.src=motionDir+name+'-'+r.quality+'.mp4';}
   else r.failed=true;};
   video.addEventListener('loadedmetadata',()=>{r.ready=true;if(wanted===r.name&&!details&&!r.swapAtLoop)show(r);},{signal});
   video.addEventListener('error',()=>{r.ready=false;r.showing=false;load();},{signal});
   // The timeline should never jump to the beginning of a different view.
   // Only the authored, cyclic object drift loops. Traveling shots hold their final frame.
   video.addEventListener('ended',()=>{if(active===r){layer.dataset.state='held';}},{signal});
   fit(r);load();
   return r;
 }
 function show(r){
   if(r.showing||r===active||!r.ready||r.failed||r.abort.signal.aborted)return;
   r.showing=true;
   const old=active;const v=r.video;
   v.style.visibility='hidden';v.style.opacity=old?'0':'1';
   layer.append(v);
   const reveal=()=>{
     if(r.abort.signal.aborted||r.name!==wanted||details||r===active)return;
     active=r;warm=null;lastLoopTime=null;if(r.swapAtLoop)changedLoopAt=performance.now();window.Motion60?.begin(v,'space:'+r.name);
     layer.dataset.view=r.name;layer.dataset.state='live';
     layer.dataset.quality=r.quality;
     v.style.visibility='';layer.style.opacity='1';
     if(old){old.video.pause();requestAnimationFrame(()=>{if(!r.abort.signal.aborted)v.style.opacity='1';});setTimeout(()=>retire(old),260);}
   };
   v.play().then(()=>{if(!v.requestVideoFrameCallback)reveal()}).catch(e=>{if(e.name!=='AbortError'&&r===warm){r.failed=true;}});
   if(v.requestVideoFrameCallback)v.requestVideoFrameCallback(reveal);
   setTimeout(()=>{if(v.readyState>=2&&!v.paused)reveal()},500);
 }
 function clear(){
   const old=active;
   if(!old)return;
   active=null;old.video.pause();
   layer.style.opacity='0';layer.dataset.state='off';
   setTimeout(()=>{if(active!==old)retire(old);},260);
 }
 function desired(p){
   if(p>=.106&&p<.49)return 'objects';
   return '';
 }
 function update(p,selected){
   if(pref.matches){clear();retire(warm);warm=null;return false;}
   const name=desired(p);
   details=Boolean(selected);
   if(details){
     if(active)active.video.pause();
     layer.style.opacity='0';layer.dataset.state='focus';
     return false;
   }
   if(!name){
     wanted='';
     // Start just before the existing object cue without making anything visible early.
     if(p>.048&&p<.106&&warm?.name!=='objects'){retire(warm);warm=prepare('objects');}
     else if(p>=.49&&warm){retire(warm);warm=null;}
     clear();return false;
   }
   if(name!==wanted||!active){
     wanted=name;
     if(active&&active.name!==name){active.video.pause();layer.dataset.state='holding';}
     if(active?.name===name){
       if(!active.video.ended&&active.video.paused){layer.dataset.state='live';active.video.play().catch(()=>{});}else if(active.video.ended)layer.dataset.state='held';
     }else{
       if(warm?.name!==name){retire(warm);warm=prepare(name);}
       if(warm?.ready){warm.swapAtLoop=false;show(warm);}
     }
   }
   if(active){
     if(name==='objects'&&active.name==='objects'){
       const t=active.video.currentTime;
       if(lastLoopTime!==null&&t<lastLoopTime-.75&&warm?.swapAtLoop&&warm.ready&&!warm.showing){
         active.video.pause();show(warm);
       }
       lastLoopTime=t;
     }

     layer.style.opacity='1';
     if(active.name===name&&active.video.paused&&!active.video.ended){
       active.video.play().catch(()=>{});
     }
     return active.name;
   }
   return false;
 }
 window.addEventListener('motion:quality',event=>{
   if(active?.name==='objects'&&wanted==='objects'&&!details&&performance.now()-changedLoopAt>5600){
     const picks=window.Motion60?.order(mobile.matches)||[];
     const best=picks.find(q=>assets?.objects?.includes(q));
     if(best&&best!==active.quality){
       retire(warm);warm=prepare('objects');warm.swapAtLoop=true;
       return;
     }
   }
   if(warm&&!warm.showing&&warm.name!==wanted){const n=warm.name;retire(warm);warm=prepare(n);}
 });
 document.addEventListener('visibilitychange',()=>{
   if(document.hidden&&active)active.video.pause();
   else if(active&&!active.video.ended&&!details)active.video.play().catch(()=>{});
 });
 window.addEventListener('pagehide',()=>{
   retire(active);retire(warm);active=null;warm=null;wanted='';
 });
 fetch(motionDir+'manifest.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(m=>{if(m?.clips)assets=m.clips;if(m?.objectAnchors)anchors=m.objectAnchors;}).catch(()=>{});
 function place(id,w,h){
   if(active?.name!=='objects'||layer.dataset.state==='focus')return null;
   const v=active.video,W=v.videoWidth,H=v.videoHeight;if(!W||!H)return null;
   const fallback={urn:[.396,.412,.18,.324],bench:[.594,.617,.254,.212]};
   const key=active.quality.startsWith('portrait')?'portrait':'landscape';
   const records=anchors?.[key];
   let p=null;
   if(records?.length){
     let a=records[0],b=null;
     const t=v.currentTime;
     for(let i=1;i<records.length;i++){if(records[i].t<=t)a=records[i];else{b=records[i];break;}}
     const start=a[id],end=b?.[id];
     if(start?.length===4&&end?.length===4){const d=Math.min(1,Math.max(0,(t-a.t)/(b.t-a.t)));p=start.map((x,n)=>x+(end[n]-x)*d);}
     else if(start?.length===4)p=start;
   }
   if(!p&&key==='landscape')p=fallback[id];
   if(!p)return null;
   const s=Math.min(w/W,h/H), rw=W*s,rh=H*s;
   return [(w-rw)/2+p[0]*rw,(h-rh)/2+p[1]*rh,Math.max(44,p[2]*rw),Math.max(44,p[3]*rh)];
 }
 window.spaceMotion={update,place,read:()=>({name:active?.name,target:wanted,state:layer.dataset.state,width:active?.video.videoWidth,height:active?.video.videoHeight,time:active?.video.currentTime,duration:active?.video.duration,dropped:active?.video.getVideoPlaybackQuality()?.droppedVideoFrames,cadence:active?window.Motion60?.sample(active.video):null,failed:warm?.failed})};
})();