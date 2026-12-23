'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{once}=require('node:events');
const {personalSkin,frameControl}=require('./tracker.cjs'),{colors}=require('./frames.js');
function temp(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lane-theme-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir
}
test('missing or malformed personal skin is ignored and no user script or path is passed to views',t=>{
 const dir=temp(t),read=personalSkin(dir),file=path.join(dir,'LaneBrawl','Personal','skin.json');
 assert.equal(read(),null);
 fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,'invalid');assert.equal(read(),null);
 // A synthetic container header exercises metadata validation without a user asset.
 const buf=Buffer.alloc(32);
 buf.write('RIFF');buf.writeUInt32LE(buf.length-8,4);buf.write('WEBPVP8X',8);
 buf.writeUIntLE(1279,24,3);buf.writeUIntLE(607,27,3);
 const item={format:1,name:'Theme',family:'Serif',background:buf.toString('base64'),font:'',
  units:Array(7).fill('#220044'),palette:Array(13).fill('#abcdef'),positions:Array(26).fill(80),ignored:'not exported'};
 const set=delta=>{fs.writeFileSync(file,JSON.stringify({...item,...delta}));return read()};
 assert.equal(set({}).ignored,undefined);
 assert.equal(read().name,item.name);assert.equal(read(),read());
 for(const invalid of [{format:2},{name:'<a>'},{family:'bad"font'},{font:'AAAA'},{units:['bad']},{positions:[]},{background:'broken'}])assert.equal(set(invalid),null);
 assert.equal(set({name:'Updated'}).name,'Updated');fs.unlinkSync(file);assert.equal(read(),null)
});
test('switching between stock, themed and custom keeps existing colors, schedules and legacy controls',async t=>{
 const dir=temp(t);
 let c=frameControl(dir,()=>{});
 t.after(()=>c.server.close());
 await once(c.server,'listening');
 const {port,token}=c.pref.control,base='6/auto/60/30/0/1/225/2/'+colors.initial;
 const post=async s=>(await fetch('http://127.0.0.1:'+port+'/'+token+'/'+s,{method:'POST',headers:{Origin:'null'}})).status;
 assert.equal(c.pref.skinMode,1);
 const cycle=c.pref.cycleStart;
 for(const n of [0,1,2]){assert.equal(await post(base+'/'+n),204);assert.equal(c.pref.skinMode,n)}
 for(const n of ['','3','01','false','2/0'])assert.equal(await post(base+'/'+n),403);
 assert.equal(await post(base),204);
 assert.equal(c.pref.cycleStart,cycle);
 c.server.close();c=frameControl(dir,()=>{});await once(c.server,'listening');
 assert.deepEqual([c.pref.skinMode,c.pref.frame,c.pref.resetMinute,c.pref.intensity,c.pref.colors],[2,6,225,2,colors.initial])
});
