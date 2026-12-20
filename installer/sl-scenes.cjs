'use strict';
const fs=require('node:fs'),path=require('node:path'),net=require('node:net');
const {randomUUID}=require('node:crypto');
const {json,noLink}=require('./register.cjs');
const root=path.join(process.env.APPDATA,'slobs-client','SceneCollections');
const read=file=>{noLink(file);return fs.readFileSync(file,'utf8')};
const name='LANE | Solo Duo';
const urlFor=port=>'http://127.0.0.1:'+port+'/lane-brawl/overlay.html';
const settings=port=>({url:urlFor(port),width:320,height:152,fps:30,fps_custom:true,shutdown:false,restart_when_active:false,is_local_file:false});
function load(id){
 noLink(path.dirname(root));noLink(root);
 const file=path.join(root,'manifest.json'),raw=read(file),m=json(raw);
 id=id||m.activeId;
 if(!/^[0-9a-f-]{36}$/i.test(id))throw Error('シーン一覧の形式に対応していません。');
 const entry=m.collections.find(x=>x.id===id&&!x.deleted);
 if(!entry)throw Error('シーンコレクションが見つかりません。');
 const dest=path.join(root,id+'.json'),text=read(dest),data=json(text);
 // Both formats persist scene-item positions and scale in the scene transform.
 // Do not migrate the collection or rewrite its coordinate mode.
 if(data.nodeType!=='RootNode'||![4,5].includes(data.schemaVersion)||data.sources?.schemaVersion!==data.schemaVersion||
    !Array.isArray(data.sources.items)||data.scenes?.schemaVersion!==1||!Array.isArray(data.scenes.items)||
    data.scenes.items.some(s=>s.sceneItems?.schemaVersion!==1||!Array.isArray(s.sceneItems.items)))
  throw Error('シーンの形式に対応していません。');
 return {file,raw,m,entry,dest,text,data}
}
function survey(port){
 const {data,entry}=load(),list=data.scenes.items;
 if(!list.length)throw Error('シーンを1つ作成してください。');
 const lol=list.findIndex(s=>/^(lol|league of legends|リーグ・オブ・レジェンド)$/i.test(s.name.trim()));
 const existing=port&&data.sources.items.find(s=>s.type==='browser_source'&&s.settings?.url===urlFor(port));
 const placed=existing?list.findIndex(s=>s.sceneItems.items.some(i=>i.sourceId===existing.id)):-1;
 return {file:entry.id,collection:entry.name,names:list.map(s=>s.name),ids:list.map(s=>s.id),selected:placed>=0?placed:lol>=0?lol:Math.max(0,list.findIndex(s=>s.active))}
}
function position(data){
 const size=data.baseResolutions?.horizontal||data.baseResolution||{};
 const w=Number(size.baseWidth)||1920,h=Number(size.baseHeight)||1080;
 const scale=Math.min(w/1920,h/1080);
 return {x:Math.round((w-320*scale)/2),y:Math.round(h*.975-152*scale),scale}
}
function diffs(model){
 const {entry,m,file,raw,dest,text,data}=model;
 entry.modified=new Date().toISOString();
 return [{file:dest,raw:text,data:JSON.stringify(data),obsFile:true},{file,raw,data:JSON.stringify(m),obsFile:true}]
}
function change(model,sceneId,port,remove=false){
 const data=model.data,scenes=data.scenes.items,sources=data.sources.items;
 const owned=sources.filter(s=>s.type==='browser_source'&&s.settings?.url===urlFor(port));
 if(remove){
  if(!owned.length)return [];
  const ids=new Set(owned.map(s=>s.id));
  data.sources.items=sources.filter(s=>!ids.has(s.id));
  for(const s of scenes)s.sceneItems.items=s.sceneItems.items.filter(i=>!ids.has(i.sourceId));
  return diffs(model)
 }
 if(model.entry.id!==model.m.activeId)throw Error('コレクションが変更されました。');
 const scene=scenes.find(s=>s.id===sceneId);
 if(!scene)throw Error('シーンが変更されました。');
 if(data.dualOutputMode)throw Error('デュアル出力では URL を手動追加してください。');
 const items=scene.sceneItems.items;
 if(owned.some(s=>items.some(i=>i.sourceId===s.id)))return [];
 const hotkeys={nodeType:'HotkeysNode',schemaVersion:2,items:[]};
 const source=owned[0]||{hotkeys,id:'browser_source_'+randomUUID(),name,type:'browser_source',settings:settings(port),
  volume:1,muted:true,deinterlaceMode:0,deinterlaceFieldOrder:0,filters:{items:[]},propertiesManager:'default',
  propertiesManagerSettings:{mediaBackup:{}},forceMono:false,syncOffset:{sec:0,nsec:0},audioMixers:255,monitoringType:0,mixerHidden:true};
 if(!owned.length){
  let n=2;while(sources.some(s=>s.name===source.name))source.name=name+' '+n++;
  sources.push(source)
 }
 const {x,y,scale}=position(data);
 items.push({hotkeys,id:randomUUID(),sourceId:source.id,x,y,scaleX:scale,scaleY:scale,visible:true,
  crop:{top:0,bottom:0,left:0,right:0},locked:false,rotation:0,streamVisible:true,recordingVisible:true,scaleFilter:0,
  blendingMode:0,blendingMethod:0,sceneNodeType:'item',display:'horizontal'});
 return diffs(model)
}
// Only use the local Streamlabs JSON-RPC pipe for a running editor.
function rpc(resource,method,args=[]){
 return new Promise((resolve,reject)=>{
  const s=net.createConnection('\\\\.\\pipe\\slobs');
  let data='';
  function fail(){s.destroy();reject(Error('Streamlabs Desktop に接続できません。'))}
  s.setEncoding('utf8');s.setTimeout(4000,fail);s.on('error',fail);s.on('end',fail);
  s.on('connect',()=>s.write(JSON.stringify({jsonrpc:'2.0',id:1,method,params:{resource,args}})+'\n'));
  s.on('data',chunk=>{
   data+=chunk;if(data.length>8000000)return fail();
   while(data.includes('\n')){
    const i=data.indexOf('\n'),line=data.slice(0,i);data=data.slice(i+1);
    if(!line.trim())continue;
    try{const msg=JSON.parse(line);if(msg.id!==1)continue;
     if(msg.error)return fail();s.destroy();resolve(msg.result);return
    }catch{return fail()}
   }
  })
 })
}
async function liveAdd(model,id,port,call=rpc){
 const scenes=await call('ScenesService','getScenes'),target=scenes.find(s=>s.id===id);
 if(!target?.resourceId||model.data.dualOutputMode)return false;
 const get=()=>call(target.resourceId,'getItems');
 const existing=await get();
 const sources=await call('SourcesService','getSources');
 const own=sources.find(s=>s.settings?.url===urlFor(port));
 if(own&&existing.some(i=>i.sourceId===own.id||i.sourceId===own.sourceId&&own.sourceId))return true;
 if(!own&&sources.some(s=>s.name===name))return false;
 const {x,y,scale}=position(model.data);
 const options={display:'horizontal',initialTransform:{position:{x,y},scale:{x:scale,y:scale}}};
 const item=own?await call(target.resourceId,'addSource',[own.sourceId||own.id,options]):
   await call(target.resourceId,'createAndAddSource',[name,'browser_source',settings(port),options]);
 const key=item?.sceneItemId||item?.id;
 return !!key&&(await get()).some(i=>(i.sceneItemId||i.id)===key)
}
module.exports={load,survey,change,liveAdd,urlFor,settings};
