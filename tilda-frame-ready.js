(()=>{"use strict";if(self===parent)return;const origin="https://bogdansauce.tilda.ws";
window.addEventListener("message",e=>{const q=e.data;if(e.source!==parent||e.origin!==origin||q?.type!=="eight-planets:probe"||![1,2].includes(q.version)||(q.version===2&&!Number.isSafeInteger(q.tick))||!document.querySelector("#route")||!window.Motion60)return;
if(q.version===1){try{parent.postMessage({type:"eight-planets:ready",version:1},origin)}catch(_){}return;}
let sent=false;const answer=()=>{if(sent)return;sent=true;try{parent.postMessage({type:"eight-planets:ready",version:2,tick:q.tick,w:innerWidth,h:innerHeight},origin)}catch(_){}};
requestAnimationFrame(()=>requestAnimationFrame(answer));setTimeout(answer,150);
})})();
