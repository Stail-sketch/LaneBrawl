'use strict';
function makeDock(view){
 const id=k=>document.getElementById(k);
 const label={starting:'接続を確認中',waiting:'LoLの起動待ち',ok:'接続中',key:'APIキーを確認',config:'Riot IDを確認',rate:'取得制限・再試行中',pending:'ランク反映待ち',offline:'再接続中',storage:'保存先を確認',off:'OBSスクリプト待ち'};
 Object.assign(label,{location:'LoLの場所を確認',access:'読み取り不可',lock:'起動処理中',login:'ログイン待ち',auth:'再認証待ち',certificate:'証明書エラー',client:'LoL応答待ち',format:'戦績の形式を確認'});
 const tips={
  off:'OBS-01　集計プログラムの応答がありません。OBSの「ツール → スクリプト」に lane.lua が登録されているか確認してください。',
  location:'LOL-01　LoLの場所を特定できません。インストール先を確認してください。別の場所なら LANE_LOL_DIR で指定できます。',
  waiting:'LOL-02　LoLの起動情報がありません。Riot Client から League of Legends を開いてください。',
  access:'LOL-03　LoLの起動情報を読み取れません。OBSとLoLを同じWindowsユーザー・同じ権限で実行してください。',
  lock:'LOL-04　起動情報を確認中です。自動的に再試行します。',
  login:'LOL-05　クライアントを検出しました。ログイン後、ホームが表示されるまでお待ちください。',
  client:'LOL-06　起動情報はありますがLoLから応答がありません。自動で再接続します。',
  auth:'LOL-07　LoLの認証が更新されるのを待っています。',
  certificate:'TLS-01　証明書を確認できません。PCの日時とクライアントの更新を確認してください。',
  pending:'RANK-01　ランクの反映待ちです。自動で再取得します。',
  format:'RANK-02　戦績を読み取れません。更新がないか確認してください。',
  offline:'NET-01　戦績を取得できません。自動で再接続します。'
 };
 const titles={today:'今日の成績',season:'シーズン成績'};
 const colors=LaneFrames.colors;
 const prefs=s=>({frame:s.frame??0,skinMode:s.skinMode??1,colors:colors.valid(s.colors)?s.colors:colors.initial,displayMode:s.displayMode||'auto',todaySec:s.todaySec||60,seasonSec:s.seasonSec||30,
  resetOnStart:s.resetOnStart??true,resetDaily:s.resetDaily??true,resetMinute:s.resetMinute??0,intensity:s.intensity??1});
 const path=p=>[p.frame,p.displayMode,p.todaySec,p.seasonSec,+p.resetOnStart,+p.resetDaily,p.resetMinute,p.intensity,...(colors.valid(current?.colors)?[p.colors]:[]),...(current?.skin?[p.skinMode]:[])].join('/');
 const pages=Object.keys(titles);
 let current=null,draft=prefs({}),anchor=0,dirty=false,writing=false,debounce,notice='',revision=0,confirmed='',deadline=0;
 const picker=id('frame'),intensity=id('intensity');
 intensity.onchange=()=>change('intensity',Number(intensity.value));
 const colorBox=id('colorBox');
 let lastSkinMode=1;
 id('skinSwitch').onclick=()=>change('skinMode',draft.skinMode?0:lastSkinMode);
 id('skinDefault').onclick=()=>change('skinMode',1);
 id('skinCustom').onclick=()=>change('skinMode',2);
 id('skinOff').onclick=()=>change('skinMode',0);
 function renderSkin(){
  const skin=current.skin,active=!!skin&&draft.skinMode!==0;
  id('personal').hidden=!skin;
  id('frameRow').hidden=active;
  id('skinName').textContent=skin?.name||'';
  id('skinSwitch').setAttribute('aria-checked',String(active));
  id('skinOptions').hidden=!active;
  if(active)lastSkinMode=draft.skinMode;
  id('skinDefault').setAttribute('aria-pressed',String(draft.skinMode===1));
  id('skinCustom').setAttribute('aria-pressed',String(draft.skinMode===2));
  id('colorNote').textContent=active?'勝敗の文字色はスキンに連動':'Win / Lose の色は固定';
  if(active&&draft.skinMode===1){colorBox.open=false;colorBox.hidden=true}
 }
 let slotMode='',renderedColors='';
 const selected=()=>colors.decode(draft.colors);
 function editColor(update,delay=0){
  const list=selected();
  Object.assign(list[0],update);
  change('colors',colors.encode(list),delay)
 }
 function swatches(el,p){
  el.style.setProperty('--left',p.a);el.style.setProperty('--right',p.b)
 }
 function colorButton(parent,title,click){
  const b=document.createElement('button');
  b.type='button';b.textContent=title;b.onclick=click;
  id(parent).append(b);return b
 }
 const presets=colors.pairs.map(([name,a,b])=>{
  const button=colorButton('colorPresets',name,()=>editColor({a,b,rainbow:false}));
  const pair=document.createElement('span');pair.className='swatches';
  swatches(pair,{a,b});button.prepend(pair);return button
 });
 const flagNames={grad:'グラデーション',rainbow:'レインボー',aura:'連勝・連敗オーラ',magic:'攻撃・魔法も同じ色',result:'戦績更新も同じ色'};
 const switches=colors.flags.map(k=>{
  const button=colorButton('colorFlags',flagNames[k],()=>editColor({[k]:!selected()[0][k]}));
  button.setAttribute('role','switch');
  const track=document.createElement('span');track.className='track';button.append(track);
  return button
 });
 for(const k of ['a','b']){
  const picker=id('color-'+k),input=id('hex-'+k);
  const pick=(v,delay)=>editColor({[k]:v,rainbow:false},delay);
  picker.oninput=()=>pick(picker.value,180);
  picker.onchange=()=>pick(picker.value,0);
  input.onfocus=()=>input.select();
  input.oninput=()=>{
   const hex=input.value.trim().replace(/^#/,'').toLowerCase();
   if(/^[0-9a-f]{6}$/.test(hex))pick('#'+hex,250)
  };
  input.onblur=()=>{input.value=selected()[0][k].toUpperCase()};
  input.onkeydown=e=>{if(e.key==='Enter')input.blur()}
 }
 id('swapColors').onclick=()=>{const {a,b}=selected()[0];editColor({a:b,b:a,rainbow:false})};
 id('colorDefault').onclick=()=>editColor(colors.defaults);
 const slots=Array.from({length:5},(_,i)=>colorButton('colorSlots','＋',()=>{
  const list=selected(),n=i+1;
  if(slotMode==='removeColor')list[n]=null;
  else if(!list[n]||slotMode==='replaceColor')list[n]=list[0];
  else list[0]=list[n];
  slotMode='';change('colors',colors.encode(list));renderColors(true)
 }));
 for(const k of ['replaceColor','removeColor'])id(k).onclick=()=>{
  slotMode=slotMode===k?'':k;renderColors(true)
 };
 function renderColors(force=false){
  colorBox.hidden=!colors.valid(current?.colors);
  if(!force&&renderedColors===draft.colors)return;
  renderedColors=draft.colors;
  const [p,...saved]=selected();
  const match=p.rainbow?-1:colors.pairs.findIndex(([,a,b])=>a===p.a&&b===p.b);
  swatches(id('colorPair'),p);
  id('colorTitle').textContent=p.rainbow?'レインボー':match<0?'カスタム':colors.pairs[match][0];
  for(const k of ['a','b']){
   const input=id('hex-'+k),picker=id('color-'+k);
   if(document.activeElement!==input)input.value=p[k].toUpperCase();
   if(picker.value!==p[k])picker.value=p[k]
  }
  presets.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===match)));
  switches.forEach((b,i)=>b.setAttribute('aria-checked',String(p[colors.flags[i]])));
  for(const k of ['replaceColor','removeColor'])id(k).setAttribute('aria-pressed',String(slotMode===k));
  id('colorHint').textContent=slotMode?id(slotMode).textContent+'する枠を選択':'＋ で配色と演出を保存　色を押すと呼び出し';
  slots.forEach((button,i)=>{
   const pair=saved[i],action=slotMode?id(slotMode).textContent:pair?'呼び出し':'保存';
   button.title='お気に入り '+(i+1)+' を'+action;
   button.setAttribute('aria-label',button.title);button.disabled=!pair&&slotMode==='removeColor';
   button.textContent=pair?'':'＋';
   if(pair){
    const sample=document.createElement('span');sample.className='swatches';
    swatches(sample,pair);button.append(sample)
   }
  })
 }
 colorBox.ontoggle=()=>{
  slotMode='';renderColors(true);
  if(colorBox.open){id('resetBox').open=false;document.querySelector('main').scrollIntoView({block:'start'})}
 };
 const phases={idle:'自動更新オン',checking:'更新を確認中…',current:'最新版です',updated:'更新しました',
  applying:'更新を適用中…',offline:'接続できません。後で再確認します',rollback:'前のバージョンに戻しました',
  rejected:'更新を検証できませんでした',incomplete:'配布ファイル待ち',unpublished:'初回リリース待ち',disabled:'自動更新オフ'};
 function showUpdate(s){
  const info=s.update;
  id('version').hidden=!info;
  if(!info)return;
  const status=phases[info.phase]||phases.idle;
  const warn=['rollback','rejected','incomplete','offline'].includes(info.phase);
  id('version').toggleAttribute('data-bad',warn);
  id('build').textContent='v'+s.build+(warn?' !':'');
  id('version').title=status+' ・ クリックで更新確認';
  id('updateInfo').textContent=status+(info.checked?'　'+new Date(info.checked).toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'}):'');
 }
 id('version').onclick=async()=>{
  const ctl=current?.control;
  id('updateInfo').hidden=!id('updateInfo').hidden;
  if(id('updateInfo').hidden||!ctl||Date.now()-current.update.checked<60000)return;
  try{
   await fetch('http://127.0.0.1:'+ctl.port+'/'+ctl.token+'/check',{method:'POST',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(4000)})
  }catch{id('updateInfo').textContent='再接続中です'}
 };
 LaneFrames.titles.forEach((title,i)=>picker.add(new Option(title,String(i))));
 const digits=n=>String(n).padStart(2,'0');
 for(const [key,count] of [['resetHour',24],['resetMin',60]]){
  for(let i=0;i<count;i++)id(key).add(new Option(digits(i),String(i)));
  id(key).onchange=()=>change('resetMinute',Number(id('resetHour').value)*60+Number(id('resetMin').value))
 }
 const resetKeys=['resetOnStart','resetDaily'];
 for(const key of resetKeys)id(key).onclick=()=>change(key,!draft[key]);
 let confirming=null,resetting=false;
 function feedback(text,error=false){
  id('resetFeedback').textContent=text;id('resetFeedback').toggleAttribute('data-error',error)
 }
 function renderReset(){
  const h=Math.floor(draft.resetMinute/60),m=draft.resetMinute%60;
  const when=digits(h)+':'+digits(m);
  for(const key of resetKeys)id(key).setAttribute('aria-checked',String(draft[key]));
  for(const [key,n] of [['resetHour',h],['resetMin',m]]){
   if(id(key).value!==String(n))id(key).value=String(n);
   id(key).disabled=!draft.resetDaily
  }
  id('resetSummary').textContent=draft.resetDaily?(draft.resetOnStart?'起動時 ＋ ':'毎日 ')+when:draft.resetOnStart?'起動時のみ':'手動のみ';
  id('resetHint').textContent=draft.resetOnStart?
   (draft.resetDaily?'OBSの起動時と毎日 '+when+' に集計を開始します。':'日付が変わっても、OBSを再起動するまで集計を続けます。'):
   (draft.resetDaily?'OBSを再起動しても、次の '+when+' まで成績を引き継ぎます。':'自動リセットはオフです。手動でリセットするまで成績を引き継ぎます。');
  id('askReset').hidden=confirming===null;
  if(confirming!==null)id('resetQuestion').textContent='今日の '+current.w+' Win / '+current.l+' Lose をリセットしますか？';
  id('resetNow').hidden=confirming!==null;
  id('resetNow').disabled=dirty||writing||resetting||!Number.isSafeInteger(current?.since);
  id('confirmReset').disabled=resetting||dirty||writing;
  id('cancelReset').disabled=resetting
 }
 id('resetBox').ontoggle=()=>{
  if(!id('resetBox').open&&!resetting){confirming=null;feedback('');renderReset()}
  if(id('resetBox').open)id('resetBox').scrollIntoView({block:'nearest'})
 };
 id('resetNow').onclick=()=>{
  confirming=current.since;feedback('');renderReset();
  id('cancelReset').focus();id('askReset').scrollIntoView({block:'nearest'})
 };
 id('cancelReset').onclick=()=>{confirming=null;renderReset();id('resetNow').focus()};
 id('confirmReset').onclick=async()=>{
  const ctl=current?.control;
  if(!ctl||confirming===null||resetting||confirming!==current.since)return;
  resetting=true;renderReset();feedback('リセット中…');
  try{
   const res=await fetch('http://127.0.0.1:'+ctl.port+'/'+ctl.token+'/reset/'+confirming,{
    method:'POST',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(4000)
   });
   if(!res.ok)throw Error();
   feedback('今日の成績をリセットしました。')
  }catch{feedback('リセットを確認できません。現在の成績をご確認ください。',true)}
  finally{resetting=false;confirming=null;renderReset()}
 };
 const clamp=n=>Math.min(600,Math.max(5,n));
 const display=()=>({...current,...draft,cycleStart:anchor});
 const active=()=>lanePage(display()).season?'season':'today';
 const saved=(text,busy)=>{
  window.parent.postMessage({type:'lane-saving',busy:!!busy&&text==='保存中…'},'*');
  id('saved').textContent=text;
  id('save').toggleAttribute('data-busy',busy)
 };
 function help(){
  const compatible=current?.control&&current?.displayMode;
  id('controls').disabled=!compatible;
  id('note').textContent=notice||tips[current.status]||(!compatible?'OBSの再起動後に設定できます':
   current.seasonW==null&&draft.displayMode!=='today'?'ランク戦績を取得するとシーズン成績を表示します':'')
 }
 function clock(){
  if(!current)return;
  const p=lanePage(display()),key=p.season?'season':'today';
  const auto=draft.displayMode==='auto';
  id('timer').textContent=auto?(p.remaining==null?'待機中':'あと '+p.remaining+' 秒'):'固定表示';
  for(const k of pages){
   const on=auto?k===key:draft.displayMode===k;
   id('box-'+k).classList.toggle('current',on);
   id('fix-'+k).setAttribute('aria-pressed',String(on));
   id('progress-'+k).style.transform='scaleX('+(on?p.progress:0)+')'
  }
  const w=p.season?current.seasonW:current.w,l=p.season?current.seasonL:current.l;
  id('wins').textContent=w+' Win';id('losses').textContent=l+' Lose';
  id('change').textContent=p.season?(w+l?(100*w/(w+l)).toFixed(1)+'%':'—%'):
   (current.lp==null?'—':(current.net>0?'+':'')+current.net)+' LP';
  id('numbers').title=titles[key]
 }
 function render(){
  if(!current)return;
  const auto=draft.displayMode==='auto';
  id('auto').setAttribute('aria-checked',String(auto));
  id('pages').classList.toggle('fixed',!auto);
  if(intensity.value!==String(draft.intensity))intensity.value=String(draft.intensity);
  const hint=['5〜10分','2〜5分','1〜3分','30〜90秒'][draft.intensity];
  id('pace').textContent='小イベント　'+hint+'ごと';
  intensity.title='小イベントは約'+hint+'ごと。通常の戦闘速度は変わりません。';
  if(picker.value!==String(draft.frame))picker.value=String(draft.frame);
  for(const k of pages){
   const n=draft[k+'Sec'],input=id(k);
   if(input!==document.activeElement)input.value=String(n);
   id('minus-'+k).disabled=n<=5;
   id('plus-'+k).disabled=n>=600
  }
  renderColors();renderSkin();renderReset();clock();help();view.setData(display())
 }
 function receive(s){
  const changed=current?.control?.token!==s.control?.token;
  current=s;
  if(!resetting&&(changed||confirming!==null&&confirming!==s.since)){confirming=null;feedback('')}
  showUpdate(s);
  id('status').className='status '+(s.status==='ok'?'ok':'');
  id('status').textContent=s.status==='ok'?(s.source==='Riot Web API'?'Riot API 接続中':'LoL 接続中'):label[s.status]||label.off;
  id('status').title=s.updated?'最終取得 '+new Date(s.updated).toLocaleTimeString('ja-JP',{timeZone:'Asia/Tokyo'}):'ソロ・デュオ専用';
  document.documentElement.style.setProperty('--tier',LaneFrames.palette(s.rank)[1]);
  id('rank').textContent=s.rank?s.rank+(s.lp==null?'':'  '+s.lp+' LP'):'SOLO / DUO';
  if(changed){revision++;clearTimeout(debounce);dirty=false;confirmed='';notice=''}
  if(!dirty&&!writing&&(!confirmed||confirmed===path(prefs(s))||Date.now()>deadline)){
   draft=prefs(s);anchor=s.cycleStart||s.since;confirmed='';
   if(!notice)saved(s.control&&s.displayMode?'保存済み':'設定待ち',!s.control||!s.displayMode)
  }
  render()
 }
 async function flush(){
  if(writing||!dirty||!current?.control)return;
  const ctl=current.control,v=revision,payload=path(draft);
  writing=true;dirty=false;
  try{
   const res=await fetch('http://127.0.0.1:'+ctl.port+'/'+ctl.token+'/'+payload,{
    method:'POST',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(4000)
   });
   if(!res.ok)throw new Error();
   if(v===revision){
    confirmed=payload;deadline=Date.now()+4000;saved('保存済み',false)
   }
  }catch{
   if(v===revision){
    confirmed='';draft=prefs(current);anchor=current.cycleStart;
    saved('未保存',true);notice='保存できませんでした。設定をもう一度変更してください。';
    for(const k of pages)id(k).value=draft[k+'Sec'];
    render()
   }
  }finally{writing=false;renderReset();if(dirty)void flush()}
 }
 function change(k,value,delay=0){
  if(id('controls').disabled)return;
  if(draft[k]===value){if(dirty&&!delay)void flush();return}
  draft[k]=value;
  if(['displayMode','todaySec','seasonSec'].includes(k))anchor=Date.now();
  if(!resetting){confirming=null;feedback('')}
  notice='';dirty=true;revision++;saved('保存中…',true);render();
  clearTimeout(debounce);if(delay)debounce=setTimeout(flush,delay);else void flush()
 }
 for(const k of pages){
  const box=document.createElement('div');box.id='box-'+k;box.className='page';
  const name=titles[k],prop=k+'Sec';
  box.innerHTML='<label for="'+k+'">'+name+'</label>'+
   '<div class="step"><button id="minus-'+k+'" aria-label="'+name+'を5秒短く" title="5秒短く">−</button>'+
   '<div class="value"><input type="number" id="'+k+'" aria-label="'+name+'の表示秒数" title="5〜600秒を入力" min="5" max="600" step="1" inputmode="numeric" value="'+draft[prop]+'"><span>秒</span></div>'+
   '<button id="plus-'+k+'" aria-label="'+name+'を5秒長く" title="5秒長く">+</button></div>'+
   '<span class="progress" id="progress-'+k+'"></span><button class="fix" id="fix-'+k+'">'+name+'</button>';
  id('pages').appendChild(box);
  const input=id(k);
  input.onfocus=()=>input.select();
  function commit(){
   const x=input.valueAsNumber;
   if(!Number.isFinite(x)){input.value=String(draft[prop]);notice='';help();return}
   const n=clamp(Math.round(x));input.value=String(n);notice='';help();change(prop,n);
   if(x!==n){notice='表示時間は5〜600秒の整数で設定できます。';help()}
  }
  input.oninput=()=>{
   if(input.value&&input.validity.valid){notice='';help();change(prop,input.valueAsNumber,550)}
   else {notice='5〜600秒の整数を入力してください。';help()}
  };
  input.onblur=commit;
  input.onkeydown=e=>{if(e.key==='Enter')input.blur()};
  for(const [dir,step] of [['minus',-5],['plus',5]]){
   id(dir+'-'+k).onclick=()=>change(prop,clamp(draft[prop]+step))
  }
  id('fix-'+k).onclick=()=>change('displayMode',k)
 }
 id('auto').onclick=()=>change('displayMode',draft.displayMode==='auto'?active():'auto');
 picker.onchange=()=>change('frame',Number(picker.value));
 for(const [k,d] of [['prev',-1],['next',1]])id(k).onclick=()=>change('frame',(draft.frame+d+picker.length)%picker.length);
 id('test').onclick=()=>view.demo();
 setInterval(clock,200);
 return receive
}
