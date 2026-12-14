export const fixtures = [
 {sport:'ISHOCKEY', place:'KARLSTAD', league:'SHL', teams:['Färjestad BK','Luleå Hockey'], codes:['fbk','lhf'],
  date:'15 oktober 2026', score:'2–1', info:'1–1 efter förlängning. Jack Berglund avgjorde på straff inför 8 016 åskådare. Skott 32–14.',
  source:'https://www.shl.se/article/r12atmy-403dd/view'},
 {sport:'FOTBOLL',place:'SOLNA',league:'ALLSVENSKAN',teams:['Hammarby','AIK'],codes:['ham','aik'],
  date:'30 augusti 2026',score:'3–2',info:'AIK vann derbyt. Kristoffer Nordfeldt räddade en straff från Paulos Abraham. Räddningar 10–3.',
  source:'https://fantasy.allsvenskan.se/entry/45484/event/19'}
];
export const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
export const ease=v=>clamp(v)**2*(3-2*clamp(v));
export const charge=ms=>1-Math.abs(1-(ms/910)%2);
export const goal=s=>s?{w:1100,h:367,y:676,r:16.5}:{w:560,h:373,y:686,r:12};
export const duration=5.1;
export const valid=i=>i&&[i.x,i.y,i.power,i.fake].every(Number.isFinite)&&Math.abs(i.x)<=1.15&&i.y>=-.1&&i.y<=1.1&&i.power>=0&&i.power<=1&&Math.abs(i.fake)<=1;
// The same outcome and action timeline are used for live play, replay and film.
export function resolve(s,i,defend,seed,hitTest){
 const g=goal(s),p=i.power;
 const fake=i.fake*i.x<-.22 ? i.fake : 0;
 const excess=Math.max(0,p-.84)*3.5;
 const drift=(.022+Math.abs(.75-p)*.19+excess*.31);
 const x=i.x*(1+excess*.24)+Math.cos(seed*37)*drift;
 const y=i.y+.37*excess-.42*Math.max(0,.52-p)+Math.sin(seed*15)*drift*.59;
 const height=clamp(y,.015,1.35);
 const guess=defend??(fake?Math.sign(fake):seed<.52?Math.sign(x):seed<.76?0:-Math.sign(x));
 const side=Math.sign(guess);
 const high=defend==null ? height>.48 : Math.abs(guess)>.75;
 const speed=Math.round(s?61+56*p:68+78*p);
 const shot={s,x,y:height,side,high,p,fake,speed,seed,contact:s?.48:.57,flight:(s?11:6.8)*3.6/speed};
 const edge=Math.max((Math.abs(x)-1)*g.w/2,(height-1)*g.h);
 const post=edge>=-g.r*.84&&edge<g.r+12;
 shot.result=post?'STOLPE':edge>0?'UTANFÖR':hitTest(shot)?'RÄDDNING':'MÅL';
 if(post&&height>1-g.r/g.h)shot.result='RIBBA';
 return shot;
}
export function game(names,series){
 return {game:'skott',phase:'lobby',round:0,series,active:names.map((_,i)=>i),turn:0,
 teams:names.map(name=>({name,goals:0,shots:[]})),leg:0,s:series[0]};
}
export function ready(m){
 m.phase='aim';m.round++;m.s=m.series[m.leg%m.series.length];
 m.shooter=m.active[m.turn];m.defender=m.active[(m.turn+1)%m.active.length];
 m.deadline=Date.now()+20000;m.locked=false;m.shot=null;
}
export function finishTurn(m){
 const t=m.teams[m.shooter],scored=m.shot.result==='MÅL';
 t.shots.push(scored);if(scored)t.goals++;
 if(++m.turn===m.active.length){
  m.turn=0;m.leg++;
  if(m.leg>=m.series.length){
   const best=Math.max(...m.teams.map(t=>t.goals));
   m.active=m.active.filter(i=>m.teams[i].goals===best);
   if(m.active.length===1||m.leg>=m.series.length+3){
    m.phase='end';return;
   }
  }
 }
 ready(m);
}
