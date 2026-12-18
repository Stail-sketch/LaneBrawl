'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const files=['panel.html','scene.html','dock.js','connect.js','battle.js','frames.js','tracker.cjs','riot-ca.pem'];
const valid=v=>typeof v==='string'&&/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/.test(v);
function newer(a,b){
 if(!valid(a)||!valid(b))return false;
 const x=a.split('.'),y=b.split('.');
 for(let i=0;i<3;i++)if(x[i]!==y[i])return +x[i]>+y[i];
 return false
}
function ensure(ok,msg='invalid'){if(!ok)throw new Error(msg)}
function atomic(file,body){
 const temp=file+'.new';fs.writeFileSync(temp,body);fs.renameSync(temp,file)
}
const max=4*1024*1024;
function check(body,cfg){
 ensure(Buffer.byteLength(body)<=max);
 const {payload,signature}=JSON.parse(body);
 ensure(typeof payload==='string'&&typeof signature==='string');
 const key=crypto.createPublicKey(cfg.publicKey);
 ensure(key.asymmetricKeyType==='ed25519'&&crypto.verify(null,Buffer.from(payload),key,Buffer.from(signature,'base64')),'signature');
 const obj=JSON.parse(payload);
 ensure(obj.app==='LaneBrawl'&&obj.format===1&&obj.repository===cfg.repository&&valid(obj.version));
 ensure(obj.files&&Object.keys(obj.files).length===files.length);
 for(const file of files){
  const text=obj.files[file];ensure(typeof text==='string'&&text.length>0);
  if(file.endsWith('.js')||file.endsWith('.cjs'))new vm.Script(text,{filename:file});
  if(file.endsWith('.html'))ensure(text.includes('connect.js')&&text.includes('battle.js'));
 }
 return obj
}
function dir(root,v){ensure(valid(v));return path.join(root,'versions',v)}
function verifyLocal(root,v,cfg){
 if(v===cfg.version)return root;
 const folder=dir(root,v);
 const obj=check(fs.readFileSync(path.join(folder,'signed.json'),'utf8'),cfg);
 ensure(obj.version===v);
 for(const f of files)ensure(fs.readFileSync(path.join(folder,f),'utf8')===obj.files[f]);
 return folder
}
function stage(root,body,cfg,v){
 const obj=check(body,cfg);ensure(obj.version===v);
 const dest=dir(root,v);
 if(fs.existsSync(dest)){
  verifyLocal(root,v,cfg);
  ensure(fs.readFileSync(path.join(dest,'signed.json'),'utf8')===body);
  return dest
 }
 fs.mkdirSync(path.dirname(dest),{recursive:true});
 const tmp=fs.mkdtempSync(path.join(path.dirname(dest),'.stage-'));
 try{
  for(const file of files)fs.writeFileSync(path.join(tmp,file),obj.files[file],{flag:'wx'});
  fs.writeFileSync(path.join(tmp,'signed.json'),body,{flag:'wx'});
  fs.renameSync(tmp,dest)
 }catch(e){fs.rmSync(tmp,{recursive:true,force:true});throw e}
 return dest
}
async function read(url,limit,signal,api=false){
 for(let hop=0;hop<5;hop++){
  const u=new URL(url);
  ensure(u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&
   (api?u.hostname==='api.github.com':['github.com','release-assets.githubusercontent.com','objects.githubusercontent.com','github-releases.githubusercontent.com'].includes(u.hostname)));
  const res=await fetch(u,{signal,redirect:'manual',headers:{'User-Agent':'LaneBrawl-Updater',Accept:api?'application/vnd.github+json':'application/octet-stream'}});
  if(!api&&[301,302,303,307,308].includes(res.status)){
   await res.body?.cancel();url=new URL(res.headers.get('location'),u);continue
  }
  ensure(res.status===200,res.status===404?'missing':'network');
  ensure(Number(res.headers.get('content-length')||0)<=limit);
  let size=0;const parts=[];
  for await(const chunk of res.body){size+=chunk.length;ensure(size<=limit);parts.push(chunk)}
  return Buffer.concat(parts).toString('utf8')
 }
 throw new Error('network')
}
async function latest(cfg,running,blocked,load=read){
 ensure(/^[\w.-]+\/[\w.-]+$/.test(cfg.repository));
 const signal=AbortSignal.timeout(25000);
 const info=JSON.parse(await load('https://api.github.com/repos/'+cfg.repository+'/releases/latest',1024*1024,signal,true));
 ensure(info.draft===false&&info.prerelease===false&&typeof info.tag_name==='string'&&info.tag_name.startsWith('v'));
 const version=info.tag_name.slice(1);ensure(valid(version));
 if(!newer(version,running))return null;
 ensure(!blocked||newer(version,blocked),'blocked');
 const asset=info.assets.find(a=>a.name==='LaneBrawl.update.json'&&a.state==='uploaded');
 ensure(asset&&asset.size<=max,'missingAsset');
 const body=await load('https://github.com/'+cfg.repository+'/releases/download/v'+version+'/LaneBrawl.update.json',max,signal);
 ensure(check(body,cfg).version===version);
 return {version,body}
}
module.exports={files,valid,newer,atomic,check,stage,verifyLocal,latest};
