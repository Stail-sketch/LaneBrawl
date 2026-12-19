'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{once}=require('node:events');
const {laneScheduler,lanePools,intervals,frameControl}=require('./tracker.cjs');

test('all four intensity profiles respect minimums, cooldowns and session limits',()=>{
 for(let level=0;level<4;level++){
  let seed=75;
  const rng=()=>((seed=seed*16807%2147483647)/2147483647);
  let director=laneScheduler(null,0,level,rng),clip=null;
  const seen=new Map(),counts=[0,0,0,0,0],last=[];
  for(const [i,[lo,hi]] of [...intervals[level],[10800,21600]].entries()){
   assert.ok(director.plan.due[i]>=lo&&director.plan.due[i]<=hi)
  }
  for(let at=0;at<86400;at++){
   if(at===30240){
    director=laneScheduler(structuredClone(director.plan),at,level,rng);
    clip=director.plan.clip
   }
   director.step(at,level,null,0);
   const next=director.plan.clip;
   if(!next||next===clip)continue;
   if(clip)assert.ok(next.start>=clip.start+clip.dur);
   clip=next;
   const events=clip.key?[clip]:clip.sides;
   assert.ok(events.length===1||level>=2&&events.length===2);
   const i=lanePools.findIndex(pool=>pool.includes(events[0].key));
   const min=i===4?10800:intervals[level][i][0];
   assert.ok(clip.start-(last[i]||0)>=min);
   last[i]=clip.start;counts[i]++;
   for(const e of events){
    if(seen.has(e.key))assert.ok(e.start-seen.get(e.key)>=[0,600,1800,Infinity,Infinity][i]);
    seen.set(e.key,e.start)
   }
  }
  assert.ok(counts.slice(0,4).every(n=>n>0));
  assert.ok(counts[3]<=10&&counts[4]<=1)
 }
});

test('a result interrupts the active clip and blocks random cues for 30 seconds after the result',()=>{
 const d=laneScheduler(null,0,3,()=>0);
 d.step(10,3,null,0);assert.equal(d.plan.clip.start,11.25);
 const event={at:12000};
 d.step(12,3,event,2);assert.equal(d.plan.clip,null);
 d.step(46,3,event,2);assert.equal(d.plan.clip,null);
 d.step(47,3,event,2);assert.ok(d.plan.clip.start>46.28)
});

test('golden is optional and changing intensity never postpones its draw',()=>{
 for(const roll of [.2,.7]){
  const d=laneScheduler(null,0,1,()=>roll),at=d.plan.due[4];
  d.step(20,3,null,0);assert.equal(d.plan.due[4],at);
  d.step(at,3,null,0);
  assert.equal(d.plan.clip.key==='golden',roll===.2);
  assert.ok(d.plan.due[4]>=at+10800)
 }
});

test('intensity persists without changing frame, clock, reset or legacy writes',async t=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'lane-density-'));
 let c=frameControl(folder,()=>{});
 t.after(()=>{c.server.close();fs.rmSync(folder,{recursive:true,force:true})});
 await once(c.server,'listening');
 const {token,port}=c.pref.control;
 const post=async fields=>(await fetch('http://127.0.0.1:'+port+'/'+token+'/'+fields,{method:'POST',headers:{Origin:'null'}})).status;
 assert.equal(c.pref.intensity,1);
 const base='4/auto/60/30/0/1/315',anchor=c.pref.cycleStart;
 for(const level of [0,1,2,3])assert.equal(await post(base+'/'+level),204);
 for(const bad of ['-1','4','01','1.1',''])assert.equal(await post(base+'/'+bad),403);
 for(const legacy of ['4','4/auto/60/30',base])assert.equal(await post(legacy),204);
 assert.equal(c.pref.cycleStart,anchor);
 c.server.close();c=frameControl(folder,()=>{});
 await once(c.server,'listening');
 assert.deepEqual([c.pref.frame,c.pref.intensity,c.pref.resetOnStart,c.pref.resetMinute],[4,3,false,315])
});
