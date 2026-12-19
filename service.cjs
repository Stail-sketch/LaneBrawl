'use strict';
const fs=require('node:fs'),path=require('node:path'),{fork}=require('node:child_process');
const updates=require('./updates.cjs');
function start(root,pid,sid,lookup=updates.latest){
 const cfg=JSON.parse(fs.readFileSync(path.join(root,'release.json'),'utf8'));
 if(!updates.valid(cfg.version)||!Number.isSafeInteger(pid)||pid<1||!/^\d+-\d+$/.test(sid))throw Error('config');
 const active=path.join(root,'installed.json'),live=path.join(root,'live-state.js');
 let installed={version:cfg.version,previous:cfg.version,blocked:null};
 try{
  const a=JSON.parse(fs.readFileSync(active,'utf8'));
  if(updates.newer(a.version,cfg.version)){
   updates.verifyLocal(root,a.version,cfg);installed.version=a.version;
   if(updates.newer(a.previous,cfg.version)&&updates.newer(a.version,a.previous))installed.previous=a.previous
  }
  if(updates.valid(a.blocked))installed.blocked=a.blocked
 }catch{}
 let version=installed.version,worker=null,trial=false,stopped=false,starting=false,checking=false;
 let last=null,seen=0,began=0,checked=0,phase=cfg.enabled?'idle':'disabled',changed=0;
 let failures=0,requested=null,ready=false;
 function status(){
  if(!last||!ready)return;
  const data={...last,build:version,folder:version===cfg.version?'':'versions/'+version+'/',update:{phase,checked,changed}};
  try{updates.atomic(live,'window.LANE_STATE='+JSON.stringify(data)+';')}catch{}
 }
 function persist(a){updates.atomic(active,JSON.stringify(a));installed=a}
 function hostAlive(){
  try{process.kill(pid,0);return true}catch(e){return e.code==='EPERM'}
 }
 function rollback(){
  if(stopped||requested)return;
  if(!hostAlive()){stop();return}
  const bad=version;
  let target=trial?installed.version:installed.previous;
  if(target===bad)target=cfg.version;
  try{updates.verifyLocal(root,target,cfg)}catch{target=cfg.version}
  try{persist({version:target,previous:cfg.version,blocked:bad})}catch{installed={version:target,previous:cfg.version,blocked:bad}}
  phase='rollback';trial=false;switchTo(target)
 }
 function switchTo(v){
  requested=v;ready=false;
  if(worker)worker.kill();else launch()
 }
 function launch(){
  if(stopped)return;
  version=requested||version;requested=null;
  let folder;
  try{folder=updates.verifyLocal(root,version,cfg)}catch{return rollback()}
  starting=true;began=Date.now();ready=false;
  const proc=fork(path.join(folder,'tracker.cjs'),[String(pid),sid],{
   cwd:root,windowsHide:true,stdio:['ignore','ignore','ignore','ipc'],
   env:{...process.env,LANE_CYCLE:String(last?.cycleStart||0)}
  });
  worker=proc;
  proc.on('message',msg=>{
   if(stopped||worker!==proc||requested)return;
   if(msg.type==='check'){void check();return}
   if(msg.type==='uiFault'&&msg.version===version&&version!==cfg.version){rollback();return}
   if(msg.type!=='snapshot'||!Number.isFinite(msg.data?.heartbeat))return;
   seen=Date.now();starting=false;ready=true;last=msg.data;status()
  });
  proc.on('error',()=>{if(worker===proc)proc.kill()});
  proc.on('close',()=>{
   if(proc!==worker||stopped)return;
   worker=null;ready=false;starting=false;
   // A legacy worker may observe the end of OBS before the next timer tick.
   if(!hostAlive()){stop();return}
   if(requested){launch();return}
   if(trial||version!==cfg.version){rollback();return}
   if(++failures<=3)setTimeout(launch,1500);else {stop();process.exitCode=2}
  })
 }
 async function check(){
  if(stopped||checking||trial||requested||!ready||!cfg.enabled||Date.now()-checked<60000)return;
  checking=true;checked=Date.now();phase='checking';status();
  try{
   const before=version,release=await lookup(cfg,version,installed.blocked);
   if(stopped||before!==version||!ready)return;
   if(!release){phase='current';return}
   if(!updates.newer(release.version,version))throw Error('version');
   updates.stage(root,release.body,cfg,release.version);
   trial=true;phase='applying';status();switchTo(release.version)
  }catch(e){
   phase=({missing:'unpublished',network:'offline',TimeoutError:'offline',TypeError:'offline',
    missingAsset:'incomplete',blocked:'rollback'})[e.message]||
    (['TimeoutError','TypeError'].includes(e.name)?'offline':'rejected')
  }finally{checking=false;status()}
 }
 function tick(){
  if(!hostAlive()){stop();process.exit(0)}
  const now=Date.now();
  if(requested)return;
  if((starting&&now-began>12000)||(ready&&now-seen>16000)){
   if(trial||version!==cfg.version)rollback();else worker?.kill();
   return
  }
  if(!ready)return;
  if(now-began>22000){
   failures=0;
   if(trial){
    try{persist({version,previous:installed.version,blocked:null})}catch{return rollback()}
    trial=false;changed=now;phase='updated';status()
   }
  }
  if(now-began>7000&&now-checked>=1800000)void check()
 }
 function stop(){stopped=true;clearInterval(timer);worker?.kill()}
 const timer=setInterval(tick,1000);launch();
 return {stop,check}
}
if(require.main===module)start(__dirname,Number(process.argv[2]),process.argv[3]);
module.exports={start};
