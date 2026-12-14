import {fixtures,goal,clamp,ease} from './rules.js';
const images={}, masks={};
const mint='#66ffd3',ink='#04161c',gold='#ffda65';
export const load=()=>Promise.all([document.fonts.load('800 64px Barlow'),...['ice.webp','pitch.webp','keeper.webp','goalie.webp','hero.webp','fbk.svg','lhf.svg','ham.png','aik.png'].map(async file=>{
 const im=new Image(),key=file.split('.')[0];
 im.src=new URL(file,import.meta.url);await im.decode();images[key]=im;
 if(key==='keeper'||key==='goalie'){
  const c=document.createElement('canvas');c.width=c.height=1254;
  const ctx=c.getContext('2d');ctx.drawImage(im,0,0);masks[key]=ctx.getImageData(0,0,1254,1254).data;
 }
})]);
const poses=[
 [[65,52,471,534,451],[636,105,591,480,393],[6,646,572,505,403],[577,804,677,327,269]],
 [[90,52,465,553,261],[628,87,626,518,242],[0,693,648,535,222],[619,942,635,237,105]]
];
function body(q,u,clock){
 const {s,side,high,fake,p}=q, g=goal(s);
 const jump=ease((u+.3)/1.30), slide=ease((u+.24)/1.24);
 const pose=!side?(s||u<.22?0:1):u<.03?0:u<.45?1:high?2:3;
 const [sx,sy,sw,sh,h]=poses[s][pose];
 const w=h*sw/sh,reach=(s?320:121)*(1.12-.18*p);
 const lunge=side*reach*slide+(fake||0)*(s?54:69)*(1-slide)*ease(u+1.35);
 const idle=Math.sin(clock*2.35)*(s?36:20)*(1-slide);
 const lift=s&&pose===2?Math.max(0,128*jump-174*Math.max(0,u-1)**2):0;
 return {image:s?'keeper':'goalie',sx,sy,sw,sh,w,h,cx:960+lunge+idle,
  foot:g.y+(s?7:24)-lift,flip:side<0?-1:1};
}
export function hitTest(q){
 const b=body(q,1,0),g=goal(q.s),x=960+q.x*g.w/2,y=g.y-q.y*g.h;
 for(let a=0;a<6.3;a+=.36){
  const px=.5+(x-b.cx+Math.cos(a)*g.r*.84)*b.flip/b.w,py=1+(y-b.foot+Math.sin(a)*g.r*.84)/b.h;
  if(px>=0&&px<1&&py>=0&&py<1&&masks[b.image][4*(1254*(b.sy+Math.floor(b.sh*py))+b.sx+Math.floor(b.sw*px))+3]>96)return true;
 }
 return false;
}
export function arena(canvas){
 canvas.width=3840;canvas.height=2160;
 const c=canvas.getContext('2d',{alpha:false});
 c.scale(2,2);
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 function type(word,x,y,size,color='#fff',align='left',max=1800){
  c.font='800 '+size+'px Barlow,sans-serif';c.textAlign=align;c.fillStyle=color;c.fillText(word,x,y,max);
 }
 function grad(x,y,X,Y,...colors){
  const a=c.createLinearGradient(x,y,X,Y);colors.forEach((v,i)=>a.addColorStop(i/(colors.length-1),v));return a;
 }
 function oval(x,y,w,h,color){c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill()}
 function shadow(x,y,w,h,alpha=.55){
  c.save();c.translate(x,y);c.scale(w,h);
  const a=c.createRadialGradient(0,0,0,0,0,1);a.addColorStop(0,'rgba(0,10,20,'+alpha+')');a.addColorStop(1,'#00121a00');
  oval(0,0,1,1,a);c.restore();
 }
 function line(x,y,X,Y,color,width){
  c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=width;c.strokeStyle=color;c.stroke();
 }
 function backdrop(s,t,flash){
  c.drawImage(s?images.pitch:images.ice,0,0,1920,1080);
  for(let i=0;i<45;i++){
   const k=Math.pow(Math.max(0,Math.sin(t*5+i*79)),42);
   if(k<.1)continue;
   const x=(i*947.8)%1880+20,y=234+(i*141)%238;
   c.globalAlpha=k;oval(x,y,4,4,'#fff');line(x-16,y,x+16,y,'#bdfaffb0',1);line(x,y-8,x,y+8,'#fff',1);
  }
  c.globalAlpha=1;
  for(let j=0;j<4;j++){
   const x=184+j*511;
   type(j%2?(s?'SOLNA   /   11 M':'KARLSTAD   /   FBK'):'DESTINATION    GAME NIGHT',x,546,28,s?'#ffdb41':'#044939','center',352);
  }
  if(flash>0)rect(0,0,1920,555,grad(0,0,0,555,'rgba(255,60,8,'+flash+')','#ff4b0000'));
 }
 function net(s,q,u){
  const g=goal(s),w=g.w,h=g.h,y=g.y,x=960-w/2,top=y-h;
  if(s){
   line(0,y,1920,y,'#ffffffcd',6);
   line(0,803,1920,803,'#ffffffa8',10);
   oval(960,919,51,9,'#ffffffc0');
  }else{
   oval(960,y,466,132,'#b7193488');oval(960,y,458,128,'#43bcf9a0');
   line(0,y,1920,y,'#b51c3580',5);
  }
  shadow(960,y,w*.8,47,.52);
  const bulge=q?.result==='MÅL'&&u>1?Math.sin((u-1)*3.9)*Math.exp(-(u-1)*1.8)*65:0;
  const cols=s?66:34, rows=22;
  const pt=(a,b)=>{
   const pull=bulge?bulge*Math.exp(-((a-.5-q.x*.5)**2*45+(b-1+q.y)**2*16)):0;
   return [960+(a-.5)*(w-(s?100:67))-pull*q.x,top+36+b*(h-68)+pull*(q.y-.5)];
  };
  c.beginPath();
  for(let j=0;j<=rows;j++){
   c.moveTo(x,top+j*h/rows);
   for(let i=0;i<=cols;i++)c.lineTo(...pt(i/cols,j/rows));
   c.lineTo(x+w,top+j*h/rows);
  }
  for(let i=0;i<=cols;i++){
   c.moveTo(x+i*w/cols,top);
   for(let j=0;j<=rows;j++)c.lineTo(...pt(i/cols,j/rows));
   c.lineTo(x+i*w/cols,y);
  }
  c.strokeStyle=s?'#f0fcff90':'#ffffffae';c.lineWidth=s?1.35:1.75;c.stroke();
  const pal=s?['#858e92','#fff','#f8fafc','#b3c2c9']:['#7c0614','#ff4039','#e10a16','#8b0710'];
  const r=s?9:10;
  c.lineCap='round';
  for(let a of [x,x+w])line(a,top,a,y,grad(a-r,0,a+r,0,...pal),r*2);
  line(x,top,x+w,top,grad(0,top-r,0,top+r,...pal),r*2);
  c.lineCap='butt';
 }
 function athlete(q,u,t){
  const b=body(q,u,t),{sx,sy,sw,sh,w,h,cx,foot,flip}=b;
  shadow(cx,goal(q.s).y+11,w*.73,32,.8);
  c.save();c.translate(cx,foot);c.scale(flip,1);
  c.drawImage(images[b.image],sx,sy,sw,sh,-w/2,-h,w,h);
  if(!q.s){
   c.scale(1,-.28);c.globalAlpha=.13;
   c.drawImage(images[b.image],sx,sy,sw,sh,-w/2,-h,w,h);
  }
  c.restore();
 }
 function ball(x,y,r,spin){
  c.save();c.translate(x,y);c.rotate(spin);c.scale(r,r);
  oval(0,0,1,1,'#f9fcff');c.clip();
  for(let i=0;i<6;i++){
   c.save();c.rotate(i*2*Math.PI/5);
   if(i!==5)c.translate(0,-.87);
   c.beginPath();
   for(let j=0;j<5;j++)c.lineTo(Math.sin(j*1.257)*.32,-Math.cos(j*1.257)*.32);
   c.closePath();c.fillStyle='#122139';c.fill();
   if(i!==5){line(0,.29,0,.60,'#4e6777',.024);line(-.27,-.11,-.66,.25,'#4d6779',.022);line(.12,.34,.38,.16,'#00b899',.067)}
   c.restore();
  }
  const a=c.createRadialGradient(-.36,-.56,.04,-.2,-.25,1.3);
  a.addColorStop(0,'#ffffff77');a.addColorStop(.58,'#184d730e');a.addColorStop(.92,'#001526b8');a.addColorStop(1,'#899fa9');
  oval(0,0,1,1,a);c.restore();
 }
 function stick(x,y,t){
  c.save();c.translate(x,y);c.rotate(-.05+t*.62);
  line(183,-14,1030,-435,'#07111b',29);line(183,-24,1030,-445,'#4f666b',5);
  line(323,-86,610,-229,'#048560',10);line(327,-93,610,-235,'#fff',4);
  c.beginPath();c.moveTo(-39,21);c.quadraticCurveTo(-59,-39,-17,-30);c.bezierCurveTo(91,-2,149,-11,200,-39);
  c.lineTo(211,-4);c.quadraticCurveTo(123,36,-39,21);c.fillStyle=grad(0,-24,0,20,'#707a80','#10151d','#242c36','#05070a');c.fill();
  for(let i=0;i<19;i++)line(-23+9*i,-26+11*Math.sin(i/8),-19+9*i,20,'#b2b6bf35',2);
  c.restore();
 }
 function shotObject(q,u,t,aim,replay){
  const {s}=q,g=goal(s),k=clamp(u),z=k/(.34+.66*k),after=clamp(u-1,0,2);
  const move=s?0:((aim?.x||0)*125+q.fake*135*Math.sin(clamp(-u)*Math.PI));
  const start=960+move,end=960+q.x*g.w/2;
  let x=start+(end-start)*z,y=(s?872:897)+(g.y-g.h*q.y-(s?872:897))*z-Math.sin(z*Math.PI)*(s?81:33);
  let r=(s?54:46)*(1-z)+g.r*z;
  const bounce=q.result==='MÅL'?-.055:q.result==='UTANFÖR'?-.29:-.48;
  if(u>1){
   x+=(end-960)*after*bounce;
   y+=after*(q.result==='MÅL'?115:64)*after-40*after;
   y=Math.min(g.y+(bounce<0?after*90:0)-r,y);
   r*=1-bounce*after;
  }
  if(u<=1.1&&!s)stick(start+64+Math.max(0,u)*300,925-260*k,clamp(u*3));
  shadow(x,Math.max(y+r*.4,(s?923:913)+(g.y-(s?923:913))*z),r*1.6,r*.35,.87);
  if(k>0&&u<1.6){
   c.save();c.lineCap='round';
   const trail=grad(start,889,end,g.y-g.h*q.y,'#faffff00',replay?'#65ffda99':'#fff3');
   c.beginPath();c.moveTo(start,889);
   for(let j=1;j<=30;j++){
    const a=z*j/30;c.lineTo(start+(end-start)*a,(s?872:897)*(1-a)+(g.y-g.h*q.y)*a-Math.sin(a*Math.PI)*(s?81:33));
   }
   c.strokeStyle=trail;c.lineWidth=replay?8:4;c.stroke();c.restore();
  }
  if(s)ball(x,y,r,k*8+after*3);
  else{
   oval(x,y+r*.48,r,r*.37,'#02050a');rect(x-r,y,r*2,r*.46,grad(x-r,0,x+r,0,'#000','#333944','#02040a','#06060b'));
   oval(x,y,r,r*.4,'#616979');oval(x,y+r*.04,r*.98,r*.38,'#13181f');oval(x,y,r*.75,r*.29,'#20272d');
  }
 }
 function title(t,closing=false){
  c.save();const z=1+t*.016;c.translate(1350,420);c.scale(z,z);c.drawImage(images.hero,-1350,-420,1920,1080);c.restore();
  rect(0,0,1200,1080,grad(0,0,1200,0,'#01131ce6','#01131c00'));
  rect(117,261,8,50,mint);type('DESTINATION   /   GAME NIGHT',150,300,42,mint);
  type('STRAFF',110,543,258);type('DUELLEN',110,754,258,mint);
  type(closing?'SKANNA  •  SIKTA  •  SKJUT':'KARLSTAD    /    ISHOCKEY  +  FOTBOLL',125,864,44);
 }
 function render(m,clock,elapsed,aim=null){
  const s=m.s,g=goal(s),f=fixtures[s],q=m.shot||{s,side:0,p:0,x:0,y:.5,fake:0};
  const replay=elapsed>=2.22, time=replay?(elapsed-2.22)*.39+.22:elapsed;
  const u=m.shot?(time-q.contact)/q.flight:-3;
  const hit=u>=1,good=q.result==='MÅL';
  const zoom=replay?1.23+ease((elapsed-2.22)/2)*.28:1+.16*ease((u+1.5)/3);
  const lean=(replay?.72:.22)*clamp(q.x,-1,1)*g.w*.5*ease(u+.1);
  c.save();c.translate(960,540);c.scale(zoom,zoom);c.translate(-960-lean,-540);
  backdrop(s,clock,hit&&good?.31+.24*Math.cos(21*time):0);net(s,q,u);athlete(q,u,clock);
  shotObject(q,u,clock,aim,replay);
  if(aim){
   const x=960+aim.x*g.w/2,y=g.y-g.h*aim.y;
   c.beginPath();c.arc(x,y,27,0,Math.PI*2);c.strokeStyle='#031712';c.lineWidth=10;c.stroke();
   c.strokeStyle=mint;c.lineWidth=5;c.stroke();oval(x,y,7,7,'white');
  }
  c.restore();
  rect(0,0,1920,272,grad(0,0,0,272,'#02121bde','#02121b00'));
  rect(0,918,1920,162,grad(0,918,0,1080,'#01151a00','#01151ae6'));
  rect(62,48,605,104,ink);rect(62,48,8,104,mint);
  rect(70,48,114,104,'#fff');c.drawImage(images[f.codes[0]],84,57,86,86);
  type(f.teams[0].toUpperCase(),208,114,52,'white','left',246);type('MOT',478,108,27,mint);
  rect(553,48,114,104,'#fff');c.drawImage(images[f.codes[1]],567,57,86,86);
  type(f.place+'    /    '+f.sport,74,199,34);
  const tag=replay?'REPRIS    × 0,39':m.leg>=m.series.length?'SÄRSPEL':'OMGÅNG    '+(m.leg+1)+' / '+m.series.length;
  rect(1510,48,349,67,replay?gold:mint);type(tag,1685,95,40,ink,'center');
  type(m.teams[m.shooter].name.toUpperCase(),1858,182,57,'white','right',590);
  if(aim && !m.shot){
   rect(731,209,458,22,'#06131a');
   rect(738,216,444,8,'#507b84');rect(1027,216,84,8,mint);rect(1111,216,71,8,'#ff694a');
   rect(732+444*aim.power,203,10,34,'white');
  }
  if(hit){
   const len=good?434:642;
   rect(960-len/2,743,len,128,good?mint:ink);
   type(q.result,960,836,99,good?ink:'#fff','center');rect(781,871,358,58,ink);
   type(q.speed+' KM/H   /   '+(q.fake?'FINT':s?'STRAFF':'HANDLEDSSKOTT'),960,912,32,mint,'center',334);
  }
  if(m.teams.length>1){
   const w=1770/m.teams.length;
   m.teams.forEach((team,i)=>{
    const x=75+i*w,active=i===m.shooter;
    team.shots.forEach((v,j)=>oval(x+18+j*22,944,7,7,v?mint:'#fc7b60'));
    rect(x,957,w-9,81,active?mint:ink);type(team.name.toUpperCase(),x+23,1013,46,active?ink:'white','left',w-128);
    type(String(team.goals+Number(active&&(hit||replay)&&good)),x+w-34,1016,55,active?ink:mint,'right');
   });
  }else{
   const t=m.teams[0];type('MÅL    '+(t.goals+Number((hit||replay)&&good))+' / '+(t.shots.length+Number(hit||replay)),77,1017,52);
   type('GAME NIGHT    /    KARLSTAD',1845,1012,34,mint,'right');
  }
  if(hit&&good&&!replay){
   // Paper streamers at the sides leave the goal line visible.
   const dt=time-q.contact-q.flight;
   for(let j=0;j<110;j++){
    const left=j%2===0;
    const x=(left?0:1920)+(left?1:-1)*dt*(88+j*41%350);
    const y=935-(650+j*43%803)*dt+765*dt*dt;
    c.save();c.translate(x,y);c.rotate(j+dt*(6+j%9));rect(0,0,9,23*Math.cos(dt*7+j),[mint,gold,'white'][j%3]);c.restore();
   }
  }
  if(elapsed>2&&elapsed<2.48){
   const x=(elapsed-2)*5900-500;c.save();c.transform(1,0,-.32,1,0,0);
   rect(x,0,352,1080,mint);rect(x+370,0,82,1080,'#fff');c.restore();
  }
 }
 return {render,title,type,rect,images};
}
