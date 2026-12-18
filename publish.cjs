'use strict';
// Maintainer utility. Creates local artifacts only, never publishes to GitHub.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const updates=require('./updates.cjs');
const root=__dirname;
const repository='Stail-sketch/LaneBrawl';
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
function pwsh(command,input='',vars={}){
 return execFileSync(path.join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe'),
  ['-NoLogo','-NoProfile','-NonInteractive','-Command',"$ErrorActionPreference='Stop';"+command],
  {windowsHide:true,input,encoding:'utf8',env:{...process.env,...vars},stdio:['pipe','pipe','ignore']}).trim()
}
function key(init){
 const dir=path.join(process.env.LOCALAPPDATA,'LaneBrawlPublisher');
 const file=path.join(dir,'Stail-sketch-LaneBrawl.dpapi');
 const ps="Add-Type -AssemblyName System.Security; $bytes=[Convert]::FromBase64String([Console]::In.ReadToEnd());";
 if(!fs.existsSync(file)){
  if(!init)throw Error('Signing key not found. Use the original publisher Windows account.');
  fs.mkdirSync(dir,{recursive:true});
  const pair=crypto.generateKeyPairSync('ed25519');
  const der=pair.privateKey.export({format:'der',type:'pkcs8'});
  const blob=pwsh(ps+"[Console]::Write([Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Protect($bytes,$null,'CurrentUser')))",der.toString('base64'));
  fs.writeFileSync(file,blob,{flag:'wx'})
 }
 const secret=pwsh(ps+"[Console]::Write([Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Unprotect($bytes,$null,'CurrentUser')))",fs.readFileSync(file,'utf8'));
 return crypto.createPrivateKey({key:Buffer.from(secret,'base64'),format:'der',type:'pkcs8'})
}
function build(){
 const version=process.argv[2],cfgFile=path.join(root,'release.json');
 if(!updates.valid(version))throw Error('Usage: node publish.cjs 1.0.1');
 const init=process.argv.includes('--init')&&!fs.existsSync(cfgFile);
 const privateKey=key(init);
 const publicKey=crypto.createPublicKey(privateKey).export({type:'spki',format:'pem'});
 if(init)fs.writeFileSync(cfgFile,JSON.stringify({repository,version,enabled:true,publicKey},null,2)+'\n',{flag:'wx'});
 const cfg=JSON.parse(read('release.json'));
 if(cfg.publicKey!==publicKey||repository!==cfg.repository)throw Error('Publisher mismatch');
 const target={...cfg,version,enabled:true};
 const files=Object.fromEntries(updates.files.map(f=>[f,read(f)]));
 const payload=JSON.stringify({app:'LaneBrawl',format:1,repository,version,files});
 const body=JSON.stringify({payload,signature:crypto.sign(null,Buffer.from(payload),privateKey).toString('base64')});
 updates.check(body,target);
 const out=path.resolve(process.argv[3]&&!process.argv[3].startsWith('--')?process.argv[3]:path.join(root,'dist',version));
 fs.mkdirSync(out,{recursive:true});
 const staging=fs.mkdtempSync(path.join(out,'.build-'));
 const zip=name=>pwsh("Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::CreateFromDirectory($env:LB_STAGE,$env:LB_ZIP)",'',{LB_STAGE:staging,LB_ZIP:path.join(out,name)});
 const base=['loader.js','dock.html','overlay.html','service.cjs','updates.cjs','lane.lua','README.md',...updates.files];
 try{
  for(const f of base)fs.copyFileSync(path.join(root,f),path.join(staging,f));
  fs.writeFileSync(path.join(staging,'release.json'),JSON.stringify(target,null,2)+'\n');
  zip('LaneBrawl-Windows-v'+version+'.zip');
  fs.writeFileSync(path.join(out,'LaneBrawl.update.json'),body,{flag:'wx'});
  for(const f of ['publish.cjs','.gitignore','PUBLISH.md'])fs.copyFileSync(path.join(root,f),path.join(staging,f));
  zip('LaneBrawl-GitHub-v'+version+'.zip');
  console.log('Built v'+version+' in '+out)
 }finally{fs.rmSync(staging,{recursive:true,force:true})}
}
try{build()}catch(e){console.error('Build failed:',e.message);process.exitCode=1}
