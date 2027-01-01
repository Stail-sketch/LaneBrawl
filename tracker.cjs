'use strict';
const fs=require('node:fs'),path=require('node:path'),https=require('node:https'),crypto=require('node:crypto');
const managed=typeof process.send==='function';
const root=managed?process.cwd():__dirname;
const queue='RANKED_SOLO_5x5',tiers=['IRON','BRONZE','SILVER','GOLD','PLATINUM','EMERALD','DIAMOND','MASTER','GRANDMASTER','CHALLENGER'];
const day=ms=>new Date(ms+32400000).toISOString().slice(0,10);
const hash=s=>crypto.createHash('sha256').update(s).digest('hex').slice(0,20);
function fault(code){throw new Error(code)}
function normalize(row){
 if(!row||!row.tier||row.tier==='NONE'||row.tier==='UNRANKED')return {rank:'UNRANKED',lp:null,total:null,w:null,l:null};
 const i=tiers.indexOf(row.tier),div=row.rank||row.division,j=['IV','III','II','I'].indexOf(div);
 if(i<0||i<7&&j<0||![row.wins,row.losses,row.leaguePoints].every(n=>Number.isSafeInteger(n)&&n>=0))fault('format');
 return {rank:row.tier+(i>=7?'':' '+div),lp:row.leaguePoints,total:i>=7?2800+row.leaguePoints:i*400+j*100+row.leaguePoints,w:row.wins,l:row.losses};
}
function request(hostname,route,options){
 return new Promise((ok,bad)=>{
  const req=https.get({hostname,path:route,method:'GET',agent:false,...options},res=>{
   if(res.statusCode!==200){
    res.resume();const err=new Error('HTTP'+res.statusCode);
    err.delay=Number(res.headers['retry-after'])||0;bad(err);return
   }
   let body='';res.setEncoding('utf8');res.on('data',d=>{body+=d;if(body.length>12000000)req.destroy(new Error('limit'))});
   res.on('error',bad);res.on('end',()=>{try{ok(JSON.parse(body))}catch{bad(new Error('format'))}})
  });req.on('error',bad);
  const timer=setTimeout(()=>req.destroy(new Error('timeout')),8000);req.on('close',()=>clearTimeout(timer))
 })
}
// Read only install locations known to Riot. Never put file contents, paths,
// credentials or raw API errors in the OBS snapshot.
function clientDirs(env=process.env,read=fs.readFileSync){
 const dirs=new Map();
 function add(raw){
  if(typeof raw!=='string')return;
  const p=raw.trim().replace(/[\\/]+$/,'');
  if(!/^[a-z]:[\\/]/i.test(p)||/[\0\r\n]/.test(p))return;
  const folder=path.win32.normalize(p);
  dirs.set(folder.toLowerCase(),folder)
 }
 add(env.LANE_LOL_DIR);
 const base=path.join(env.ProgramData||'C:/ProgramData','Riot Games');
 const live='league_of_legends.live';
 try{
  const text=read(path.join(base,'Metadata',live,live+'.product_settings.yaml'),'utf8').replace(/^\uFEFF/,'');
  const raw=text.match(/^[ \t]*product_install_full_path:[ \t]*("[^"\r\n]*"|'[^'\r\n]*'|[^#\r\n]+)/m)?.[1]?.trim();
  if(raw?.startsWith('"')){try{add(JSON.parse(raw))}catch{add(raw.slice(1,-1))}}
  else add(raw?.replace(/^'|'$/g,''))
 }catch{}
 try{
  const meta=JSON.parse(read(path.join(base,'RiotClientInstalls.json'),'utf8').replace(/^\uFEFF/,''));
  for(const folder of Object.keys(meta.associated_client||{})){
   if(/[\\/]League of Legends[\\/]*$/i.test(folder))add(folder)
  }
 }catch{}
 add('C:/Riot Games/League of Legends');
 return [...dirs.values()]
}
function findClient(dirs=clientDirs(),read=fs.readFileSync,exists=fs.existsSync){
 let installed=false,problem,stale;
 for(const folder of dirs){
  if(exists(path.join(folder,'LeagueClient.exe')))installed=true;
  let lock;
  try{lock=read(path.join(folder,'lockfile'),'utf8').replace(/^\uFEFF/,'').trim().split(':')}
  catch(e){if(!['ENOENT','ENOTDIR'].includes(e.code))problem='access';continue}
  const [app,pid,port,token,protocol]=lock;
  if(lock.length!==5||app!=='LeagueClient'||protocol!=='https'||!/^\d+$/.test(pid)||
     !/^\d+$/.test(port)||+port<1||+port>65535||!token){problem='lock';continue}
  // A moved installation may leave a well-formed but dead lockfile behind.
  const candidate={port:+port,token};
  try{process.kill(+pid,0)}catch(e){
   if(e.code==='ESRCH'){stale=candidate;continue}
  }
  return candidate
 }
 if(stale)return stale;
 fault(problem||(installed?'waiting':'location'))
}
function localClient(){
 const {port,token}=findClient();
 const ca=fs.readFileSync(path.join(__dirname,'riot-ca.pem'));
 return route=>request('127.0.0.1',route,{port,auth:'riot:'+token,ca,rejectUnauthorized:true,checkServerIdentity:(_,cert)=>cert.subject?.CN==='rclient'?undefined:new Error('identity')})
}
function failure(e,isWeb){
 const k=e.message;
 if(['waiting','location','access','lock','login','config','pending','format'].includes(k))return k;
 if(k==='HTTP429')return 'rate';
 if(['HTTP403','HTTP401'].includes(k))return isWeb?'key':'auth';
 if(k==='identity'||/CERT|SSL|TLS|ISSUER|SELF_SIGNED/.test(e.code||''))return 'certificate';
 if(!isWeb&&['ECONNREFUSED','ECONNRESET','ETIMEDOUT'].includes(e.code))return 'client';
 return 'offline'
}

async function local(){
 const get=localClient();
 let user;
 try{user=await get('/lol-summoner/v1/current-summoner')}
 catch(e){if(['HTTP404','HTTP503'].includes(e.message))fault('login');throw e}
 if(!user?.puuid)fault('login');
 let stats;
 try{stats=await get('/lol-ranked/v1/current-ranked-stats')}
 catch(e){if(['HTTP404','HTTP503'].includes(e.message))fault('pending');throw e}
 const rows=stats?.queues;
 if(!Array.isArray(rows)&&!stats?.queueMap)fault('format');
 const r=normalize((Array.isArray(rows)?rows.find(q=>q.queueType===queue):null)??stats.queueMap?.[queue]);
 return {account:hash('local'+user.puuid),r,source:'League Client API',history:async()=>{
  const data=await get('/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=0&endIndex=19');
  const list=[];
  for(const match of data.games.games){
   if(match.queueId!==420)continue;
   const id=match.participantIdentities?.find(a=>a.player?.puuid===user.puuid)?.participantId;
   const p=match.participants?.find(a=>a.participantId===id)?.stats;
   if(!p||typeof p.win!=='boolean'||p.gameEndedInEarlySurrender||match.endOfGameResult==='Abort')continue;
   list.push({end:match.gameCreation+match.gameDuration*1000,win:p.win})
  }
  return list
 }}
}
const routes={jp1:'asia',kr:'asia',na1:'americas',br1:'americas',la1:'americas',la2:'americas',euw1:'europe',eun1:'europe',tr1:'europe',ru:'europe',me1:'europe',oc1:'sea',sg2:'sea',vn2:'sea',tw2:'sea'};
let cached;
async function web(){
 const key=process.env.RIOT_API_KEY,platform=(process.env.LANE_PLATFORM||'jp1').toLowerCase(),cluster=routes[platform];
 if(!key||typeof cluster!=='string')fault('config');
 const get=(reg,url)=>request(reg+'.api.riotgames.com',url,{headers:{'X-Riot-Token':key}});
 let name=process.env.LANE_RIOT_ID;
 if(!name){const u=await localClient()('/lol-summoner/v1/current-summoner');name=u.gameName+'#'+u.tagLine}
 const parts=name.split('#');if(parts.length!==2||parts.some(v=>!v))fault('config');
 if(!cached||cached.name!==name){
  const data=await get(cluster,'/riot/account/v1/accounts/by-riot-id/'+parts.map(encodeURIComponent).join('/'));
  if(!data.puuid)fault('config');cached={name,id:encodeURIComponent(data.puuid)}
 }
 const id=cached.id,rows=await get(platform,'/lol/league/v4/entries/by-puuid/'+id);
 if(!Array.isArray(rows))fault('format');
 return {account:hash('web'+id),r:normalize(rows.find(q=>q.queueType===queue)),source:'Riot Web API',history:async()=>{
  const ids=await get(cluster,'/lol/match/v5/matches/by-puuid/'+id+'/ids?queue=420&count=6');
  const list=[];
  for(const mid of ids){
   const {info}=await get(cluster,'/lol/match/v5/matches/'+encodeURIComponent(mid));
   const p=info.participants?.find(a=>a.puuid===decodeURIComponent(id));if(info.queueId===420&&p&&!p.gameEndedInEarlySurrender)list.push({end:info.gameEndTimestamp,win:p.win})
  }
  return list
 }}
}
function begin(session,now){return {session,date:day(now),since:now,w:0,l:0,s:0,net:0,event:null,seq:0,rank:null,lp:null,base:null,last:null}}
const resetDefaults={resetOnStart:true,resetDaily:true,resetMinute:0,scheduleSince:0};
function resetDue(s,now,pref=resetDefaults){
 if(!pref.resetDaily)return false;
 // Compare against the most recent JST boundary, even after a sleep or offline period.
 const offset=32400000-pref.resetMinute*60000;
 const boundary=Math.floor((now+offset)/86400000)*86400000-offset;
 return boundary>Math.max(s.since,pref.scheduleSince||0)
}
function clearToday(s,now,rebase=false){
 const fresh=begin(s.session,now);
 if(!s.last)return fresh;
 const {account,source,last,updated,rank,lp}=s;
 return {...fresh,account,source,last,updated,rank,lp,base:last.total,rebase}
}
function restore(old,sid,now,pref){
 if(!old||!Number.isFinite(old.since)||old.session!==sid&&pref.resetOnStart)return begin(sid,now);
 const s={...old,session:sid};
 return resetDue(s,now,pref)?clearToday(s,now,true):s
}
function delta(old,r){
 if(old===null||old.w===null||r.w===null)return [0,0];
 return [r.w-old.w,r.l-old.l]
}
function update(s,sample,history,now,pref=resetDefaults){
 const {account,source,r}=sample;
 if(resetDue(s,now,pref)||s.account&&s.account!==account)s=begin(s.session,now);
 const prev=s.last;
 if(prev&&r.w===null&&prev.w!==null)fault('pending');
 const [dw,dl]=delta(prev,r);
 if(dw<0||dl<0)s=begin(s.session,now);
 const first=!s.last||s.last.total===null||s.rebase;
 s.date=day(now);s.rebase=false;
 if(first)s.base=r.total;
 const oldNet=s.net;
 if(!first&&dw+dl>0){
  const before={w:s.w,l:s.l,s:s.s,net:s.net,rank:s.rank,lp:s.lp,seasonW:prev.w,seasonL:prev.l};
  let order=history.filter(h=>h.end>=s.since-3000).sort((a,b)=>b.end-a.end).slice(0,dw+dl).reverse().map(h=>h.win?1:-1);
  if(order.length!==dw+dl||order.filter(x=>x===1).length!==dw){
   order=dw&&dl?[]:Array(minCount(dw+dl)).fill(dw?1:-1)
  }
  s.w+=dw;s.l+=dl;
  if(!order.length)s.s=0;
  for(const d of order)s.s=s.s*d>0?s.s+d:d;
  const last=order.at(-1)||0;
  const up=r.total>prev.total;
  const mode=r.rank!==prev.rank?(up?'up':'down'):last>0?'win':last<0?'loss':'sync';
  s.event={at:now,before,mode,seq:++s.seq,diff:r.total-s.base-oldNet,dir:last,previous:prev.rank,oldLP:prev.lp};
 }
 s.net=r.total===null?0:r.total-s.base;s.rank=r.rank;s.lp=r.lp;s.account=account;s.source=source;s.last=r;s.updated=now;
 return s
}
function minCount(n){return Math.min(n,500)}
function publicView(s,status){
 const {date,since,w,l,s:streak,net,rank,lp,updated,source,event}=s;
 return {date,since,w,l,s:streak,net,rank,lp,seasonW:s.last?.w??null,seasonL:s.last?.l??null,
  updated,source,event,status,heartbeat:Date.now()}
}
function writeAtomic(file,body){
 const tmp=file+'.new';fs.writeFileSync(tmp,body,'utf8');fs.renameSync(tmp,file)
}
// The OBS process owns one timeline. Daily resets and scene reloads keep its history.
// Times are in seconds. Each row is combat, small, medium, rare (min/max).
const intervals=[
 [[60,120],[300,600],[1200,1800],[3600,7200]],
 [[30,60],[120,300],[600,900],[1800,3600]],
 [[20,40],[60,180],[300,600],[1200,2400]],
 [[10,30],[30,90],[180,300],[600,1200]]
];
const validIntensity=n=>Number.isInteger(n)&&n>=0&&n<intervals.length;
const lanePools=[
 ['blast','hunt','dodge','miss','run','tie','hero','shy','aggro','kind','star'],
 ['rest','nap','drop','ledge','clumsy','lazy','taunt','fake','desert','friends'],
 ['charge','crowd','save','duel','fans','peace'],
 ['giant','shells','disco','race','comet','domino','clean','spy','party','riot'],
 ['golden']
];
function laneScheduler(previous,now,level,rng=Math.random){
 const pick=list=>list[Math.floor(rng()*list.length)];
 const next=(i,at)=>{
  const [lo,hi]=i===4?[10800,21600]:intervals[plan.level][i];
  return at+lo+Math.floor(rng()*(hi-lo+1))
 };
 const plan=previous?.format===1&&validIntensity(previous.level)&&previous.due?.length===5?
  previous:{format:1,level,seed:Math.floor(rng()*100000),due:[],used:{},recent:[],clip:null,free:0,resultAt:0};
 if(!plan.due.length)plan.due=lanePools.map((_,i)=>next(i,now));
 function step(at,power,event,streak,extras=false){
  let changed=false;
  if(power!==plan.level){
   plan.level=power;
   for(let i=0;i<4;i++)plan.due[i]=next(i,at);
   changed=true
  }
  if(event?.at&&event.at>plan.resultAt){
   plan.resultAt=event.at;plan.clip=null;
   plan.free=event.at/1000+4.28+30;
   changed=true
  }
  if(at<plan.free)return changed;
  const start=at+1.25; // publish ahead of both browser sources' polling intervals
  for(let i=4;i>=0;i--){
   if(at<plan.due[i])continue;
   const pool=extras&&i===3?[...lanePools[i],"pickup"]:lanePools[i];
   const eligible=pool.filter(k=>plan.used[k]==null||
    (i<3&&start-plan.used[k]>=[0,600,1800][i]));
   plan.due[i]=next(i,at);changed=true;
   if(!eligible.length||i===4&&rng()>=.25)continue;
   const fresh=eligible.filter(k=>!plan.recent.includes(k));
   const key=pick(fresh.length?fresh:eligible);
   const side=rng()<.5+Math.max(-.28,Math.min(.28,(streak||0)*.06))?1:-1;
   const dur=[2.7,4.2,4.4,5.4,6.5][i];
   const clip={key,start,side,dur,seq:Math.floor(rng()*1000),sides:[]};
   const mark=k=>{plan.used[k]=start;plan.recent=[k,...plan.recent].slice(0,5)};
   mark(key);
   // A pair counts as a single small event. Each participant gets its own cooldown.
   if(i===1&&power>=2&&!['taunt','fake'].includes(key)&&rng()<(power===3?.8:.35)){
    const other=eligible.filter(k=>k!==key&&!['taunt','fake'].includes(k));
    if(other.length){
     const second=pick(other);mark(second);plan.used[second]=start+.4;
     clip.sides=[{key,side,start,dur:4},{key:second,side:-side,start:start+.4,dur:3.8}];
     clip.key=''
    }
   }
   plan.clip=clip;plan.free=start+dur+4;
   // Keep delayed categories due, but leave a few seconds between scenes.
   break
  }
  return changed
 }
 return {plan,step,snapshot:at=>({seed:plan.seed,clip:plan.clip&&at<plan.clip.start+plan.clip.dur?plan.clip:null})}
}
const {titles,colors}=require('./frames.js');
const frameCount=titles.length;
const validFrame=n=>Number.isInteger(n)&&n>=0&&n<frameCount;
const validTime=n=>Number.isInteger(n)&&n>=5&&n<=600;
const validMode=m=>['auto','today','season'].includes(m);
// Optional data lives outside every installation and signed version folder.
// The UI receives only allowlisted values. No local code, paths or URLs.
function personalSkin(local=process.env.LOCALAPPDATA){
 const file=local&&path.join(local,'LaneBrawl','Personal','skin.json');
 let stamp='',cached=null;
 return ()=>{
  if(!file)return null;
  try{
   const stat=fs.lstatSync(file);
   if(!stat.isFile()||stat.size>512*1024)return null;
   const next=[stat.mtimeMs,stat.ino,stat.size].join('-');
   if(stamp===next)return cached;
   stamp=next;cached=null;
   const raw=fs.readFileSync(file,'utf8');
   const {format,name,family,palette,units,positions,background,font,pixel}=JSON.parse(raw);
   const colorsOK=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(x=>typeof x==='string'&&/^#[\da-f]{6}$/i.test(x));
   const text=s=>typeof s==='string'&&/^[\p{L}\p{N} ._-]{1,42}$/u.test(s);
   if(format!==1||!text(name)||!text(family)||!colorsOK(palette,13)||!colorsOK(units,7)||
      !Array.isArray(positions)||positions.length!==26||!positions.every(n=>Number.isInteger(n)&&n>0&&n<=640))return null;
   if(typeof background!=='string'||typeof font!=='string')return null;
   const webp=value=>{
    if(typeof value!=='string')return false;
    const b=Buffer.from(value,'base64');
    return b.length>=30&&b.toString('base64')===value&&b.toString('latin1',0,4)==='RIFF'&&b.readUInt32LE(4)===b.length-8&&
     b.toString('latin1',8,16)==='WEBPVP8X'&&!(b[20]&2)&&b.readUIntLE(24,3)===1279&&b.readUIntLE(27,3)===607
   };
   if(!webp(background))return null;
   const f=Buffer.from(font,'base64');
   let bitmap;
   if(pixel!==undefined){
    const {colors,glyphs,sheet}=pixel;
    if(!Array.isArray(colors)||colors.length!==4||!colors.every(row=>colorsOK(row,4)))return null;
    const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 +-%./';
    if(!glyphs||Object.keys(glyphs).length!==alphabet.length)return null;
    for(const key of alphabet){
     const rows=glyphs[key];
     if(!Array.isArray(rows)||rows.length<5||rows.length>16||
        !rows.every(row=>typeof row==='string'&&/^[.x]{1,16}$/.test(row)&&row.length===rows[0].length))return null
    }
    if(sheet!==undefined&&!webp(sheet))return null;
    bitmap={colors,glyphs,sheet}
   }
   // Only the supported, unmodified fallback typeface may be loaded.
   if(f.length&&(f.toString('base64')!==font||crypto.createHash('sha256').update(f).digest('hex')!=='d64afc0547059dd2e4a78da48bda0aba0a9901be58c7f8c201a8b2b6b4492cc8'))return null;
   cached={id:hash(raw),format,name,family,palette,units,positions,background,font,...(bitmap?{pixel:bitmap}:{})};
   return cached
  }catch{cached=null;stamp='';return null}
 }
}
function frameControl(folder,publish,manual){
 const file=path.join(folder,'frame.json');
 const pref={frame:0,displayMode:'auto',todaySec:60,seasonSec:30,intensity:1,colors:colors.initial,skinMode:1,...resetDefaults,cycleStart:Date.now(),control:null};
 try{
  const p=JSON.parse(fs.readFileSync(file,'utf8'));
  if(validIntensity(p.intensity))pref.intensity=p.intensity;
  if([0,1,2].includes(p.skinMode))pref.skinMode=p.skinMode;
  if(colors.valid(p.colors))pref.colors=p.colors;
  if(validFrame(p.frame))pref.frame=p.frame;
  if(validMode(p.displayMode))pref.displayMode=p.displayMode;
  for(const k of ['todaySec','seasonSec'])if(validTime(p[k]))pref[k]=p[k];
  for(const k of ['resetOnStart','resetDaily'])if(typeof p[k]==='boolean')pref[k]=p[k];
  if(Number.isInteger(p.resetMinute)&&p.resetMinute>=0&&p.resetMinute<1440)pref.resetMinute=p.resetMinute;
  if(Number.isSafeInteger(p.scheduleSince)&&p.scheduleSince>=0)pref.scheduleSince=p.scheduleSince;
 }catch{}
 const token=crypto.randomBytes(24).toString('hex');
 const server=require('node:http').createServer({maxHeaderSize:4096,requestTimeout:3000},(req,res)=>{
  const origin=req.headers.origin;
  const choice=req.url.slice(token.length+2);
  const fields=choice.split('/');
  const frame=Number(fields[0]);
  const config={frame,skinMode:pref.skinMode,colors:pref.colors,intensity:pref.intensity,displayMode:pref.displayMode,todaySec:pref.todaySec,seasonSec:pref.seasonSec};
  for(const key of Object.keys(resetDefaults))config[key]=pref[key];
  const done=code=>{res.writeHead(code,{'Connection':'close','Cache-Control':'no-store'});res.end()};
  if(!pref.control||req.headers.host!=='127.0.0.1:'+pref.control.port||
     !['null','file://'].includes(origin)||!req.url.startsWith('/'+token+'/'))return done(403);
  const reset=/^reset\/\d{1,16}$/.test(choice);
  const action=reset||choice==='check'||/^fault\/\d+\.\d+\.\d+$/.test(choice);
  if(!action&&(!validFrame(frame)||String(frame)!==fields[0]))return done(403);
  if(!action&&fields.length!==1){
   if(![4,7,8,9,10].includes(fields.length)||!validMode(fields[1]))return done(403);
   config.displayMode=fields[1];
   for(const [i,k] of [[2,'todaySec'],[3,'seasonSec']]){
    const n=Number(fields[i]);
    if(!validTime(n)||String(n)!==fields[i])return done(403);
    config[k]=n
   }
   if(fields.length===10){
    if(!/^[012]$/.test(fields[9]))return done(403);
    config.skinMode=Number(fields[9])
   }
   if(fields.length>=9){
    if(!colors.valid(fields[8]))return done(403);
    config.colors=fields[8]
   }
   if(fields.length>=8){
    if(!/^[0-3]$/.test(fields[7]))return done(403);
    config.intensity=Number(fields[7])
   }
   if(fields.length>=7){
    const minute=Number(fields[6]);
    if(!/^[01]$/.test(fields[4])||!/^[01]$/.test(fields[5])||
       !Number.isInteger(minute)||minute<0||minute>=1440||String(minute)!==fields[6])return done(403);
    config.resetOnStart=fields[4]==='1';config.resetDaily=fields[5]==='1';config.resetMinute=minute;
    // An edit is effective going forward, never retroactively.
    if(pref.resetMinute!==minute||pref.resetDaily!==config.resetDaily)config.scheduleSince=Date.now()
   }
  }
  res.setHeader('Access-Control-Allow-Origin',origin);
  if(req.method==='OPTIONS'){
   res.setHeader('Access-Control-Allow-Methods','POST');
   res.setHeader('Access-Control-Allow-Private-Network','true');
   return done(204)
  }
  if(req.method!=='POST'||req.headers['transfer-encoding']||Number(req.headers['content-length']||0)!==0)return done(405);
  if(reset){
   if(!manual)return done(503);
   try{return done(manual(Number(fields[1]))?204:409)}catch{return done(500)}
  }
  if(action){
   if(!process.send)return done(503);
   process.send(choice==='check'?{type:'check'}:{type:'uiFault',version:fields[1]});return done(204)
  }
  try{writeAtomic(file,JSON.stringify(config))}catch{return done(500)}
  if(['displayMode','todaySec','seasonSec'].some(k=>config[k]!==pref[k]))pref.cycleStart=Date.now();
  Object.assign(pref,config);publish();done(204)
 });
 server.maxConnections=8;server.setTimeout(4000);
 server.on('error',()=>{pref.control=null;publish()});
 server.listen(0,'127.0.0.1',()=>{
  pref.control={port:server.address().port,token};publish()
 });
 return {pref,server}
}
async function main(){
 const pid=Number(process.argv[2]),sid=process.argv[3];
 if(!Number.isSafeInteger(pid)||pid<1||!sid||!/^\d+-\d+$/.test(sid))return;
 const sessionFile=path.join(root,'session.json'),display=path.join(root,'live-state.js');
 let old;
 try{old=JSON.parse(fs.readFileSync(sessionFile,'utf8'))}catch{}
 let status='starting',next=0,busy=false;
 const {pref}=frameControl(root,publish,manual);
 const readSkin=personalSkin();
 let s=restore(old,sid,Date.now(),pref);
 const lane=laneScheduler(old?.session===sid?old.lanePlan:null,Date.now()/1000,pref.intensity);
 const serialize=value=>JSON.stringify({...value,lanePlan:lane.plan});
 if(managed){
  process.once('disconnect',()=>process.exit(0));
  if(Number(process.env.LANE_CYCLE)>0)pref.cycleStart=Number(process.env.LANE_CYCLE)
 }
 function publish(){
  try{
   const data={...publicView(s,status),...pref,lane:lane.snapshot(Date.now()/1000)};
   const skin=readSkin();
   if(skin)data.skin=skin;
   if(process.send)process.send({type:'snapshot',data});
   else writeAtomic(display,'window.LANE_STATE='+JSON.stringify(data)+';')
  }catch{}
 }
 function save(advanced=false){
  if(!advanced)lane.step(Date.now()/1000,pref.intensity,s.event,s.s,pref.skinMode!==0&&!!readSkin()?.pixel?.sheet);
  try{writeAtomic(sessionFile,serialize(s))}catch{status='storage'}publish()}
 function manual(expected){
  if(expected!==s.since)return false;
  const fresh=clearToday(s,Math.max(Date.now(),s.since+1),status!=='ok');
  writeAtomic(sessionFile,serialize(fresh));
  s=fresh;next=0;publish();return true
 }
 const source=process.env.RIOT_API_KEY?web:local;
 async function refresh(){
  if(busy)return;
  busy=true;
  try{
   const initial=s,resp=await source();
   let records=[];const [a,b]=delta(s.last,resp.r);
   if(a>0&&b>0){try{records=await resp.history()}catch(err){if(err.delay)next=Date.now()+err.delay*1000}}
   if(initial!==s||resetDue(s,Date.now(),pref)){next=0;return}
   const wasReady=s.last?.w!=null;
   s=update(s,resp,records,Date.now(),pref);
   if(!wasReady&&s.last?.w!=null)pref.cycleStart=Date.now();
   status='ok';save();
   next=Math.max(next,Date.now()+(source===web?20000:8500))
  }catch(e){
   status=failure(e,source===web);
   next=Date.now()+Math.max((status==='key'?60:status==='rate'?60:['waiting','location','login','access','lock','client','pending'].includes(status)?5:12),Number(e.delay)||0)*1000;
   publish()
  }finally{busy=false}
 }
 function tick(){
  // Only the supervisor polls OBS in managed mode. Older supervisors
  // interpret a worker exiting first (even with code 0) as a failed update.
  if(!managed){
   try{process.kill(pid,0)}catch(e){if(e.code!=='EPERM')process.exit(0)}
  }
  const now=Date.now();
  if(resetDue(s,now,pref)){
   s=clearToday(s,now,status!=='ok'||now-(s.updated||0)>30000);
   next=0;save()
  }
  if(lane.step(now/1000,pref.intensity,s.event,s.s,pref.skinMode!==0&&!!readSkin()?.pixel?.sheet))save(true);
  if(now>=next)void refresh()
 }
 save();
 tick();setInterval(tick,1000);setInterval(publish,5000)
}
if(require.main===module)main().catch(()=>process.exit(2));
module.exports={personalSkin,intervals,laneScheduler,lanePools,clientDirs,findClient,failure,main,local,web,normalize,begin,day,delta,update,publicView,frameControl,restore,clearToday,resetDue,resetDefaults};

