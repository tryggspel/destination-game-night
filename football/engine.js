export const FIELD = {x:52.5,z:34,goal:3.66,bar:2.44};
export const FIXED_STEP = 1/60;
const PACE = 6.4;
const clamp = (n,l,h) => Math.min(h,Math.max(l,n));
const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const vec = (x,z) => {const n=Math.hypot(x,z)||1;return {x:x/n,z:z/n};};
const shape = [[-49,0],[-32,-22],[-35,-7],[-35,7],[-32,22],[-11,-10],[-11,10],
  [9,-24],[7,0],[9,24],[24,0]];
export const ACTIONS=['pass','through','shoot','pressure','switch','sprint'];
const neutral=()=>({x:0,z:0,sprint:false,pressure:false});

function roster() {
  return [0,1].flatMap(side=>shape.map(([x,z],i)=>({
    id:side*11+i,side,i,x:(side?-1:1)*x,z:(side?-1:1)*z,dx:0,dz:0,turn:side?Math.PI:0,
    kick:0,dive:0,diveSide:0,save:0,stamina:1,number:[1,2,4,5,3,6,8,7,10,11,9][i],
  })));
}
function closest(list,point,skip=-1) {
  return list.reduce((best,p)=>p.id!==skip&&(!best||dist(p,point)<dist(best,point))?p:best,null);
}
function makeRandom(seed) {
  let n=seed>>>0;
  return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
}
function targetShape(p,m,holder) {
  const fig=shape[p.i], direction=p.side?-1:1;
  const tactic=p.side? 'wide':m.tactic;
  const hasBall=holder===p.side;
  let x=fig[0],z=fig[1];
  if (!p.i) return {x:direction*(-50+Math.min(3,Math.max(0,(m.ball.x*direction+50)*.16))),z:clamp(m.ball.z*.16,-2.5,2.5)};
  if(hasBall){
    if(tactic==='wide') {z*=1.13;if(p.i===7||p.i===9)x+=5;}
    if(tactic==='press') {x+=7;z*=.89;}
    if(tactic==='compact') {x-=3;z*=.96;}
  } else {
    if(tactic==='press') {x+=10;if(p.i>=7)x+=4;z*=.88;}
    else {
      x-=tactic==='compact'?10:5;z*=.79;
      if(p.i===7||p.i===9)x-=17;
      if(p.i===8)x+=9;
    }
  }
  const shift=clamp(m.ball.x*.47,-21,23);
  return {x:clamp(direction*x+shift,-49,49),z:clamp(direction*z+m.ball.z*.17,-32,32)};
}

export function createMatch(fixture,{tv=false,full=false,seed=21489,duration}={}) {
  const random=makeRandom(seed);
  const players=roster();
  const teams=fixture.controlled?[1,0]:[0,1];
  const score=tv||full?[0,0]:teams.map(i=>fixture.start[i]);
  const m={fixture,teams,players,score,phase:'ready',event:'',notice:0,elapsed:0,clock:0,tactic:'wide',
    duration:duration??(tv?29:full?164:fixture.duration),tv,full,half:1,control:8,input:neutral(),lastTouch:0,
    ball:{x:0,y:.24,z:0,vx:0,vy:0,vz:0,owner:null,flight:null,immune:0},
    stats:[{},{}].map(()=>({shots:0,on:0,passes:0,complete:0,possession:0,chances:0})),
    replay:[],replayTime:0,restart:0,restartSide:0,queued:[],random,tackle:0,switchAt:0,serial:0,
  };
  if(full)placeKickoff(m,0);else placeAttack(m);
  return m;
}
function placeAttack(m) {
  for(const p of m.players){
    const direction=p.side?-1:1;
    p.x=clamp(shape[p.i][0]*direction+12,-50,50);
    p.z=shape[p.i][1]*direction;
    p.dx=p.dz=p.kick=p.dive=0;
    p.turn=p.side?Math.PI:0;
  }
  m.players[8].x=16;m.players[8].z=4;
  m.players[10].x=29;m.players[10].z=-2;
  m.players[7].x=22;m.players[7].z=-23;
  m.players[9].x=21;m.players[9].z=23;
  m.players[12].x=28;m.players[12].z=23;
  m.players[13].x=35;m.players[13].z=9;
  m.players[14].x=35;m.players[14].z=-8;
  m.players[15].x=30;m.players[15].z=-24;
  m.players[16].x=20;m.players[16].z=-5;
  m.players[17].x=24;m.players[17].z=13;
  m.control=8;
  settleBall(m,8,0);
}
function settleBall(m,id,grace=.16) {
  const p=m.players[id],b=m.ball;
  if(b.flight?.pass && b.flight.side===p.side && b.flight.from!==id) m.stats[p.side].complete++;
  b.owner=id;b.flight=null;b.immune=grace;m.lastTouch=p.side;
  b.x=p.x+Math.cos(p.turn)*.52;b.z=p.z+Math.sin(p.turn)*.52;b.y=.24;
  b.vx=b.vy=b.vz=0;
  if(!p.side && p.i) m.control=id;
}
function placeKickoff(m,side) {
  for(const p of m.players){
    const direction=p.side?-1:1;
    p.x=Math.min(-2,shape[p.i][0]-16)*direction;
    p.z=shape[p.i][1]*direction;
    p.dx=p.dz=p.kick=p.dive=0;p.turn=p.side?Math.PI:0;
  }
  const id=side*11+8, p=m.players[id];
  p.x=side?.53:-.53;p.z=0;p.heldAt=m.clock;
  m.control=8;settleBall(m,id,.95);
}
export function begin(m) {
  if(m.phase!=='ready') return;
  m.phase='play';signal(m,'Avspark',.72);
}
export function enqueue(m, action, power=.58) {
  if(m.phase==='play'&&ACTIONS.includes(action)&&m.queued.length<4) m.queued.push({action,power:clamp(Number(power)||.58,.12,1)});
}
export function setTactic(m,id) {
  if(['wide','press','compact'].includes(id)) m.tactic=id;
}
function signal(m,text,seconds=1.6) {
  m.event=text;m.notice=seconds;m.serial++;
}
function move(p,x,z,speed,dt,turn=true) {
  const deltaX=x-p.x,deltaZ=z-p.z;
  const distance=Math.hypot(deltaX,deltaZ);
  const desired=vec(deltaX,deltaZ);
  const amount=Math.min(speed,distance*6);
  const ease=1-Math.exp(-dt*12);
  p.dx+=(desired.x*amount-p.dx)*ease;p.dz+=(desired.z*amount-p.dz)*ease;
  p.x=clamp(p.x+p.dx*dt,-53,53);p.z=clamp(p.z+p.dz*dt,-34.5,34.5);
  if(turn&&amount>.13){
    const angular=Math.atan2(desired.z,desired.x)-p.turn;
    p.turn+=Math.atan2(Math.sin(angular),Math.cos(angular))*ease;
  }
}
function kick(m,p,point,speed,lift,flight) {
  const b=m.ball;
  const direction=vec(point.x-b.x,point.z-b.z);
  b.owner=null;b.vx=direction.x*speed;b.vz=direction.z*speed;b.vy=lift;
  b.immune=.11;b.flight={...flight,side:p.side,from:p.id};
  p.kick=.30;p.turn=Math.atan2(direction.z,direction.x);m.lastTouch=p.side;
}
function passChoice(m,p,aim,through) {
  const direction=p.side?-1:1;
  const facing=aim&&Math.hypot(aim.x,aim.z)>.22 ? vec(aim.x,aim.z) : vec(Math.cos(p.turn)+direction*.5,Math.sin(p.turn));
  let best=null, top=-Infinity;
  for(const mate of m.players) {
    if(mate.side!==p.side||mate.id===p.id||!mate.i)continue;
    const length=dist(p,mate);
    const v=vec(mate.x-p.x,mate.z-p.z);
    const aline=facing.x*v.x+facing.z*v.z;
    const marker=closest(m.players.filter(other=>other.side!==p.side),mate);
    const forward=(mate.x-p.x)*direction;
    const score=aline*4.2 + clamp(forward,-25,22)*.055 + Math.min(7,dist(mate,marker))*.16 - Math.abs(length-(through?19:13))*.038;
    if(score>top){top=score;best=mate;}
  }
  return best;
}
function playPass(m,p,aim,through=false) {
  const mate=passChoice(m,p,aim,through);
  if(!mate)return;
  const direction=p.side?-1:1;
  const line=m.players.filter(other=>other.side!==p.side).map(other=>other.x*direction).sort((a,b)=>b-a)[1];
  if(mate.x*direction>0&&mate.x*direction>Math.max(m.ball.x*direction,line)+.35){
    restart(m,1-p.side,mate.x,clamp(mate.z,-32,32),'Offside');
    return;
  }
  const point={x:clamp(mate.x+(through?6*direction:mate.dx*.36),-51,51),z:clamp(mate.z+mate.dz*.35,-33,33)};
  const length=dist(m.ball,point);
  m.stats[p.side].passes++;
  kick(m,p,point,clamp((through?15:11)+length*.29,11,24),through?3.9:.42,{pass:true,receiver:mate.id});
  if(!p.side)m.control=mate.id;
  signal(m,through?'Djupledsboll':'',.46);
}
function shoot(m,p,aim,power) {
  const direction=p.side?-1:1,goal=direction*FIELD.x;
  const gap=Math.max(2,Math.abs(goal-p.x));
  const sweep=Math.abs(p.z);
  const opponents=m.players.filter(other=>other.side!==p.side&&other.i);
  const pressure=clamp((4-dist(p,closest(opponents,p)))/4,0,1);
  const quality=clamp(.65*Math.exp(-gap/26)*(1-sweep/65)*(1-pressure*.44),.015,.64);
  const human=!p.side;
  const reference=human&&Math.abs(aim?.z||0)>.19?aim.z*2.85:(p.z>0?-2.25:2.25);
  const targetZ=reference+(m.random()-.5)*(gap*.065+pressure*2.1+Math.max(0,power-.85)*10);
  const speed=19+power*15;
  const time=gap/speed;
  const targetY=.48+power*1.38+Math.max(0,power-.88)*10;
  const lift=clamp((targetY-m.ball.y+4.9*time*time)/Math.max(.15,time),.75,13.2);
  m.stats[p.side].shots++;m.stats[p.side].chances+=quality;
  kick(m,p,{x:goal+direction*.10,z:targetZ},speed,lift,{shot:true,quality,on:false});
  signal(m,'Avslut',.69);
}
function processActions(m,dt) {
  const human=m.players[m.control];
  const held=m.input;
  const carrier=m.players[m.ball.owner];
  if(held.pressure&&carrier?.side&&dist(human,carrier)<1.50&&m.tackle<=0&&m.ball.immune<=0){
    settleBall(m,human.id,.32);m.tackle=.45;signal(m,'Bollvinst',.8);
  }
  for(const action of m.queued.splice(0)){
    if(action.action==='switch'){
      const nearest=closest(m.players.slice(1,11),m.ball,m.control);
      if(nearest)m.control=nearest.id;
      m.switchAt=.65;
      continue;
    }
    const p=m.players[m.control];
    if(m.ball.owner!==p.id){
      if(action.action==='shoot'&&m.ball.owner===null&&m.ball.immune<=0&&dist(p,m.ball)<1.17&&m.ball.y>1.03&&m.ball.y<2.21){
        shoot(m,p,held,action.power*.70);
        signal(m,'Volley');
      }
      continue;
    }
    if(action.action==='pass')playPass(m,p,held);
    if(action.action==='through')playPass(m,p,held,true);
    if(action.action==='shoot')shoot(m,p,held,action.power);
  }
  m.tackle=Math.max(0,m.tackle-dt);m.switchAt=Math.max(0,m.switchAt-dt);
}
function chasing(m,side,carrier) {
  const available=m.players.filter(p=>p.side===side&&p.i&&p.id!==carrier?.id);
  if(m.ball.owner===null&&m.ball.flight?.receiver){
    const receiver=m.players[m.ball.flight.receiver];
    if(receiver?.side===side)return receiver;
  }
  return closest(available,m.ball);
}
function logicPlayers(m,dt) {
  const carrier=m.players[m.ball.owner];
  const holder=carrier?.side;
  const pursuers=[chasing(m,0,carrier),chasing(m,1,carrier)];
  if(holder===1&&m.switchAt<=0&&!m.input.x&&!m.input.z) m.control=pursuers[0].id;
  for(const p of m.players){
    p.kick=Math.max(0,p.kick-dt);p.dive=Math.max(0,p.dive-dt);p.save=Math.max(0,p.save-dt);
    const shape=targetShape(p,m,holder);
    if(p.id===m.control&&p.side===0){
      const input=m.input, directed=Math.hypot(input.x,input.z)>.1;
      const speed=(input.sprint?9.3:PACE)*(.75+p.stamina*.25)*(p===carrier ? .98 : 1);
      const chase=!directed&&((input.pressure&&holder!==0)||m.ball.flight?.receiver===p.id);
      const f=vec(input.x,input.z);
      const x=chase ? m.ball.x+m.ball.vx*.12 : p.x+f.x*Math.min(1,Math.hypot(input.x,input.z))*2.2;
      const z=chase ? m.ball.z+m.ball.vz*.12 : p.z+f.z*Math.min(1,Math.hypot(input.x,input.z))*2.2;
      move(p,x,z,speed,dt);
      p.stamina=clamp(p.stamina+dt*(directed&&input.sprint?-.16:.10),.3,1);
      continue;
    }
    if(carrier===p&&!p.i){
      move(p,shape.x,shape.z,3,dt);
      if(m.ball.immune<.03&&m.clock-p.heldAt>.62)playPass(m,p,{x:p.side?-1:1,z:m.ball.z>0?-1:1},true);
      continue;
    }
    if(carrier===p){
      const goalX=p.side?-FIELD.x:FIELD.x;
      const range=Math.abs(goalX-p.x);
      const defender=closest(m.players.filter(other=>other.side!==p.side&&other.i),p);
      if(m.clock>m.aiAt&&m.ball.immune<.04){
        if(range<19&&Math.abs(p.z)<12){shoot(m,p,null,.62);m.aiAt=m.clock+.85;continue;}
        if(dist(p,defender)<4||m.clock-(p.heldAt||0)>2.8){
          playPass(m,p,{x:p.side?-1:1,z:(p.z>12?-1:.05)},range>36);
          m.aiAt=m.clock+.62;continue;
        }
      }
      move(p,goalX,p.z*.6,5.75,dt);continue;
    }
    if(p.i&&pursuers[p.side]===p&&holder!==p.side){
      const ownSide=p.side?-1:1;
      const predicts=m.ball.owner===null;
      const weight=predicts?.15:0;
      move(p,m.ball.x+m.ball.vx*weight,m.ball.z+m.ball.vz*weight,(p.side?7.0:5.7)+(p.side?0:m.tactic==='press'?.8:0),dt);
      if(p.side&&holder===0&&dist(p,carrier)<.92&&m.ball.immune<=0&&m.clock>m.aiAt){
        settleBall(m,p.id,.41);p.heldAt=m.clock;m.aiAt=m.clock+.40;signal(m,'Motståndet bryter',.83);
      }
    } else {
      if(!p.i&&m.ball.flight?.shot&&m.ball.flight.side!==p.side){
        const shotZ=m.ball.z+m.ball.vz*Math.min(.7,Math.abs((shape.x-m.ball.x)/(m.ball.vx||.01)));
        shape.z=clamp(shotZ,-3.3,3.3);
      }
      move(p,shape.x,shape.z,p.i?5.0:3.65,dt);
    }
  }
}
function snapshot(m) {
  return {
    actors:m.players.map(p=>[p.x,p.z,p.turn,p.dx,p.dz,p.kick,p.dive,p.diveSide]),
    ball:[m.ball.x,m.ball.y,m.ball.z],control:m.control,elapsed:m.elapsed,
  };
}
export function visual(m) {
  if(m.phase==='replay'&&m.replay.length){
    const moment=m.replay[Math.min(m.replay.length-1,Math.floor(m.replayTime*22))];
    return { ...moment, replay:true };
  }
  return snapshot(m);
}
function startReplay(m,side) {
  m.score[side]++;
  m.phase='replay';m.replayTime=0;m.restartSide=1-side;
  m.replay.push(snapshot(m));
  signal(m,side?'Mål för motståndet':'Mål!',4);
}
function restart(m,side,x,z,label) {
  m.restartSide=side;m.phase='restart';m.restart=1.28;
  m.ball.x=x;m.ball.z=z;m.ball.owner=null;m.ball.flight=null;m.ball.y=.24;
  m.ball.vx=m.ball.vy=m.ball.vz=0;
  signal(m,label,1.5);
}
function resumed(m) {
  const team=m.players.filter(p=>p.side===m.restartSide&&p.i);
  const p=closest(team,m.ball);
  p.x=m.ball.x;p.z=m.ball.z;p.heldAt=m.clock;p.turn=p.side?Math.PI:0;
  settleBall(m,p.id,.66);m.aiAt=m.clock+.4;m.phase='play';
}
function looseBall(m,dt) {
  const b=m.ball;
  b.x+=b.vx*dt;b.z+=b.vz*dt;b.y+=b.vy*dt;b.vy-=9.8*dt;
  if(b.y<.24){b.y=.24;b.vy=b.vy<-.95?-b.vy*.35:0;const slow=Math.exp(-dt*1.45);b.vx*=slow;b.vz*=slow;}
  const flight=b.flight;
  if(flight?.shot){
    const dir=flight.side?-1:1;
    const keeper=m.players[(1-flight.side)*11];
    const makeSave=b.vx*dir>0&&Math.abs(keeper.x-b.x)<1.12&&Math.abs(keeper.z-b.z)<(b.y>1.8?.61:1.04)&&b.y<2.22&&keeper.save<=0;
    if(makeSave){
      if(!flight.on){m.stats[flight.side].on++;flight.on=true;}
      keeper.dive=.64;keeper.diveSide=b.z<keeper.z?-1:1;keeper.save=.85;
      b.vx*=-.29;b.vz+=(b.z-keeper.z)*5;b.vy=2.3;b.flight=null;b.immune=.37;m.lastTouch=keeper.side;
      signal(m,'Räddning!');
    }
  }
  if(Math.abs(b.x)>FIELD.x){
    const side=b.x>0?0:1;
    if(Math.abs(b.z)<FIELD.goal+.11&&Math.abs(b.y-FIELD.bar)<.17){
      b.x=Math.sign(b.x)*(FIELD.x-.07);
      b.vx*=-.47;b.vy=Math.min(b.vy,-.8);b.vz*=.63;b.flight=null;b.immune=.12;
      signal(m,'I ribban!');
      return;
    }
    if(Math.abs(Math.abs(b.z)-FIELD.goal)<.12&&b.y<FIELD.bar+.1){
      b.x=Math.sign(b.x)*(FIELD.x-.07);
      b.vx*=-.39;b.vz*=-.65;b.flight=null;b.immune=.12;
      signal(m,'I stolpen!');
      return;
    }
    if(Math.abs(b.z)<FIELD.goal-.11&&b.y<FIELD.bar-.10){
      if(flight?.shot&&!flight.on)m.stats[flight.side].on++;
      startReplay(m,side);return;
    }
    const corner=m.lastTouch!==side;
    restart(m,corner?side:1-side,Math.sign(b.x)*(corner?51.6:46),corner?Math.sign(b.z||1)*33.3:clamp(b.z,-7,7),corner?'Hörna':'Inspark');
    return;
  }
  if(Math.abs(b.z)>FIELD.z){
    restart(m,1-m.lastTouch,clamp(b.x,-50,50),Math.sign(b.z)*33.2,'Inkast');return;
  }
  if(b.immune>0)return;
  const speedy=Math.hypot(b.vx,b.vz);
  const allowed=m.players.filter(p=>!flight?.shot||flight.side!==p.side);
  const p=closest(allowed,b,flight?.from??-1);
  if(p&&b.y<1.24&&dist(p,b)<(p.id===flight?.receiver?1.27:p.i?.96:1.21)){
    if(speedy<23||!flight?.shot){settleBall(m,p.id,.31);p.heldAt=m.clock;}
    else{
      b.vx*=-.22;b.vz+=m.random()*4-2;b.vy=1.8;b.flight=null;b.immune=.24;m.lastTouch=p.side;
      signal(m,'Blockerat avslut');
    }
  }
}
export function step(m,dt=FIXED_STEP) {
  if(m.phase==='ready'||m.phase==='finished')return;
  m.clock+=dt;m.notice=Math.max(0,m.notice-dt);
  if(m.phase==='replay'){
    m.replayTime+=dt*.78;
    if(m.replayTime>Math.max(1.3,m.replay.length/22)){
      if(m.tv||m.elapsed>=m.duration){m.phase='finished';return;}
      placeKickoff(m,m.restartSide);
      m.replay.length=0;m.phase='play';signal(m,'Avspark',.95);
    }
    return;
  }
  if(m.phase==='restart'){m.restart-=dt;if(m.restart<=0)resumed(m);return;}
  if(m.phase==='break'){
    m.restart-=dt;
    if(m.restart<=0){m.phase='play';signal(m,'Andra halvlek',1.4);}
    return;
  }
  if(m.aiAt===undefined)m.aiAt=.7;
  m.elapsed+=dt;
  if(m.full&&m.half===1&&m.elapsed>=m.duration/2){
    m.half=2;m.phase='break';m.restart=3;
    placeKickoff(m,1);signal(m,'Halvtid',3);
    return;
  }
  if (m.elapsed>=m.duration){
    m.elapsed=m.duration;m.phase='finished';signal(m,'Slut',1);return;
  }
  const b=m.ball;b.immune=Math.max(0,b.immune-dt);
  processActions(m,dt);
  logicPlayers(m,dt);
  if(b.owner!==null){
    const p=m.players[b.owner];
    m.stats[p.side].possession+=dt;
    const lead=.48+Math.hypot(p.dx,p.dz)*.045;
    b.x=p.x+Math.cos(p.turn)*lead;b.z=p.z+Math.sin(p.turn)*lead;b.y=.24;
    if(Math.abs(b.z)>FIELD.z||Math.abs(b.x)>FIELD.x)looseBall(m,dt);
  } else looseBall(m,dt);
  if((m.captureAt||0)<m.clock&&m.phase==='play'){
    m.captureAt=m.clock+1/22;
    m.replay.push(snapshot(m));
    if(m.replay.length>66)m.replay.shift();
  }
}
export function minute(m) {
  const first=m.full?0:m.fixture.minute;
  return Math.floor(first+Math.min(1,m.elapsed/m.duration)*(90-first));
}
export function publicResult(m) {
  const total=m.stats.reduce((n,s)=>n+s.possession,0);
  return {
    score:[...m.score],
    stats:m.stats.map(s=>({...s,ball:total?Math.round(s.possession/total*100):50})),
    minute:minute(m),phase:m.phase,event:m.event,serial:m.serial,
  };
}
