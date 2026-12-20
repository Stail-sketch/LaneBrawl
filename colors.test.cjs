'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{once}=require('node:events');
const {colors}=require('./frames.js'),{frameControl}=require('./tracker.cjs');
test('color presets and five favorites round trip independently of score text',()=>{
 const list=colors.decode(colors.initial);
 assert.deepEqual(list,[colors.defaults,null,null,null,null,null]);
 assert.equal(colors.pairs.length,10);
 for(const [,a,b] of colors.pairs){
  list[0]={...colors.defaults,a,b,grad:true,rainbow:true,result:false};
  list[1+colors.pairs.findIndex(x=>x[1]===a)%5]=list[0];
  assert.deepEqual(colors.decode(colors.encode(list)),list)
 }
 assert.ok(!colors.flags.includes('text'));
 assert.deepEqual(colors.decode(null),colors.decode(colors.initial))
});
test('color saves survive restart and old docks, without resetting either clock',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lane-colors-'));
 const file=path.join(dir,'frame.json');
 fs.writeFileSync(file,JSON.stringify({resetMinute:305,scheduleSince:123,colors:'invalid',intensity:2}));
 let c=frameControl(dir,()=>{});
 t.after(()=>{c.server.close();fs.rmSync(dir,{recursive:true,force:true})});
 await once(c.server,'listening');
 const {port,token}=c.pref.control;
 const post=async fields=>(await fetch('http://127.0.0.1:'+port+'/'+token+'/'+fields,{method:'POST',headers:{Origin:'null'}})).status;
 const base='7/auto/60/30/1/1/305/2',start=c.pref.cycleStart;
 assert.equal(c.pref.colors,colors.initial);
 const p={...colors.defaults,a:'#00dd88',b:'#ee88ff',aura:true};
 const code=colors.encode([p,p,null,p,null,p]);
 assert.equal(await post(base+'/'+code),204);
 for(const bad of ['',code+'a',code.slice(0,-1),code+'/-',code.replace('00dd','zzdd'),code.slice(0,12)+'2'+code.slice(13)]){
  assert.equal(await post(base+'/'+bad),403)
 }
 for(const old of ['7','7/auto/60/30','7/auto/60/30/1/1/305',base])assert.equal(await post(old),204);
 assert.equal(c.pref.colors,code);assert.equal(c.pref.cycleStart,start);
 c.server.close();c=frameControl(dir,()=>{});await once(c.server,'listening');
 assert.equal(c.pref.colors,code);
 assert.deepEqual([c.pref.intensity,c.pref.frame,c.pref.scheduleSince,c.pref.resetMinute],[2,7,123,305])
});
