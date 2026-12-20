'use strict';
const fs=require('node:fs'),path=require('node:path'),net=require('node:net');
const {execFileSync}=require('node:child_process');
const {commit,noLink,json}=require('./register.cjs'),sl=require('./sl-scenes.cjs');
const base=path.join(process.env.LOCALAPPDATA,'Programs','Lane Brawl Streamlabs');
const manifest=path.join(base,'install.json');
const mutable=['panel.html','dock.js','connect.js','frames.js','battle.js','scene.html','tracker.cjs','riot-ca.pem'];
const files=['register.cjs','sl-scenes.cjs','sl-host.cjs','sl-install.cjs','StreamlabsTray.exe','RemoveStreamlabs.exe',
 ...[...mutable,'service.cjs','updates.cjs','release.json','loader.js','overlay.html','dock.html','runtime/node.exe','runtime/LICENSE'].map(f=>'app/'+f)];
function check(){
 for(const dir of [base,path.join(base,'app'),path.join(base,'app','runtime'),manifest])noLink(dir);
 if(!fs.existsSync(manifest)){
  if(fs.existsSync(base)&&fs.readdirSync(base).length)throw Error('インストール先に別のファイルがあります。');
  return null
 }
 const m=json(fs.readFileSync(manifest,'utf8'));
 if(m.product!=='LaneBrawlSL'||!Number.isInteger(m.port)||m.port<1024||m.port>65535||!Array.isArray(m.collections))throw Error('インストール情報を確認できません。');
 return m
}
function closed(){
 const task=path.join(process.env.SystemRoot,'System32','tasklist.exe');
 const output=execFileSync(task,['/FO','CSV','/NH'],{windowsHide:true,timeout:10000});
 return !/"Streamlabs (?:OBS|Desktop)\.exe"/i.test(output.toString('latin1'))
}
function freePort(port){
 return new Promise((resolve,reject)=>{
  const s=net.createServer();s.once('error',()=>reject(Error('使用中のポートです。Lane Brawl の常駐アプリを終了して再試行してください。')));
  s.listen(port,'127.0.0.1',()=>{const n=s.address().port;s.close(()=>resolve(n))})
 })
}
async function install(id,scene,running){
 const old=check(),port=await freePort(old?.port||0);
 const info={product:'LaneBrawlSL',port,collections:old?.collections||[]};
 const ops=files.map(f=>({file:path.join(base,f),source:path.join(__dirname,f)}));
 for(const op of ops){
  if(/(panel\.html|dock\.js)$/.test(op.source)){
   op.data=fs.readFileSync(op.source,'utf8').replaceAll('OBS起動時','Streamlabs 起動時').replaceAll('OBS の「ツール」→「スクリプト」に lane.lua が登録されているか確認してください。','通知領域から Lane Brawl を開き直してください。').replaceAll('OBSスクリプト待ち','Streamlabs 起動待ち').replaceAll('OBS','Streamlabs');
   delete op.source
  }
 }
 let model,automatic=false;
 const live=running||!closed();
 if(id&&scene){
  model=sl.load(id);
  if(!model.data.scenes.items.some(s=>s.id===scene)||model.m.activeId!==id)throw Error('追加先が変わりました。もう一度選択してください。');
  if(!info.collections.includes(id))info.collections.push(id);
  if(!live&&!model.data.dualOutputMode){
   ops.push(...sl.change(model,scene,port));automatic=true
  }
 }
 ops.push({file:manifest,data:JSON.stringify(info)});
 if(automatic&&!closed())throw Error('Streamlabs Desktop が起動しました。もう一度お試しください。');
 commit(ops);
 return {automatic,live,url:sl.urlFor(port)}
}
async function attach(id,scene){
 const info=check(),url=sl.urlFor(info.port);
 // Wait for the tray's listener before asking the editor to load the browser source.
 for(let n=0;n<24;n++){
  try{
   const resp=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(700)});
   if(!resp.ok||!(await resp.text()).includes('data-view="overlay"'))break
  }catch{await new Promise(r=>setTimeout(r,250));continue}
  const model=sl.load(id);
  if(model.m.activeId===id&&info.collections.includes(id))
   return {automatic:await sl.liveAdd(model,scene,info.port),live:true,url};
  break
 }
 return {automatic:false,live:true,url}
}
function remove(){
 const info=check();if(!info)return {};
 if(!closed())throw Error('Streamlabs Desktop を終了してから削除してください。');
 for(const id of info.collections){
  if(!/^[0-9a-f-]{36}$/i.test(id)||!fs.existsSync(path.join(process.env.APPDATA,'slobs-client','SceneCollections',id+'.json')))continue;
  let model;
  try{model=sl.load(id)}catch{continue}
  const changes=sl.change(model,null,info.port,true);
  if(changes.length)commit(changes)
 }
 const versions=path.join(base,'app','versions');noLink(versions);
 const unlink=p=>{noLink(p);if(fs.existsSync(p))fs.unlinkSync(p)};
 if(fs.existsSync(versions))for(const v of fs.readdirSync(versions)){
  if(!/^\d+\.\d+\.\d+$/.test(v))continue;
  const dir=path.join(versions,v);noLink(dir);
  for(const name of [...mutable,'signed.json'])unlink(path.join(dir,name));
  try{fs.rmdirSync(dir)}catch{}
 }
 for(const f of [...files,'app/frame.json','app/session.json','app/installed.json','app/live-state.js'])unlink(path.join(base,f));
 unlink(manifest);
 for(const dir of ['app/versions','app/runtime','app',''])try{fs.rmdirSync(path.join(base,dir))}catch{}
 return {}
}
async function run(){
 const [, ,cmd,val]=process.argv;
 if(cmd==='survey'){
  try{return sl.survey(check()?.port)}catch{return {names:['URL をコピーして手動で追加'],ids:[''],file:'',collection:'手動設定',selected:0}}
 }
 if(cmd==='remove')return remove();
 if(cmd!=='install'&&cmd!=='attach')throw Error('操作が不明です。');
 const {file,scene,live}=JSON.parse(Buffer.from(val,'base64').toString('utf8'));
 if(cmd==='attach')return attach(file,scene);
 return install(file,scene,live)
}
if(require.main===module)run().then(x=>process.stdout.write(JSON.stringify(x))).catch(e=>{console.error(e.message);process.exitCode=1});
