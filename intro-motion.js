(() => {
  'use strict';
  const root=document.documentElement, gate=document.querySelector('#intro-gate'), video=gate?.querySelector('video');
  if(!root.classList.contains('motion-intro')||!video)return;
  window.motionIntroRunning=true;
  // This opening belongs to the first top-of-page view in the tab only.
  try{sessionStorage.setItem('eight-motion-intro','seen')}catch(e){}
  const content=[document.querySelector('main'), document.querySelector('.footer')].filter(Boolean);
  for(const node of content)node.inert=true;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'), narrow=matchMedia('(max-width:729px)');
  const priorities=window.Motion60?.order()||(narrow.matches?['1080p','720p','2160p']:['2160p','1080p','720p']);
  const aborter=new AbortController(), {signal}=aborter;
  let done=false, frame=false, ready=false, timer, hard, attempt=0, source=0;
  let start=0, primeSent=false;
  const base='assets/motion/';
  const finish=(reason) => {
    if(done)return;
    done=true;aborter.abort();clearTimeout(timer);clearTimeout(hard);
    if(!primeSent){primeSent=true;window.dispatchEvent(new Event('motion:intro-prime'));}window.Motion60?.end(video);
    if(frame&&reason==='ended'){
      gate.dataset.state='leaving';
      setTimeout(remove,460);
    }else{
      gate.dataset.state='leaving';
      setTimeout(remove,430);
    }
    function remove(){
      video.pause();video.removeAttribute('src');video.load();
      gate.hidden=true;root.classList.remove('motion-intro');gate.dataset.result=reason;
      for(const node of content)node.inert=false;
      try{if(reason==='ended'||reason==='input')sessionStorage.setItem('eight-motion-intro','seen')}catch(e){}
    }
  };
  if(reduced.matches||scrollY>3){finish('preference');return}
  const tick=(ts)=>{
    if(done)return;
    if(!start)start=ts;
    if(frame&&ready&&video.currentTime>0.1&&gate.dataset.state!=='playing'){
      gate.dataset.state='playing';window.Motion60?.begin(video,'intro');
    }
    if(!primeSent&&frame&&Number.isFinite(video.duration)&&video.currentTime>video.duration-.47){primeSent=true;window.dispatchEvent(new Event('motion:intro-prime'));}
    if(!frame&&ts-start>1750){finish('timeout');return}
    requestAnimationFrame(tick);
  };
  const failed=()=>{
    if(done)return;
    if(source+1<priorities.length&&!frame){source++;attempt++;play();}
    else finish('media-unavailable')
  };
  function play(){
    let token=attempt;
    video.src=base+'intro-'+priorities[source]+'.mp4';
    if(video.requestVideoFrameCallback)video.requestVideoFrameCallback(()=>{
      if(!done&&token===attempt)frame=true;
    });
    video.play().then(()=>{if(!video.requestVideoFrameCallback) frame=true;}).catch(e=>{
      if(e.name!=='AbortError'&&token===attempt)failed()
    });
  }
  video.addEventListener('ended',()=>finish('ended'),{once:true,signal});
  video.addEventListener('error',failed,{signal});
  window.addEventListener('motion:stage-ready',()=>{ready=true},{once:true,signal});
  timer=setTimeout(()=>{ready=true},240);
  hard=setTimeout(()=>finish('timeout'),10500);
  for(const name of ['wheel','touchstart','pointerdown','keydown','hashchange'])window.addEventListener(name,e=>{if(!e.isTrusted)return;if(name==='wheel'&&e.cancelable)e.preventDefault();finish('input')},{capture:true,passive:false,signal});
  window.addEventListener('scroll',()=>{if(scrollY>3)finish('input')},{passive:true,signal});
  reduced.addEventListener('change',()=>{if(reduced.matches)finish('preference')},{signal});
  window.addEventListener('pagehide',()=>finish('hidden'),{once:true,signal});
  play();requestAnimationFrame(tick);
})();
