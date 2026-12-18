'use strict';
(()=>{
 const panel=document.body.dataset.view==='dock';
 let live=null,candidate=null,state=null,stamp=0,valid=false,failed='',saving=false;
 function post(frame){if(frame&&state)frame.contentWindow?.postMessage({type:'lane-state',data:state},'*')}
 function swap(){
  if(!candidate||candidate.dataset.ready!=='1'||(saving&&live))return;
  const prior=live;live=candidate;candidate=null;
  live.style.opacity='1';live.style.pointerEvents='auto';prior?.remove();saving=false
 }
 function fault(frame){
  if(frame!==candidate)return;
  failed=frame.dataset.key;
  candidate.remove();candidate=null;
  const ctl=state?.control;
  if(ctl&&state.folder&&state.build===failed)
   fetch('http://127.0.0.1:'+ctl.port+'/'+ctl.token+'/fault/'+failed,
    {method:'POST',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(3500)}).catch(()=>{failed=''})
 }
 window.addEventListener('message',e=>{
  const msg=e.data?.type;
  if(live&&e.source===live.contentWindow&&msg==='lane-saving'){saving=!!e.data.busy;if(!saving)swap();return}
  if(!candidate||e.source!==candidate.contentWindow)return;
  if(msg==='lane-request')post(candidate);
  if(msg==='lane-fault')fault(candidate);
  if(msg==='lane-ready'){
   candidate.dataset.ready='1';swap()
  }
 });
 function refresh(){
  let s=window.LANE_STATE;
  const fresh=s&&Date.now()-s.heartbeat<16500;
  if(!fresh){
   valid=false;stamp=0;
   s={status:'off',w:0,l:0,lp:null,s:0,net:0,frame:s?.frame||0,build:live?.dataset.key,folder:live?.dataset.folder}
  }else if(!valid){
   if(!stamp){stamp=s.heartbeat;return}
   if(stamp===s.heartbeat)return;
   valid=true
  }
  state=s;
  const key=s.build||'base',folder=s.folder||'';
  if(folder&&(!/^\d+\.\d+\.\d+$/.test(key)||folder!=='versions/'+key+'/'))return;
  if(candidate&&candidate.dataset.key!==key){candidate.remove();candidate=null}
  if(live?.dataset.key===key){post(live);return}
  if(failed===key||saving)return;
  if(!candidate){
   const next=document.createElement('iframe');candidate=next;
   next.dataset.key=key;next.dataset.folder=folder;
   next.title=panel?'Lane Brawl 設定':'Lane Brawl';
   next.src=folder+(panel?'panel.html':'scene.html')+'?version='+encodeURIComponent(key);
   next.addEventListener('load',()=>post(next));
   document.body.appendChild(next);
   const timeout=()=>{
    if(candidate!==next)return;
    if(document.hidden||saving){setTimeout(timeout,5000);return}
    fault(next)
   };
   setTimeout(timeout,15000)
  }else post(candidate)
 }
 function poll(){
  const tag=document.createElement('script');
  tag.src='live-state.js?ts='+Date.now();
  tag.onload=tag.onerror=()=>{tag.remove();try{refresh()}finally{setTimeout(poll,panel?600:850)}};
  document.head.appendChild(tag)
 }
 poll()
})();
