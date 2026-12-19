'use strict';
// The scene and dock derive the same random choice from the same live event.
// Ordinary results can also draw the blue/red scorekeeper for their side.
const laneEffects={
 sweep:1.16,flip:1.13,spell:1.16,pull:1.19,tap:1.10,write:2.65,swap:2.60,paint:1.90,rush:1.82,
 reels:1.20,ninja:1.15,curtain:1.18,frost:1.20,bow:1.08,rail:2.05,fish:2.55,light:1.85,balloons:2.45,
 brag:2.65,fall:2.95,sleepy:3.35,chase:2.30,king:2.95,monster:3.15,portal:2.95,bat:2.75,snack:3.15,ufo:3.50
};
const uncommon=['brag','fall','sleepy','chase','king','monster','portal','bat','snack','ufo'];
const ordinary=Object.keys(laneEffects).filter(k=>!uncommon.includes(k));
const exclusive={win:3.4,loss:3.4,chain:3.85,slump:3.85,up:4.1,down:3.55,treasure:3.55,breakout:3.6,five:4.15,stolen:3.55,rain:3.45,edge:3.6};
function chooseEffect(seed,dir=0){
 let x=2166136261;
 for(const c of String(seed))x=Math.imul(x^c.charCodeAt(0),16777619);
 x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);x=(x^(x>>>16))>>>0;
 if(x%100<10)return uncommon[Math.floor(x/100)%uncommon.length];
 const i=Math.floor(x/100)%(ordinary.length+(dir?1:0));
 return ordinary[i]||(dir>0?'win':'loss')
}
function resultEffect(now,old,event){
 const dir=event.dir;
 if(event.mode==='up'||event.mode==='down')return event.mode;
 if(now.w+now.l===old.w+old.l+1){
  if(dir>0){
   if(now.s===5)return 'five';
   if(old.s<=-3)return 'breakout';
   if(now.s===3)return 'chain';
   if(now.w===1)return 'treasure'
  }else{
   if(now.s===-5)return 'sweep'; // throw the sign
   if(now.lp===1)return 'edge';
   if(old.s>=4)return 'stolen';
   if(now.s===-3)return 'slump';
   if(now.l===1)return 'rain'
  }
 }
 return chooseEffect([now.since,event.seq,event.at].join('/'),dir)
}
function motionAt(job,a,to){
 const {key,dir,from,startSeason,endSeason,diff}=job;
 const result=dir!==0,shared=!exclusive[key],streak=Math.max(1,Math.min(5,Math.abs(to.s||0)));
 const core=exclusive[key]||(result?(key==='frost'&&dir<0?2.68:key==='sweep'&&dir<0?2.48:key==='ufo'?2.58:2.24):Math.min(1.96,laneEffects[key]+.22));
 const v=a/core;
 let u=v;
 const cut={flip:.52,spell:.52,pull:.49,tap:.49,write:.54,brag:.31,fall:.64,sleepy:.77,chase:.43,king:.42,reels:.71,ninja:.48,frost:.55,bow:.56,fish:.59,light:.52,balloons:.58,monster:.62,portal:.56,bat:.54,snack:.76,ufo:.51}[key]??.5;
 if(dir<0&&key==='sweep')u=v<.36?v*1.18:v<.56?.4248+.012*Math.sin((v-.36)*31):.4248+(v-.56)*.5752/.44;
 if(dir<0&&key==='frost')u=v<.27?v*1.48:v<.59?.4+(v-.27)% .16*.78:.40+(v-.59)*.60/.41;
 if(dir<0&&key==='reels')u=v<.68?v:v<.84?.68+.035*Math.sin(39*(v-.68)):.68+2*(v-.84);
 const hit=shared?core*(dir<0?({sweep:.618,reels:.855,frost:.6925})[key]??cut:cut):key==='up'?1.33:key==='down'?1.27:1.03;
 const won=a>=hit;
 const title=key==='up'?'昇格':key==='down'?'降格':key==='breakout'?'連敗脱出':key==='stolen'?'連勝ストップ':
  key==='treasure'?'初勝利':key==='rain'?'初黒星':Math.abs(to.s)>=2?Math.abs(to.s)+(dir>0?'連勝':'連敗'):dir>0?'勝利':'敗北';
 return {key,shared,core,streak,v,u,a,hit,won,from,to,result,dir,diff,startSeason,endSeason,
  before:false,after:true,page:won,draw:a>=0&&v<1,on:true,headline:title+'  '+(diff>0?'+':'')+diff+' LP'}
}


// Both browser sources share one clock, independent of OBS frame rate or visibility.
function lanePage(s,now=Date.now()){
 const ready=Number.isInteger(s.seasonW)&&Number.isInteger(s.seasonL);
 const fixed=s.displayMode==='today'||s.displayMode==='season';
 if(!ready||fixed)return {season:ready&&s.displayMode==='season',remaining:null,progress:0};
 const today=(s.todaySec||60)*1000,season=(s.seasonSec||30)*1000;
 const start=Math.max(s.since||0,s.cycleStart||0,s.event?.at||0);
 const pos=Math.max(0,now-start)%(today+season);
 const second=pos>=today,elapsed=second?pos-today:pos,total=second?season:today;
 return {season:second,remaining:Math.ceil((total-elapsed)/1000),progress:elapsed/total}
}
function battle(canvas){
let scene;
let sidePick=1;
const ink='#0a1425',gold='#ffc65f',cream='#fff2ad',white='#fffbed',blue=['#18429c','#228cff','#85f1ff'],red=['#a12047','#f43f57','#ffac95'],yellow=['#ac571c','#f9aa26','#fff49e'];
const {sin,cos,abs,min,max,floor,PI}=Math,clamp=(n,a=0,b=1)=>min(b,max(a,n)),ease=x=>clamp(x)**2*(3-2*clamp(x)),arc=x=>sin(PI*clamp(x)),env=(x,len=.5)=>ease(x/len);
let state={w:0,l:0,s:0,rank:null,lp:null,net:0},t=0,age=6,mode='ready',delta=0,front=0,last=0,elapsed=0;
const sign=n=>(n>0?'+':'')+n;
const ctx=canvas.getContext('2d'),image=ctx.createImageData(640,288),px=new Uint32Array(image.data.buffer),palette=new Map(),stack=[];
let m=[1,0,0,1,0,0];
const R=Math.round;
function color(s){
 if(palette.has(s))return palette.get(s);
 const k=parseInt(s.slice(1,7),16),a=s.length===9?parseInt(s.slice(7),16):255;
 const b=(a<<24)|((k&255)<<16)|(k&65280)|(k>>>16);palette.set(s,b);return b
}
const c={globalAlpha:1,save(){stack.push([m.slice(),this.globalAlpha])},restore(){[m,this.globalAlpha]=stack.pop()},translate(x,y){m[4]+=m[0]*x+m[2]*y;m[5]+=m[1]*x+m[3]*y},rotate(th){let [a,b,d,e,x,y]=m;const u=cos(th),v=sin(th);m=[a*u+d*v,b*u+e*v,d*u-a*v,e*u-b*v,x,y]},scale(x,y){m[0]*=x;m[1]*=x;m[2]*=y;m[3]*=y}};
function row(x,r,y,v){
 if(y<0||y>=288||r<=0||x>=640||r<=x)return;
 const i=y*640;
 if(c.globalAlpha<.98){for(let k=max(x,0);k<min(r,640);k++)if(((k*3+y*7)%11)/11<c.globalAlpha)px[i+k]=v}
 else px.fill(v,i+max(x,0),i+min(r,640))
}
function rect(x,y,w,h,s){
 if(abs(m[1])+abs(m[2])>.005){poly(s,x,y,x+w,y,x+w,y+h,x,y+h);return}
 let xx=m[0]*x+m[4],yy=m[3]*y+m[5],a=R(xx),b=R(yy),d=R(xx+w*m[0]),e=R(yy+h*m[3]),v=color(s);
 if(a>d)[a,d]=[d,a];if(b>e)[b,e]=[e,b];
 for(let i=b;i<max(b+1,e);i++)row(a,max(a+1,d),i,v)
}
function poly(s,...p){
 let lo=288,hi=0,v=color(s);
 for(let i=0;i<p.length;i+=2){let x=p[i],y=p[i+1];p[i]=m[0]*x+m[2]*y+m[4];p[i+1]=m[1]*x+m[3]*y+m[5];lo=min(lo,p[i+1]);hi=max(hi,p[i+1])}
 for(let j=max(0,R(lo));j<min(288,R(hi));j++){
  let q=j+.5,xs=[];
  for(let i=0,k=p.length-2;i<p.length;k=i,i+=2){const a=p[i+1],b=p[k+1];if((a>q)!==(b>q))xs.push(R(p[i]+(p[k]-p[i])*(q-a)/(b-a)))}
  xs.sort((a,b)=>a-b);for(let i=0;i<xs.length;i+=2)row(xs[i],xs[i+1],j,v)
 }
}
function oval(x,y,a,b,s){const p=[];for(let k=0;k<14;k++){const f=k*PI/7;p.push(x+cos(f)*a,y+sin(f)*b)}poly(s,...p)}
function cut(x,y,w,h,r,col){poly(col,x+r,y,x+w-r,y,x+w,y+r,x+w,y+h-r,x+w-r,y+h,x+r,y+h,x,y+h-r,x,y+r)}
function diamond(x,y,r,col){poly(col,x-r,y,x,y-r,x+r,y,x,y+r)}
function star(x,y,r,col){if(r<1)return;rect(x-r,y-r*.16,2*r,r*.32,col);rect(x-r*.16,y-r,r*.32,2*r,col);diamond(x,y,r*.58,col)}
function font(str,x,y,size,col){if(str==='Z'){rect(x-4,y-4,8,2,col);rect(x-4,y+3,8,2,col);for(let i=0;i<6;i++)rect(x+2-i,y-2+i,2,1,col)}else{oval(x,y,3,2,col);rect(x+2,y-10,1,10,col);rect(x+2,y-10,5,2,col)}}
const knight=[
'       ######      ',
'     ##mhhhtm##    ',
'    #mhttthmhhm#   ',
'   #mhhhmhhhmhmm#  ',
'  #mhhmmmmmmhhmms# ',
'  #hhmmmsdttdsmmms#',
' #hmmsd##dhtd###ms#',
' #mms##....#....#s#',
' #msd#..EE...EE.#d#',
' #msd#..ye...ey.#d#',
' #sms#..ee...ee.#d#',
'  #sm##........#d# ',
'   #smm########ms# ',
'  #hhhtthmmmmhhtm# ',
' #hmmmsmmhtthmmss# ',
' #msd#msmmggmmms#  ',
' #sd#hmssdggssmm#  ',
'  ##hmmsddssdsmm#  ',
'   #msdsmmtmmsdd#  ',
'    ###dd###dd##   '];
const wizard=[
'     ####          ',
'    #mthh##        ',
'   #hmssmhh#       ',
'   #s# #shhm#      ',
'   ## #mhhtmm#     ',
'     #mhhmmmmm#    ',
'    #hhmmshthmm#   ',
'   #thmsd#twt#sm#  ',
'  #hmms##.mtm.##m# ',
' #hhms#........#ms#',
' #mms#..EE...EE.#d#',
' #sms#..ye...ey.#d#',
'  #sm#..ee...ee.#d#',
'   #sm##......##s# ',
'  #hmmmhtttttthms# ',
' #hmsssmggwwggmsm# ',
' #sm#msmmgttgmssm# ',
'  ##hmsmmmgmmsms#  ',
'  #hmssmmsgmsmsmm# ',
' #hmssdmsdgmdsmsm# ',
' #htthmmmsgmsmhht# ',
'#mmmhtthmmgmmthmms#',
' ##sssmmhtttmmsss# ',
'   ##############  '];
const buckler=[
'   #####   ',
'  #ittti#  ',
' #thhhmmi# ',
'#ihmmtmmsi#',
'#thmtwtmdi#',
'#thtwwwtdi#',
'#ihmtwtmdi#',
'#imsmtsddi#',
' #isdddsi# ',
'  #iiiii#  ',
'   #####   '];
const basePal={'#':'#0c1026','.':'#191431',d:'#262441',s:'#494a68',i:'#8392a7',t:'#bbd8db',w:'#fff7d4',y:'#ffcf66',g:'#b76b30',E:'#fffeed',e:'#ffab42'};
const pal=new Map([[blue,{...basePal,m:'#079ae6',h:'#34dcff',t:'#a1f6ff',s:'#145796',d:'#122953'}],[red,{...basePal,m:'#ed354b',h:'#ff736a',t:'#ffc0a0',s:'#921a45',d:'#4e1633'}],[yellow,{...basePal,m:'#ec8d2e',h:'#ffde68',s:'#834022',d:'#402236',t:'#68ffda'}]]);
function sprite(rows,x,y,p,blink=false){
 const l=pal.get(p);
 for(let j=0;j<rows.length;j++){
  const s=rows[j];for(let i=0;i<s.length;){let b=i+1,k=s[i];while(s[b]===k)b++;if(k!==' ')rect(x+i,y+j,b-i,1,blink&&k==='E'?l['.']:l[k]);i=b}
 }
}
function boot(x,y){
 cut(x-4,y-4,9,6,1,ink);rect(x-3,y-3,6,3,'#575678');rect(x-2,y-3,4,1,'#b6ced8');rect(x-2,y,6,1,'#8d553d')
}
function arm(role,p,sw,heavy){
 if(['cloth','haul','pencil','palm','broom','roller'].includes(role))return tool(role,p,sw);
 const mage=role==='mage',flagged=role==='flag';
 c.save();c.translate(8,-8);
 c.rotate(mage?-.15+.65*sw:flagged?sw:-.24+1.61*sw);
 if(flagged){flag(p)}
 else if(mage){
  rect(-1,-14,3,18,ink);rect(0,-14,1,17,'#ecd49c');diamond(0,-13,5,ink);diamond(0,-13,4,p[0]);diamond(0,-13,3,p[2]);star(0,-13,2+sin(t*5),white);rect(-2,-9,5,1,gold)
 }else if(heavy||role==='hammer'){
  rect(-1,-15,3,19,ink);rect(0,-13,1,16,'#efd49d');cut(-5,-17,12,8,1,ink);rect(-4,-16,10,6,'#526681');rect(-4,-16,10,2,'#def6ff');rect(2,-16,2,6,p[1]);rect(-3,-15,2,4,p[2])
 }else{
  rect(-1,-8,3,12,ink);poly(ink,-3,-6,-3,-13,0,-19,4,-15,4,-6);
  poly('#8599b9',-2,-7,-2,-13,0,-17,3,-15,3,-7);poly('#efffff',-2,-7,-2,-13,0,-17,0,-7);
  rect(-4,-8,9,3,ink);rect(-3,-7,7,1,gold);diamond(0,-6,1,p[2])
 }
 cut(-3,-3,7,6,1,ink);rect(-2,-2,5,3,'#526682');rect(-2,-2,4,1,'#dcecf3');c.restore()
}
function unit(x,y,d,z,p,role,sw=0,tilt=0,hop=0,sleep=false,aura=false,guard=0,flash=0){
 const heavy=z>2.15,mag=role==='mage',ph=t*10+x*.085,walk=R(sin(ph)*1.5);
 c.save();c.translate(R(x),R(y));c.scale(d,1);
 oval(0,0,z*7,2.6,'#10102aaa');c.translate(0,-R(hop));const pivot=abs(tilt)>.5?R(z*10):0;c.translate(0,-pivot);c.rotate(R(tilt*10)/10);c.translate(0,pivot);
 const u=heavy?2.18:z>1.5?1.73:1.34;c.scale(u,u);
 if(aura)for(let i=0;i<6;i++){const f=(i*.166+t*.72)%1;star(sin(i*22+t*2)*14,-4-31*f,3.7*arc(f),gold)}
 if(!mag){boot(-4,-2+walk);boot(4,-2-walk)}
 const flutter=R(2*sin(t*8+x));
 if(!mag){
  poly(ink,-4,-10,-9,-12,-16,-10+flutter,-13,-8+flutter,-17,-5+flutter,-5,-7);
  poly(p[1],-5,-10,-10,-11,-14,-10+flutter,-10,-9+flutter,-14,-7+flutter,-6,-8);
  rect(-10,-10,4,1,p[2])
 }
 c.save();c.translate(R(1.3*sw)-R(guard),R(mag?sin(t*4)*1.5:sin(t*5)*.55)+R(guard*1.5));
 if(abs(tilt)<.08){m[1]=0;m[2]=0;m[4]=R(m[4]);m[5]=R(m[5])}
 sprite(mag?wizard:knight,-10,mag?-26:-22,p,sleep||flash>.6);
 if(heavy){
  for(let k of [-1,1]){poly(ink,k*4,-18,k*13,-26,k*11,-16);poly('#a1c4d9',k*6,-18,k*12,-24,k*10,-17);rect(k*8-3,-11,7,5,ink);rect(k*8-2,-11,5,3,'#97bccf')}
  diamond(1,-18,3,'#304360');diamond(1,-18,2,gold)
 }
 c.restore();
 if(!sleep)arm(role,p,sw,heavy);
 if(!mag&&['sword','hammer'].includes(role)){
  c.save();c.translate(-4+R(12*guard+sw*2),-8-R(guard*4));c.scale(heavy?1.26:1,heavy?1.26:1);sprite(buckler,-5,-5,p);
  if(guard>.6){rect(5,-3,1,6,white);star(6,-1,2+1.6*sin(t*17),p[2])}c.restore()
 }
 if(flash>0){star(7,-15,6*flash,white);star(1,-23,3*flash,gold)}
 c.restore()
}
function cannon(x,y,d,p,f){
 c.save();c.translate(R(x),R(y));c.scale(d,1);const k=R(6*arc(f/.22));
 oval(0,2,24,4,'#0e102388');
 cut(-21,-17,43,15,3,ink);cut(-19,-16,39,11,2,p[0]);rect(-18,-16,36,3,p[1]);rect(-19,-9,38,2,gold);
 c.save();c.translate(-6-k,-15);c.rotate(-.31);
 cut(-12,-12,39,19,4,ink);cut(-10,-10,36,15,2,'#525472');rect(-9,-9,33,3,'#a2bbcd');rect(-8,-8,32,1,'#eff7ec');rect(-8,0,33,3,'#282b49');
 for(let x of [-8,13,22]){rect(x,-12,4,18,ink);rect(x,-11,3,16,'#a65d26');rect(x,-11,3,8,gold);rect(x,-9,3,2,cream)}
 diamond(3,-3,6,ink);diamond(3,-3,5,gold);diamond(3,-3,4,p[1]);diamond(3,-4,2,p[2]);if(f<.14)star(32,-3,11*arc(f/.14),cream);c.restore();
 for(let x of [-11,12]){oval(x,-5,9,9,ink);oval(x,-5,7,7,'#976043');oval(x,-5,5,5,'#3b2c41');c.save();c.translate(x,-5);c.rotate(t*1.4);for(let j=0;j<3;j++){rect(-6,-1,12,2,'#bf9058');c.rotate(PI/3)}c.restore();diamond(x,-5,3,ink);diamond(x,-5,2,gold)}c.restore()
}
function spark(x,y,u){
 if(u<0||u>.24)return;
 const f=u/.24;c.save();c.translate(x,y);c.globalAlpha=1-f;
 for(let k=0;k<7;k++){c.rotate(.898);rect(2+13*f,0,(1-f)*8+1,2,k%2?'#ffad29':'#fff6b1')}
 oval(0,0,5*(1-f),5*(1-f),'#fff6ce');c.restore();
}

const brush=document.createElement('canvas');brush.width=640;brush.height=288;
const layer=brush.getContext('2d');const g=ctx;
function path(s,fill,stroke,width=1){
 const shape=new Path2D(s);if(fill){g.fillStyle=fill;g.fill(shape)}if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke(shape)}
}
function shade(x,y,u,v,...colors){
 const grad=g.createLinearGradient(x,y,u,v);colors.forEach((k,i)=>grad.addColorStop(i/(colors.length-1),k));return grad
}

const plate=document.createElement('canvas');plate.width=1280;plate.height=576;
let plateKey='';
function lettering(value,x,y,sz,col,limit,weight=800,align='center'){
 g.font=weight+' '+sz+'px "Segoe UI", "Yu Gothic UI", "Meiryo",sans-serif';
 g.textAlign=align;g.textBaseline='alphabetic';g.fillStyle=col;
 const s=String(value),m=g.measureText(s);
 const base=y+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)*.5;
 g.strokeStyle='#070b17aa';g.lineJoin='round';g.lineWidth=2.8;
 g.strokeText(s,x,base,limit);g.fillText(s,x,base,limit)
}
function pair(n,label,x,y,sz,unit,col,room,gap=4){
 const val=String(n),jp=label!=='LP';
 g.font='900 '+sz+'px "Segoe UI",sans-serif';
 const numW=g.measureText(val).width;
 g.font='800 '+unit+'px "Segoe UI", "Yu Gothic UI", "Meiryo",sans-serif';
 const labelW=min(g.measureText(label).width,jp?unit:unit*1.25);
 const num=min(numW,room-labelW-gap);
 const left=x-(num+labelW+gap)/2;
 lettering(val,left+num/2,y,sz,col,num,900);
 lettering(label,left+num+gap+labelW/2,y+(jp?2:5),unit,col,labelW,800)
}
function gem(x,y,v){
 g.save();g.translate(x,y);
 const brass=shade(0,-28,0,28,'#fff2b2','#d69143','#8a492d','#ffe69d');
 for(const d of [-1,1]){g.save();g.scale(d,1);
  path('M10 -12 Q27 -8 40 -23 Q38 -5 21 0 Q29 -1 35 -6 Q31 6 19 9 L24 9 Q18 17 9 20Z',brass,'#593223',1.2);
  path('M15 -6 Q30 -9 36 -17 M16 5 Q26 3 30 0',null,'#fff1ac',1);g.restore()}
 path('M0 -29 L22 -12 L19 10 L0 31 L-19 10 L-22 -12Z',brass,'#231b23',2);
 path('M0 -23 L17 -10 L14 8 L0 24 L-14 8 L-17 -10Z',v,'#172630',3);
 path('M0 -21 L-15 -9 L-7 -5 L4 -17Z','#ffffffc7');path('M-15 -8 L-12 7 L0 21 L-6 -4Z','#06192d66');path('M0 21 L12 7 L15 -8 L5 -5Z','#07173299');path('M-6 -4 L5 -5 L0 16Z','#11354555');path('M-6 -4 L4 -15 L6 -5Z','#ffffff77');
 g.restore()
}
function banner(drop,angle){
 const q=state.s;
 const name=state.rank||'SOLO / DUO';

 const [metal,light,,face,deep]=LaneFrames.palette(name);
 const idx=Number.isInteger(state.frame)&&LaneFrames.titles[state.frame]?state.frame:0;
 const plateId=name+'-'+idx;
 if(plateKey!==plateId){LaneFrames.draw(plate,name,idx);plateKey=plateId}
 g.save();g.translate(320,100+drop);g.rotate(angle);g.translate(-320,-100);
 g.drawImage(plate,0,0,640,288);
 const minimal=idx===9||idx===19;
 if(!minimal){g.save();g.translate(107,62);g.scale(.9,.9);gem(0,0,light);g.restore()}
 const left=minimal?62:148;
 lettering(name,(left+394)/2,60,56,'#fffdf4',394-left,900);
 pair(state.lp??'—','LP',480,60,63,46,light,146,6);
 g.fillStyle=shade(54,0,586,0,light+'00',light+'ae',light+'66',light+'ae',light+'00');
 g.fillRect(54,87,532,2);
 const {key,u,from,to,result,draw,hit,a,before,after,page,headline,won}=scene;
 const fade=(s,len)=>ease((u-s)/len);
 const wipe={sweep:(u*752-50),paint:(u*770-61),write:760*ease((u-.12)/.8)-69,fall:min(224,runEdge(key,u))+425*ease((u-.59)/.36),sleepy:620*ease((u-.61)/.33),chase:runEdge(key,u),king:runEdge(key,u)+320*ease((u-.38)/.14),rush:runEdge(key,u)}[key];
 function values(updated){
  const vals=updated?to:from,season=updated?scene.endSeason:scene.startSeason;
  if(season){
   pair(vals.seasonW,'勝',145,126,69,45,'#81e6ff',155,3);
   pair(vals.seasonL,'敗',495,126,69,45,'#ff9c98',155,3);
   const total=vals.seasonW+vals.seasonL,wr=total?(100*vals.seasonW/total).toFixed(1)+'%':'—%';
   lettering(wr,320,126,64,'#ffe69e',166,900)
  }else{
   pair(vals.w,'勝',129,126,90,58,'#81e6ff',138);
   pair(vals.l,'敗',511,126,90,58,'#ff9c98',138);
   pair(vals.lp==null?'—':sign(vals.net).replace('-','−'),'LP',320,128,82,48,'#ffe69e',195,6)
  }
 }
 function crop(p,x0,x1,off=0){
  const L=max(45,x0),H=min(x1,595);if(H<=L)return;
  g.save();g.beginPath();g.rect(L,89,H-L,75);g.clip();g.translate(off,0);values(p);g.restore()
 }
 if(!draw||result&&!scene.shared)values(page);
 else if(key==='reels'||key==='balloons'||key==='fish'){
  const B=[45,223,416,595];
  for(let i=0;i<3;i++){
   g.save();g.beginPath();g.rect(B[i],89,B[i+1]-B[i],75);g.clip();
   let p=key==='reels'?ease((u-.16-i*.075)/(.42+.055*i)):key==='balloons'?ease((u-.29-i*.12)/.34):ease((u-.42)/.34);
   const distance=key==='reels'?(scene.dir<0&&i===2?5:3):1,r=p*distance,q=r>=distance?1:r%1;
   const dir=key==='balloons'?1:-1;
   g.translate(0,dir*q*78);
   values(floor(r)%2&&r<distance?after:before);
   g.translate(0,-dir*78);values(floor(r)%2&&r<distance?before:after);
   g.restore()
  }
 }else if(key==='light'){
  const B=[45,223,416,595];
  for(let j=0;j<3;j++){
   let p=u-(.27+j*.25);
   g.save();g.globalAlpha=.23+.77*ease(abs(p)*9);
   crop(p>=0?after:before,B[j],B[j+1]);g.restore()
  }
 }else if(key==='ufo'&&scene.shared){
  const p=ease((u-.29)/.22),b=ease((u-.51)/.21);
  g.save();g.beginPath();g.rect(45,89,550,75);g.clip();
  g.translate(320,126-76*(u<.51?p:1-b));g.scale(1-.65*(p-b),1-.63*(p-b));g.translate(-320,-126);values(page);g.restore()
 }else if(['bow','rail','monster','snack','ufo'].includes(key)){
  const front=edgeOfEffect(key,u);
  crop(before,front,610);crop(after,30,front);
 }else if(key==='flip'){
  const f=fade(.29,.46),z=cos(PI*f);
  g.save();g.translate(320,126);g.scale(1,max(.023,abs(z)));g.translate(-320,-126);
  if(f>0&&f<1){
    g.fillStyle=deep;g.fillRect(50,90,540,72);
    g.fillStyle=metal;g.fillRect(53,z>=0?159:90,534,3);
  }
  values(f<.5?before:after);g.restore()
 }else if(key==='pull'){
  const shift=R(ease((u-.05)/.88)*550);
  crop(before,45+shift,595,shift);crop(after,45,45+shift,shift-550)
 }else if(key==='spell'||key==='tap'){
  let cols=[45,223,416,595];
  for(let j=0;j<3;j++){
   let hitAt=key==='spell'?.34+j*.18:.49+abs(j-1)*.085;
   const f=clamp((u-hitAt+.07)/.14);
   g.save();g.globalAlpha=.16+.84*abs(2*f-1);
   crop(f>=.5?after:before,cols[j],cols[j+1]);g.restore()
  }
 }else if(key==='swap'){
  let pos=R(80*(ease((u-.21)/.29)-ease((u-.5)/.29)));
  g.save();g.beginPath();g.rect(52,89,536,75);g.clip();
  g.translate(0,-pos);g.fillStyle=face;g.fillRect(52,89,536,75);
  g.strokeStyle=metal;g.lineWidth=2;g.strokeRect(54,91,532,71);
  values(u<.5?before:after);g.restore()
 }else if(key==='brag'){
  const q=runEdge(key,u);
  crop(before,q,600);crop(after,40,q)
 }else if(wipe!==undefined){
  const gap=key==='write'?57:key==='paint'?16:0;
  crop(before,wipe+gap,600);crop(after,40,wipe-gap)
 }else values(page);
 {
  const season=page?scene.endSeason:scene.startSeason;
  const streak=abs(q)>=2&&!season?'  '+abs(q)+(q>0?'連勝':'連敗'):'';
  const label=result&&won?headline:!state.rank?'接続待ち':state.status!=='ok'?'再接続中':season?'シーズン成績':'今日の成績'+streak;
  const width=result?146:streak?151:114;
  g.save();g.translate(320,181);
  path('M-'+width+' -17 H'+width+' l-12 17 12 17 H-'+width+' l12 -17Z',deep,'#080b12',5);
  path('M-'+width+' -17 H'+width+' l-12 17 12 17 H-'+width+' l12 -17Z',shade(0,-16,0,16,face,deep),metal,2.3);
  lettering(label,0,0,29,light,width*2-32,800);g.restore()
 }
 g.restore()
}


function flag(p,neutral=false){
 rect(-1,-25,2,28,'#97602d');diamond(0,-25,2,gold);
 const col=neutral?'#fffdf1':p[1],y=sin(t*7)*2;
 poly(ink,0,-24,16,-24+y,16,-13+y,0,-13);
 poly(col,0,-23,15,-23+y,15,-14+y,0,-14);
 if(!neutral)diamond(7,-18+y*.5,2.7,cream)
}
const active=(s,dur=4.4)=>mode===s&&age<dur;
function dust(x,y,d,f){
 if(f<0||f>=1)return;
 for(let i=0;i<5;i++){let q=f*.8+i*.045;rect(x-d*q*(12+i*3),y-arc(q)*(4+i*2),max(1,4-4*q),max(1,3-3*q),i%2?'#c2a477':'#f7d99a')}
}
function slash(x,y,dir,u,p,rad=37){
 if(u<0||u>1)return;
 c.save();c.translate(x,y);c.scale(dir,1);
 const pos=-2.25+ease(u)*3.28,tail=pos-(.23+1.95*arc(u));
 for(let j=0;j<3;j++){
  let a=[],b=[];
  for(let i=0;i<=14;i++){
   let f=i/14,q=tail+(pos-tail)*f,th=(10-j*3.5)*arc(f)*(.6+.55*arc(u)),r=rad-j*1.5;
   a.push(cos(q)*r,sin(q)*r);b.unshift(cos(q)*(r-th),sin(q)*(r-th))
  }
  poly([p[0],p[1],white][j],...a,...b)
 }
 star(rad*cos(pos),rad*sin(pos),7*arc(u),white);c.restore()
}
function boom(x,y,u,p,k=1){
 if(u<0||u>1)return;
 c.save();c.translate(x,y);c.scale(k,k);
 let v=1-u,r=6+32*(1-v*v);
 if(u<.53){
  for(let j=0;j<8;j++){
   c.rotate(PI/4);
   poly(j%2?p[1]:gold,-6*v,2,0,-(j%2?29:41)*v,6*v,2)
  }
  star(0,0,22*v,white);oval(0,0,10*v,10*v,white)
 }
 for(let j=0;j<13;j++){
  c.rotate(PI*2/13);
  const s=r*(j%2?.7:1);
  rect(s,-1,10*v+1,3*v+1,j%3===0?cream:p[2]);
  if(j%2===0)diamond(s*.74,5,3.5*v,p[1])
 }
 c.restore()
}
function bolt(x,y,end,d,f,p,high){
 if(f<0||f>1.7)return;
 if(f<1){
  let tx,ty;
  for(let j=12;j>=0;j--){
   const k=max(0,f-j*.018);tx=x+(end-x)*k;ty=y+(edge(end)-17-y)*k-arc(k)*(high?44:25);
   const width=8*(1-j/13);
   oval(tx,ty,width+1,width+1,p[0]);oval(tx,ty,width,width,p[1]);
   if(j%3===0)diamond(tx,ty+sin(t*13+j)*10,2,p[2])
  }
  oval(tx,ty,6,6,p[2]);star(tx,ty,10,white)
 }else boom(end,edge(end)-19,(f-1)/.7,p,.85)
}
function icon(x,y,kind,col){
 c.save();c.translate(R(x),R(y));
 if(kind==='heart'){
  poly(ink,-9,-4,-6,-8,-2,-8,0,-6,2,-8,6,-8,9,-4,9,1,0,10,-9,1);
  poly(col,-7,-3,-5,-6,-3,-6,0,-3,3,-6,5,-6,7,-3,7,0,0,7,-7,0);rect(-5,-4,3,2,white)
 }else if(kind==='note'){
  rect(-4,-9,11,4,ink);rect(-4,-6,2,11,ink);rect(5,-6,2,9,ink);oval(-6,5,5,4,ink);oval(3,3,5,4,ink);
  rect(-3,-8,9,2,col);rect(-3,-6,1,11,col);rect(5,-6,1,9,col);oval(-6,5,3,2,col);oval(3,3,3,2,col)
 }else if(kind==='z'){
  poly(ink,-8,-9,8,-9,8,-4,1,4,8,4,8,9,-8,9,-8,4,-1,-4,-8,-4);
  rect(-6,-7,12,3,col);rect(-6,4,12,3,col);for(let k=0;k<9;k++)rect(2-k,-4+k,4,2,col)
 }else{
  cut(-4,-13,8,17,2,ink);rect(-2,-11,4,13,col);diamond(0,9,5,ink);diamond(0,9,3,col)
 }c.restore()
}
function royal(x,y){
 c.save();c.translate(x,y);
 poly(ink,-17,-12,-8,-7,0,-18,8,-7,17,-12,13,4,-13,4);
 poly('#cf6d22',-15,-9,-7,-4,0,-15,7,-4,15,-9,11,2,-11,2);
 poly(gold,-14,-9,-7,-4,0,-15,7,-4,14,-9,11,-2,-11,-2);
 rect(-11,-1,23,2,cream);diamond(0,-6,4,'#9f4820');diamond(0,-6,3,'#6bffd0');star(0,-14,4,cream);c.restore()
}
function streak(x,y,d,z,hop){
 const q=state.s,dy=y-hop-(z>2?32:24);
 c.save();c.translate(R(x),R(dy));c.scale(d,1);
 if(q>=3){
  rect(-11,-5,26,4,ink);for(let a of [-8,4]){cut(a,-5,10,8,2,'#02091c');rect(a+2,-4,6,1,'#aff8ff');rect(a+2,-3,2,2,'#418dc9')}
  star(13,-5,3+sin(t*6),white)
 }
 if(q<=-3){
  for(let a of [-2,8]){rect(a,0,3,6,'#6cd9ff');diamond(a+1,6+(t*19+a+5)%9,3,'#58cfff')}
  if(q<=-5){rect(-10,-9,9,3,cream);rect(-7,-9,2,3,'#c58152')}
 }
 if(q<=-10){c.save();c.translate(-14,12);c.scale(-1.57,1.57);c.rotate(.04+.27*sin(6*t));flag(yellow,true);c.restore()}
 if((mode==='up'&&age<4.5)||q>=7)royal(0,z>2?-20:-10);
 c.restore()
}
const skirmish={};
function chooseMove(start,id){
 const len=1.38+Math.random()*.8;
 return {start,len,id,kind:floor(Math.random()*4),d:Math.random()<.5?1:-1,guard:Math.random()<.31,flip:Math.random()<.32,sway:Math.random()*PI*2,pace:.8+Math.random()*.65}
}
function roll(side){
 let a=skirmish[side]||(skirmish[side]=chooseMove(-Math.random()*.92,0));
 while(t>=a.start+a.len){a=skirmish[side]=chooseMove(a.start+a.len,a.id+1)}
 return a
}
const ridge=new Float32Array(641);
for(let i=0;i<=2100;i++){
 const u=i/2100,v=1-u;
 const pt=(a,b,h,j)=>a*v**3+3*b*v*v*u+3*h*v*u*u+j*u**3;
 ridge[R(pt(43,108,185,320))]=pt(38,36,11,11);
 ridge[R(pt(320,450,523,595))]=pt(11,11,32,36)
}
const edge=x=>R(247+ridge[clamp(R(x),43,595)]);
function army(side){
 
 const center=320+side*162,y=261;
 const act=roll(side),phase=(t-act.start)/act.len,attacker=act.d,clock=act.id+phase;
 const cast=act.kind===1,leap=act.kind===2,feint=act.kind===3;
 const bounce=(a,b)=>arc((phase-a)/(b-a)),ramp=(a,b)=>ease((phase-a)/(b-a));
 const rush=ramp(.12,.28)-ramp(.38,.56),catchup=ramp(.43,.56)-ramp(.62,.78);
 const mid=center+front*2.08+R(sin(t*1.46+side)*6+sin(t*2.77+side)*2+5*sin(act.sway)*bounce(0,1));
 const dance=active('dance'),blast=active('stomp',3.46),cheer=delta!==0&&age<2.85;
 const combat=!dance&&!blast&&!cheer&&!active('join',4.6),guarded=act.guard;
 const heavy=abs(state.s)>=5,lead=heavy?(state.s>0?1:-1):0;
 const slip=act.flip;
 const hit=phase-.28,retort=phase-.56,burst=phase-.815;
 const shots=[];
 const impact=mid+attacker*4;
 const dist=d=>lead===d?34:25;
 for(const d of [1,-1]){
 const p=d===1?blue:red,sc=d===1?state.w:state.l,st=state.s*d;
 const activeSide=attacker===d,aux=roll(d),progress=(t-aux.start)/aux.len;
 const n=5+min(8,sc),space=(st>=3?204:246)+(mid-center)*d;
 const giant=st>=5,back=center-d*247;
 const launch=(clock+.39)%1;
 if(st>=3){
  cannon(back,edge(back)-3,d,p,combat?launch:.55);
  if(combat){
   let f=clamp(launch/.43),x=back+23*d+(mid-9*d-back)*f,yb=edge(back)-26+(edge(mid)-edge(back)+8)*f-37*arc(f);
   if(f<1){for(let i=1;i<=5;i++)diamond(x-d*i*5,yb-(f-.5)*i*4,7-i,gold);oval(x,yb,8,8,ink);oval(x-1,yb-2,4,4,p[1]);star(x-2,yb-2,4,cream)}
   boom(x,yb,(launch-.43)*5,yellow,1.28)
  }
 }
 for(let j=n-1;j>=0;j--){
  const first=j===0,offset=j*3.42+side*2+d;
  let role=first?(giant||leap&&activeSide?'hammer':'sword'):j===n-1||j===1&&st===2?'mage':j===2&&n>4?'flag':j%2?'hammer':'sword';
  let scale=first?(giant?2.26:1.61):1.32;
  const gap=dist(d);
  let x=mid-d*(gap+(space-gap)*j/(n-1)),yy=first?y+2:j%2?(n<5?258:244):261;
  let hop=1.4*abs(sin(t*6+offset)),angle=.038*sin(t*5+offset),swing=role==='flag'?.16*sin(t*4):.09+.13*sin(t*5+offset),guard=0,flash=0;
  let sleep=false;yy=edge(x);
  if(combat&&first){
   if(activeSide){
    guard=ramp(.03,.16)-ramp(.30,.43);
    x+=d*(-6*bounce(.01,.18)+rush*(giant?15:12)-catchup*7);
    angle=.23*rush-.24*bounce(.56,.72);hop+=3*bounce(.17,.29);
    swing=-.32*bounce(0,.26)+.24*rush+.23*bounce(.49,.72);
    flash=1-clamp(retort/.10);if(retort<0)flash=0;
    if(hit>0&&guarded)x-=d*10*bounce(.28,.54);
    if(retort>0){x-=d*9*bounce(.56,.79);hop+=9*bounce(.56,.72)}
        if(cast){
     guard=.4*bounce(.11,.43);x+=d*4*rush;swing=.13+.77*bounce(.67,.94);
     hop+=4*bounce(.65,.91);x+=d*11*bounce(.67,.94)
    }else if(leap){
     x+=d*8*bounce(.12,.38);hop+=27*bounce(.02,.29);swing=-.52*bounce(.02,.23)+.95*bounce(.2,.39);angle=.38*bounce(.18,.32);guard=0
    }else if(feint){
     x-=d*13*bounce(.03,.19);x+=d*4*rush;guard=ramp(.11,.23)-ramp(.33,.53);swing=.27*bounce(.15,.43)
    }
    dust(x-d*7,yy,d,(phase-.14)*5)
   }else{
    guard=ramp(.15,.25)-ramp(.34,.44);
    x+=d*(rush*3+catchup*13);
    swing=-.49*bounce(.35,.51)+1.02*(ramp(.48,.56)-ramp(.57,.71));
    hop+=5*bounce(.44,.625);angle=.2*catchup;
    if(hit>0){
     flash=1-clamp(hit/.095);const stagger=bounce(.28,.49);
     x-=d*(guarded?3:13)*stagger;hop+=(guarded?0:8)*stagger;angle-=(guarded?.1:.36)*stagger;
     dust(x,yy,d,hit*5)
    }
    if(burst>0){
     const knock=bounce(.815,1);
     flash=max(flash,1-clamp(burst/.09));x-=d*(slip?35:10)*knock;
     hop+=(slip?33:11)*knock;angle-=slip?PI*2*ease(burst/.185):.4*knock
    }
   }
  }else if(combat){
   const wob=sin(t*(1.5+j*.29)*act.pace+offset+act.sway);
   x+=d*(wob*4+3*sin(phase*PI*2-offset*.3));
   if(j===n-2){
    if(aux.kind===0){hop+=11*arc(progress);swing=-.5*arc(progress)}
    if(aux.kind===1){guard=arc(progress);x+=d*12*guard}
    if(aux.kind===2){angle=-.34*arc(progress);swing=.45*sin(progress*PI*3)}
    if(aux.kind===3){x-=d*12*arc(progress);hop+=6*abs(sin(progress*10))}
   }
   if(role==='mage'&&j===n-1&&activeSide){
    if(cast||feint||st>=2){
     const charge=bounce(0,.14);hop+=4*charge;swing=.55*bounce(.05,.21);
     shots.push([x+d*14,yy-27-hop,mid+d*16,d,(phase-.08)/.2,p,!feint])
    }
    const wind=bounce(.35,.63);hop+=6*wind;swing=-.42*wind+.59*bounce(.55,.72);
    if(phase>.35&&phase<.58)star(x+d*11,yy-30-hop,2+wind*5,p[2]);
    if(!sleep)shots.push([x+d*14,yy-26-hop,mid+d*(dist(-d)-4),d,(phase-.58)/.235,p,true])
   }else if(role==='mage'&&!activeSide&&st>=2&&st<5){
    shots.push([x+d*11,yy-28,mid+d*17,d,(phase-.315)/.245,p,false])
   }else if(role!=='mage'&&role!=='flag'){
    const push=bounce(.1+j*.04,.42+j*.04);x+=d*7*push;guard=push*.8;hop+=3*push;
   }
  }
 let falling=0;
 if(cheer&&delta*d>0){
   const jump=age-.043*j;
   hop+=abs(sin(jump*6.5))*16*arc(jump/2.3);swing=-.32+.38*sin(jump*10);
   if(j===n-1){const q=ease((age-.18)/1.15);x-=d*34*(1-q);hop+=arc(q)*39;c.globalAlpha=clamp(q*6)}
 }else if(cheer){
   const delay=(n-1-j)*.05;
   if(j>=n-2){
     const u=age-delay*5,b=clamp((u-.08)/.66),e=clamp((u-.73)/.86),f=clamp((u-1.77)/.58);
     if(u>1.6&&u<1.77)continue;
     if(u<1.77){
       const target=d===1?40:600;
       x+=(target-x)*ease(b)-d*(32*sin(e*PI*.8));
       hop+=arc(b)*30;angle=-b*PI*2-e*PI*2.6;
       falling=e*e*225-28*e;
       if(e>0)c.globalAlpha=clamp((.84-e)*4)
     }else{
       c.globalAlpha=clamp(f*5);hop+=arc(f)*23;x-=d*24*(1-f);angle=-.35*arc(f)
     }
   }else{
    const u=clamp((age-delay)/1.47);
    x-=d*min(46,abs(x-(d===1?50:590))*.45)*arc(u);
    hop+=arc(u)*19;angle=-.8*arc(u);guard=arc(u)
   }
 }
 if(dance){swing=-.32+.54*sin(age*7+offset);angle=.47*sin(age*7+j*.84+d);hop+=22*abs(sin(age*6+j*.6));x+=sin(age*5+offset)*7}
 if(blast){
  const k=clamp((age-1.02)/1.55),r=ease((age-2.56)/.79);
  if(age>.18&&age<1&&j%2===0)icon(x,yy-51,'!',gold);
  if(k>0){angle=k*PI*2;hop+=arc(k)*(42+17*sin(j));x-=d*(1-r)*k*(first?164:84);c.globalAlpha=clamp(1.15-abs(x-320)/500,0,1)}
 }
 if(active('join',4.6)){
  const dist=clamp(1-abs(x-320)/240);
  const pulse=max(arc((age-.76)/.69),arc((age-1.43)/.73),arc((age-2.43)/.72));
  x-=d*dist*(ease(age/.68)*(1-ease((age-3.6)/.84))*76+52*pulse);
  angle-=.54*pulse;hop+=dist*37*pulse
 }
 if(active('rare',4.7)){let u=age/4.7;const z=clamp(1-abs(x-(320+sidePick*(734*u-367)))/55);hop+=z*22;angle-=z*.36}
 if(active('sleep')&&j===n-2){sleep=true;angle=-1.25;hop=0;icon(x,edge(x)-41-sin(t*4)*7,'z','#9feaff')}
 if(cheer&&d*delta>0&&mode==='up'){hop+=arc((age-.4)/2)*9}
 if(combat&&d===1&&state.s<=-5&&j===n-2){let u=(t*.5)%1;x-=38*arc(u);hop+=abs(sin(t*11))*9;angle=-.4}
 if(combat&&st>=5&&j===1){hop+=6*abs(sin(7*t))}
 if(first&&combat&&phase>.72&&slip&&activeSide===false){hop+=5*bounce(.815,1)}
 yy=edge(x)+falling;
 unit(x,yy,d,scale,p,role,swing,angle,hop,sleep,st>=7,guard,flash);
 if(d===1&&first&&!blast&&!dance&&abs(angle)<.72)streak(x,yy,d,scale,hop);
 c.globalAlpha=1; }
 }
 for(const shot of shots)bolt(...shot);
 if(!combat)return;
 if(hit>=0&&hit<.14){
  const u=hit/.14;
  boom(impact,edge(impact)-19,hit/.14,guarded?blue:yellow,guarded?.84:1.04);
  for(let j=0;j<3;j++){const x=impact-attacker*(4+j*5+9*u);rect(x,240+j*5,4,1,j===1?cream:'#a5ebff')}
  if(guarded)for(let i=0;i<8;i++){let k=(i-3.5)*.32;rect(impact-attacker*cos(k)*(9+u*12),248+sin(k)*(9+u*12),2,3,'#a8f7ff')}
 }
 const p0=attacker===1?blue:red,p1=attacker===1?red:blue;
 if(phase>.12&&phase<.36)slash(mid-attacker*18,edge(mid)-16,attacker,(phase-.12)/.24,p0,leap?46:38);
 if(phase>.43&&phase<.66)slash(mid+attacker*14,edge(mid)-18,-attacker,(phase-.43)/.23,p1,43);
 if(phase>.56&&phase<.72)boom(mid-attacker*15,edge(mid)-18,retort/.16,p1,.94);
 if(retort>-.06&&retort<.1){
  c.save();c.translate(mid-attacker*13,edge(mid)-16);c.scale(-attacker,1);c.rotate(-.82+(retort+.06)*7);
  poly('#93dbff',-12,-15,-4,-16,5,-14,11,-7,13,1,9,-5,2,-11,-5,-14);poly(white,-9,-15,-3,-16,6,-12,11,-6,3,-11);
  c.restore();spark(mid-attacker*16,edge(mid)-15,retort*1.8)
 }
}
function tool(role,p,sw){
 c.save();c.translate(8,-8);
 if(role==='broom'){
  c.rotate(.54+sw*.35);
  rect(-1.6,-18,3.7,34,ink);rect(-.6,-17,1.7,32,'#faca83');
  poly(ink,-4,4,4,4,10,15,-10,15);poly('#f1a339',-3,5,3,5,8,14,-8,14);
  for(let k=-2;k<=2;k++)rect(k*2.4,10,1,4,'#ffe789');
  rect(-5,6,10,2,'#e95c50')
 }else if(role==='roller'){
  rect(0,-2,13,3,ink);rect(0,-1,12,1,white);rect(10,-18,2,18,white);
  cut(6,-24,11,34,2,ink);rect(7,-23,9,31,'#d58730');rect(9,-23,5,30,'#ffdd77');rect(10,-22,2,27,cream)
 }else if(role==='pencil'){
  c.rotate(.66+sw*.7);rect(-3,-16,6,24,ink);
  rect(-2,-15,4,21,'#ffbd42');rect(-2,-14,4,3,'#ff779d');rect(-2,-11,4,1,white);
  poly('#fff2cc',-2,6,2,6,0,10);rect(-.7,9,1.4,2,ink)
 }else if(role==='cloth'){
  c.translate(4+sw*3,sw*7-3);cut(-6,-5,14,12,2,ink);cut(-5,-4,12,10,1,'#56acda');
  rect(-4,-4,10,5,'#b9f8ff');rect(-4,-4,6,2,white)
 }else if(role==='palm'){
  c.translate(2+sw*2,-sw*8);cut(-2,-5,4,8,1,ink);rect(-1,-4,2,6,p[2])
 }else if(role==='haul'){
  rect(-1,0,9,3,ink);rect(-1,0,9,1,p[1]);c.translate(7,0)
 }
 cut(-3,-3,7,6,1,ink);rect(-2,-2,5,3,'#526682');rect(-2,-2,4,1,'#dcecf3');c.restore()
}
function runEdge(k,u){
 switch(k){
  case 'brag':return u<=.41?-60+618*ease(u/.41):u<.7?558:558+151*ease((u-.7)/.30);
  case 'fall':return u<.33?-64+302*ease(u/.33):u<.6?238+31*ease((u-.33)/.27):269+454*(u-.6)/.4;
  case 'sleepy':return u<.24?-60+271*ease(u/.24):u<.65?211:211+520*ease((u-.65)/.35);
  case 'chase':return -80+958*u;
  case 'king':return u<.42?-54+374*ease(u/.42):u<.59?320:320+396*ease((u-.59)/.41);
  case 'rush':return -145+925*u
 }
}
function mascot(x,y,d,role='palm',p=yellow,opts={}){
 const {s=1.55,hop=0,tilt=0,sw=0,sleep=false,aura=false}=opts;
 c.save();c.translate(R(x),R(y));c.scale(s,s);unit(0,0,d,1.7,p,role,sw,tilt,hop/s,sleep,aura);c.restore()
}
function glints(x,y,v,p=yellow,n=12,size=1){
 if(v<0||v>=1)return;
 for(let i=0;i<n;i++){
  let a=i*2.4,r=(18+9*(i%4))*ease(v*1.3)*size;
  star(x+cos(a)*r,y+sin(a)*r+10*v*v,(i%2?5:7)*arc(v)*size,i%3===0?cream:p[2])
 }
}
function steam(x,y,v,d=1){
 if(v<=0||v>=1)return;
 for(let i=0;i<5;i++){
  const a=(i*13)%9-4;
  oval(x+d*(8+28*v+i*5),y-3-arc(v)*(i+4)*2+a,7*arc(v),4*arc(v),'#e0c29a')
 }
}
function confetti(x,y,f,team){
 if(f<0||f>=1)return;
 for(let j=0;j<26;j++){
  let v=clamp((f-.12*(j%5)/5)*1.1);if(v===0||v===1)continue;
  let xx=x+sin(j*11.1)*v*(83+(j*821)%98),yy=y-arc(v)*(30+(j*707)%66)+48*v;
  rect(xx,yy,2+3*abs(sin(v*12+j)),4,[gold,white,team[2],team[1]][j%4])
 }
}
function rope(x,y,x1,y1,wave=0){
 for(let j=0;j<=36;j++){
  const f=j/36,X=R(x+(x1-x)*f),Y=R(y+(y1-y)*f+arc(f)*wave);
  oval(X,Y,3,3,ink)
 }
 for(let j=0;j<=36;j++){
  let f=j/36;oval(x+(x1-x)*f,y+(y1-y)*f+arc(f)*wave,2,1.5,j%5?gold:'#b87332')
 }
}
function trio(){
 const s=scene,{a,u,v,key:k,dir:d,core,streak:n,draw}=s;
 if(!s.on||a<0)return;
 m=[1,0,0,1,0,0];
 const plus=d>0,minus=d<0,team=plus?blue:red;
 const hop=abs(sin(a*15)),happy=abs(sin(a*9)),f=a-core;
 function cloud(x,y,rain){
   oval(x,y,23,9,ink);oval(x-5,y-7,13,10,ink);oval(x+9,y-5,10,9,ink);
   oval(x,y-1,21,7,'#8189b5');oval(x-5,y-7,11,8,'#a5b7d4');oval(x+9,y-5,8,7,'#95a2c5');
   if(rain)for(let i=0;i<5;i++){const b=(a*2.7+i*.37)%1;slashLine(x-15+i*8,y+9+b*20,x-17+i*8,y+15+b*20,3,'#9feaff')}
 }
 if(draw){
  if(k==='sweep'){
    const x=u*752-50,b=plus?happy*(17+n*2):minus?1.5*hop:5*hop,rest=minus&&v>.36&&v<.56;
    mascot(x,250,1,'broom',yellow,{s:1.55,sw:rest?0:sin(a*(minus?10:22)),tilt:minus?.34:plus?-.16:.08,sleep:rest,hop:b,aura:plus&&n>=3});
    if(!rest)steam(x-12,250,(a*4)%1,-1);
    if(plus){icon(x-28,178-b,'note',gold);glints(x-43,222,(a*3)%1,yellow,7,.7)}
    if(minus){cloud(x,153,true);if(rest)icon(x+36,189,'!',cream)}
    for(let i=0;i<7;i++)oval(x-17-((i*13+a*78)%55),247-abs(sin(a*8+i*5))*15,3,2,plus?gold:'#cab89e')
  }else if(k==='ufo'){
    let lift=ease((u-.27)/.2)-ease((u-.55)/.19),w=lift*102;
    let x=320+367*(ease((u-.77)/.23)-1+ease(u/.23)),y=87+sin(a*6)*4;
    let color=plus?'#63dfff':minus?'#ff899b':'#81ffce';
    if(w>0){
     poly(color+'58',x-18,y,x+18,y,x+w,255,x-w,255);oval(x,251,w,6,color+'80');
     for(let i=0;i<15;i++){
      let p=(a*1.54+i/15)%1;if(plus)p=1-p;
      star(x+w*(1-.81*p)*sin(i*12),251-149*p,4,cream)
     }
     if(d)for(let i=0;i<7;i++){
       let q=(u-.285-.018*i)/.32;if(q>0&&q<1){
       const p=plus?1-q:q;coinAt(x+sin(i*15)*55*(1-p),237-139*p,q)}
     }
    }
    let X=707-287*ease(u/.32)+285*ease((u-.74)/.26);
    mascot(X,250,-1,'palm',yellow,{s:1.32,sw:.9*sin(a*15),hop:minus?32*lift+hop*5:plus?happy*16:hop*5,tilt:minus?-.32*lift:0});
    if(u>.33&&u<.72)icon(X+20,minus?144:172,plus?'heart':'!',plus?'#ff8e9c':cream);
    localAt(x,y,0,1.22,()=>{
     oval(0,-8,27,24,ink);oval(0,-9,24,21,'#70bbdb');oval(-10,-19,7,4,white);
     oval(0,-6,13,12,ink);rect(-8,-12,4,7,color);rect(4,-12,4,7,color);
     oval(0,3,50,14,ink);oval(0,1,47,11,'#8586bc');oval(0,-3,38,6,'#bcddfa');
     for(let j=-2;j<=2;j++)oval(j*16,5,4,3,sin(t*13+j)>.2?color:'#7158b1')
    })
  }else{
    scene={...s,result:false};helper();scene=s;
    if(k==='frost'&&minus&&v>.26&&v<.59){
     const p=((v-.27)/.16)%1;boom(325,223,p,blue,.6);icon(260,158,'!',cream);
     slashLine(318,189,332,214,4,ink);slashLine(332,214,316,233,3,ink);
     if(v>.43)slashLine(316,233,339,253,4,ink)
    }
    if(k==='rail'&&d){
     let X=edgeOfEffect(k,u);
     if(plus){for(let j=0;j<2;j++)for(let i=0;i<9;i++)coinAt(X-j*74+(i%5-2)*10+5*floor(i/5),220-11*floor(i/5)-3*abs(sin(i+a*9)),a+i);
     star(X-38,193,9*happy,white)}
     else cloud(X+62,154,true)
    }
    if(k==='reels'&&minus&&v>.68){
      const y=198+43*ease((v-.84)/.15);
      slashLine(491,y-15,522,y+15,8,'#ff565a');slashLine(491,y+15,522,y-15,8,'#ff565a');
      cloud(595,158,true)
    }
  }
 }
 if(!d)return;
 const h=a-s.hit;
 if(plus){
   confetti(320,174,h/1.24,blue);
   if(k==='reels'||k==='frost')for(let i=0;i<22;i++){
     const b=(h-.017*i)/.94;
     if(b>0&&b<1)coinAt(320+sin(i*17)*b*310,214-(98+68*cos(i*5))*arc(b)+90*b*b,b)
   }
 }else if(h>0&&h<.87&&k!=='ufo'){
   for(let j=0;j<6;j++){let b=(h/.87+j/6)%1;diamond(287+13*j,185+b*68,3*arc(b),'#80cbff')}
 }
 if(f<0||a>4.28)return;
 const r=f/(4.28-core),away=ease((r-.71)/.29);
 const x=693-113*ease(r/.20)+138*away,y=253;
 const b=plus?(11+4*n)*abs(sin(f*(7+n))):3*hop;
 mascot(x,y,-1,'palm',yellow,{s:1.39,hop:b,sw:plus?happy:0,tilt:plus?-.17:.18+.06*n,sleep:minus&&r>.36&&r<.67,aura:plus});
 if(plus){
   if(n>=3)royal(x,198-b);icon(x-27,173-b,'heart','#ff829f');icon(x+27,178-b,'note',gold);
   if(n>=5)for(let i=0;i<5;i++)glints(96+110*i,61,2*r-.22*i,i%2?blue:yellow,12,1.45)
 }else if(s.to.s!==-5){
   cloud(x,153,n>=3);
   for(let i=0;i<n;i++){const q=(f*2+i/n)%1;diamond(x-17-13*q,222+30*q,5*arc(q),'#7bdefd')}
 }else{
   const q=clamp((r-.39)/.57);
   if(q<1)localAt(x-40-281*q,203-137*arc(q)+134*q*q,-q*9,1,()=>{
    rect(-3,5,7,39,ink);rect(-1,8,3,33,'#c58b4b');
    cut(-34,-18,68,36,3,ink);rect(-31,-15,62,30,'#954023');rect(-30,-13,60,25,'#6c271e');
    for(let i=-2;i<=2;i++)slashLine(i*11+3,-8,i*11-3,8,4,cream)
   });
   if(r>.38)steam(x-21,251,((r-.38)*4)%1,-1)
 }
}

function helper(){
 const {a,u,key:k,result,dir:d,hit,draw}=scene;
 if(!draw)return;
 m=[1,0,0,1,0,0];
 if(extraAct(k,a,u,d,hit))return;
 const step=abs(sin(a*16)),bounce=6*step,mid=320,foot=252;
 if(result){finishAct(k,a,u,d,hit);return}
 const arrive=(x,inAt=.25,outAt=.72)=>-72+(x+72)*ease(u/inAt)+(710-x)*ease((u-outAt)/(1-outAt));
 if(k==='sweep'||k==='paint'||k==='write'){
  const roll=k==='paint',wipe=k==='write';
  let x=roll?u*770-61:wipe?760*ease((u-.12)/.8)-69:u*752-50;
  if(roll){
   for(let n=0;n<12;n++){let h=R((n*.276+u*3)%1*15);rect(x-18,186+n*6,32-h,6,n%3?'#ffcf67':'#fff6a2');}
   for(let n=0;n<7;n++)oval(x-19-n%3*6,206+n*6+sin(t*3+n)*8,3,3,gold)
  }
  if(wipe){
   mascot(x+28,foot,1,'cloth',yellow,{sw:sin(a*19),hop:bounce,tilt:.13,s:1.46});
   mascot(x-75,foot,1,'pencil',yellow,{sw:.38*sin(a*21),hop:5-bounce*.7,s:1.44});
   glints(x-40,220,(a*4)%1,yellow,5,.54);
   for(let n=0;n<7;n++)star(x+60+sin(a*15+n)*6,195+n*9,3,cream)
  }else{
   if(!roll){
    for(let n=0;n<11;n++){const v=(n*.41+a*2)%1;oval(x+25*v,248-v*(28+n%3*11),v*5+1,v*4+1,n%2?'#f4dfad':'#ffd078')}
    for(let n=0;n<7;n++)star(x-n*7,201+n*8,4*abs(sin(n+u*10)),cream)
   }
   mascot(x-(roll?50:17),foot,1,roll?'roller':'broom',yellow,{sw:sin(a*23),tilt:.13,hop:bounce*.6})
  }
 }else if(k==='flip'){
  const show=ease(u/.15)-ease((u-.76)/.21),x=542+152*(1-show),swing=ease((u-.19)/.31);
  cut(x-23,237,49,18,6,ink);cut(x-20,240,43,11,3,'#9c6842');rect(x-17,241,34,3,gold);
  c.save();c.translate(x,238);c.rotate(-.72+1.52*swing);
  rect(-4,-44,8,47,ink);rect(-2,-44,4,44,'#c6dbec');oval(0,-44,11,11,ink);oval(0,-44,9,9,'#ed4961');oval(-3,-48,3,2,white);c.restore();
  mascot(x-53+24*swing,foot,1,'haul',yellow,{sw:swing,tilt:.15+.2*swing,hop:12*arc((u-.22)/.3)});
  glints(x+23,202,(u-.41)/.29)
 }else if(k==='spell'){
  let x=arrive(57,.23,.72);
  mascot(x,247,1,'mage',yellow,{aura:true,hop:8*arc(u),sw:1.55*arc((u-.17)/.65),s:1.36});
  for(let j=0;j<3;j++){
   let stop=.34+.18*j,tx=128+192*j,f=clamp((u-.19)/(stop-.19));
   if(f>0&&f<1)for(let q=0;q<10;q++){
    let v=max(0,f-q*.016);star(80+(tx-80)*v,211-22*arc(v)+9*v,11-q,q%2?'#74fff2':white)
   }
   glints(tx,218,(u-stop)/.24,yellow,15,1.06);
   boom(tx,220,(u-stop)/.17,yellow,.62)
  }
 }else if(k==='pull'){
  const shift=550*ease((u-.05)/.88),x=shift+85-160*(1-ease(u/.16))+97*ease((u-.85)/.15);
  let end=shift+33;
  rect(end-3,187,6,65,ink);rect(end-2,189,4,61,gold);
  rope(end,220,x-20,229,7*abs(sin(t*14)));
  mascot(x,foot,-1,'haul',yellow,{tilt:-.3,hop:bounce});steam(x-24,247,(a*3)%1,-1)
 }else if(k==='tap'){
  const x=arrive(276,.26,.73),sw=-.5*arc((u-.18)/.25)+.83*arc((u-.34)/.35);
  mascot(x,foot,1,'hammer',yellow,{s:1.75,sw,hop:18*arc((u-.15)/.36)+bounce*.3,tilt:sw*.25});
  boom(330,221,(u-.48)/.33,yellow,1.2);
  for(let j of [-1,1]){let v=(u-.49)/.32;if(v>0&&v<1)star(320+j*262*v,218,13*arc(v),cream)}
 }else if(k==='swap'){
  for(let j of [-1,1]){
   const lift=80*(ease((u-.21)/.29)-ease((u-.5)/.29));
   let x=320+j*(275+112*(1-ease(u/.21)+ease((u-.79)/.21)));
   mascot(x,248-lift*.65,-j,'haul',yellow,{hop:bounce,s:1.33,tilt:.15});
   if(u>.18&&u<.82)rope(x-j*18,225-lift*.65,x-j*32,241-lift,3);
   steam(x,248,(u-.74)/.21,-j)
  }
 }else if(k==='rush'){
  const xx=runEdge(k,u);
  for(let j=0;j<8;j++){
   let x=xx+(j%4-1.5)*39+(j<4?9:0);
   mascot(x,j<4?218:254,1,['flag','sword','hammer','mage'][j%4],j%3?blue:yellow,{s:j<4?.93:1.14,tilt:.14,hop:7*abs(sin(a*15+j*3.62))})
  }
  steam(xx-58,243,(a*5)%1,-1)
 }else mischief(k,u,a,bounce)
}


function mischief(k,u,a,bounce){
 const x=runEdge(k,u),f=252;
 if(k==='fall'){
  let slip=arc((u-.23)/.26),recover=ease((u-.37)/.23);
  mascot(x,f,1,'pencil',yellow,{hop:bounce+23*slip,tilt:1.45*(ease((u-.24)/.12)-recover),sw:slip});
  if(u>.31&&u<.59)for(let j=0;j<3;j++)star(x+cos(a*12+j*2.09)*27,185+sin(a*12+j*2.09)*6,6,gold)
  steam(x+12,246,(u-.34)/.23)
  if(u>.57&&u<.7)icon(x+15,172,'!',cream)
 }else if(k==='sleepy'){
  let nap=u>.21&&u<.57,hop=nap?0:26*arc((u-.56)/.13);
  mascot(x,f,1,'palm',yellow,{sleep:nap,tilt:nap?-.42+.06*sin(t*4):.13,hop:hop+(nap?0:bounce)});
  if(nap){for(let j=0;j<2;j++){let v=(a+j*.45)%1;icon(x-16+v*26,188-v*32,'z','#9bdfff')}}
  let enter=ease((u-.32)/.22)-ease((u-.7)/.24);
  const q=-65+210*enter;
  mascot(q,f,1,'hammer',blue,{hop:bounce,sw:.89*arc((u-.51)/.14)});
  if(u>.51&&u<.63)icon(q,174,'!','#ff847d');
  if(u>.57&&u<.7)icon(x+25,171,'!',cream);
  boom(188,209,(u-.57)/.1,yellow,.62)
 }else if(k==='chase'){
  mascot(x,f,1,'pencil',yellow,{hop:bounce+12*arc((u-.35)/.22),sw:sin(t*18)*.6,tilt:.28});
  mascot(x-92+12*sin(t*7),f,1,'sword',red,{hop:12-bounce*2,tilt:.23,sw:sin(a*10)*.6});
  icon(x-11,170,'!','#ffa26c');steam(x-110,245,(a*4)%1,-1);
  for(let j=0;j<3;j++)oval(x-46+5*j,196+sin(a*9+j)*13,2,4,'#73eafa')
 }else if(k==='brag'){
  const pose=u>.39&&u<.70;
  mascot(x,f,1,'palm',yellow,{sw:pose?1:0,hop:pose?0:bounce,tilt:pose?-.1:.12});
  if(pose){
   rect(x+6,213,9,11,'#191431');rect(x+6,218,9,2,white)
   star(x+27,210,10*arc((u-.39)/.30),white);
   icon(x-24,173,'heart','#ff7996')
  }
 }else{
  const hop=bounce*.7+15*arc((u-.38)/.23);
  for(let i=0;i<15;i++)star(x-21-i*6,233+sin(t*11+i)*9,(1-i/15)*6,i%2?gold:cream);
  mascot(x,f,1,'flag',yellow,{s:1.35,hop,sw:.16*sin(t*8),aura:true});
  royal(x,f-49-hop);
  if(u>.36&&u<.69)icon(x-13,160-5*sin(t*9),'heart','#ff7791');
  glints(x,209,(u-.42)/.24,yellow,19,1.35)
 }
}
function finishAct(k,a,u,d,h){
 const suc=d>0,team=suc?blue:red,pr=k==='up',drop=k==='down',streak=k==='chain',sad=k==='slump';
 const dt=a-h,walk=abs(sin(t*14)),arr=ease(a/.74),leave=ease((u-.67)/.32);
 const dest=suc?103:473;
 const pos=suc?154:424;
 if(pr||drop){
  const xf=pr?-64+118*ease(a/.92)-127*leave:696-520*ease(a/.97)+520*leave;
  const v=pr?ease((a-.84)/.49):ease((a-1.02)/.6);
  const y=192+walk*3;
  mascot(xf,y,pr?1:-1,'palm',yellow,{sw:.78,hop:4*walk,tilt:leave?-.15:0,s:1.35});
  const cx=pr?xf+(107-xf)*v:107+(xf-107)*v;
  const cy=pr?y-49-27*v-18*arc(v):118+25*v-22*arc(v);
  if(!pr||!leave){royal(cx,cy);star(cx+11,cy-10,6*abs(sin(a*8)),white)}
  if(pr&&leave)royal(107,116);
  glints(107,147,dt/.77,yellow,20,1.24);
  if(pr){
   for(let j=0;j<4;j++)boom(98+j*143,75-j%2*25,(dt-.13*j)/.48,j%2?blue:yellow,.86)
   confetti(320,178,dt/1.49,blue)
  }else{
   for(let j=0;j<8;j++){let v=(dt-j*.085)/.88;if(v<0||v>1)continue;diamond(90+sin(j*58)*45,136+144*v*v,5*(1-v),gold)}
  }
 }else{
  const p=sad?yellow:team;
  const retreat=ease((dt-.05)/.46);
  const x=suc?-60+(pos+60)*arr-(pos+66)*leave-104*retreat*(1-leave):700-(700-pos)*arr+(706-pos)*leave+163*retreat*(1-leave);
  const play=arc((dt-.13)/1.1);
  const returnHome=leave>.05;
  const facing=(returnHome?1:-1)*d;
  const sw=dt<.12?.76*arc((dt+.29)/.53):.5+sin(t*11)*.4;
  if(sad&&dt>0){
   const dip=ease(dt/.48);
   mascot(x,250,facing,'palm',p,{s:1.48,tilt:.46*dip,hop:leave*2*walk,sleep:true});
   for(let j=0;j<3;j++){
    let q=(a*1.6+j/3)%1;oval(x+facing*(17+q*6),215+30*q*q,2,4,'#87eaff')
   }
   for(let j=0;j<3;j++)oval(x-3+j*9,170-3*sin(a*3+j),2.5,2.5,'#cad8ff')
  }else{
   const bounce=dt<0?4*walk:play*(suc?21:7)*abs(sin(dt*7))+5*walk*leave+43*arc((dt-.05)/.46);
   mascot(x,251,facing,dt<.15?'pencil':streak?'flag':'palm',p,{s:1.46,tilt:dt<.15?.13:-.1,sw,hop:bounce});
   if(dt>.21&&dt<1.17){
    if(suc)icon(x-11,163-bounce,'heart','#ff789f');
    else {rect(x-12,214,8,9,'#191431');rect(x-12,217,8,2,white);star(x-27,212,10*play,cream);icon(x+22,170,'note','#ff939a')}
   }
  }
  if(streak){
   const f=ease((dt-.03)/.4)*(1-ease((u-.64)/.31));
   for(let j=0;j<2;j++){
    let q=-40+f*(76+54*j),jump=abs(sin(dt*7+j*1.61))*18;
    mascot(q,97,1,j?'hammer':'mage',blue,{s:1.03,hop:jump,sw:sin(a*7)*.4})
    if(f>.9)icon(q,42-jump,'note',j?'#84dcff':gold)
   }
   confetti(136,213,(dt-.12)/1.22,blue);confetti(451,196,(dt-.43)/1.15,yellow)
  }
 }
 boom(dest,217,dt/.4,team,.87);
 glints(dest,214,dt/.61,team,12,.97)
 // A small packet of light visually ties the score edit to both LP values.
 for(let j=0;j<2;j++){
  const v=(dt-.09-j*.36)/.39,xx=j?320:dest,yy=j?212:221,x2=j?480:320,y2=j?151:212;
  if(v>0&&v<1)for(let l=0;l<10;l++){
   let f=clamp(v-l*.027);star(xx+(x2-xx)*f,yy+(y2-yy)*f-32*arc(f),10-l*.9,l%2?team[2]:cream)
  }
  glints(x2,y2,(v-1)*.8,team,14,1.18)
 }
 if(!suc)for(let j=0;j<8;j++){
  let v=(dt-.73-j*.07)/.65;if(v<=0||v>=1)continue;
  const x=480+sin(j*19)*43+sin(j*49)*v*56,y=175+108*v*v-18*arc(v);
  oval(x,y,6,7,'#965028');oval(x,y,1+4*abs(cos(v*11)),6,gold);star(x-1,y-2,3,cream)
 }
}


// The lower row spans x=45..595, y=184..258. Keep the frame and typography anchored.
function edgeOfEffect(k,u){
 switch(k){
  case 'bow':return 34+650*clamp((u-.21)/.66);
  case 'rail':return -151+943*u;
  case 'monster':return -54+801*ease((u-.42)/.54);
  case 'snack':return -24+734*ease((u-.58)/.37);
  case 'ufo':return -56+774*ease(u/.62)
 }
}
function localAt(x,y,r,scale,fn){
 c.save();c.translate(R(x),R(y));if(r)c.rotate(r);if(scale!==1)c.scale(scale,scale);fn();c.restore()
}
function slashLine(x1,y1,x2,y2,w,col){
 let dx=x2-x1,dy=y2-y1,D=Math.hypot(dx,dy)||1,a=-dy*w/(2*D),b=dx*w/(2*D);
 poly(col,x1+a,y1+b,x2+a,y2+b,x2-a,y2-b,x1-a,y1-b)
}
function coinAt(x,y,f){
 let w=2+4*abs(cos(f*19));oval(x,y,w+1,8,ink);oval(x,y,w,7,'#da742e');oval(x,y-1,w-1,5,gold);rect(x-1,y-4,2,6,cream)
}
function puff(x,y,f,col){
 if(f<=0||f>=1)return;
 for(let j=0;j<9;j++){
  let q=j*PI*2/9,r=(j%2?40:28)*ease(f*1.5),w=15*arc(f);
  let xx=x+cos(q)*r,yy=y+sin(q)*r*.67-15*f;
  oval(xx,yy,w,w*.84,'#4c5168');oval(xx,yy-3,w-1,w*.70,col)
 }
}
function boxLoot(x,y,v,fanged=false){
 localAt(x,y,0,1,()=>{
  oval(0,1,35,5,'#071122b0')
  cut(-31,-27,62,29,4,ink);rect(-28,-24,56,22,'#8e3926');rect(-28,-21,56,6,'#ed8133');
  for(const i of [-23,17]){rect(i,-25,6,24,gold);rect(i+1,-21,3,3,cream)}
  rect(-28,-25,56,4,'#382434');cut(-8,-21,16,14,2,gold);cut(-3,-19,6,8,2,ink)
  if(fanged){
   for(let i=-24;i<=24;i+=8)poly(white,i-4,-24,i,-24-10*v,i+4,-24)
  }
  localAt(-29,-25,-v*(fanged?.86:1.44),1,()=>{
   cut(-3,-22,65,25,5,ink);cut(0,-19,59,18,4,'#ad4425');rect(2,-17,54,6,'#f78b35');
   rect(0,-6,59,5,gold);
   for(const i of [4,49])rect(i,-19,6,18,gold)
   if(fanged&&v>.15){
    for(let i=6;i<=54;i+=8)poly(white,i-4,1,i,11,i+4,1);
    for(let j of [-1,1]){oval(29+j*8,-12,6,6,ink);rect(27+j*8,-15,4,7,'#ff3256')}
   }
  })
 })
}
function rollStar(x,y,f){
 localAt(x,y,f*6,1,()=>{for(let i=0;i<4;i++){poly(ink,-6,0,4,-5,0,-22,10,-15,9,-5,4,4);poly('#b2d4e7',0,-2,6,-6,3,-17,8,-13,7,-4);c.rotate(PI/2)}diamond(0,0,6,gold);diamond(0,0,3,ink)})
}
function extraAct(k,a,u,d,h){
 const v=(start,span)=>ease((u-start)/span),jump=(start,span)=>arc((u-start)/span);
 const pop=v(0,.17)-v(.79,.21),left=-63+117*pop,walk=abs(sin(a*15))*5,feet=251;
 if(k==='reels'){
  let x=640-left,lever=v(.04,.18)-v(.62,.22);
  mascot(x+12,feet,-1,'haul',yellow,{s:1.14,tilt:.2*lever,hop:walk});
  rect(x-22,191,9,56,ink);rect(x-19,194,3,50,'#a8c9e1');
  const y=196+41*lever;
  oval(x-17,y,11,11,ink);oval(x-17,y,9,9,'#ef4158');oval(x-20,y-4,3,3,cream);
  for(let i=0;i<3;i++){
   const xx=131+i*190,stop=.58+.13*i;
   if(u>.11&&u<stop){
    const r=jump(.11,stop-.11);
    for(let q=0;q<3;q++)rect(xx+61+q*5,184+((q*15+t*190)%48),3,r*17,gold)
   }
   glints(xx,222,(u-stop)/.18,yellow,10,1)
  }
 }else if(k==='ninja'){
  const spread=v(.1,.27)-v(.62,.28),scale=v(0,.12)-v(.85,.15);
  for(let i=-1;i<=1;i++){
   if(i&&spread===0)continue;
   let x=320+i*184*spread;
   puff(x,222,(u-.29)/.4,'#d1daee');
   if(scale>.01)localAt(x,249-17*jump(.1,.29),0,scale,()=>{
    mascot(0,0,i>0?-1:1,'palm',yellow,{sw:1,s:1.22});
    rect(-15,-41,31,6,ink);rect(-10,-39,24,2,'#576781');diamond(5,-39,3,cream)
   });
   if(u>.28&&u<.73)rollStar(x+28*cos(PI*4*u),204+13*sin(PI*4*u),a*3)
  }
 }else if(k==='curtain'){
  let width=R(280*(v(.04,.34)-v(.58,.36)));
  for(const sign of [-1,1]){
   let edge=320+sign*278,x=edge-sign*width;
   for(let i=0;i<width;i+=3){
    let q=cos(i*.27),l=edge-sign*i;
    rect(l,185,3,71,q>.6?'#e5435d':q>0?'#bf2348':q>-.7?'#8b1a3c':'#55142e');
    rect(l,248+q*3,3,4,gold);rect(l,251+q*3,3,2,'#e78a39')
   }
   if(width>0){rect(x,185,4,72,gold);rect(edge-sign*width*.5,187,2,9,cream)}
   const mx=x+sign*24+sign*89*(1-pop);
   mascot(mx,feet,-sign,'haul',yellow,{s:1.09,hop:walk,tilt:.13})
  }
  if(u>.37&&u<.62)star(320,216,18*jump(.37,.25),cream)
 }else if(k==='frost'){
  let z=v(0,.34)-v(.55,.19);
  if(z>0){
   for(let i=0;i<32;i++){
    let x=48+i*17,H=R(z*(56+12*abs(cos(i*1.87))));
    poly('#73c9f8c4',x,255,x,255-H+8,x+8,254-H,x+17,265-H,x+17,255);
    poly('#cefaffaa',x,257-H+8,x+8,254-H,x+17,265-H,x,254-H+24);
    rect(x,251,17,4,'#b1edff')
   }
   for(let i=0;i<5;i++){
    const x=122+i*99,y=221;
    localAt(x,y,0,.8*z,()=>{for(let j=0;j<6;j++){rect(-1,-18,3,19,white);poly(white,0,-8,-6,-14,-5,-10,0,-4,6,-9,6,-14);c.rotate(PI/3)}})
   }
  }
  let swing=scene.shared&&d<0&&scene.v<.59?jump(.39,.14):jump(.41,.31);
  mascot(-62+337*pop,feet,1,'hammer',yellow,{s:1.62,sw:swing-.37*jump(.15,.28),hop:20*jump(.21,.34)});
  boom(324,220,(u-.54)/.27,blue,d>0?2.1:1.2);
  if(u>.55)for(let i=0;i<29;i++){
   let f=clamp((u-.55)/.4),x=65+i*18+sin(i*7)*f*30,y=220+84*f*f-(50+33*cos(i*4))*arc(f);
   diamond(x,y,10*(1-f),i%2?'#9be3ff':white)
  }
 }else if(k==='bow'){
  const x=left+17,y=218;
  mascot(x-26,feet,1,'palm',yellow,{s:1.24,sw:.35});
  for(let i=-29;i<=29;i++)rect(x+15*(1-(i/29)**2),y+i,5,1,gold);
  for(let i of [-1,1])slashLine(x,y+29*i,x-15*jump(0,.25),y,2,cream);
  const ax=edgeOfEffect(k,u);
  if(u<.90){
   for(let i=0;i<16;i++)star(ax-i*9,y+sin(i*2)*7,6-i*.34,i%2?cream:'#75eef9');
   rect(ax-43,y-2,41,4,gold);poly(white,ax-8,y-11,ax+18,y,ax-8,y+11,ax-2,y)
  }
  for(let j=0;j<3;j++)glints(125+j*193,220,(ax-125-j*193)/147,yellow,10)
 }else if(['treasure','breakout','five','stolen','rain','edge'].includes(k)){
  newResult(k,a,u,d,h)
 }else if(['rail','fish','light','balloons'].includes(k)){
  carriers(k,u,a,v,walk,pop)
 }else if(['monster','portal','bat','snack','ufo'].includes(k)){
  surprises(k,u,a,v,walk,pop)
 }else return false;
 return true
}

function newResult(k,a,u,d,h){
 const q=a-h,inOut=ease(a/.63)-ease((u-.74)/.25),bob=abs(sin(13*t))*5;
 const left=-80+135*inOut,right=720-131*inOut;
 const burstX=d>0?108:480;
 boom(burstX,222,q/.4,d>0?blue:red,1);
 for(let j=0;j<2;j++){
  let v=(q-.07-.41*j)/.38;
  if(v>0&&v<1){
   let x=j?320:burstX,xx=j?480:320;
   for(let i=0;i<7;i++){
    const f=clamp(v-i*.036);
    star(x+(xx-x)*f,220-34*arc(f)-j*66*f,9-i,d>0?cream:'#ffacad')
   }
  }
  glints(j?480:320,j?152:220,v-1,d>0?blue:red,10,.85)
 }
 if(k==='treasure'){
  const x=left,y=250-7*arc(a/.71),f=ease((q+.16)/.22);
  boxLoot(x,y,f);
  if(f>0){
   const yy=y-40-51*f-18*arc((q+.16)/.56);
   localAt(x,yy,0,f,()=>{
    for(let i of [-1,1]){
     oval(i*14,-19,10,10,gold);oval(i*14,-19,6,6,ink)
    }
    rect(-3,-12,6,13,gold);rect(-12,-2,24,6,'#bd672a');rect(-13,-4,26,4,cream);
    poly('#bd6925',-16,-31,16,-31,11,-13,0,-7,-11,-13);
    poly('#ffca47',-15,-30,15,-30,9,-16,0,-11,-9,-16);
    rect(-17,-33,34,5,cream);star(-3,-22,6,white)
   });
   glints(x,yy-10,(q+.04)/.81,yellow,16);
   for(let i=0;i<10;i++){const v=(q-i*.084)/.93;if(v>0&&v<1)coinAt(x+sin(i*3.64)*68*v,y-32-80*arc(v)+30*v,v)}
  }
  mascot(right,250,-1,'flag',blue,{hop:bob+17*abs(sin(a*7))*arc(q/1.45),s:1.35});
  if(q>0&&q<1.2)icon(right,184,'heart','#ff689c')
 }else if(k==='breakout'){
  const pull=ease(q/.51);
  if(q<.55){
   for(let i=0;i<11;i++){
    const x=23+i*18+(i<5?-1:1)*pull*106,y=183+sin(i*.31)*9+96*pull;
    localAt(x,y,(i%2?-.5:.45)+pull*(i%3),1,()=>{
     cut(-14,-8,28,16,5,ink);cut(-12,-6,24,12,4,'#9cabbf');cut(-8,-3,16,6,2,'#222134');rect(-8,-6,13,2,white)
    })
   }
   cut(92,180,35,25,4,'#ae571f');cut(95,182,29,19,4,gold);oval(110,188,4,4,ink);rect(108,189,4,8,ink)
  }
  const f=ease((q-.14)/.46),touch=arc((q-.56)/.6);
  let x=-49+119*inOut-26*f,b=300-148*inOut-49*f;
  mascot(x,239-80*f+170*ease((u-.79)/.18),1,q>.16?'palm':'hammer',yellow,{sw:q>0?touch:arc((q+.29)/.48),hop:21*touch+19*arc((q+.45)/.44),s:1.3});
  if(q>.05)mascot(b-135*(1-f),158+143*ease((u-.77)/.21),-1,'palm',blue,{sw:touch,hop:18*touch,s:1.32});
  boom(110,187,q/.42,yellow,.94);glints(74,101,(q-.83)/.66,yellow,12,.8)
 }else if(k==='five'){
  for(let i=0;i<5;i++){
   let f=(q-.20-i*.29)/.9,x=83+118*i,yy=30+abs(i-2)*13;
   if(f>0&&f<.32)star(x,108-(108-yy)*f/.32,5,cream);
   boom(x,yy,(f-.32)/.64,i%2?blue:yellow,.92);
   if(f>.33&&f<1)for(let j=0;j<11;j++){
    const z=(f-.33)/.67,X=x+46*cos(j*2*PI/11)*ease(z),Y=yy+36*sin(j*2*PI/11)*ease(z)+19*z*z;
    star(X,Y,6*arc(z),i%2?'#7efffc':gold)
   }
  }
  mascot(left,246,1,'flag',blue,{hop:bob+9*abs(sin(q*9)),sw:.36*sin(t*7),s:1.37});
  if(q>0)royal(left,190-bob-9*abs(sin(q*9)));
  confetti(176,129,q/1.57,blue);confetti(430,148,(q-.74)/1.56,yellow)
 }else if(k==='stolen'){
  let f=ease(q/.64),x=right-14;
  mascot(x,251,-1,'haul',red,{s:1.27,hop:16*arc((q+.42)/.39)+bob});
  localAt(x-29,225,0,1,()=>{
   rect(-2,-100,4,106,'#4a2b23');rect(0,-100,2,106,gold);diamond(0,-100,5,cream);
   for(let j=0;j<2;j++){
    const H=R(26*(j?f:1-f));if(H<1)continue;
    const Y=-95+(j?1-f:f)*74;
    for(let i=0;i<57;i++){
     const dy=R(sin(t*7+i*.16)*3);
     rect(i,Y+dy,1,H-max(0,i-44)*.64,j?'#e13953':'#218bfb')
    }
    if(H>18)diamond(22,Y+14,7,cream)
   }
  })
  if(q>.37&&q<1.39)icon(x-11,110,'!','#ff846c')
 }else if(k==='rain'){
  const x=right-14,r=arc((q+.34)/2.8);
  for(let i=0;i<21;i++){
   let yy=115+((i*13+a*169)%130),xx=x+47*sin(i*13)-.086*(yy-145);
   if(abs(xx-x)>38||yy<164)slashLine(xx,yy,xx-2,yy+9,2,'#76caff')
  }
  for(let j=0;j<4;j++){
   const cx=x+j*22-34,yy=105+sin(t*2+j)*3-(j===1?9:0);
   oval(cx,yy,24,15,'#293046');oval(cx,yy-4,23,14,'#717f99');oval(cx,yy-8,18,9,'#929eb8')
  }
  mascot(x,249,-1,'palm',yellow,{s:1.22,tilt:.2,hop:2*abs(sin(t*5))});
  if(q>-.18)localAt(x-12,178,0,max(.03,ease((q+.18)/.33)),()=>{
   rect(-1,-24,3,73,ink);rect(0,0,1,45,cream);
   for(let j=-41;j<42;j++){
    let H=R(24*Math.sqrt(1-j*j/(42*42)));
    rect(j,-H,1,H+3,abs(j)<14?'#ffdd81':'#f44b66')
   }
   rect(-42,2,84,3,ink);diamond(0,-25,4,gold)
  });
  if(r>.38)oval(x,253,24*r,2,'#729fcc')
 }else if(k==='edge'){
  const v=clamp((q-.75)/1.31),lift=ease((v-.40)/.60),fall=ease(v/.24)-lift;
  let x=right-2,y=165+75*fall;
  if(q>.12){
   const xx=680-92*ease((q-.16)/.43)+85*ease((u-.80)/.20);
   rope(xx-11,121,x-19,y-22,fall*7);
   mascot(xx,124,-1,'haul',blue,{tilt:-.2*lift,hop:bob,s:1.11})
  }
  mascot(x-14+10*sin(v*PI*3)*fall,y,-1,'palm',yellow,{s:1.18,sw:1,tilt:.6*fall});
  if(v>.03&&v<.77){icon(x+22,y-48,'!',cream);for(let j=0;j<3;j++)oval(x+11+6*j,y-27+12*sin(t*9+j),2,4,'#83e1ff')}
  if(q>2.03&&u<.87)icon(x-33,y-51,'heart','#ff80a9')
 }
}
function carriers(k,u,a,v,walk,pop){
 if(k==='rail'){
  let x=edgeOfEffect(k,u);
  for(let j=-1;j<=1;j++){
   const X=x+74*j,Y=240+sin(j*3+t*18);
   if(j<1)rect(X+30,Y-2,15,4,ink);
   if(j===1){
    cut(X+19,Y-48,12,37,2,ink);rect(X+15,Y-48,20,6,'#ae6632')
    for(let i=0;i<5;i++){
     let w=(i*.2+a*1.9)%1;oval(X+24-58*w,Y-50-32*w,4+6*w,4+4*w,'#c6e7f8aa')
    }
   }
   const d=scene.dir;if(!scene.shared||!d||j===1)mascot(X-6,Y-5,1,j===1?'palm':'flag',j===1?yellow:j===0?blue:red,{s:.95,hop:walk*(d>0?2:.4),tilt:d<0?.4:0,sleep:d<0});
   cut(X-34,Y-14,68,23,4,ink);rect(X-31,Y-12,62,17,'#7b4829');rect(X-32,Y-10,64,4,'#ffc276');
   for(let i of [-1,1]){
    let w=X+i*20;
    oval(w,Y+8,9,8,ink);oval(w,Y+8,6,6,'#9bb3c5');diamond(w,Y+8,4,'#454560');
    rect(w-2+cos(18*t)*4,Y+6+sin(18*t)*4,3,3,white)
   }
   diamond(X,Y-4,7,gold);diamond(X,Y-4,4,j===1?cream:j===0?blue[2]:red[2])
  }
 }else if(k==='fish'){
  const x=725-pop*145,F=v(.40,.4),rod=R(x-88-79*(1-v(.07,.21))+43*F);
  const hookX=320+143*F,hookY=272-124*F;
  mascot(x,248,-1,'haul',yellow,{s:1.34,tilt:-.39*F,hop:walk*.5});
  slashLine(x-21,226,rod,143,6,ink);slashLine(x-21,226,rod,143,3,gold);
  if(u>.08&&u<.94){
   let px=rod,py=143;
   for(let i=1;i<=36;i++){
    let r=i/36,xx=rod+(hookX-rod)*r,yy=143+(hookY-143)*r-arc(r)*(15+31*F);
    slashLine(px,py,xx,yy,1.7,'#e3ecfa');px=xx;py=yy
   }
   oval(hookX,hookY,6,8,'#ff5772');rect(hookX-5,hookY,11,4,white)
   if(u>.36)localAt(hookX-4,hookY+11,sin(a*18)*.47-.97,1,()=>{
    poly(ink,-12,0,-32,-12,-28,0,-33,12);poly('#ea7239',-12,0,-29,-9,-25,1,-29,9);
    oval(0,0,20,11,ink);oval(0,0,18,9,'#52cdb8');oval(0,4,13,4,cream);rect(6,-6,5,6,ink);rect(7,-6,2,2,white);diamond(-4,0,4,gold)
   })
   if(u>.66)icon(x-39,152,'!',gold)
   glints(321,246,(u-.4)/.28,blue,11)
  }
 }else if(k==='light'){
  const x=-64+112*pop;
  mascot(x,252,1,'palm',yellow,{s:1.24,sw:.78,hop:walk*.25});
  cut(x+8,209,32,14,3,ink);rect(x+31,206,9,20,gold);star(x+40,216,7,white)
  const target=130+190*v(.32,.15)+190*v(.56,.15);
  if(u>.12&&u<.84){
   poly('#ffec8844',x+37,211,target+28,178,target+28,258,x+37,222);
   oval(target,221,65,37,'#fff79f36')
   for(let j=0;j<12;j++){let th=j*.5236+t*2;star(target+68*cos(th),221+36*sin(th),j%3===0?6:3,cream)}
   for(let i=0;i<3;i++)glints(130+i*190,220,(u-.27-.25*i)/.22,yellow,10,.88)
  }
 }else{
  for(let i=0;i<3;i++){
   let r=u-i*.12;
   if(r<=0||r>.74)continue;
   let step=ease((r-.29)/.34);
   let x=125+192*i+sin(a*4+i*5)*9,y=26+156*step-265*ease((r-.62)/.12);
   const color=[blue,red,yellow][i];
   for(let j of [-1,1]){
    slashLine(x+17*j,y,x,y+45,1.6,cream);
    let yy=y+5*j;
    oval(x+17*j,yy,17,21,ink);oval(x+17*j,yy,15,19,j===1?color[1]:color[2]);
    oval(x+17*j-5,yy-8,4,6,white);diamond(x+17*j,yy+21,3,cream)
   }
   mascot(x,y+68,1,'palm',color,{s:.89,sw:.9});
   if(step>.98)glints(125+i*192,217,(r-.62)/.12,color,9,.81)
  }
 }
}
function gate(x,y,r,col){
 if(r<.03)return;
 localAt(x,y,0,r,()=>{
  oval(0,0,27,41,ink);oval(0,0,25,39,col);oval(0,0,21,34,'#202043');oval(0,0,13,23,'#0a1632');
  for(let j=0;j<9;j++){
   let a=j*.698+t*7;star(22*cos(a),35*sin(a),j%2?3:5,cream)
  }
 })
}
function surprises(k,u,a,v,walk,pop){
 if(k==='monster'){
  let f=v(.4,.55),x=327+438*f-412*(1-v(.0,.18)),y=248-(u>.41?12*abs(sin(t*15)):0);
   let runner=-60+328*v(0,.28)+172*v(.30,.19)+374*v(.49,.51);
  boxLoot(x,y,u<.41?v(.27,.1):.30+.7*abs(sin(t*11)),true);
  mascot(runner,248,1,'palm',yellow,{sw:sin(a*9),hop:walk+85*arc((u-.29)/.2),tilt:u>.34?.22:0});
  if(u>.25&&u<.64)icon(runner-10,171-83*arc((u-.29)/.2),'!',cream)
 }else if(k==='portal'){
  const positions=[[-64,126,1],[521,305,-1],[136,307,1],[515,714,1]];
  for(let i=0;i<4;i++){
   const [p,q,d]=positions[i],r=(u-i*.24)/.26;
   if(r<0||r>1)continue;
   const x=p+(q-p)*r;
   if(i>0)gate(p,219,arc((r+.01)/.49),'#57dbff');
   if(i<3)gate(q,219,arc((r-.51)/.49),'#ff9947');
   let size=.99*min(1,i?ease(r/.26):1,i===3?1:ease((1-r)/.24));
   if(size>.04)localAt(x,224-13*arc(r),i===3?PI*(1-ease((r-.24)/.6)):i===1?PI*2*ease(r):0,size,()=>{
    mascot(0,26,d,'flag',yellow,{s:1.23,hop:walk})
   })
  }
 }else if(k==='bat'){
  const x=-62+173*pop,z=704-161*pop;
  mascot(z,249,-1,'palm',red,{s:1.34,sw:arc((u-.1)/.2),hop:walk});
  mascot(x,249,1,'palm',blue,{s:1.4,sw:arc((u-.41)/.21),hop:walk});
  localAt(x+20,226,-.97+2.54*v(.41,.14)-.97*v(.69,.3),1,()=>{
   poly(ink,-4,8,-9,-50,8,-50,4,8);poly('#c57840',-2,7,-7,-48,6,-48,2,6);rect(-4,-45,6,30,'#ffdf92');rect(-3,-7,6,7,cream)
  });
  if(u>.18&&u<.83){
   let p=clamp((u-.18)/.36),r=clamp((u-.54)/.29);
   let xx=518-355*p+339*r,yy=205+15*p-32*arc(p)-178*r;
   if(r>0)for(let j=1;j<=14;j++)star(xx-6*j,yy+3*j,8-.47*j,gold)
   oval(xx,yy,10,10,ink);oval(xx,yy,8,8,white);rect(xx-4,yy-5,2,11,red[1]);rect(xx+3,yy-5,2,11,red[1])
  }
  boom(163,220,(u-.53)/.19,yellow,1.12);glints(502,40,(u-.81)/.19,yellow,16,1.35)
 }else if(k==='snack'){
  let x=-62+244*v(0,.19)+539*v(.59,.38);
  const eat=u>.17&&u<.56,phase=(a*3)%1;
  mascot(x,249,1,'palm',yellow,{s:1.42,sw:eat?1-phase:0,hop:eat?1:walk,tilt:u>.56?.22:0});
  if(eat){
   localAt(x+27,218-6*arc(phase),0,1-.25*floor((u-.17)/.13),()=>{
    poly(ink,-21,10,-6,-16,6,-16,22,10,18,16,-18,16);
    poly(white,-17,10,-5,-13,5,-13,18,10,15,13,-15,13);rect(-7,-1,14,16,'#163235');rect(-5,1,3,10,'#417163')
   });
   for(let j=0;j<4;j++)rect(x+10+6*j,215+30*((phase+.2*j)%1),3,3,cream)
  }
  if(u>.48&&u<.66)icon(x,170,'heart','#ff7e91');
  if(u>.58)steam(x-24,249,(a*4)%1,-1)
 }else{
  let x=edgeOfEffect(k,u);x=min(x,515);
  let yy=95-188*(1-v(.12,.28))-225*v(.82,.17)+3*sin(t*6),lift=v(.52,.29);
  if(u>.35&&u<.85){
   const w=48*(v(.35,.10)-v(.74,.11));
   poly('#67ffce77',515-w*.36,yy,515+w*.36,yy,515+w,254,515-w,254);
   oval(515,253,w,6,'#81ffc380')
   for(let i=0;i<15;i++){const f=(i/15+a*1.3)%1;star(515+.71*w*sin(i*31),247-f*132,2+3*f,'#caffed')}
  }
  if(u<.82)localAt(x,249-146*lift,0,1-.80*lift,()=>mascot(0,0,u>.5?-1:1,'palm',yellow,{s:1.32,hop:walk,tilt:.25*sin(a*13),sw:.85}));
  if(u>.43&&u<.63)icon(478,172,'!',cream);
  localAt(515,yy,0,1,()=>{
   oval(0,-8,27,24,ink);oval(0,-9,24,21,'#70bbdb');oval(-10,-19,7,4,white);
   oval(0,-6,13,12,ink);rect(-8,-12,4,7,'#72fbb8');rect(4,-12,4,7,'#72fbb8')
   oval(0,3,50,14,ink);oval(0,1,47,11,'#8586bc');oval(0,-3,38,6,'#bcddfa');
   for(let j=-2;j<=2;j++)oval(j*16,5,4,3,sin(t*13+j)>.2?cream:'#7158b1')
  })
 }
}

function visitors(){
 const a=age,D=sidePick;
 if(active('stomp',4.4)){
  const f=ease((a-.56)/.46)*(1-ease((a-1.82)/.88));
  if(a<1.02){
   const w=30+72*ease(a);
   oval(320,256,w,5,'#331334');
   for(let k=-2;k<3;k++)diamond(320+k*28,248,4+2*sin(14*t),'#ff765a')
  }
  c.save();c.translate(320,114+f*147);
  poly(ink,-47,-175,48,-175,58,-68,82,-57,96,-32,96,-10,87,-2,-87,-2,-97,-12,-97,-35,-79,-58,-52,-70);
  poly('#402557',-42,-174,43,-174,53,-60,81,-48,90,-18,87,-9,-87,-9,-91,-28,-73,-55,-47,-64);
  poly('#744192',-41,-174,11,-174,33,-64,70,-51,62,-28,-83,-20,-70,-52,-42,-70);
  for(let j=0;j<3;j++){
    const x=-50+j*50;
    oval(x,-32,29,29,'#271935');oval(x,-35,25,23,'#663481');oval(x-5,-42,17,13,'#9559b2');
    poly(ink,x-18,-36,x+13,-36,x+23,-12,x+24,-1,x-19,-1);
    poly('#e1bc8d',x-14,-33,x+10,-33,x+19,-6,x-15,-6);
    poly('#fff3c5',x-14,-33,x+1,-33,x+12,-6,x-14,-6)
  }
  for(const x of [-26,0,26]){diamond(x,-86+abs(x)/3,16,'#260f40');diamond(x,-86+abs(x)/3,11,'#e78bff');diamond(x,-87+abs(x)/3,6,'#ffe0ff')}
  c.restore();
  for(const d of [-1,1]){
   let f=(a-1.02)/.75;
   if(f>0&&f<1){const x=320+d*(80+196*f);boom(x,edge(x)-16,f,yellow,1.2);dust(x,edge(x),d,f)}
  }
 }
 if(active('rare',4.7)){
  const k=a/4.7,x=320+D*(k*734-367),h=abs(sin(k*PI*6))*23,y=edge(x);
  for(let j=0;j<24;j++){
   let u=x-D*j*5;
   star(u,edge(u)-17-abs(sin(k*PI*6-j*.12))*22+sin(t*9+j)*8,7*(1-j/24),j%2?gold:cream)
  }
  unit(x,y,D,1.75,yellow,'flag',sin(t*7)*.19,.13*sin(t*9),h,false,true);
  royal(x,y-33-h)
 }
 if(active('join',4.6)){
  let arrive=ease(a/.76),leave=ease((a-3.3)/1.25),x=320+D*(1-arrive)*202-D*leave*360;
  const h=(1-arrive)*98+leave*34+6*abs(sin(a*6));
  const y=edge(x),sw=.24+.92*arc((a-1.14)/.54)+.9*arc((a-2.16)/.52);
  unit(x,y,-D,2.4,yellow,'hammer',sw,.14*sin(t*5),h,false,true);
  for(const u of [.76,1.43,2.43]){
   boom(320,252,(a-u)/.47,yellow,1.6);
   for(const d of [-1,1]){let f=(a-u)/.52;if(f>0&&f<1){const tx=320+d*(25+f*179);star(tx,edge(tx)-11,16*arc(f),gold);star(tx,edge(tx)-12,8*arc(f),white)}}
  }
 }
 if(active('dance')){
  for(let k=0;k<8;k++){const f=(a*.66+k*.37)%1,x=87+k*66+sin(t*5+k)*8;
   icon(x,edge(x)-57-22*arc(f),k%3===0?'heart':'note',k%3===0?'#ff8db1':k%2?'#ffde83':'#7ffff4')}
 }
 if(active('bump')){
  const q=a%2,wall=320+D*287;
  const launch=clamp(q/.58),fall=clamp((q-.58)/.69),rise=ease((q-1.46)/.52);
  const x=wall+D*(16+6*arc(q/2)),y=414-110*launch+114*fall*fall-110*rise;
  unit(x,y,-D,1.6,D>0?red:blue,'hammer',.34,fall*PI*2,0,false,false);
  boom(wall,285,(q-.57)/.39,yellow,.9);
  if(q>.75&&q<1.6)for(let i=0;i<3;i++)star(x+sin(t*9+i*2.09)*13,y-42+cos(t*9+i*2.09)*4,5,gold)
 }
 if(active('climb',4.6)){
  const k=ease(a/3.4),x=320+D*(293-32*ease((a-2.6)/.9)-165*ease((a-3.47)/1.1));
  const y=430*(1-k)+edge(x)*k+4*sin(t*14)*(1-k);
  unit(x,y,-D,1.6,D>0?red:blue,'sword',.35+.4*sin(t*12),-.2*sin(t*8),arc((a-3.3)/.68)*26);
  if(a>3.22&&a<3.84)icon(x,y-60,'!',gold)
 }
}
function drawFrame(){
 m=[1,0,0,1,0,-154];px.fill(0);g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,640,304);g.imageSmoothingEnabled=true;
 g.save();g.translate(0,95);banner(0,0);g.restore();army(0);if(scene.shared)trio();else if(scene.result)helper();else visitors();
 layer.putImageData(image,0,0);g.imageSmoothingEnabled=false;g.drawImage(brush,0,0)
}

let latest=state,shown=false,job=null,lastEvent='',next=16+Math.random()*18,demoIndex=0;
function action(k){
 mode=k;delta=0;age=0;sidePick=Math.random()<.5?1:-1;
 next=24+Math.random()*40
}
function start(key,dir,from,to,startSeason,endSeason,diff=0,preview=false){
 job={key,dir,from,to,startSeason,endSeason,diff,preview,started:Date.now()};
 action('ready')
}
function setData(v){
 if(!v||!Number.isFinite(v.net)||!Number.isInteger(v.w)||!Number.isInteger(v.l))return;
 const prev=latest,fresh=v.since!==prev.since||!prev.rank||!v.rank;
 latest=v;
 if(fresh){
  job=null;shown=lanePage(v).season;lastEvent='';action('ready');age=6;front=clamp((v.w-v.l)*8,-46,46)
 }
 const e=v.event,id=e&&[v.since,e.seq,e.at].join('/');
 if(e&&id!==lastEvent){
  lastEvent=id;
  const old=e.before||(!fresh&&prev.w+prev.l<v.w+v.l?prev:null);
  if(old&&v.rank&&Date.now()-e.at<14000&&Math.abs(e.dir)===1&&Number.isFinite(e.diff)){
   const from={...v,...old},end=lanePage(v).season;
   const begin=job&&!job.preview?(scene?.won?job.endSeason:job.startSeason):shown;
   start(resultEffect(v,from,e),e.dir,from,v,begin,end,e.diff)
  }
 }
}
// Dock-only simulation. Never send test values to the tracker or live scene.
function demo(){
 if(job?.dir&&!job.preview)return;
 const d=[0,1,-1][demoIndex++%3],seed=Math.random();
 const from={...latest,rank:'GOLD II',lp:45,w:2,l:2,s:0,net:4,seasonW:72,seasonL:48,status:'ok'};
 const diff=d>0?24:d<0?-19:0;
 const to={...from,s:d,lp:45+diff,net:4+diff};
 if(d>0){to.w++;to.seasonW++}else if(d<0){to.l++;to.seasonL++}
 start(chooseEffect(seed,d),d,from,to,false,!d,diff,true)
}
function paint(){
 const now=Date.now(),desired=lanePage(latest,now).season;
 if(job){
  const a=Math.max(0,(now-job.started)/1000);
  const to=job.preview?job.to:latest;
  scene=motionAt(job,a,to);
  if(a>=(job.dir?4.28:scene.core)){
   shown=job.preview?desired:job.endSeason;
   job=null;action('ready');age=6
  }
 }
 if(!job&&desired!==shown){
  if(Number.isInteger(latest.seasonW)&&Number.isInteger(latest.seasonL)){
   const period=(latest.todaySec||60)+(latest.seasonSec||30);
   const anchor=Math.max(latest.since||0,latest.cycleStart||0,latest.event?.at||0);
   const seed=[anchor,Math.floor((now-anchor)/(1000*period)),desired].join('/');
   start(chooseEffect(seed),0,latest,latest,shown,desired);
   scene=motionAt(job,0,latest)
  }else shown=desired
 }
 if(job){
  const s=scene,active=s.result&&s.won,gap=s.a-s.hit;
  state={...(s.won?s.to:s.from),frame:latest.frame};
  if(active&&s.key!=='up'&&s.key!=='down'&&Number.isFinite(s.from.lp)&&Number.isFinite(s.to.lp)){
   state.lp=s.from.lp+R((s.to.lp-s.from.lp)*ease((gap-.75)/.37))
  }
  mode=active?s.key:'ready';delta=active?s.dir:0;age=active?gap:7
 }else{
  state=latest;
  scene={key:'idle',from:state,to:state,startSeason:shown,endSeason:shown,draw:false,result:false,won:false,page:false}
 }
 drawFrame()
}
function frame(ms){
 const dt=last?min(.09,(ms-last)/1000):0;last=ms;elapsed+=dt;
 if(elapsed>=.032&&!document.hidden){
  age+=elapsed;t+=elapsed;
  front+=(clamp((state.w-state.l)*8,-46,46)-front)*min(1,elapsed*3);elapsed=0;
  if(!job&&age>next){
   const r=Math.random();
   action(r<.035?'join':r<.1?'stomp':r<.2?'rare':r<.36?'dance':r<.57?'bump':r<.79?'climb':'sleep')
  }
  paint()
 }
 requestAnimationFrame(frame)
}
paint();requestAnimationFrame(frame);return {setData,action,paint,demo}
}

