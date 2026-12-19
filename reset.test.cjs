'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {fork}=require('node:child_process'),{once}=require('node:events');
const {clearToday,restore,resetDue,resetDefaults,begin,update,frameControl,normalize}=require('./tracker.cjs');
const midnight=Date.parse('2026-12-20T00:00:00+09:00'),minute=60000;
const prefs={...resetDefaults,resetOnStart:false,resetMinute:315};
const session='20-51';
const row=(wins,losses,lp)=>({source:'test',account:'a',r:normalize({tier:'GOLD',division:'II',wins,losses,leaguePoints:lp})});
function game(){
 let s=begin(session,midnight-3600000);
 s=update(s,row(50,41,35),[],s.since);
 return update(s,row(52,42,62),[],midnight-30000)
}
function score(s){return [s.w,s.l,s.s,s.net]}
test('default midnight reset, or optional JST cutoff down to the minute',()=>{
 const before=game();assert.deepEqual(score(before),[2,1,0,27]);
 assert.equal(resetDue(before,midnight-1),false);
 assert.equal(resetDue(before,midnight),true);
 const s=update(before,row(53,42,86),[],midnight,prefs);
 assert.deepEqual(score(s),[3,1,1,51]);
 assert.equal(resetDue(s,midnight+315*minute-1,prefs),false);
 assert.equal(resetDue(s,midnight+315*minute,prefs),true);
 const cleared=clearToday(s,midnight+315*minute);
 assert.equal(resetDue(cleared,midnight+315*minute+1,prefs),false);
 assert.equal(resetDue(cleared,midnight+1755*minute,prefs),true);
 assert.equal(resetDue(s,midnight+1440*minute-1,{...prefs,resetMinute:1439}),true)
});
test('restarting OBS and hot upgrading the worker are distinct',()=>{
 const s=game(),now=midnight-10;
 assert.deepEqual(score(restore(s,session,now,resetDefaults)),score(s));
 assert.deepEqual(score(restore(s,'21-53',now,resetDefaults)),[0,0,0,0]);
 assert.deepEqual(score(restore(s,'21-53',midnight+100,prefs)),score(s));
 assert.deepEqual(score(restore(s,'21-53',midnight+3*86400000,{...prefs,resetDaily:false})),score(s));
 const resumed=restore(s,'21-53',midnight+316*minute,prefs);
 assert.deepEqual(score(resumed),[0,0,0,0]);
 assert.deepEqual(score(update(resumed,row(53,42,85),[],midnight+317*minute,prefs)),[0,0,0,0]);
 assert.deepEqual(score(update(resumed,row(54,42,99),[],midnight+318*minute,prefs)),[1,0,1,14]);
 assert.deepEqual(score(update(game(),{...row(12,7,41),account:'b'},[],now,prefs)),[0,0,0,0])
});
test('manual reset clears only daily totals and uses last valid rank as baseline',()=>{
 const s=game(),fresh=clearToday(s,midnight);
 assert.deepEqual(score(fresh),[0,0,0,0]);assert.equal(fresh.event,null);
 assert.deepEqual([fresh.rank,fresh.lp,fresh.last.w,fresh.last.l],['GOLD II',62,52,42]);
 assert.deepEqual(score(update(fresh,row(53,42,84),[],midnight+1,prefs)),[1,0,1,22]);
 assert.equal(resetDue(s,midnight+500*minute,{...prefs,scheduleSince:midnight+460*minute}),false)
});
test('existing dock writes preserve schedule and invalid values are rejected',async t=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'lb-preferences-'));
 const api=frameControl(folder,()=>{});t.after(()=>{api.server.close();fs.rmSync(folder,{recursive:true,force:true})});
 await once(api.server,'listening');
 const {port,token}=api.pref.control;
 const send=async route=>(await fetch('http://127.0.0.1:'+port+'/'+token+'/'+route,{method:'POST',headers:{origin:'null'}})).status;
 assert.equal(api.pref.resetDaily,true);assert.equal(api.pref.resetOnStart,true);
 assert.equal(await send('3/auto/60/30/0/1/315'),204);
 const since=api.pref.scheduleSince;assert.ok(since>0);
 for(const path of ['1/auto/60/30/0/1/1440','1/auto/60/30/0/2/32','1/auto/60/30/1/0/-1','1/auto/60/30/0/0/3.5'])assert.equal(await send(path),403);
 assert.equal(await send('4/today/55/35'),204);assert.equal(await send('5'),204);
 assert.equal(api.pref.scheduleSince,since);
 const read=JSON.parse(fs.readFileSync(path.join(folder,'frame.json')));
 assert.deepEqual([read.frame,read.resetOnStart,read.resetDaily,read.resetMinute],[5,false,true,315]);
 assert.equal(await send('2/auto/60/30/0/0/1439'),204)
});
test('real worker reload, persisted manual reset and stale click protection',{timeout:12000},async t=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'lb-resume-'));
 const file=path.join(folder,'session.json'),old={...game(),since:Date.now()-40000};
 fs.writeFileSync(file,JSON.stringify(old));fs.writeFileSync(path.join(folder,'frame.json'),JSON.stringify({...prefs,resetDaily:false}));
 let proc;
 t.after(async()=>{if(proc&&proc.exitCode===null){const end=once(proc,'exit');proc.kill();await end}fs.rmSync(folder,{recursive:true,force:true})});
 async function start(sid){
  proc=fork(path.join(__dirname,'tracker.cjs'),[String(process.pid),sid],{cwd:folder,windowsHide:true,env:{...process.env,RIOT_API_KEY:'fixture',LANE_PLATFORM:'offline-test'}});
  for(;;){const [msg]=await once(proc,'message');if(msg.data?.control)return msg.data}
 }
 const live=await start('21-53');
 assert.deepEqual(score(live),score(old));assert.equal(live.resetMinute,315);assert.equal(live.resetDaily,false);
 const {port,token}=live.control;
 const request=async stamp=>(await fetch('http://127.0.0.1:'+port+'/'+token+'/reset/'+stamp,{method:'POST',headers:{origin:'null'}})).status;
 assert.equal(await request(old.since),204);assert.equal(await request(old.since),409);
 const ended=once(proc,'exit');proc.disconnect();await ended;
 const fresh=await start('22-54');assert.deepEqual(score(fresh),[0,0,0,0]);assert.equal(fresh.seasonW,52)
});
