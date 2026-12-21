(() => {
 'use strict';
 const mobile=matchMedia('(max-width:729px)'), params=new URLSearchParams(location.search), force=params.has('force4k');
 const benchMobile1080=params.has('qa')&&params.has('mobile1080');
 const choices=['720p','1080p','2160p'];
 const dataSaver=Boolean(navigator.connection?.saveData);
 const mobileLow=(navigator.deviceMemory||8)<=4||(navigator.hardwareConcurrency||8)<6;
 let adaptive=mobile.matches?0:(dataSaver?1:2);
 let runs=0, signal='starting', cap={};
 const stats=new WeakMap(), summary=[];
 const profile=()=>force&&!mobile.matches?'2160p':benchMobile1080&&mobile.matches?'1080p':choices[Math.max(0,Math.min(mobile.matches?1:2,adaptive))];
 function order(portrait=false){
   const q=profile();
   const options=q==='2160p'?['2160p','1080p','720p']:q==='1080p'?['1080p','720p','2160p']:['720p','1080p','2160p'];
   return portrait?options.filter(x=>x!=='2160p').map(x=>'portrait-'+x).concat(options):options;
 }
 function deviceProbe(){
   const fn=navigator.mediaCapabilities?.decodingInfo?.bind(navigator.mediaCapabilities);
   if(!fn)return;
   for(const [q,width,height,bitrate,codec] of [
      ['2160p',3840,2160,30000000,'avc1.640034'], ['1080p',1920,1080,11000000,'avc1.64002a'], ['720p',1280,720,5500000,'avc1.640020']]){
     fn({type:'file',video:{contentType:'video/mp4; codecs="'+codec+'"',width,height,bitrate,framerate:60}})
      .then(x=>{
        cap[q]={supported:x.supported,smooth:x.smooth,powerEfficient:x.powerEfficient};
        if(!force&&(!x.supported||!x.smooth)&&choices[adaptive]===q&&adaptive>0){
          adaptive--;signal='decoder-capability';
        }
      }).catch(()=>{});
   }
 }
 deviceProbe();
 function statsFor(v){
   let s=stats.get(v);
   if(!s){s={from:null,last:null,bad:0,good:0,looping:false,samples:0,log:[],stopped:false};
     stats.set(v,s);}
   return s;
 }
 function begin(v,label=''){
   const s=statsFor(v);s.stopped=false;
   if(s.looping||!v.requestVideoFrameCallback)return;
   s.looping=true;
   s.label=label;
   const tick=(ts,m)=>{
     if(s.stopped){s.looping=false;return;}
     const q=v.getVideoPlaybackQuality?.();
     const current={at:ts,t:m.mediaTime,presented:m.presentedFrames,total:q?.totalVideoFrames||0,dropped:q?.droppedVideoFrames||0};
     s.last=current;
     if(!s.from||current.t<s.from.t||ts-s.from.at>1300||v.seeking||v.paused||document.hidden){
       s.from=current;
     }else {
       const d=current.t-s.from.t, dt=(ts-s.from.at)/1000;
       if(d>=.47&&dt>=.45){
         const presented=current.presented-s.from.presented;
         const requested=Math.max(1,Math.round(d*60));
         const fps=Math.round(presented/dt*10)/10;
         const dropped=Math.max(0,current.dropped-s.from.dropped);
         const atEnd=Number.isFinite(v.duration)&&v.duration-current.t<.12;
         const ratio=presented/requested;
         if(s.from.t>.22&&!atEnd){
          s.samples++;
          if(s.log.length===18)s.log.shift();
          const item={label,fps,presented,requested,dropped,dpr:devicePixelRatio,w:v.videoWidth,h:v.videoHeight};
          s.log.push(item);
          if(summary.length===64)summary.shift();
          summary.push(item);
          if(!force&&!benchMobile1080&&Math.max(v.videoWidth,v.videoHeight)>=1000&&!dataSaver){
            const qIdx=Math.max(v.videoWidth,v.videoHeight)>=3800?2:Math.min(v.videoWidth,v.videoHeight)>=1000?1:0;
            if((dropped>=5&&ratio<.87)||fps<45&&ratio<.82){s.bad++;s.good=0;}
            else if(fps>=56&&dropped<=1&&ratio>.95){s.good++;s.bad=0;}
            else {s.bad=0;s.good=Math.max(0,s.good-1);}
            if(s.bad>=2&&adaptive>=qIdx&&qIdx>0){
              adaptive=qIdx-1;signal='measured-drop';runs=0;s.bad=0;
              window.dispatchEvent(new CustomEvent('motion:quality',{detail:{quality:profile(),reason:signal}}));
            }else if(s.good>=3&&qIdx===adaptive&&!mobileLow&&++runs>=2){
              const allowed=mobile.matches?1:2, next=choices[qIdx+1];
              if(qIdx<allowed&&cap[next]?.supported&&cap[next]?.smooth){
                adaptive++;signal='recovered';window.dispatchEvent(new CustomEvent('motion:quality',{detail:{quality:profile(),reason:signal}}));
              }
              runs=0;s.good=0;
            }
          }
         }
         s.from=current;
       }
     }
     if(!v.ended&&v.getAttribute('src')&&!s.stopped)v.requestVideoFrameCallback(tick);
     else s.looping=false;
   };
   v.requestVideoFrameCallback(tick);
 }
 function end(v){
   const s=stats.get(v);if(s){s.stopped=true;s.from=null;}
 }
 function sample(v){return stats.get(v)?.log?.at(-1)||null;}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)for(const v of document.querySelectorAll('video')){const s=stats.get(v);if(s)s.from=null;}},{passive:true});
 mobile.addEventListener('change',()=>{adaptive=mobile.matches?0:2;runs=0});
 window.Motion60={order,profile,begin,end,sample,report:()=>({level:profile(),signal,cap,summary:summary.slice()})};
})();
