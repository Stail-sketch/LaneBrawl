'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {change,liveAdd,urlFor}=require('./sl-scenes.cjs');
test('collection v4 and v5 keep coordinates, select the existing source and reject unknown formats',t=>{
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'lane-sl-format-'));
 t.after(()=>fs.rmSync(base,{recursive:true,force:true}));
 const folder=path.join(base,'slobs-client','SceneCollections');
 fs.mkdirSync(folder,{recursive:true});
 const id=require('node:crypto').randomUUID();
 fs.writeFileSync(path.join(folder,'manifest.json'),JSON.stringify({activeId:id,collections:[{id,name:'test'}]}));
 const file=path.join(folder,id+'.json');
 const run=()=>require('node:child_process').spawnSync(process.execPath,['-e',
  "const sl=require('./sl-scenes.cjs'),m=sl.load();console.log(sl.survey(52345).selected,sl.change(m,'b',52345).length,m.data.relativeCoordinates)"],
  {cwd:__dirname,env:{...process.env,APPDATA:base},encoding:'utf8',windowsHide:true});
 for(const schemaVersion of [4,5,6]){
  const m=model();change(m,'b',52345);
  const data=m.data;data.nodeType='RootNode';data.schemaVersion=data.sources.schemaVersion=schemaVersion;
  if(schemaVersion===5)data.relativeCoordinates=true;
  data.scenes.schemaVersion=1;
  for(const item of data.scenes.items){item.name=item.id==='a'?'LoL':'test';item.sceneItems.schemaVersion=1}
  fs.writeFileSync(file,JSON.stringify(data));
  const out=run();
  if(schemaVersion===6){assert.notEqual(out.status,0);continue}
  assert.equal(out.status,0,out.stderr);assert.equal(out.stdout.trim(),'1 0 '+data.relativeCoordinates);
  assert.deepEqual(JSON.parse(fs.readFileSync(file)),data)
 }
});
function model(){
 const data={scenes:{items:['a','b'].map(id=>({id,sceneItems:{items:[]}}))},
  sources:{items:[]},baseResolution:{baseWidth:1920,baseHeight:1080}};
 return {data,entry:{id:'selected'},m:{activeId:'selected'}}
}
test('closed registration, duplicate prevention, reuse, ownership and removal',()=>{
 const m=model(),[a,b]=m.data.scenes.items;
 assert.equal(change(m,'b',52345).length,2);
 assert.equal(a.sceneItems.items.length,0);
 const placed=b.sceneItems.items[0];assert.equal(placed.x,800);
 placed.x=41;placed.scaleX=.7;
 assert.deepEqual(change(m,'b',52345),[]);
 change(m,'a',52345);assert.equal(m.data.sources.items.length,1);
 assert.equal(placed.x,41);assert.equal(placed.scaleX,.7);
 const other={name:'LANE | Solo Duo',type:'browser_source',id:'custom',settings:{url:'https://example.com'}};
 m.data.sources.items.push(other);
 change(m,null,52345,true);
 assert.deepEqual(m.data.sources.items,[other]);assert.equal(b.sceneItems.items.length,0)
});
test('refuse wrong collection, deleted scene and dual output',()=>{
 const m=model();
 assert.throws(()=>change(m,'removed',52345));
 m.m.activeId='new';assert.throws(()=>change(m,'a',52345));
 m.m.activeId='selected';m.data.dualOutputMode=true;assert.throws(()=>change(m,'b',52345));
 assert.equal(m.data.sources.items.length,0)
});
test('live RPC must confirm a new item in the chosen scene and not add twice',async()=>{
 const m=model(),items=[],sources=[];
 const call=async(r,method,args)=>{
  switch(method){
   case 'getScenes':return [{id:'b',resourceId:'B'}];
   case 'getItems':assert.equal(r,'B');return items;
   case 'getSources':return sources;
   case 'createAndAddSource':
    assert.equal(r,'B');assert.equal(args[1],'browser_source');assert.equal(args[2].url,urlFor(52345));
    sources.push({id:'src',settings:args[2]});items.push({sourceId:'src',id:'item'});return items[0]
  }
  assert.fail(method)
 };
 assert.equal(await liveAdd(m,'a',52345,call),false);
 assert.equal(await liveAdd(m,'b',52345,call),true);
 assert.equal(await liveAdd(m,'b',52345,call),true);
 assert.equal(items.length,1)
});
