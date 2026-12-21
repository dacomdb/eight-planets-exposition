'use strict';
(function(){
  const control=document.querySelector('[data-return]');
  const slot='eight-planets:site-return';
  const recent=s=>s&&Date.now()-s.when<24*3600*1000;
  let stored=()=>{try{return JSON.parse(sessionStorage.getItem(slot));}catch(e){return null;}};
  const isProject=p=>p.endsWith('/index.html')||p.endsWith('/');
  if(control){
    control.addEventListener('click',e=>{
      if(e.button!==0||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
      const s=stored();let ref=null;
      try{ref=new URL(document.referrer);}catch(e){}
      if(ref?.origin===location.origin&&isProject(ref.pathname)&&s?.entry===ref.pathname&&recent(s)){
        e.preventDefault();history.back();
      }
    });
    control.dataset.ready='true';
    return;
  }
  for(const a of document.querySelectorAll('a[href^="documentation.html"]'))a.addEventListener('click',e=>{
    if(e.button!==0||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
    const foot=document.querySelector('footer');
    const link={entry:location.pathname,url:location.pathname+location.search+location.hash,px:scrollY,w:innerWidth,h:innerHeight,below:foot?.getBoundingClientRect().top??null,when:Date.now()};
    try{
      sessionStorage.setItem(slot,JSON.stringify(link));
      history.scrollRestoration='manual';
      history.replaceState({...history.state,eightSiteReturn:link},'');
    }catch(e){}
  });
  const restore=()=>{
    const s=history.state?.eightSiteReturn||stored();
    if(!recent(s)||s.entry!==location.pathname)return;
    let active=true;
    const fallback=location.hash==='#about'&&/^https?:/.test(document.referrer)&&new URL(document.referrer).origin===location.origin&&new URL(document.referrer).pathname.endsWith('/documentation.html');
    const target=fallback&&typeof s.url==='string'&&s.url.startsWith(location.pathname)?s.url:undefined;
    const stopper=new AbortController();
    const clean=()=>{
      if(!active)return;active=false;stopper.abort();
      try{
        const state={...history.state};delete state.eightSiteReturn;
        history.replaceState(state,'',target);history.scrollRestoration='auto';sessionStorage.removeItem(slot);
      }catch(e){}
    };
    const position=()=>{
      if(!active)return;
      let y=s.px;
      if((s.w!==innerWidth||s.h!==innerHeight)&&s.below!==null){
        const foot=document.querySelector('footer');
        if(foot)y=scrollY+foot.getBoundingClientRect().top-s.below;
      }
      window.scrollTo({top:y,left:0,behavior:'instant'});
    };
    for(const ev of ['wheel','touchstart','pointerdown','keydown'])window.addEventListener(ev,clean,{once:true,passive:true,signal:stopper.signal});
    requestAnimationFrame(()=>requestAnimationFrame(position));
    document.fonts.ready.then(()=>requestAnimationFrame(()=>{position();setTimeout(clean,50)}));
    setTimeout(()=>{position();clean();},430);
  };
  window.addEventListener('pageshow',e=>{
    const nav=performance.getEntriesByType('navigation')[0];
    let fallback=false;try{const ref=new URL(document.referrer);fallback=location.hash==='#about'&&ref.origin===location.origin&&ref.pathname.endsWith('/documentation.html');}catch(e){}
    if(e.persisted||nav?.type==='back_forward'||fallback)restore();
  });
})();