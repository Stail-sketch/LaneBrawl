'use strict';
// Cold-to-bright metal, enamel, face and shadow. The chosen ornament never changes tier.
const LaneFrames=(()=>{
const titles=['森の木札','騎士の盾','夜桜','魔晶石','サイバー','白翼','黒竜','荒波','星と月','シンプル',
 '朱の鳥居','8ビット','ねこ日和','蒸気機関','雪の結晶','業火','海賊旗','カジノ','竹と紅葉','競技ライン'];
const palettes={
 IRON:['#8a8285','#ddd5ce','#494349','#211f25','#121319'],
 BRONZE:['#b95b32','#ffb47a','#743b25','#341c19','#1d1213'],
 SILVER:['#859eb5','#e1f2ff','#415971','#1c2839','#101821'],
 GOLD:['#dc8c20','#ffdf79','#79521a','#362410','#1e1412'],
 PLATINUM:['#32aaa9','#91f8ed','#126067','#0c303c','#071827'],
 EMERALD:['#13b97f','#67ffc1','#086042','#052f29','#051b1d'],
 DIAMOND:['#548bff','#a4d9ff','#294da8','#162751','#0b1432'],
 MASTER:['#b24be2','#f6aeff','#6c2d93','#381451','#1e0d33'],
 GRANDMASTER:['#e53c52','#ffaca0','#982437','#490e24','#240d1c'],
 CHALLENGER:['#ecae36','#78edff','#126198','#112c55','#081630'],
 DEFAULT:['#998363','#ffe0a0','#304961','#132437','#0b1625']
};
const tierOf=rank=>(rank||'').split(' ')[0];
function palette(rank){return palettes[tierOf(rank)]||palettes.DEFAULT}
const ridge='M43 38 C108 36 185 11 320 11 C450 11 523 32 595 36 ';
const ends=[
 'L601 54 620 83 613 102 619 116 601 145 599 166 Q320 199 41 166 L39 150 22 127 27 110 19 91 38 55Z',
 'L621 61 612 100 618 144 588 170 395 174 320 194 245 174 52 170 22 144 28 100 19 61Z',
 'C627 48 632 69 615 98 Q638 143 594 168 Q320 194 46 168 Q2 143 25 98 C8 69 13 48 43 38Z',
 'L620 80 609 130 590 166 404 174 320 193 236 174 50 166 31 130 20 80Z',
 'L625 66 625 142 601 166 434 166 417 183 223 183 206 166 39 166 15 142 15 66Z',
 'Q633 65 613 114 L593 166 Q420 166 320 191 Q220 166 47 166 L27 114 Q7 65 43 38Z',
 'L615 54 611 117 620 146 589 169 465 173 426 187 392 177 320 193 248 177 214 187 175 173 51 169 20 146 29 117 25 54Z',
 'C627 49 629 87 613 108 Q647 174 564 169 Q320 190 76 169 Q-7 174 27 108 C11 87 13 49 43 38Z',
 'Q645 101 594 170 Q320 195 46 170 Q-5 101 43 38Z',
 'Q622 36 622 63 L622 146 Q622 176 592 176 L48 176 Q18 176 18 146 L18 66 Q18 38 43 38Z',
 'L605 170 Q320 189 35 170Z',
 'H606 V48 H618 V60 H630 V148 H618 V160 H606 V172 H470 V180 H170 V172 H34 V160 H22 V148 H10 V60 H22 V48 H34 V38Z',
 'Q629 52 619 122 Q618 165 582 169 Q320 199 58 169 Q22 165 21 122 Q11 52 43 38Z',
 'L610 56 V149 L586 171 H427 L412 184 H228 L213 171 H54 L30 149 V56Z',
 'L624 78 608 135 582 168 418 183 320 178 222 183 58 168 32 135 16 78Z',
 'Q620 54 604 94 L617 131 590 169 454 180 430 173 320 189 210 173 186 180 50 169 23 131 36 94 Q20 54 43 38Z',
 'Q615 83 603 126 L617 176 541 168 508 178 423 173 320 188 217 173 132 178 99 168 23 176 37 126 Q25 83 43 38Z',
 'Q628 42 628 85 V122 Q628 171 577 171 Q320 190 63 171 Q12 171 12 122 V85 Q12 42 43 38Z',
 'L606 167 Q320 193 34 167Z',
 'H625 L600 170 H40 L15 38Z'
];
function draw(canvas,rank,idx){
 const b=canvas.getContext('2d'),[metal,light,sky,face,deep]=palette(rank);
 const simple=idx===9||idx===19,wing=idx===5,night=idx===8,wood=idx===0,cyber=idx===4;
 const trim=tierOf(rank)==='CHALLENGER'?'#ffe59a':light;
 const dark='#090d18',shine='#fff8e0';
 b.save();b.setTransform(2,0,0,2,0,0);b.clearRect(0,0,640,288);
 b.lineJoin=idx===3||cyber?'bevel':'round';b.lineCap='round';
 function grad(y,y2,...stops){const a=b.createLinearGradient(0,y,0,y2);stops.forEach((v,i)=>a.addColorStop(i/(stops.length-1),v));return a}
 function shape(d,f,s,w=1){
  const a=typeof d==='string'?new Path2D(d):d;
  if(f){b.fillStyle=f;b.fill(a)}
  if(s){b.strokeStyle=s;b.lineWidth=w;b.stroke(a)}
 }
 function dot(x,y,r,f,s,w=1){const a=new Path2D();a.arc(x,y,r,0,Math.PI*2);shape(a,f,s,w)}
 const edge=grad(10,183,shine,trim,metal,deep,metal,trim);
 const outline=new Path2D(ridge+ends[idx]);
 b.save();b.translate(0,simple?2:5);shape(outline,deep,dark,simple?9:15);b.restore();
 shape(outline,deep,wood?'#613328':deep,simple?6:12);
 shape(outline,null,wood?grad(4,175,'#d38b4e','#55302a','#995137','#542b25','#b57741'):edge,simple?4:9);
 if(wood)shape(outline,null,'#502430',3);
 if(cyber)shape(outline,null,light,3);
 b.save();b.translate(320,96);b.scale(simple?.993:.976,simple?.974:.915);b.translate(-320,-96);
 shape(outline,grad(5,182,sky,face,deep,face),dark,simple?2:6);
 shape(outline,null,simple?metal:trim,simple?1:2);
 b.clip(outline);
 let seed=78;const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
 if(wood){
  for(let j=0;j<3;j++){
   const a=new Path2D();a.moveTo(0,200);
   for(let x=0;x<=640;x+=4)a.lineTo(x,117+j*18+Math.sin(x*.028+j)*14+Math.cos(x*.074)*4+rnd()*6);
   a.lineTo(640,200);shape(a,[sky+'55',face,deep][j])
  }
  for(const d of [-1,1])for(let i=0;i<22;i++){
   const x=320+d*(176+i*5),h=10+rnd()*(23+i*3);
   b.fillStyle=deep;b.fillRect(x-1,179-h,2,h);
   for(let j=0;j<4;j++){const y=179-h+j*h*.16,w=3+j*h*.044;shape('M'+x+' '+y+'l'+w+' '+h*.48+'h-'+2*w+'Z',deep)}
  }
 }else if(idx===11){
  for(let y=20;y<180;y+=5){b.fillStyle='#00000031';b.fillRect(0,y,640,2)}
 }else if(idx===10||idx===17){
  for(let y=10;y<195;y+=22)for(let x=0;x<660;x+=44)
   shape('M'+(x+y%44)+' '+y+'l22 -22 22 22 -22 22Z',null,light+'13',1.5)
 }else if(cyber||idx===3||idx===1||idx===19){
  for(let x=-160;x<660;x+=cyber?25:78){
   shape('M'+x+' 192 l115 -185 h33 l-115 185Z',light+'09',light+'11',1)
  }
 }else if(idx===7){
  for(let j=0;j<4;j++)for(let x=(j%2)*25;x<680;x+=50)for(let r=9;r<=25;r+=5){
   const a=new Path2D();a.arc(x,141+j*15,r,-Math.PI,0);shape(a,null,light+'23',1.6)
  }
 }
 if(!simple&&!cyber)for(let i=0;i<(night?164:68);i++){
  dot(20+rnd()*600,rnd()*176,rnd()*1.35+.2,i%4?light+'46':shine+'96')
 }
 b.restore();
 if(idx!==9)for(let d of [-1,1]){
  b.save();b.translate(320,0);b.scale(d,1);b.translate(-320,0);
  function leaf(x,y,angle,z,f){
   b.save();b.translate(x,y);b.rotate(angle);b.scale(z,z);
   shape('M0 0 Q4 -10 21 -6 Q14 6 0 0',f,'#11262b',1.7);
   shape('M1 0 Q9 -4 16 -5',null,'#bfde89',1);b.restore()
  }
  function star(x,y,a,col){
   b.save();b.translate(x,y);b.scale(a,a);
   shape('M0 -1 Q.1 -.08 .74 0 Q.1 .08 0 1 Q-.1 .08 -.74 0 Q-.1 -.08 0 -1',col);b.restore()
  }
  function crystal(x,y,a,z){
   b.save();b.translate(x,y);b.rotate(a);b.scale(z,z);
   shape('M0 -36 L12 -13 9 12 0 20 -11 7 -12 -14Z',metal,dark,4);
   shape('M0 -36 L2 -11 -12 -14Z',shine);
   shape('M0 -36 L12 -13 2 -11Z',light);
   shape('M2 -11 L12 -13 9 12 0 20Z',sky);
   shape('M-12 -14 L2 -11 -11 7Z',light);
   shape('M2 -11 L0 20 -11 7Z',metal);
   b.restore()
  }
  if(wood){
   shape('M615 76Q602 33 538 30M611 137 Q584 170 533 173',null,'#382720',5);
   leaf(594,40,-.45,1.4,'#358365');leaf(586,37,-1.12,1.19,'#6ab174');leaf(577,35,-2.1,1.28,'#34785e');leaf(556,30,-2.54,1.12,'#569a68');leaf(605,52,.72,1.48,'#25624e');leaf(606,61,1.35,1.15,'#45815a');
   for(let i=0;i<3;i++){let x=581+i*7,y=37-i%2*5;dot(x,y,4.4,'#9d402e');dot(x-1,y-1,2.8,'#ffba52')}
   leaf(589,162,1.3,1.22,'#428961');leaf(574,169,2.1,1.15,'#2d735f');leaf(558,170,2.83,1.24,'#5c9b65');leaf(537,176,2,.93,'#276653');leaf(599,151,.61,1.32,'#79a458')
  }else if(idx===1){
   shape('M527 27 L594 26 631 63 617 107 597 82 585 50 554 48Z',edge,dark,4);
   shape('M550 34 L592 34 620 63 613 86 596 47Z',face,trim,2);
   shape('M527 165 L595 151 613 111 626 146 591 177 550 177Z',edge,dark,4);
   shape('M549 168 L596 157 611 132 615 146 588 169Z',face);
   for(const [x,y] of [[587,40],[615,66],[588,164]])dot(x,y,5,shine,dark,2);
   shape('M353 178 L320 199 320 178Z',edge,dark,2)
  }else if(idx===2){
   shape('M523 27Q603 18 620 92M619 120Q614 169 536 173',null,'#421e37',7);
   function sakura(x,y,a,z){
    b.save();b.translate(x,y);b.rotate(a);b.scale(z,z);
    for(let i=0;i<5;i++){b.rotate(Math.PI*.4);shape('M0 0 Q-16 -12 -4 -20 L0 -16 4 -20Q16 -12 0 0',grad(-19,0,'#fff4ec','#ffadc6','#b3316b'),'#601c40',1.6)}
    dot(0,0,4,'#ffe889','#a42b49',1.6);b.restore()
   }
   sakura(560,29,.8,.61);sakura(590,37,.2,1.17);sakura(613,64,.46,.78);
   sakura(598,155,.25,.98);sakura(570,168,1,.62);sakura(620,124,.45,.5);
   shape('M529 178 Q535 166 549 175 Q545 183 529 178 M606 88 Q625 79 616 97Z','#ffb5ca')
  }else if(idx===3){
   shape('M615 70 L632 101 594 155 603 105Z',metal,dark,3);
   crystal(582,49,.32,1.07);crystal(603,70,.85,.93);crystal(566,39,-.45,.55);
   crystal(589,155,2.45,1);crystal(608,137,1.4,.69);crystal(562,163,-2.89,.73);star(597,42,11,shine)
  }else if(cyber){
   shape('M500 23H584L630 66V95H614V72L582 40H517ZM505 175H590L630 135V113H611V134L586 159H520Z',deep,dark,4);
   shape('M510 29 H580L623 71V85 M521 168 H588 L623 133 V123',null,light,4);
   for(let i=0;i<3;i++)shape('M'+(472+i*17)+' 179l12 -13h10l-12 13Z',light,dark,2);
   dot(623,103,6,light,dark,2)
  }else if(wing){
   for(let i=3;i>=0;i--){
    b.save();b.translate(556+i*14,46+i*27);b.rotate(i*.24);b.scale(1-i*.145,1-i*.145);
    shape('M-12 0 Q39 6 75 -38 Q72 13 15 18 L-13 9Z',grad(-20,15,shine,'#fffdfa','#b4c6e0','#607591'),dark,3);
    shape('M0 10Q46 2 64 -19Q37 10 0 14Z',metal);b.restore()
   }
   shape('M509 180Q564 170 617 139L597 170Z',shine,dark,3);crystal(563,48,1,.55)
  }else if(idx===6){
   shape('M543 39Q601 57 624 4Q636 49 609 69L632 60 614 104 596 78 563 58Z',grad(7,106,metal,'#281e32','#100d1c',metal),dark,4);
   shape('M573 43 Q609 47 625 16Q616 50 597 53Z',trim);
   shape('M568 53L598 58 608 77 592 64Z',light);
   shape('M572 172L603 133 613 95 633 111 620 121 632 147 611 142 616 170 591 164 574 186 542 176Z',deep,dark,4);
   shape('M589 164L608 127 618 137 607 136 606 157 593 156Z',metal);
   shape('M535 171 L577 159 563 184Z',metal,dark,2)
  }else if(idx===7){
   shape('M515 170Q571 160 591 115C613 61 652 104 626 122Q621 104 611 121Q599 187 515 170Z',grad(92,175,'#d8fcff','#49b9e5','#20459a',deep),dark,3);
   shape('M540 170Q578 160 598 116 Q614 82 631 104 Q625 88 615 97 Q626 76 636 105 L629 127Q615 106 611 128Q608 115 599 132Q610 107 617 106Q602 107 596 130Q583 164 540 170Z','#ddfbff');
   shape('M534 28 Q572 35 590 20 Q626 3 630 51 Q605 32 589 46 Q565 49 534 28Z','#388ecc',deep,3);
   shape('M545 31Q577 33 591 18Q622 5 632 54Q624 38 609 39Q608 26 588 37Q603 19 615 30Q596 8 578 34Z','#e6ffff');
   dot(625,77,5,'#b1e9ff');dot(617,57,3,shine);dot(582,121,3,'#b1e9ff')
  }else if(night){
   shape('M605 9 C556 17 566 85 621 70 C637 65 640 50 636 41 C615 69 570 34 605 9Z',grad(9,73,shine,'#ffd76c','#db903d'),deep,3);
   star(609,36,15,shine);star(554,30,10,trim);star(595,151,28,trim);star(595,151,15,shine);star(622,130,10,shine);star(559,173,12,shine);
   shape('M525 185 Q577 190 623 152',null,trim,2)
  }else if(idx===10){
   const red=grad(14,173,'#ff9852','#ed411c','#a71c1b','#fa4d22');
   shape('M592 31H613L618 178H588Z',red,dark,4);
   shape('M596 45L593 159',null,'#ff9969',3);
   shape('M587 157H619L622 183H584Z',deep,dark,4);
   shape('M587 158H619M586 177H620',null,'#ffd875',4);
   shape('M515 24Q581 35 635 10L632 31Q585 51 540 39Z',red,dark,3);
   shape('M509 19Q588 31 637 4L635 15Q592 40 513 25Z','#282234',dark,2);
   shape('M561 59H631V69H561Z',red,dark,3);
   shape('M561 44Q568 60 591 47',null,'#f1c576',4);
   shape('M570 50 L564 66 571 64 566 79 577 75 582 58 576 60 580 51Z',shine,dark,1.6)
  }else if(idx===11){
   const pix=(x,y,rows,pal,size)=>{
    rows.forEach((row,j)=>Array.from(row).forEach((k,i)=>{
     if(pal[k]){b.fillStyle=pal[k];b.fillRect(x+i*size,y+j*size,size,size)}
    }))
   };
   pix(565,13,['.###.###.','#hhf#fff#','#hfffffr#','#fffffrr#','.ffffrr#.','..ffrr#..','...fr#...','....#....'],{'#':dark,h:'#fff9da',f:'#ff4867',r:'#b1144c'},7);
   pix(590,126,['..##..','..#h#.','###hy#','#hyyo#','.##y#.','..##..'],{'#':dark,h:shine,y:'#ffd568',o:'#ff9031'},7);
   for(let j=0;j<3;j++)shape('M'+(499+j*22)+' 165h16v12h-16Z',j===2?metal:light,dark,3);
   shape('M620 82H607V114H620Z',light,dark,3)
  }else if(idx===12){
   const coat=grad(10,83,'#ffdfaa','#ffc26c','#db7936');
   shape('M540 36Q566 9 604 3Q619 29 609 83L593 62 577 57Z',coat,dark,4);
   shape('M559 34Q579 19 598 15Q604 34 600 57Z','#ff93a4','#9f4d41',3);
   shape('M574 62L581 44 591 66 600 57 600 79Z','#fff5d9');
   for(let i=-1;i<=1;i++)shape('M591 '+(105+i*7)+'L636 '+(102+i*18),null,'#ffeccf',4);
   b.save();b.translate(599,157);b.rotate(.3);b.scale(.94,.94);
   shape('M-24 -3Q-35 -28 -17 -25Q-9 -42 4 -30Q19 -37 24 -20Q39 -10 26 4Q25 22 2 22Q-26 22 -24 -3Z','#fff1d5',dark,3.5);
   for(const [x,y] of [[-17,-11],[0,-19],[16,-11]])dot(x,y,6,'#ff91a4');
   shape('M-13 6Q0 -16 13 6Q15 14 0 13Q-16 16 -13 6Z','#ff8e9a');b.restore()
  }else if(idx===13){
   const copper=grad(18,179,'#fff3ae','#a55226','#74391e','#f5be77','#793f23');
   const gear=(x,y,r,n,rotation)=>{
    b.save();b.translate(x,y);b.rotate(rotation);b.scale(r,r);
    const a=new Path2D();
    for(let i=0;i<4*n;i++){
     const q=i*Math.PI/(2*n),v=i%4<2?1:.78;
     a.lineTo(v*Math.sin(q),v*Math.cos(q))
    }
    a.closePath();shape(a,grad(-1,1,'#ffebac','#bd7133','#834224','#fade86'),dark,.1);
    dot(0,0,.59,deep,'#f4c16b',.06);
    for(let i=0;i<5;i++){b.rotate(Math.PI*.4);shape('M0 0V-.56',null,'#b77038',.13)}
    dot(0,0,.25,trim,dark,.07);dot(0,0,.1,deep);b.restore()
   };
   shape('M511 26L595 39Q623 41 623 69V140Q623 163 602 163H519',null,dark,17);
   shape('M511 26L595 39Q623 41 623 69V140Q623 163 602 163H519',null,copper,11);
   shape('M617 75V125',null,'#fff0a9',2);
   gear(590,46,31,10,.3);gear(616,87,18,8,0);gear(608,149,27,11,-.1);gear(573,174,15,8,.2)
  }else if(idx===14){
   const ice=grad(23,84,'#ffffff','#b6f1ff','#5caae9');
   shape('M516 29Q549 10 576 26Q622 12 627 53L617 47 611 93 600 54 592 69 586 45 568 60 564 39 547 43Z',ice,'#163451',3);
   shape('M515 167Q542 158 558 166Q595 139 621 161L608 165 600 197 593 171 575 179 566 172 553 189 546 173Z',ice,'#1d436b',3);
   for(let [x,y,r] of [[607,119,29],[555,30,16]]){
    b.save();b.translate(x,y);b.scale(r/30,r/30);
    for(const [col,w] of [['#3765a8',8],['#dbfcff',4]]){
     for(let i=0;i<6;i++){b.rotate(Math.PI/3);shape('M0 0V-29M-7 -22L0 -15 7 -22',null,col,w)}
    }
    dot(0,0,6,'#90dfff',shine,2);b.restore()
   }
  }else if(idx===15){
   shape('M513 27 Q541 32 575 6 L570 24 Q616 12 618 0 Q631 36 605 58 L627 48 Q627 76 594 94 Q608 45 576 48 L564 36Z',grad(3,91,'#ffce3c','#ff6825','#bb1433'),dark,3);
   shape('M550 32Q603 23 612 12Q610 40 588 42L597 31 563 37Z','#fff488');
   shape('M485 174Q581 159 592 114L597 133 Q616 118 620 69Q651 111 616 141L636 133Q619 189 540 178L554 171Z',grad(73,180,'#ffbf29','#ff6019','#bc092b'),dark,4);
   shape('M550 170 Q611 145 622 101Q625 140 604 157L618 151Q592 174 550 170Z','#ffe446');
   shape('M568 167Q603 150 611 137Q599 162 568 167Z',shine);
   star(632,43,8,'#ffb82b');star(584,97,7,'#fff376')
  }else if(idx===16){
   shape('M493 22L605 21 633 60 614 97 596 64 557 42Z','#191725',dark,4);
   shape('M575 74L620 27M573 27L622 74',null,dark,13);
   shape('M575 74L620 27M573 27L622 74',null,'#ffecbb',7);
   for(let [x,y] of [[575,74],[620,27],[573,27],[622,74]]){
    dot(x-3,y,5,'#fff2cf');dot(x+3,y,5,'#fff2cf')
   }
   shape('M579 60C558 25 632 17 617 57L610 60V72H585V62Z','#fff1cc',dark,3);
   dot(587,51,6,dark);dot(607,51,6,dark);
   shape('M594 62L598 55 601 62Z',dark);shape('M592 71V66M601 71V66',null,dark,3);
   shape('M572 44 Q580 6 622 34L636 30 624 42 634 58 617 47Q598 36 572 44Z','#ee3e47',dark,3);
   shape('M606 97Q621 118 610 140L636 169 607 162 605 186 562 169Z','#c02639',dark,4);
   shape('M477 173Q593 193 609 109',null,'#885132',8);
   b.setLineDash([4,6]);shape('M477 173Q593 193 609 109',null,'#ffdc90',7);b.setLineDash([])
  }else if(idx===17){
   for(let j=0;j<2;j++){
    b.save();b.translate(595+j*4,49+j*5);b.rotate(j ? .37 : -.32);
    shape('M-23 -31H23V31H-23Z','#fff8e4',dark,3);
    shape(d>0?'M0 18C-42 -9 -9 -26 0 -9C9 -26 42 -9 0 18Z':'M0 -20C-38 8 -10 21 -3 10L-8 19H8L3 10C10 21 38 8 0 -20Z',d>0?'#e02f55':dark);
    dot(-16,-23,3,d>0?'#e02f55':dark);dot(16,23,3,d>0?'#e02f55':dark);b.restore()
   }
   for(const [x,y,z,h] of [[575,174,15,'#181c2a'],[608,147,26,'#d5244c']]){
    dot(x,y,z,h,dark,3);b.setLineDash([z*.34,z*.32]);dot(x,y,z*.84,null,shine,z*.23);b.setLineDash([]);
    dot(x,y,z*.56,h,shine,1.5);star(x,y,z*.42,trim)
   }
  }else if(idx===18){
   shape('M602 18L617 15 602 180 585 183Z','#6b973f',dark,4);
   shape('M606 22L590 178',null,'#bed969',3);
   for(let i=0;i<4;i++)shape('M'+(597-i*4)+' '+(31+i*42)+'l21 3',null,'#d5cd82',5);
   leaf(601,72,-.83,2,'#518442');leaf(601,81,-1.89,1.5,'#77ab46');leaf(587,170,2.9,2.5,'#547f29');
   for(const [x,y,z,a] of [[583,38,1,-.6],[612,143,.98,.7],[579,168,.56,.4]]){
    b.save();b.translate(x,y);b.rotate(a);b.scale(z,z);
    shape('M0 16L-21 21 -17 11 -35 1 -15 0 -24 -21 -6 -11 0 -35 6 -11 26 -22 16 0 34 0 17 12 24 20Z',grad(-33,20,'#ffdf47','#ff751e','#b71c16'),'#531923',2.6);
    shape('M0 28V-22M-17 -11L0 13 17 -11',null,'#ffe086',2);b.restore()
   }
  }else if(idx===19){
   const accent=d===1?'#ff6875':'#54dfff';
   shape('M473 23L627 34 601 172H478L493 158H584L604 47 486 38Z',dark,dark,3);
   shape('M481 26L621 37 616 63 598 63 602 45 490 36Z M586 139H602L597 168H489L499 160H582Z',accent);
   for(let i=0;i<3;i++)shape('M'+(610-i*4)+' '+(77+i*20)+'h16l-8 13h-16Z',i===0?shine:accent);
   shape('M320 174H461',null,metal,3)
  }
  b.restore()
 }
 b.restore()
}
// Shared by the dock, renderer and local settings server. Each entry holds
// two RGB colors followed by five switches. The last five slots are favorites.
const colors=(()=>{
const pairs=[
 ['クラシック','#228cff','#f43f57'],['ロイヤル','#9558ff','#ffb629'],
 ['キャンディ','#39e6b1','#ff74b1'],['モノクロ','#edf4ff','#282938'],
 ['サイバー','#00dcff','#fc18d3'],['抹茶','#90c556','#ac683c'],
 ['桜','#ff9fb9','#ac91fc'],['深海','#2149a7','#66e6ff'],
 ['ハロウィン','#ff7118','#8c43ec'],['天使と悪魔','#fff9de','#c31439']
];

const flags=['grad','rainbow','aura','magic','result'];
const defaults={a:pairs[0][1],b:pairs[0][2],grad:false,rainbow:false,aura:false,magic:true,result:true};
const pack=p=>p?p.a.slice(1)+p.b.slice(1)+flags.map(k=>+p[k]).join(''):'-';
const encode=list=>list.map(pack).join(',');
const initial=encode([defaults,null,null,null,null,null]);
const valid=s=>typeof s==='string'&&/^[0-9a-f]{12}[01]{5}(?:,(?:[0-9a-f]{12}[01]{5}|-)){5}$/.test(s);
function decode(s){
 return (valid(s)?s:initial).split(',').map(x=>{
  if(x==='-')return null;
  const p={a:'#'+x.slice(0,6),b:'#'+x.slice(6,12)};
  flags.forEach((k,i)=>p[k]=x[12+i]==='1');
  return p
 })
}
return {pairs,flags,defaults,encode,initial,valid,decode}
})();
return {titles,palette,draw,colors};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=LaneFrames;
