'use strict';
// Live setup writes to our own folder. Only merge OBS settings after OBS exits.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{pathToFileURL,fileURLToPath}=require('node:url');
const uuid=crypto.randomUUID,obs=path.join(process.env.APPDATA,'obs-studio');
const base=path.join(process.env.LOCALAPPDATA,'Programs','Lane Brawl');
const app=path.join(base,'app'),store=path.join(process.env.LOCALAPPDATA,'LaneBrawl');
const manifest=path.join(base,'install.json'),scenesDir=path.join(obs,'basic','scenes');
const slash=p=>p.replaceAll('\\','/'),same=(x,y)=>typeof x==='string'&&typeof y==='string'&&path.normalize(x).toLowerCase()===path.normalize(y).toLowerCase();
const sourceName='LANE | Solo Duo';
const dropped=path.join(app,'Lane Brawl.html');
// Preserve an existing browser source, including the earlier HTML drop method.
function isPlaced(o){
 if(o?.id!=='browser_source')return false;
 const s=o.settings||{};
 if(s.is_local_file!==false&&same(s.local_file,dropped))return true;
 if(s.is_local_file||typeof s.url!=='string'||!/^file:/i.test(s.url))return false;
 try{return same(fileURLToPath(s.url),path.join(app,'overlay.html'))}catch{return false}
}
const files=['app/loader.js','app/dock.html','app/overlay.html','app/service.cjs','app/updates.cjs','app/lane.lua','app/README.md','app/release.json','app/scene.html','app/panel.html','app/battle.js','app/frames.js','app/dock.js','app/connect.js','app/tracker.cjs','app/riot-ca.pem','app/runtime/node.exe','app/runtime/LICENSE','Uninstall.exe','register.cjs'];
files.push('Session.exe','app/Lane Brawl.html');
const read=f=>fs.readFileSync(f,'utf8');
const json=s=>JSON.parse(s.replace(/^\uFEFF/,''),(k,v,c)=>typeof v==='number'&&Number.isInteger(v)&&!Number.isSafeInteger(v)?JSON.rawJSON(c.source):v);
function fail(message){throw new Error(message)}
function noLink(p){if(fs.existsSync(p)&&fs.lstatSync(p).isSymbolicLink())fail('リンク先のファイルは変更できません。')}
function prior(){
 if(!fs.existsSync(manifest))return {collections:[]};
 const a=json(read(manifest));
 if(a.product!=='LaneBrawl'||!Array.isArray(a.collections))fail('インストール情報が不正です。');
 return a
}
function section(text,name){
 const re=/^\[([^\]\r\n]+)\][ \t]*\r?$/gm;
 let start=-1,m;
 while((m=re.exec(text))){
  if(start>=0)return [start,m.index];
  if(m[1]===name)start=m.index
 }
 return [start,text.length]
}
function setting(text,name,key,value){
 const [a,b]=section(text,name),eol=text.includes('\r\n')?'\r\n':'\n';
 const s=a<0?'':text.slice(a,b),pattern=new RegExp('^'+key+'=([^\\r\\n]*)','m'),found=s.match(pattern);
 if(value===undefined)return found?.[1];
 const line=key+'='+value;
 if(a<0)return text+eol+'['+name+']'+eol+line+eol;
 return text.slice(0,a)+(found?s.replace(pattern,()=>line):s.replace(/\s*$/,eol+line+eol+eol))+text.slice(b)
}
function config(){
 const iniFile=['user.ini','global.ini'].map(n=>path.join(obs,n)).find(f=>fs.existsSync(f)&&setting(read(f).replace(/^\uFEFF/,''),'Basic','SceneCollectionFile'));
 if(!iniFile||!fs.existsSync(scenesDir))fail('OBS Studio を一度起動し、初期設定を済ませて終了してください。');
 const raw=read(iniFile),bom=raw.startsWith('\uFEFF')?'\uFEFF':'',ini=raw.slice(bom.length);
 const selected=setting(ini,'Basic','SceneCollectionFile');
 const name=[selected,selected+'.json'].find(n=>safeName(n)&&fs.existsSync(path.join(scenesDir,n)));
 if(!name)fail('現在のシーンコレクションが見つかりません。OBS で開き直してください。');
 const docks=json(setting(ini,'BasicWindow','ExtraBrowserDocks')||'[]');
 if(!Array.isArray(docks))fail('カスタムドックの形式を確認できません。');
 return {iniFile,raw,bom,ini,docks,name}
}
function safeName(n){return typeof n==='string'&&n===path.basename(n)&&!n.includes(':')&&/\.json$/i.test(n)}
function findExisting(d){
 const scripts=d.modules?.['scripts-tool']||[];
 if(!Array.isArray(scripts))fail('OBS のスクリプト設定を読み取れません。');
 const recognized=p=>typeof p==='string'&&(/(?:^|\/)LaneBrawl\/lane\.lua$/i.test(slash(p))||same(p,path.join(app,'lane.lua')));
 const script=scripts.find(s=>recognized(s.path));
 const old=script?path.dirname(script.path):app;
 const source=d.sources.find(o=>o.id==='browser_source'&&o.settings?.is_local_file!==false&&[old,app].some(p=>same(o.settings?.local_file,path.join(p,'overlay.html'))))||d.sources.find(isPlaced);
 return {script,source,old}
}
function model(name){
 if(!safeName(name))fail('シーンコレクション名を読み取れません。');
 const file=path.join(scenesDir,name),raw=read(file),d=json(raw);
 const scenes=d.sources.filter(o=>o.id==='scene'&&o.name);
 const {script,source,old}=findExisting(d);
 const pick=scenes.find(s=>source&&s.settings?.items?.some(i=>i.source_uuid===source.uuid||i.name===source.name))
  ||scenes.find(s=>/^(lol|league of legends|リーグ・オブ・レジェンド)$/i.test(s.name.trim()))
  ||scenes.find(s=>s.name===d.current_scene)||scenes[0];
 return {file,raw,d,scenes,script,source,old,pick}
}
function survey(){
 const c=config(),m=model(c.name);
 if(!m.pick)fail('OBS でシーンを1つ作成してください。');
 return {collection:m.d.name||c.name,file:c.name,names:m.scenes.map(o=>o.name),ids:m.scenes.map(o=>o.uuid||o.name),selected:m.scenes.indexOf(m.pick)}
}
// Edit only an unambiguous flat Qt bottom row. Nested/tabbed layouts are left intact.
function dockRow(str,title,remove=false){
 const b=Buffer.from(str||'','base64'),target=title+'_extraBrowser';
 if(!str||b.length<28||b.readInt32BE(0)!==255)return null;
 const rows=[];
 for(let i=21;i<=b.length-6;i++){
  if(b[i]!==252||b[i+1]!==1||b.readInt32BE(i-12)!==3)continue;
  const count=b.readInt32BE(i+2),width=b.readInt32BE(i-8);
  if(count<1||count>128||width<350||width>50000)continue;
  const items=[];let j=i+6;
  while(items.length<count&&j+22<=b.length&&b[j]===251){
   const n=b.readUInt32BE(j+1);if(n>2048||n%2||j+n+22>b.length)break;
   const id=Buffer.from(b.subarray(j+5,j+5+n)).swap16().toString('utf16le');
   items.push({id,start:j,end:j+n+22,flags:b[j+5+n],at:j+n+6});
   j+=n+22
  }
  if(items.length===count&&items.some(x=>['mixerDock','controlsDock','scenesDock'].includes(x.id)))rows.push({items,i,count,width})
 }
 if(rows.length!==1)return null;
 const {items,i,count,width}=rows[0],existing=items.find(x=>x.id===target);
 if(remove){
  if(!existing||count===1)return null;
  b.writeInt32BE(count-1,i+2);return Buffer.concat([b.subarray(0,existing.start),b.subarray(existing.end)]).toString('base64')
 }
 if(existing){b[existing.at-1]|=1;return b.toString('base64')}
 const key=Buffer.from(target,'utf16le').swap16();
 if(b.includes(key))return null;
 const live=items.filter(x=>(x.flags&3)===1);
 if(!live.length)return null;
 const before=live.find(x=>x.id==='transitionsDock')||live.find(x=>x.id==='controlsDock')||live.at(-1);
 const room=live.map(x=>Math.max(0,b.readInt32BE(x.at+4)-Math.max(120,b.readInt32BE(x.at+8))));
 const total=room.reduce((a,n)=>a+n,0),size=Math.min(304,total-5);
 if(size<150)return null;
 const cell=Buffer.alloc(22+key.length),a=6+key.length;
 cell[0]=251;cell.writeUInt32BE(key.length,1);key.copy(cell,5);cell[a-1]=1;
 cell.writeInt32BE(size,a+4);cell.writeInt32BE(80,a+8);cell.writeInt32BE(16777215,a+12);
 let x=0;
 for(const [k,e] of live.entries()){
  if(e===before){cell.writeInt32BE(x,a);x+=size+4}
  const span=b.readInt32BE(e.at+4)-Math.round(room[k]*(size+4)/total);
  if(span<1||x>width+30)return null;
  b.writeInt32BE(x,e.at);b.writeInt32BE(span,e.at+4);x+=span+4
 }
 b.writeInt32BE(count+1,i+2);
 return Buffer.concat([b.subarray(0,before.start),cell,b.subarray(before.start)]).toString('base64')
}
function dockConfig(c,old,remove){
 const match=c.docks.find(o=>{try{return [app,old].some(p=>same(fileURLToPath(o.url),path.join(p,'dock.html')))}catch{return false}});
 let title=match?.title||'LANE';
 if(!match&&remove)return {next:c.raw,docked:false,title};
 if(!remove){
  const url=pathToFileURL(path.join(app,'dock.html')).href;
  if(match)match.url=url;
  else{
   for(let n=2;c.docks.some(x=>x.title===title);n++)title='LANE '+n;
   c.docks.push({title,url,uuid:uuid().replaceAll('-','')})
  }
 }else c.docks.splice(c.docks.indexOf(match),1);
 let ini=setting(c.ini,'BasicWindow','ExtraBrowserDocks',JSON.stringify(c.docks));
 const layout=setting(ini,'BasicWindow','DockState');
 const next=dockRow(layout,title,remove);
 if(next)ini=setting(ini,'BasicWindow','DockState',next);
 return {next:c.bom+ini,docked:!!next,title}
}
function add(m,which,linkOnly=false){
 const d=m.d;
 d.modules??={};const scripts=d.modules['scripts-tool']??=[];
 const lua=slash(path.join(app,'lane.lua'));
 if(m.script)m.script.path=lua;else scripts.push({path:lua,settings:{}});
 const local=slash(path.join(app,'overlay.html'));
 let src=m.source;
 if(linkOnly){
  if(src&&!isPlaced(src))src.settings.local_file=local;
  return
 }
 const scene=m.scenes.find(o=>(o.uuid||o.name)===which);
 if(!scene)fail('シーンが変更されました。セットアップを開き直してください。');
 if(src){if(!isPlaced(src)){src.settings.local_file=local;src.settings.is_local_file=true}}
 else{
  let label=sourceName;
  for(let n=2;d.sources.some(s=>s.name===label);n++)label=sourceName+' '+n;
  src={name:label,uuid:uuid(),id:'browser_source',versioned_id:'browser_source',muted:true,enabled:true,volume:1,
   settings:{local_file:local,is_local_file:true,width:944,height:448,fps_custom:true,fps:30,shutdown:true,restart_when_active:false,webpage_control_level:0}};
  d.sources.splice(d.sources.indexOf(scene),0,src)
 }
 const set=scene.settings??={},items=set.items??=[];
 if(items.some(x=>x.source_uuid===src.uuid||(!x.source_uuid&&x.name===src.name)))return;
 const w=Number(d.resolution?.x)||1920,h=Number(d.resolution?.y)||1080;
 const scale=Math.min(w/1920,h/1080)*.3,px=Math.round((w-944*scale)/2),py=Math.round(h-448*scale-h*.025);
 const id=Math.max(set.id_counter||0,...items.map(x=>x.id||0))+1;set.id_counter=id;
 items.push({name:src.name,source_uuid:src.uuid,id,visible:true,locked:false,rot:0,align:5,bounds_type:0,scale_filter:'lanczos',
  pos:{x:px,y:py},pos_rel:{x:(px-w/2)/(h/2),y:(py-h/2)/(h/2)},scale_ref:{x:w,y:h},
  scale:{x:scale,y:scale},scale_rel:{x:scale,y:scale}})
}
function detach(m){
 const d=m.d;
 if(m.script&&same(m.script.path,path.join(app,'lane.lua')))d.modules['scripts-tool']=d.modules['scripts-tool'].filter(x=>x!==m.script);
 const owned=d.sources.filter(s=>isPlaced(s)||(s.id==='browser_source'&&s.settings?.is_local_file!==false&&same(s.settings?.local_file,path.join(app,'overlay.html'))));
 for(const src of owned){
 for(const o of [...d.sources,...(d.groups||[])])if(['scene','group'].includes(o.id)&&Array.isArray(o.settings?.items)){
  o.settings.items=o.settings.items.filter(i=>i.source_uuid!==src.uuid&&(i.source_uuid||i.name!==src.name))
 }
 d.sources=d.sources.filter(x=>x!==src)
 }
}
function commit(changes){
 const log=[];const backup=path.join(store,'Backups',Date.now()+'-'+uuid().slice(0,6));
 fs.mkdirSync(backup,{recursive:true});
 try{
  for(const {file,raw,data,source,obsFile} of changes){
   noLink(file);
   if(obsFile&&read(file)!==raw)fail('設定が変更されました。配信ソフトを終了して、もう一度お試しください。');
   const exists=fs.existsSync(file);
   if(obsFile&&raw===data)continue;
   const bak=path.join(backup,obsFile?path.basename(file):'app-'+log.length);
   if(exists)fs.copyFileSync(file,bak,fs.constants.COPYFILE_EXCL);
   fs.mkdirSync(path.dirname(file),{recursive:true});
   const tmp=file+'.'+uuid()+'.tmp';
   try{
    if(source)fs.copyFileSync(source,tmp,fs.constants.COPYFILE_EXCL);
    else fs.writeFileSync(tmp,data,{flag:'wx'});
    fs.renameSync(tmp,file)
   }finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp)}
   log.push({file,exists,bak,obsFile})
  }
 }catch(e){
  for(const {file,bak,exists} of log.reverse()){
   try{if(exists)fs.copyFileSync(bak,file);else fs.unlinkSync(file)}catch{}
  }
  throw e
 }
 for(const {bak,obsFile,exists} of log)if(!obsFile&&exists)try{fs.unlinkSync(bak)}catch{}
}
function install(which,live=false,expected=''){
 const c=config(),old=prior();
 if(expected&&expected!==c.name)fail('シーンコレクションが変わりました。もう一度確認してください。');
 const m=model(c.name);
 if(fs.existsSync(base)&&!fs.existsSync(manifest)&&fs.readdirSync(base).length)fail('インストール先に別のファイルがあります。');
 for(const p of [base,app,path.join(app,'runtime'),store])noLink(p);
 const dock=dockConfig(c,m.old,false);
 if(!live)add(m,which);
 const manifestData={product:'LaneBrawl',collections:[...new Set([...old.collections,c.name])]};
 // During an in-place live upgrade, keep the running runtime and OBS files
 // untouched. Install the script bundle for the next tracker start.
 const bundle=path.join(app,'release.json'),source=path.join(__dirname,'app');
 const updates=require(path.join(source,'updates.cjs'));
 const upgrade=live&&fs.existsSync(bundle)&&updates.newer(json(read(path.join(source,'release.json'))).version,json(read(bundle)).version);
 const refresh=new Set([...updates.files,'release.json','README.md'].map(n=>'app/'+n));
 const changes=files.filter(f=>!live||!fs.existsSync(path.join(base,f))||(upgrade&&refresh.has(f))||['register.cjs','Uninstall.exe'].includes(f)
  ||(f==='Session.exe'&&!fs.readFileSync(path.join(base,f)).equals(fs.readFileSync(path.join(__dirname,f)))))
  .map(f=>({file:path.join(base,f),source:path.join(__dirname,f)}));
 const prefs=path.join(m.old,'frame.json'),target=path.join(app,'frame.json');
 if(!same(m.old,app)&&!fs.existsSync(target)&&fs.existsSync(prefs)){
  try{
   const {frame,displayMode,todaySec,seasonSec,resetOnStart,resetDaily,resetMinute,scheduleSince,intensity,colors,skinMode}=json(read(prefs));
   changes.push({file:target,data:JSON.stringify({frame,displayMode,todaySec,seasonSec,resetOnStart,resetDaily,resetMinute,scheduleSince,intensity,colors,skinMode})})
  }catch{}
 }
 if(live){
  manifestData.pending={collection:c.name,which};
  changes.push({file:manifest,data:JSON.stringify(manifestData)});
  commit(changes);
  return {live:true,title:dock.title,already:!!m.source,linked:same(m.script?.path,path.join(app,'lane.lua'))}
 }
 changes.push({file:manifest,data:JSON.stringify(manifestData)},
  {file:m.file,raw:m.raw,data:JSON.stringify(m.d,null,4),obsFile:true},
  {file:c.iniFile,raw:c.raw,data:dock.next,obsFile:true});
 commit(changes);return {docked:dock.docked,title:dock.title}
}
function finish(){
 const state=prior(),pending=state.pending;
 if(!pending)return {ok:true};
 const c=config(),changes=[],models=[];
 for(const n of new Set([pending.collection,c.name])){
  if(safeName(n)&&fs.existsSync(path.join(scenesDir,n)))models.push(model(n))
 }
 const used=models.filter(m=>m.d.sources.some(o=>isPlaced(o)||(o.id==='browser_source'&&o.settings?.is_local_file!==false&&same(o.settings?.local_file,path.join(app,'overlay.html')))));
 const selected=models.find(m=>path.basename(m.file)===pending.collection);
 const toLink=new Set(used);
 if(selected&&(!used.length||selected.script))toLink.add(selected);
 for(const m of toLink){
  const found=m.scenes.some(o=>(o.uuid||o.name)===pending.which);
  add(m,pending.which,!!used.length||!found);
  changes.push({file:m.file,raw:m.raw,data:JSON.stringify(m.d,null,4),obsFile:true});
  const name=path.basename(m.file);
  if(!state.collections.includes(name))state.collections.push(name)
 }
 const dock=dockConfig(c,selected?.old||app,false);
 delete state.pending;
 changes.push({file:c.iniFile,raw:c.raw,data:dock.next,obsFile:true},{file:manifest,data:JSON.stringify(state)});
 commit(changes);return {ok:true}
}
function remove(){
 if(!fs.existsSync(manifest))fail('インストール情報が見つかりません。');
 for(const p of [base,app,path.join(app,'runtime'),store])noLink(p);
 const previous=prior(),changes=[];
 if(fs.existsSync(obs)&&fs.existsSync(scenesDir)){
  const c=config(),dock=dockConfig(c,app,true);
  for(const name of new Set([...previous.collections,c.name])){
   if(!safeName(name)||!fs.existsSync(path.join(scenesDir,name)))continue;
   const m=model(name);
   if(!same(m.script?.path,path.join(app,'lane.lua'))&&!same(m.source?.settings?.local_file,path.join(app,'overlay.html'))&&!m.d.sources.some(isPlaced))continue;
   detach(m);changes.push({file:m.file,raw:m.raw,data:JSON.stringify(m.d,null,4),obsFile:true})
  }
  changes.push({file:c.iniFile,raw:c.raw,data:dock.next,obsFile:true})
 }
 commit(changes);
 for(const f of [...files,'app/session.json','app/live-state.js','app/installed.json','app/frame.json','app/placement.js','setup-error.txt']){
  const dest=path.join(base,f);if(fs.existsSync(dest))fs.unlinkSync(dest)
 }
 const versions=path.join(app,'versions');noLink(versions);
 if(fs.existsSync(versions))for(const v of fs.readdirSync(versions)){
  if(!/^\d+\.\d+\.\d+$/.test(v))continue;
  const dir=path.join(versions,v);noLink(dir);
  for(const f of ['signed.json','panel.html','scene.html','dock.js','connect.js','battle.js','frames.js','tracker.cjs','riot-ca.pem']){
   const file=path.join(dir,f);if(fs.existsSync(file))fs.unlinkSync(file)
  }
  try{fs.rmdirSync(dir)}catch{}
 }
 fs.unlinkSync(manifest);
 for(const dir of [versions,path.join(app,'runtime'),app,base])try{fs.rmdirSync(dir)}catch{}
 return {ok:true}
}
if(require.main===module)try{
 const cmd=process.argv[2];
 const decode=i=>Buffer.from(process.argv[i]||'','base64').toString('utf8');
 const result=cmd==='survey'?survey():cmd==='install'||cmd==='live'?install(decode(3),cmd==='live',decode(4)):cmd==='finish'?finish():cmd==='remove'?remove():fail('不明な操作です。');
 process.stdout.write(JSON.stringify(result))
}catch(e){console.error(e.message);process.exitCode=1}
module.exports={survey,install,remove,dockRow,config,model,commit,json,noLink};
