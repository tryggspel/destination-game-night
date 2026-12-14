import {arena,load,hitTest} from './arena.js';
import {resolve,game,ready} from './rules.js';
export async function film(canvas){
 await load();const stage=arena(canvas),{type,rect}=stage;
 const m=game(['Vargarna','Falkarna','Lejonen','Björnarna'],[0,1]);ready(m);
 const shots=[[0,.79,.78,-1],[1,.54,.60,1],[1,-.87,.78,1],[0,-.8,.85,1]].map(([s,x,y,side])=>
 resolve(s,{x,y,power:.77,fake:-Math.sign(x)*.84},side,.55,hitTest));
 function frame(t){
  if(t<3||t>=23.4){stage.title(t<3?t:t-23.4,t>=23.4);return}
  const i=Math.min(3,Math.floor((t-3)/5.1)),a=t-3-i*5.1,q=shots[i];
  m.s=q.s;m.leg=i===0||i===3?0:1;m.shooter=[0,1,2,3][i];m.shot=q;
  m.teams.forEach((v,j)=>v.goals=Number(i>j&&shots[j].result==='MÅL'));
  stage.render(m,t,a);
  if(a>3.72){
   rect(0,0,1920,1080,'rgba(1,17,25,'+Math.min(.79,(a-3.72)*3)+')');
   type(['FÄRJESTAD   /   LULEÅ','AIK   /   HAMMARBY','SPELA PÅ MOBILEN','TÄVLA PÅ STORSKÄRM'][i],960,422,56,'#66ffd3','center');
   type(['8 016 PÅ LÄKTAREN','EN RÄDDAD STRAFF','PLACERA SKOTTET','FYRA LAG. EN VINNARE.'][i],960,583,134,'#fff','center');
   type(['SHL     •     15 OKTOBER 2026','ALLSVENSKAN     •     30 AUGUSTI 2026','HÅLL INNE    /    SIKTA    /    SLÄPP','DESTINATION GAME NIGHT     •     KARLSTAD'][i],960,683,46,'#66ffd3','center');
  }
 }
 return {frame,shots};
}
