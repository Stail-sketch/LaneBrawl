'use strict';
(()=>{
 const tell=type=>window.parent.postMessage({type},'*');
 try{
  const view=battle(document.querySelector('canvas'));
  const receive=document.body.dataset.view==='dock'?makeDock(view):view.setData;
  let ready=false;
  window.addEventListener('message',e=>{
   if(e.source!==window.parent||e.data?.type!=='lane-state')return;
   try{
    receive(e.data.data);
    if(!ready){view.paint();ready=true;tell('lane-ready')}
   }catch{if(!ready)tell('lane-fault')}
  });
  tell('lane-request')
 }catch{tell('lane-fault')}
})();
