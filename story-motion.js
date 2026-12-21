(() => {
  'use strict';
  const film=document.querySelector('.film-story');if(!film)return;
  const stage=film.querySelector('.story-stage'), layer=film.querySelector('.story-media');
  const beats=[...film.querySelectorAll('.story-beat')], reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const mobile=matchMedia('(max-width:729px)'), desktopStory=matchMedia('(min-width:730px)'), force4k=new URLSearchParams(location.search).has('force4k');
  const choice=()=>window.Motion60?.profile()||(mobile.matches?'1080p':'2160p');
  function measure(v){
    return window.Motion60?.sample(v)||null;
  }
  const clipDir='assets/motion/';
  const portraitScene=()=>Boolean(window.EightPortrait?.active);
  const masters=new Map(beats.flatMap(b=>b.hasAttribute('data-v8-master')?[[b.dataset.scene,'v8']]:b.hasAttribute('data-v7-master')?[[b.dataset.scene,'v7']]:[]));
  const ultraScenes=new Set(beats.filter(x=>x.hasAttribute('data-native-2160p')).map(x=>x.dataset.scene));
  const touchPrimary=matchMedia('(pointer:coarse)');
  const nativeUltra=name=>desktopStory.matches&&!touchPrimary.matches&&ultraScenes.has(name)&&choice()==='2160p';
  const arrivalPoster=document.getElementById('arrival-reserve')?.dataset;
  const authoredPoster=(name,phone)=>name==='arrival'&&arrivalPoster?(phone||window.EightLanding?.portrait?arrivalPoster.phoneSrc:arrivalPoster.src):masters.has(name)?clipDir+masters.get(name)+'/'+name+'-'+(phone?'mobile':mobile.matches?'720p':masters.get(name)==='v8'&&!nativeUltra(name)?'1080p':'2160p')+'.jpg':
    phone?clipDir+(name==='arrival'?'arrival-first-mobile-v6.jpg':'poster-'+name+'-mobile-v6.jpg'):
    name==='arrival'?'assets/arrival-first-2160p.jpg':clipDir+'poster-'+name+'.jpg';
  const portraitPoster=name=>authoredPoster(name,true);
  const samePortrait=(record)=>record?.portrait===portraitScene();
  const endCap=film.querySelector('.story-shade'), reader=film.querySelector('.story-reader');
  let active=null, warm=null, cursor=0, target=-1, raf=0, lastTop=Infinity, lastDirection=1;
  let nextTimer=0, failed='', part=0, handoffEpoch=0;
  function setHandoff(name=''){
    if((stage.dataset.handoff||'')===name)return;
    handoffEpoch++;
    if(name){
      stage.dataset.handoff=name;
      stage.style.setProperty('--shot-handoff','url("'+authoredPoster(name,portraitScene())+'")');
    }else{
      delete stage.dataset.handoff;stage.style.removeProperty('--shot-handoff');
    }
  }
  // These are the three local 120+120 cuts in the shipped build. If the
  // manifest is slow/unavailable, never probe a nonexistent unsplit movie.
  const shippedCues={arrival:[0,2],strata:[0,2],printing:[0,2]};
  const shippedSplit=Object.fromEntries(Object.keys(shippedCues).map(x=>[x,{'2160p':true,'1080p':true,'720p':true}]));
  let metadata=null,cueTimes=shippedCues,split=shippedSplit,manifestReady=false,noMotion=false,fonts=false;
  const storedVideo=()=>{const v=document.createElement('video');v.muted=v.defaultMuted=true;v.playsInline=true;if(window.EightPortrait?.active){v.setAttribute('muted','');v.setAttribute('playsinline','');v.setAttribute('webkit-playsinline','');}v.autoplay=false;v.disablePictureInPicture=true;v.tabIndex=-1;v.setAttribute('aria-hidden','true');v.setAttribute('disableRemotePlayback','');return v;};
  const getName=(i,s='')=>beats[i]?.dataset.scene+s;
  const clip=(i,quality,n)=>clipDir+getName(i,'-'+quality)+(n===null?'':'-s'+n)+'.mp4';
  const sourceBeats=beats.map(b=>{
    const title=b.querySelector('h2,h3');
    const text=b.querySelector('p')?.textContent.trim()||'';
    const sentences=text.match(/[^.!?]+[.!?]+(?:["»])?|[^.!?]+$/gu)?.map(x=>x.trim()).filter(Boolean)||[text];
    return {title:title?.textContent.trim()||'',sentences,text};
  });
  const readerTitle=reader.querySelector('strong'), readerText=reader.querySelector('p');
  let displayedCopy='';
  function sceneParts(i){
    const src=sourceBeats[i];
    const raw=cueTimes[getName(i)]||[0];
    const numbers=raw.map(Number).filter(x=>Number.isFinite(x)&&x>=0).slice(0,src?.sentences.length||1);
    return numbers.length&&numbers[0]===0&&numbers.every((t,k)=>k===0||t>numbers[k-1])?numbers:[0];
  }
  function sceneCaption(i,n){
    const src=sourceBeats[i];if(!src)return;
    const cues=sceneParts(i);
    const copy=cues.length>1?src.sentences[n]:src.text;
    const tag=i+'-'+n+'-'+copy;
    if(displayedCopy===tag)return;
    displayedCopy=tag;
    readerTitle.textContent=src.title;readerTitle.hidden=!src.title;
    readerText.textContent=copy;reader.dataset.scene=getName(i);reader.dataset.beat=String(n);
  }
  function segment(state,n,complete,fromHold=false){
    const v=state.video, cues=sceneParts(state.index);
    const inPoint=state.continuous||state.portrait||state.nativePart!==null?0:(cues[n]??0);
    const outPoint=state.continuous||state.portrait||state.nativePart!==null?Infinity:(cues[n+1]??Infinity);
    state.segment=n;
    state.slot=(state.slot||0)+1;
    const current=state.slot;
    const stillCurrent=()=>!state.stop&&match(state,target,part)&&state.slot===current;
    let committed=false;
    const publish=()=>{
      if(!stillCurrent()||committed)return;
      if(complete&&!canShow(state)){
        if(!state.decoded){state.warmed=false;v.pause();v.remove();}
        return;
      }
      committed=true;
      if(complete){if(state.continuous||state.portrait||state.rail)state.segment=part;complete();}
      else sceneCaption(state.index,state.segment);
      film.dataset.playback='playing';
    };
    const stopAt=(_,t)=>{
      if(!stillCurrent())return;
      state.presentedTime=t.mediaTime;
      if((!v.seeking)&&t.mediaTime+.057>=inPoint)publish();
      if(v.ended)return;
      if(t.mediaTime+.055>=outPoint){
        v.pause();measure(v);film.dataset.playback='settled';return;
      }
      v.requestVideoFrameCallback(stopAt);
    };
    if(Number.isFinite(v.duration)&&inPoint>=v.duration-.03){fallback(state.index,'invalid-cue');return;}
    v.pause();
    const currentTime=v.currentTime;
    const jump=state.rail&&state.nativePart===1&&!state.decoded?currentTime>.001:
      !(fromHold&&currentTime>=inPoint-.02&&currentTime<outPoint-.035)&&Math.abs(currentTime-inPoint)>.055;
    if(jump)v.currentTime=inPoint;
    if(v.requestVideoFrameCallback)v.requestVideoFrameCallback(stopAt);
    else {
      const onTime=()=>{
        if(!stillCurrent())return;
        if(!v.seeking)publish();
        if(v.currentTime+.055>=outPoint){v.pause();film.dataset.playback='settled'}
      };
      v.ontimeupdate=onTime;
      if(jump)v.addEventListener('seeked',onTime,{once:true,signal:state.controller.signal});
      else onTime();
    }
    v.play().then(()=>window.Motion60?.begin(v,'story:'+getName(state.index)+':'+n)).catch(error=>{
      if(error.name==='AbortError'||!stillCurrent())return;
      fallback(state.index,'autoplay-denied');v.remove();preloadNext();
    });
    setTimeout(()=>{
      if(stillCurrent()&&!committed&&!v.seeking&&v.readyState>=2&&Math.abs(v.currentTime-inPoint)<.35)publish()
    },550);
  }
  function discard(record){
    if(!record)return;
    record.stop=true;record.controller.abort();record.video.pause();window.Motion60?.end(record.video);record.video.removeAttribute('src');record.video.load();record.video.remove();
  }
  function qualitySources(i){
    const possible=window.Motion60?.order()||[choice(),'1080p','720p','2160p'];
    if(masters.get(getName(i))==='v8')return [...new Set(possible)].filter(q=>q==='1080p'||q==='720p'||q==='2160p'&&nativeUltra(getName(i)));
    if(!metadata||!Array.isArray(metadata[getName(i)]))return [...new Set(possible)];
    return possible.filter(q=>metadata[getName(i)].includes(q));
  }
  const match=(record,i,n)=>record?.index===i&&samePortrait(record)&&(record.portrait||record.rail||record.nativePart===null||record.nativePart===n);
  const canShow=(record)=>{
    if(!match(record,target,part))return false;
    // The next authored frame is only valid after the preceding one has actually
    // played to its end. Never turn a scroll threshold into a camera seek.
    if(record.rail&&record.nativePart===1)
      return part===1&&active?.rail&&active.nativePart===0&&active.video.ended;
    return true;
  };
  function continueArrival(){
    if(!active?.rail||active.nativePart!==0||target!==0)return;
    if(!warm?.rail||warm.nativePart!==1){
      discard(warm);warm=prepare(0,1);
    }
    if(warm?.ready&&canShow(warm))show(warm);
  }
  function prepare(i,n=0){
    if(!manifestReady||i<0||i>=beats.length)return null;
    const controller=new AbortController(),{signal}=controller;
    const v=storedVideo();
    v.className='motion-clip'; v.dataset.scene=getName(i); v.preload='metadata';
    const continuous=masters.has(getName(i)),portrait=portraitScene(),segmentable=!continuous&&!portrait&&(split[getName(i)]||null);
    const rail=!portrait&&i===0&&desktopStory.matches&&Boolean(segmentable);
    const state={video:v,index:i,portrait,rail,continuous,nativePart:segmentable?n:null,ready:false,decoded:false,quality:choice(),stop:false,warmed:false,controller};
    let sources=portrait?['portrait-native']:qualitySources(i).filter(q=>!segmentable||segmentable[q]), index=0;
    const use=(allowReuse)=>{
      if(state.stop)return;
      if(index===sources.length){
        state.failed=true;
        // A failed preload must not replace the first half that's visible.
        if(target===i&&!(state.rail&&state.nativePart===1&&active?.rail))fallback(i,'media-unavailable');
        return;
      }
      state.quality=sources[index++];
      v.src=state.continuous?clipDir+masters.get(getName(i))+'/'+getName(i)+'-'+(state.portrait?'mobile':state.quality)+'.mp4':
        state.portrait?clipDir+getName(i)+'-mobile-v6.mp4':clip(i,state.quality,state.nativePart);
      if(!allowReuse)v.load();
    };
    v.addEventListener('error',()=>{
      if(state.stop)return;
      state.ready=false;state.decoded=false;state.warmed=false;use(false);
    },{signal});
    v.addEventListener('loadedmetadata',()=>{
      if(state.stop)return;
      state.ready=true;
      if(canShow(state))show(state);
    },{signal});
    v.addEventListener('ended',()=>{
      if(active===state){
        measure(v);film.dataset.playback='settled';sceneCaption(i,state.segment||0);
        if(state.rail&&state.nativePart===0&&part===1)continueArrival();
      }
    },{signal});
    use(true);return state;
  }
  function fallback(i,why){
    failed=why;
    const still=beats[i].dataset.scene==='strata'?'.jpg':'.webp';
    let src=authoredPoster(getName(i),portraitScene());
    const reserve='assets/film-'+getName(i)+still;
    const picture=new Image();picture.decoding='async';
    picture.onload=()=>{
      if(target!==i||failed!==why)return;
      picture.decode().catch(()=>{}).then(()=>{
        if(target!==i||failed!==why)return;
        if(active){discard(active);active=null;}
        delete stage.dataset.liveArrival;
        layer.style.backgroundImage='url("'+src+'")';
        film.dataset.playback=why;film.dataset.scene=getName(i);stage.dataset.playing='true';sceneCaption(i,part);
      });
    };
    picture.onerror=()=>{if(src!==reserve){src=reserve;picture.src=src;}};
    picture.src=src;
  }
  const footer=document.querySelector('.footer');
  let geometry=null, lastVeil='', lastRetire='';
  function measurePage(){
    if(geometry)return geometry;
    const y=scrollY, f=film.getBoundingClientRect();
    const h=stage.clientHeight||innerHeight;
    geometry={h,top:y+f.top,bottom:y+f.bottom,foot:footer.getBoundingClientRect().top+y,beats:beats.map(b=>{
      const a=b.getBoundingClientRect();return {top:a.top+y,height:a.height};
    })};
    return geometry;
  }
  function invalidate(){geometry=null;schedule();}
  function setEnd(y,h){
    const val=Math.min(1,Math.max(0,(h*.88-y)/(h*.49))),retire=(val*val*(3-2*val)).toFixed(3);
    if(retire!==lastRetire){lastRetire=retire;endCap.style.setProperty('--retire',retire);}
  }
  function show(state){
    if(state.failed||!state.ready||active===state||state.stop||!canShow(state)||state.warmed)return;
    state.warmed=true;
    const v=state.video;
    const previous=active;
    const outgoingPoster=window.EightPortrait?.active&&!previous?layer.style.backgroundImage:'';
    const outgoingHandoff=!previous&&stage.dataset.handoff;
    const outgoingLive=stage.dataset.liveArrival==='true';
    const handoffAtReveal=handoffEpoch;
    const adjacent=Boolean(state.rail&&state.nativePart===1&&previous?.rail&&previous.nativePart===0);
    v.style.visibility='hidden';v.style.opacity=!adjacent&&(previous||outgoingPoster||outgoingHandoff||outgoingLive)?'0':'1';
    layer.append(v);
    function commit(){
      if(!canShow(state)||state.stop||state.decoded){
        // A user can reverse while a following segment is decoding. Keep the
        // old registered frame; let this warmed file reveal when asked again.
        if(!state.stop&&!state.decoded){state.warmed=false;v.pause();v.remove();}
        return;
      }
      state.decoded=true;v.style.visibility='';window.Motion60?.begin(v,'story:'+getName(state.index)+':'+(state.segment||0));
      active=state;warm=null;
      if(previous&&previous!==state){
        previous.video.pause();measure(previous.video);
        // Keep only the decoded outgoing frame for the short edit, never a second playing decoder.
        if(adjacent){discard(previous);setHandoff();}
        else{
          requestAnimationFrame(()=>{if(!state.stop)v.style.opacity='1';});
          setTimeout(()=>discard(previous),260);
        }
      }
      if(outgoingLive){
        requestAnimationFrame(()=>{if(!state.stop)v.style.opacity='1';});
        setTimeout(()=>{if(active===state)delete stage.dataset.liveArrival;},235);
      }else if(outgoingPoster){
        // Keep the registered image under the first decoded video frame during the fade.
        requestAnimationFrame(()=>{if(!state.stop)v.style.opacity='1';});
        setTimeout(()=>{if(active===state&&layer.style.backgroundImage===outgoingPoster)layer.style.backgroundImage='';},250);
      }else if(outgoingHandoff){
        requestAnimationFrame(()=>{if(!state.stop)v.style.opacity='1';});
        setTimeout(()=>{if(handoffEpoch===handoffAtReveal)setHandoff();},250);
      }else layer.style.backgroundImage='';
      failed='';film.dataset.playback='playing';
      film.dataset.quality=state.quality;stage.dataset.playing='true';
      const shotCue=state.segment||0;
      const identify=()=>{
        // Only identify the film that is actually the visible (even if now held) layer.
        if(active!==state||state.segment!==shotCue)return;
        film.dataset.scene=getName(state.index);sceneCaption(state.index,shotCue);
      };
      if(previous&&previous!==state)setTimeout(identify,90);else identify();
      preloadNext();
    }
    segment(state,part,commit);
  }
  function preloadNext(){
    clearTimeout(nextTimer);
    nextTimer=setTimeout(()=>{
      if(!active||active.index!==target||reduced.matches||!fonts||document.hidden)return;
      let i=target,n=part+lastDirection;
      if(active.rail&&active.nativePart===0){
        continueArrival();return;
      }
      if(n<0||n>=sceneParts(i).length||active.continuous||active.portrait||active.rail||!split[getName(i)]){
        i+=lastDirection;
        if(i<0||i>=beats.length)return;
        n=lastDirection>0||desktopStory.matches&&i===0?0:sceneParts(i).length-1;
      }
      if(!match(warm,i,n)){
        discard(warm);warm=prepare(i,n);
      }
    },420);
  }
  const useLive=()=>Boolean(window.EightLanding?.active)&&!noMotion;
  function showLive(cue){
    target=0;part=cue;clearTimeout(nextTimer);failed='';
    if(active){discard(active);active=null;}
    if(warm?.index===0){discard(warm);warm=null;}
    setHandoff();stage.dataset.liveArrival='true';stage.dataset.playing='true';
    film.dataset.scene='arrival';film.dataset.playback='live-scroll';layer.style.backgroundImage='';
    sceneCaption(0,cue);
    if(!warm&&fonts&&manifestReady)warm=prepare(1,0);
  }
  function request(i,n=0){
    if(i===0&&useLive()){showLive(n);return;}
    const formatChanged=[active,warm].some(q=>q?.index===i&&!samePortrait(q));
    if(i===target&&n===part&&!formatChanged){
      if(match(active,i,n)&&active.video.paused&&!active.video.ended&&film.dataset.playback==='playing'&&stage.dataset.entered==='true')active.video.play().catch(()=>{});
      return;
    }
    const previousPart=part;
    part=n;
    if(i<0){target=-1;clearTimeout(nextTimer);if(warm){discard(warm);warm=null}if(active)active.video.pause();return;}
    target=i;clearTimeout(nextTimer);
    if(active&&!match(active,i,n)){
      if(!active.video.paused)active.heldForTransition=true;
      active.video.pause();
      film.dataset.playback='holding';
    }
    if(match(active,i,n)){
      if(active.continuous||active.portrait||active.rail){
        active.segment=n;sceneCaption(i,n);
        if(active.heldForTransition&&active.video.paused&&!active.video.ended){
          active.video.play().catch(()=>{});film.dataset.playback='playing';
        }
        active.heldForTransition=false;
        if(active.rail&&active.nativePart===0)continueArrival();
        else preloadNext();
        return;
      }
      if(warm&&warm!==active){discard(warm);warm=null;}
      const resume=active.heldForTransition&&active.segment===n;
      active.heldForTransition=false;
      if(active.segment!==n||previousPart!==n||resume)segment(active,n,null,resume);
      else if(film.dataset.playback==='holding')film.dataset.playback='settled';
      return;
    }
    const start=desktopStory.matches&&i===0?0:n;
    if(!match(warm,i,n)||warm?.rail&&warm.nativePart!==0){discard(warm);warm=prepare(i,start);}
    // A speculative load may already have failed before it became the target.
    // Complete the poster fallback when entering rather than wait for a second error.
    if(warm?.failed){fallback(i,'media-unavailable');return;}
    if(warm?.ready){
      if(warm.warmed&&!warm.continuous&&!warm.rail&&!warm.portrait&&warm.segment!==n){
        const record=warm;record.warmed=false;record.video.style.visibility='hidden';
        show(record);
      }else show(warm);
    }
  }
  function resetEntry(prewarm){
    delete stage.dataset.liveArrival;setHandoff();
    prewarm=prewarm&&!useLive();
    clearTimeout(nextTimer);target=-1;part=0;
    if(active){discard(active);active=null;}
    if(warm&&!match(warm,0,0)){discard(warm);warm=null;}
    if(warm&&!prewarm){discard(warm);warm=null;}
    stage.dataset.playing='false';stage.dataset.entered='false';
    delete film.dataset.scene;delete film.dataset.playback;
    displayedCopy='';readerTitle.textContent='';readerTitle.hidden=true;readerText.textContent='';
    delete reader.dataset.scene;delete reader.dataset.beat;layer.style.backgroundImage='';failed='';
    if(prewarm&&fonts&&!warm)warm=prepare(0,0);
  }
  let reverseTimer=0,reverseUntil=0;
  function endReverse(){
    clearTimeout(reverseTimer);reverseTimer=0;reverseUntil=0;
    delete stage.dataset.exit;stage.style.removeProperty('--exit-y');
  }
  function draw(){
    raf=0;
    if(noMotion||reduced.matches)return;
    const y=scrollY,g=measurePage(),h=g.h,top=g.top-y;
    if(Math.abs(top-lastTop)>2)lastDirection=top<lastTop?1:-1;
    lastTop=top;
    const enterAt=portraitScene()?0:h*.02;
    if((portraitScene()||desktopStory.matches)&&!reduced.matches&&active?.index===0&&
       stage.dataset.playing==='true'&&top>enterAt&&top<h*.20&&
       (stage.dataset.entered==='true'||reverseUntil>performance.now())){
      if(!reverseUntil){
        // Keep the installed first-shot decoder still. Do not copy pixels on the
        // main thread, seek, destroy it, or start a second video on reversal.
        active.video.pause();active.heldForTransition=true;reverseUntil=performance.now()+240;
        stage.dataset.exit='back';stage.dataset.entered='false';
        reverseTimer=setTimeout(()=>{endReverse();schedule();},260);
      }
      stage.style.setProperty('--exit-y',(-Math.max(0,top)).toFixed(1)+'px');return;
    }
    if(reverseUntil&&(top<=enterAt||top>=h*.20))endReverse();
    if(top>h*.20){
      if(active||target>=0||(!useLive()&&top<=h*1.65?!match(warm,0,0):!!warm))resetEntry(top<=h*1.65);
      return;
    }
    if(g.bottom-y<0){request(-1);return;}
    // A real shot, running at its encoded frame cadence, follows each reading stop.
    // The wheel only chooses the next shot; it never seeks the decoder.
    if(top>enterAt){
      stage.dataset.entered='false';setHandoff();
      if(active?.video&&!active.video.paused)active.video.pause();
      if(!warm&&fonts&&!active&&!useLive())warm=prepare(0);
      return;
    }
    const threshold=mobile.matches?h*.42:h*.44;
    const foot=g.foot-y;
    let i=0;
    for(let n=1;n<beats.length;n++){
      if(g.beats[n].top-y<threshold)i=n;
      else break;
    }
    // Hold the approved footer composition; only ramp in its existing background above it.
    setEnd(foot,h);
    if(cursor!==i||!beats[i].dataset.selected){delete beats[cursor].dataset.selected;cursor=i;beats[i].dataset.selected='true';}
    const aboveTitle=top>enterAt;
    const entered=String(!aboveTitle);if(stage.dataset.entered!==entered)stage.dataset.entered=entered;
    const veil=Math.max(0,Math.min(1,(foot-h*.34)/(h*.42))).toFixed(3);if(veil!==lastVeil){lastVeil=veil;reader.style.setProperty('--reader-veil',veil);}

    const current=g.beats[i],next=g.beats[i+1];
    const start=i===0?enterAt:threshold;
    const span=Math.max(h*.58,next?next.top-current.top-(i===0?threshold-start:0):current.height);
    const n=sceneParts(i).length;
    if(i===0&&!useLive()&&lastDirection<0&&top>-.18*h&&active&&!match(active,0,0)){
      resetEntry(true);stage.dataset.entered='true';
    }
    const progress=Math.max(0,Math.min(.999,(start-(current.top-y))/span));
    const cue=Math.floor(progress*n);
    // When the sticky flight reaches its last registered frame, keep that frame
    // under the next viewport until the first decoded ground clip can take over.
    if(!(i===0&&useLive())&&(portraitScene()||desktopStory.matches&&i<2)&&!active&&stage.dataset.playing!=='true'){
      setHandoff(getName(i));
      sceneCaption(i,cue);
    }else if(!portraitScene()&&(i>1||!desktopStory.matches))setHandoff();
    request(i,cue);
    if(foot<-h*.08&&active?.video&&!active.video.paused)active.video.pause();
  }
  const schedule=()=>{if(!raf)raf=requestAnimationFrame(draw);};
  function onPreference(){
    noMotion=reduced.matches;
    film.classList.toggle('story-motion',!noMotion);geometry=null;
    if(noMotion){delete stage.dataset.liveArrival;setHandoff();target=-1;discard(warm);discard(active);warm=null;active=null;layer.style.backgroundImage='';}
    else{target=-1;schedule();}
  }
  function primeHandoff(){
    if(!(desktopStory.matches||portraitScene())||noMotion||active||stage.dataset.playing==='true')return;
    const g=measurePage(),y=scrollY,top=g.top-y;
    const phone=portraitScene(),edge=g.h*(phone?.42:.44);
    if(top>(phone?0:g.h*.02)||y>=g.bottom||!phone&&g.beats[2].top-y<edge)return;
    let i=0;
    for(let n=1;n<g.beats.length&&g.beats[n].top-y<edge;n++)i=n;
    stage.dataset.entered='true';
    if(i===0&&useLive())return;
    setHandoff(getName(i));
  }
  window.addEventListener('scroll',()=>{primeHandoff();schedule();},{passive:true});
  let portraitRevision=window.EightPortrait?.revision;
  window.addEventListener('resize',()=>{
    const portrait=window.EightPortrait;
    if(portrait?.active&&portraitRevision===portrait.revision)return;
    portraitRevision=portrait?.revision;invalidate();
  },{passive:true});
  window.addEventListener('motion:live-landing',()=>{
    if(!useLive()&&stage.dataset.liveArrival){delete stage.dataset.liveArrival;target=-1;stage.dataset.playing='false';}
    invalidate();
  });
  window.addEventListener('pageshow',invalidate,{passive:true});
  if('ResizeObserver' in window){const obs=new ResizeObserver(invalidate);obs.observe(film);obs.observe(footer);}
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){active?.video.pause();clearTimeout(nextTimer)}
    else {if(active&&active.index===target&&!active.video.ended&&film.dataset.playback==='playing')active.video.play().catch(()=>{});schedule()}
  });
  document.fonts.ready.then(()=>{fonts=true;invalidate()});
  reduced.addEventListener('change',onPreference);onPreference();
  window.addEventListener('motion:quality',()=>{if(warm&&!warm.warmed){discard(warm);warm=null;preloadNext();}},{passive:true});
  function enableMedia(m){
    if(manifestReady)return;
    manifestReady=true;
    if(m?.clips)metadata=m.clips;
    if(m?.captions)cueTimes={...shippedCues,...m.captions};
    if(m?.segments)split={...shippedSplit,...m.segments};
    request(-1);schedule();
  }
  const mediaDeadline=setTimeout(()=>enableMedia(null),950);
  fetch(clipDir+'manifest.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null)
    .then(m=>{clearTimeout(mediaDeadline);enableMedia(m);})
    .catch(()=>{clearTimeout(mediaDeadline);enableMedia(null);});
  if(new URLSearchParams(location.search).has('qa'))window.motionQA={
    read:()=>({target,part,active:active?.index,warm:warm?.index,scene:film.dataset.scene,playback:film.dataset.playback,time:active?active.video.currentTime+(active.nativePart===null?0:(sceneParts(active.index)[active.nativePart]||0)):null,duration:active?.video.duration,presented:typeof active?.presentedTime==='number'?active.presentedTime+(active.nativePart===null?0:(sceneParts(active.index)[active.nativePart]||0)):null,subplan:active?.nativePart,portrait:active?.portrait,source:active?.video.currentSrc,dropped:active?.video.getVideoPlaybackQuality()?.droppedVideoFrames,frames:active?.video.getVideoPlaybackQuality()?.totalVideoFrames,size:[active?.video.videoWidth,active?.video.videoHeight],failed,caption:readerText.textContent,cue:reader.dataset.beat,captionScene:reader.dataset.scene,cadence:active?window.Motion60?.sample(active.video):null}),
    go:(i,k=0)=>{const h=stage.clientHeight||innerHeight,a=beats[i].getBoundingClientRect(),th=h*(i?(mobile.matches?.42:.44):(portraitScene()?0:.02));const span=Math.max(h*.58,a.height-(i?0:h*.42));scrollTo(0,scrollY+a.top-th+span*((k+.16)/sceneParts(i).length));}
  };
})();