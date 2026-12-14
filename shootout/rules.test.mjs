import {strict as assert} from 'node:assert';
import {game,ready,finishTurn,charge,resolve,valid} from './rules.js';

const m=game(['Nord','Syd','Öst','Väst'],[0,1]);
ready(m);
const play=goal=>{m.shot={result:goal?'MÅL':'RÄDDNING'};finishTurn(m)};
for(const hit of [true,false,true,false])play(hit);
assert.equal(m.s,1);
for(const hit of [true,false,true,true])play(hit);
assert.deepEqual(m.active,[0,2]);
assert.equal(m.defender,2);
play(false);play(true);
assert.equal(m.phase,'end');
assert.deepEqual(m.active,[2]);
for(const count of [1,2,3,4]){
 const match=game(Array(count).fill('Lag'),[0,1]);ready(match);
 for(let i=0;i<100&&match.phase!=='end';i++){
  match.shot={result:'MÅL'};finishTurn(match);
 }
 assert.equal(match.phase,'end');
 assert.equal(match.active.length,count);
 assert.equal(match.teams[0].shots.length,count===1?2:5);
}
assert.equal(charge(910),1);
assert.equal(charge(1820),0);
const input={x:-.65,y:.7,power:.76,fake:.7};
assert.ok(valid(input));
assert.ok(!valid({...input,power:NaN}));
assert.ok(!valid({...input,x:5}));
for(const sport of [0,1]){
 const chance=resolve(sport,input,null,.5,()=>false);
 assert.equal(chance.result,'MÅL');
 assert.equal(chance.side,1);
 assert.equal(resolve(sport,input,-1,.5,()=>true).result,'RÄDDNING');
 assert.equal(resolve(sport,{...input,x:1.13,power:1},0,.5,()=>false).result,'UTANFÖR');
}
console.log('Kontroller för skott, finter, lagturer och särspel godkända.');
