'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {fork,spawn}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {once}=require('node:events');
const {setTimeout:delay}=require('node:timers/promises');

function fixture(t){
 const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'lane-exit-'));
 const children=[];
 t.after(async()=>{
  for(const child of children){
   if(child.exitCode===null&&child.signalCode===null){
    const closed=once(child,'close');child.kill();await closed
   }
  }
  fs.rmSync(cwd,{recursive:true,force:true})
 });
 const track=c=>{children.push(c);return c};
 // Invalid platform selects an offline configuration error without contacting LoL.
 const options={cwd,windowsHide:true,env:{...process.env,RIOT_API_KEY:'fixture',LANE_PLATFORM:'test-offline'}};
 const host=track(spawn(process.execPath,['-e','process.stdin.once("data",()=>process.exit(0))'],options));
 const args=[String(host.pid),'9-2'];
 const end=async()=>{const closed=once(host,'close');host.stdin.end('quit');await closed};
 return {cwd,track,options,args,end}
}

test('managed worker waits for its supervisor even if OBS exits first',{timeout:10000},async t=>{
 const {track,options,args,end}=fixture(t);
 const worker=track(fork(path.join(__dirname,'tracker.cjs'),args,options));
 const [snapshot]=await once(worker,'message');
 assert.equal(snapshot.type,'snapshot');
 await end();
 await delay(1400);
 assert.equal(worker.exitCode,null);
 const closed=once(worker,'exit');worker.disconnect();
 assert.equal((await closed)[0],0)
});

test('standalone tracker still exits with OBS',{timeout:10000},async t=>{
 const {cwd,track,options,args,end}=fixture(t);
 for(const f of ['tracker.cjs','frames.js'])fs.copyFileSync(path.join(__dirname,f),path.join(cwd,f));
 const worker=track(spawn(process.execPath,['tracker.cjs',...args],options));
 const closed=once(worker,'close');
 while(!fs.existsSync(path.join(cwd,'live-state.js'))){
  assert.equal(worker.exitCode,null);await delay(50)
 }
 await end();
 assert.equal((await closed)[0],0)
});
