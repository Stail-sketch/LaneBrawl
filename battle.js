'use strict';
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
let sidePick=1;
const ink='#0a1425',gold='#ffc65f',cream='#fff2ad',white='#fffbed',blue=['#18429c','#228cff','#85f1ff'],red=['#a12047','#f43f57','#ffac95'],yellow=['#ac571c','#f9aa26','#fff49e'];
const {sin,cos,abs,min,max,floor,PI}=Math,clamp=(n,a=0,b=1)=>min(b,max(a,n)),ease=x=>clamp(x)**2*(3-2*clamp(x)),arc=x=>sin(PI*clamp(x)),env=(x,len=.5)=>ease(x/len);
let state={w:0,l:0,s:0,rank:null,lp:null,net:0},t=0,age=6,mode='ready',delta=0,change=0,front=0,last=0,elapsed=0;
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
 if(!mag&&role!=='flag'){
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
let plateKey='',shown=null,slideAt=-1;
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
 const a=delta?ease((age-.28)/1.04):1,net=state.net-Math.round(change*(1-a)),q=state.s;
 const name=state.rank||'SOLO / DUO';

 const [metal,light,,face,deep]=LaneFrames.palette(name);
 const idx=Number.isInteger(state.frame)&&LaneFrames.titles[state.frame]?state.frame:0;
 const key=name+'-'+idx;
 if(plateKey!==key){LaneFrames.draw(plate,name,idx);plateKey=key}
 g.save();g.translate(320,100+drop);g.rotate(angle);g.translate(-320,-100);
 g.drawImage(plate,0,0,640,288);
 const minimal=idx===9||idx===19;
 if(!minimal){g.save();g.translate(107,62);g.scale(.9,.9);gem(0,0,light);g.restore()}
 const left=minimal?62:148;
 lettering(name,(left+394)/2,60,56,'#fffdf4',394-left,900);
 pair(state.lp??'—','LP',480,60,63,46,light,146,6);
 g.fillStyle=shade(54,0,586,0,light+'00',light+'ae',light+'66',light+'ae',light+'00');
 g.fillRect(54,87,532,2);
 const page=lanePage(state).season;
 if(page!==shown){
  slideAt=shown===null||state.seasonW==null?-1:t;
  shown=page
 }
 const swipe=ease((t-slideAt)/.42);
 function rowData(season,offset,alpha){
  if(alpha<.001)return;
  g.save();g.globalAlpha=alpha;g.translate(0,offset);
  if(season){
   pair(state.seasonW,'勝',145,126,69,45,'#81e6ff',155,3);
   pair(state.seasonL,'敗',495,126,69,45,'#ff9c98',155,3);
   const total=state.seasonW+state.seasonL;
   const wr=total?(100*state.seasonW/total).toFixed(1)+'%':'—%';
   lettering(wr,320,126,64,'#ffe69e',166,900)
  }else{
   const pulse=4*arc(age/.84);
   pair(state.w,'勝',129,126-(delta>0?pulse:0),90,58,'#81e6ff',138);
   pair(state.l,'敗',511,126-(delta<0?pulse:0),90,58,'#ff9c98',138);
   const num=state.lp==null?'—':sign(net).replace('-','−');
   pair(num,'LP',320,128,82,48,'#ffe69e',195,6)
  }
  g.restore()
 }
 g.save();
 if(swipe<1){g.beginPath();g.rect(55,89,530,75);g.clip();rowData(!page,-68*swipe,1-swipe)}
 rowData(page,68*(1-swipe),swipe);g.restore();
 {
  const season=swipe>.5?page:!page;
  const showResult=delta&&age<3.25&&!season;
  const streak=abs(q)>=2&&!season?'  '+abs(q)+(q>0?'連勝':'連敗'):'';
  const result=showResult?((mode==='up'?'昇格':mode==='down'?'降格':delta>0?'勝利':'敗北')+'  '+sign(change)+' LP'):
   !state.rank?'接続待ち':state.status!=='ok'?'再接続中':season?'シーズン成績':'今日の成績'+streak;
  const width=showResult?120:streak?151:114;
  g.save();g.translate(320,181);
  path('M-'+width+' -17 H'+width+' l-12 17 12 17 H-'+width+' l12 -17Z',deep,'#080b12',5);
  path('M-'+width+' -17 H'+width+' l-12 17 12 17 H-'+width+' l12 -17Z',shade(0,-16,0,16,face,deep),metal,2.3);
  g.globalAlpha=.24+.76*Math.abs(swipe*2-1);
  lettering(result,0,0,29,light,width*2-32,800);g.restore()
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
 if(mode==='up'&&a<3){
  for(let k=0;k<5;k++){
   let u=(a-k*.33)/.76;if(u>0&&u<1)boom(110+k*105,199+sin(k*16)*9,u,k%2?blue:yellow,.94)
  }
 }
 if(delta<0&&a<2.3){
  for(let k=0;k<12;k++){let u=clamp((a-k*.076)/1.08);if(u<=0||u>=1)continue;
   let x=320+sin(k*11)*70+sin(k*6)*50*u,y=338+92*u*u-20*arc(u);
   oval(x,y,6,6,'#834621');oval(x,y,2+abs(cos(u*12))*3,5,gold);rect(x-1,y-3,2,4,cream)
  }
 }
}
function paint(){
 m=[1,0,0,1,0,-154];px.fill(0);g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,640,304);g.imageSmoothingEnabled=true;
 let dy=0,dx=0,rot=0;
 if(active('stomp')&&age>1.02&&age<1.54){const v=1-(age-1.02)/.52;dy=R(sin(age*54)*v*7);dx=R(cos(age*37)*v*5)}
 if(active('bump')){const b=age%2;rot=sidePick*.024*arc((b-.55)/.35)}
 if(mode==='down'){dy+=R(6*arc(age/1.36));rot+=.021*arc(age/1.44)}
 if(mode==='up')dy-=R(8*arc(age/.84));
 g.save();g.translate(dx,95+dy);banner(0,rot);g.restore();c.translate(dx,dy);army(0);visitors();
 if(delta>0&&age<2.3){
  const d=delta>0?1:-1;
  for(let j=0;j<29;j++){
   const f=clamp((age-j*.018)/1.66);
   if(f>0&&f<1){
    const x=320-d*(122+sin(j*21)*117)+sin(f*7+j)*22;
    rect(x,edge(x)-arc(f)*(26+abs(cos(j*37))*65),3,4,[gold,cream,d>0?blue[2]:red[2]][j%3])
   }
  }
 }
 layer.putImageData(image,0,0);g.imageSmoothingEnabled=false;g.drawImage(brush,0,0)
}
let next=15+Math.random()*18, eventId='', target=0;
function action(k,d=0,lp=0){
 mode=k;delta=d;change=lp;age=0;sidePick=Math.random()<.5?1:-1;
 next=24+Math.random()*40
}
function setData(v){
 if(!v||!Number.isFinite(v.net)||!Number.isInteger(v.w)||!Number.isInteger(v.l))return;
 const fresh=v.since!==state.since;
 state=v;target=clamp((state.w-state.l)*8,-46,46);
 if(fresh){front=target;eventId='';shown=null;action('ready');age=6}
 const e=v.event,id=e&&[v.since,e.seq,e.at].join('/');
 if(e&&id!==eventId){eventId=id;if(Date.now()-e.at<14000&&e.dir)action(e.mode,e.dir,e.diff)}
}
function frame(ms){
 const dt=last?min(.09,(ms-last)/1000):0;last=ms;elapsed+=dt;
 if(elapsed>=.032&&!document.hidden){
  age+=elapsed;t+=elapsed;front+=(target-front)*min(1,elapsed*3);elapsed=0;
  if(age>next){const u=Math.random();action(u<.035?'join':u<.1?'stomp':u<.2?'rare':u<.36?'dance':u<.57?'bump':u<.79?'climb':'sleep')}
  paint()
 }
 requestAnimationFrame(frame)
}
paint();requestAnimationFrame(frame);return {setData,action,paint}
}

