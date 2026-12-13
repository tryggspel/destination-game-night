import {FIXTURES,ROUND} from './data.js';
import {attachControls} from './controls.js';
import {createCode,hostRoom,isRoomCode,joinRoom} from '../attack/room.js?v=football1';

const root=document.querySelector('#football');
const params=new URLSearchParams(location.search);
const embedded=Boolean(window.frameElement?.closest('dialog'));
if(embedded)document.body.classList.add('dgn-embedded');
const names=params.getAll('lag');
const colorTeams=['#f5cb6d','#8ac3ff','#e89d9a','#a7d6a5'];
const escape=text=>String(text).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const preset=FIXTURES.find(f=>f.id===params.get('match'));
let modulePromise;
let match;
let room;
let mobileControls;
let phoneTactic;
let type='menu';
const module=()=>modulePromise ||= import('./match-ui.js');
const back=()=>`<button class="dgn-secondary" data-home>Matchmeny</button>${embedded?'<button data-exit>Fortsätt TV-programmet</button>':''}`;

function menu() {
  room?.close();room=null;match?.destroy();match=null;mobileControls?.destroy();mobileControls=null;phoneTactic=null;type='menu';
  root.innerHTML=`<section class="dgn-hero">
    <p class="dgn-eyebrow">Allsvenskan 2026 · 29 november</p>
    <h1>Slut<span>omgången</span></h1>
    <p>Spela om avgörande lägen från årets sista omgång. Välj en match eller tävla med fyra lag i TV-studion.</p>
    <div class="dgn-hero-actions"><button class="dgn-primary" data-match="sirius">Spela guldmatchen</button><button class="dgn-secondary" data-room>Fyra mobiler · TV-läge</button></div>
  </section>
  <div class="dgn-fixtures">${FIXTURES.map(f=>`<section class="dgn-card"><p class="dgn-eyebrow">${f.arena}</p><h2>${f.caption}</h2>
    <div class="dgn-card-pair"><span>${f.home}</span><strong>${f.score.join('–')}</strong><span>${f.away}</span></div>
    <p>${f.description}</p><div class="dgn-actions"><button class="dgn-secondary" data-match="${f.id}">Spela från ${f.minute}′</button><button data-match="${f.id}" data-full>Hel match</button></div></section>`).join('')}</div>
  <details class="dgn-results-summary"><summary>Alla resultat i omgång 30</summary>
    <ul class="dgn-list-results">${ROUND.format.map(([home,away,first,second])=>`<li><span>${home}</span><b>${first}–${second}</b><span>${away}</span></li>`).join('')}</ul>
    <a href="${ROUND.source}" target="_blank" rel="noopener">Omgångens resultat ↗</a> ·
    <a href="${ROUND.table}" target="_blank" rel="noopener">Sluttabellen ↗</a></details>`;
}
async function solo(fixture,full=false) {
  match?.destroy();type='solo';
  root.innerHTML=`<div class="dgn-display"><div class="dgn-display-top"><div><p class="dgn-eyebrow">${full?'Hel match · två halvlekar':'Spelbart scenario · omgång 30'}</p><h1>${fixture.caption}</h1></div>
    <div class="dgn-actions">${back()}</div></div><div data-match-stage><p>Laddar arenan…</p></div>
    <details class="dgn-results-summary"><summary>Fakta från den verkliga matchen</summary><div data-archive></div></details><div data-actions></div></div>`;
  try {
    const {mountMatch,archiveMarkup}=await module();
    if(type!=='solo')return;
    root.querySelector('[data-archive]').innerHTML=archiveMarkup(fixture);
    match=mountMatch(root.querySelector('[data-match-stage]'),{fixture,full,onFinish(){
      root.querySelector('[data-actions]').innerHTML=`<div class="dgn-actions"><button class="dgn-primary" data-match="${fixture.id}" ${full?'data-full':''}>Spela igen</button>${back()}</div>`;
    }});
  } catch {
    const stage=root.querySelector('[data-match-stage]');
    if(stage&&!stage.querySelector('.dgn-load-error'))stage.innerHTML='<div class="dgn-load-error"><h2>Matchen kunde inte laddas</h2><p>Ladda om sidan och försök igen.</p></div>';
  }
}
function invite(code) {
  const url=new URL(location.pathname,location.origin);
  url.searchParams.set('room',code);
  return url.href;
}
function startRoom() {
  if(typeof window.mqtt?.connect!=='function'){
    root.insertAdjacentHTML('beforeend','<p role="status">Matchrummet kunde inte laddas. Ladda om sidan eller spela själv.</p>');
    return;
  }
  type='host';
  const code=createCode(), url=invite(code);
  const fixture=FIXTURES[0];
  const state={game:'slutomgangen',phase:'lobby',round:-1,teams:colorTeams.map((color,id)=>({
    id,color,name:names[id]?.trim().slice(0,24)||'Lag '+(id+1),score:0,
  }))};
  const qr=window.qrcode?.(0,'M');
  if(qr){qr.addData(url);qr.make();}
  const entry=`<div class="dgn-room"><section class="dgn-card"><p class="dgn-eyebrow">TV-läge</p><h1>Slutomgången</h1>
    <p>Varje lag får ett försök från samma utgångsläge. Tre poäng för mål, en poäng för skott på mål utan mål.</p>
    <ol data-room-seats></ol><div class="dgn-actions"><button class="dgn-primary" data-room-start disabled>Starta TV-matchen</button>${back()}</div>
    <p data-room-status role="status">Ansluter till matchrummet…</p></section><section class="dgn-card"><h2>Anslut mobilerna</h2>
    <p>Skanna koden och välj lag. Följ matchbilden på TV:n när du styr.</p>${qr?`<img src="${qr.createDataURL(5,20)}" width="190" height="190" alt="QR-kod till TV-matchen">`:''}
    <a href="${escape(url)}" target="_blank" rel="noopener">${escape(url)}</a><button data-share>Dela länken</button></section></div>`;
  root.innerHTML=entry;
  let broadcast=()=>{};
  let lastInput=0;
  let activeRound=-1;
  let stage;
  let timer;
  let closed=false;
  const normal=()=>({x:0,z:0,sprint:false,pressure:false});
  let seatTicker;
  async function next() {
    if(closed)return;
    clearTimeout(timer);
    state.round++;
    if(state.round>=state.teams.length){
      state.phase='finished';
      broadcast();
      return;
    }
    const turn=state.round;
    state.phase='loading';
    broadcast();
    try {
      const {mountMatch}=await module();
      if(closed||type!=='host')return;
      stage=root.querySelector('[data-tv-stage]');
      match?.destroy();
      match=mountMatch(stage,{fixture,tv:true,remote:true,autostart:true,contestant:state.teams[turn].name,onFinish(result){
        const index=result.order.indexOf(fixture.controlled);
        const scored=result.result.score[index]>0;
        const points=scored?3:result.result.stats[0].on>0?1:0;
        state.teams[turn].score=points;
        state.phase='between';
        state.outcome=scored?'Mål · 3 poäng':points?'Skott på mål · 1 poäng':'0 poäng';
        broadcast();
        timer=setTimeout(next,5200);
      }});
      state.phase='turn';
      lastInput=0;
      broadcast();
    } catch {
      const status=root.querySelector('[data-tv-caption]');
      if(status)status.textContent='TV-planen kunde inte laddas. Öppna matchmenyn och försök igen.';
      state.phase='error';broadcast();
    }
  }
  const driver={
    state,
    bind(fn){broadcast=fn;},
    start(){if(state.phase==='lobby')next();},
    control(seat,input){
      if(state.phase!=='turn'||seat!==state.round||!match||!input||typeof input!=='object')return;
      if(input.kind==='move'){
        const clamp=input=>Math.max(-1,Math.min(1,Number(input)||0));
        match.input({x:clamp(input.x),z:clamp(input.z),sprint:input.sprint===true,pressure:input.pressure===true});
        lastInput=Date.now();
      } else if(input.kind==='action')match.play(input.action,input.power);
      else if(input.kind==='tactic')match.tactic(input.tactic);
    },
    close(){closed=true;clearTimeout(timer);clearInterval(seatTicker);},
  };
  seatTicker=setInterval(()=>{if(state.phase==='turn'&&Date.now()-lastInput>700)match?.input(normal());},230);
  room=hostRoom(code,names,view=>{
    if(view.phase==='lobby'){
      root.querySelector('[data-room-seats]').innerHTML=view.teams.map(t=>`<li>${escape(t.name)} <span>${view.seats[t.id]?'Redo':'Väntar'}</span></li>`).join('');
      root.querySelector('[data-room-start]').disabled=!view.seats.every(Boolean);
      return;
    }
    if(view.phase==='finished'){
      match?.destroy();match=null;
      const ranked=[...view.teams].sort((a,b)=>b.score-a.score);
      const top=ranked.filter(t=>t.score===ranked[0].score);
      root.innerHTML=`<div class="dgn-card"><p class="dgn-eyebrow">Slutresultat · TV-matchen</p>
        <h1>${top.length===1?escape(top[0].name)+' vinner':'Delad seger'}</h1>
        ${ranked.map(team=>`<div class="dgn-team-row">${escape(team.name)} <b>${team.score} p</b></div>`).join('')}
        <div class="dgn-actions">${back()}</div></div>`;
      return;
    }
    if(activeRound<0){
      root.innerHTML=`<div class="dgn-display"><div class="dgn-display-top"><div><p class="dgn-eyebrow">TV-match · Gamla Ullevi</p><h1 data-tv-caption>Förbereder matchen</h1></div><div class="dgn-actions">${back()}</div></div>
        <div data-tv-stage></div><div class="dgn-live-table" data-tv-scores></div></div>`;
    }
    activeRound=view.round;
    if(view.phase!=='error') root.querySelector('[data-tv-caption]').textContent=view.phase==='between'?view.outcome:
      view.teams[view.round].name+' · anfall '+(view.round+1)+' av 4';
    root.querySelector('[data-tv-scores]').innerHTML=view.teams.map(t=>`<div class="dgn-team-row ${t.id===view.round?'current':''}">${escape(t.name)} <b>${t.score} p</b></div>`).join('');
  },status=>{
    const current=root.querySelector('[data-room-status]');
    if(current)current.textContent=status==='ready'?'Klar att ta emot lag.':'Matchrummet ansluter…';
  },driver);
  root.querySelector('[data-share]').onclick=async()=>{
    try {
      if(navigator.share)await navigator.share({title:'Slutomgången',url});
      else {
        await navigator.clipboard.writeText(url);
        root.querySelector('[data-room-status]').textContent='Matchlänken är kopierad.';
      }
    } catch {}
  };
}
function phone(code) {
  type='phone';
  const connection=window.mqtt?.connect;
  if(!connection){root.innerHTML='<div class="dgn-card"><h2>Kontrollen kunde inte ansluta</h2><p>Ladda om inbjudan och försök igen.</p></div>';return;}
  let view=null, seat=null,status='waiting',notice='',key='',sendTimer;
  let input={x:0,z:0,sprint:false,pressure:false};
  const safe=()=>status==='connected'&&view?.phase==='turn'&&seat===view.round;
  phoneTactic=tactic=>{if(safe())room.control({kind:'tactic',tactic},view.round);};
  function paint() {
    const nextKey=[status,view?.phase,view?.round,seat,notice,view?.seats?.join(',')].join('|');
    if(key===nextKey)return;
    key=nextKey;
    mobileControls?.destroy();mobileControls=null;
    clearInterval(sendTimer);
    const team=view?.teams[seat];
    if(status!=='connected'||!view){
      root.innerHTML='<div class="dgn-join dgn-card"><h1>Mobilkontroll</h1><p role="status">Ansluter. Låt TV-vyn vara öppen.</p></div>';
      return;
    }
    if(view.game!=='slutomgangen'){root.innerHTML='<div class="dgn-card"><h2>Inbjudan gäller en annan match</h2></div>';return;}
    if(seat===null){
      root.innerHTML=`<div class="dgn-join dgn-card"><p class="dgn-eyebrow">TV-match</p><h1>Välj ditt lag</h1><p role="status">${escape(notice||'Ta en ledig lagplats.')}</p>
        <ol>${view.teams.map(t=>`<li><button data-seat="${t.id}" ${view.seats[t.id]||view.phase!=='lobby'?'disabled':''}>${escape(t.name)} · ${view.seats[t.id]?'Upptagen':'Välj'}</button></li>`).join('')}</ol></div>`;
      return;
    }
    const headline=view.phase==='finished'?'Matchen är slut':safe()?'Du styr nu':view.phase==='lobby'?'Du är med':'Följ matchen på TV:n';
    root.innerHTML=`<div class="dgn-join dgn-card"><p class="dgn-eyebrow">${escape(team.name)}${view.phase==='turn'?' · anfall '+(view.round+1)+'/4':''}</p>
      <h1>${headline}</h1><p>${safe()?'Styr spelaren på TV-bilden. Håll inne Skjut för mer kraft.':view.phase==='lobby'?'Producenten startar när alla är redo.':'Ditt lag har '+team.score+' poäng.'}</p>
      ${safe()?'<div data-phone-controls></div><div class="dgn-tactics"><button data-phone-tactic="wide">Bredd</button><button data-phone-tactic="press">Hög press</button><button data-phone-tactic="compact">Lågt block</button></div>':''}</div>`;
    if(safe()){
      input={x:0,z:0,sprint:false,pressure:false};
      mobileControls=attachControls(root.querySelector('[data-phone-controls]'),{
        movement:vector=>{input=vector;},
        action:(action,power)=>{
          room.control({kind:'move',...input},view.round);
          room.control({kind:'action',action,power},view.round);
        },
        active:safe,
      });
      sendTimer=setInterval(()=>{if(safe())room.control({kind:'move',...input},view.round);},175);
    }
  }
  room=joinRoom(code,message=>{
    if(message.type==='state')view=message.view;
    if(message.type==='claimed'){seat=message.seat;notice='';}
    if(message.type==='notice'||message.type==='replaced'){seat=null;notice=message.message||'Lagplatsen öppnades på en annan mobil.';}
    paint();
  },next=>{status=next;paint();});
  window.addEventListener('pagehide',()=>clearInterval(sendTimer),{once:true});
  paint();
}

root.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button||button.disabled)return;
  if(button.hasAttribute('data-home'))menu();
  if(button.hasAttribute('data-exit'))window.frameElement?.closest('dialog')?.close();
  if(button.dataset.match)solo(FIXTURES.find(f=>f.id===button.dataset.match),button.hasAttribute('data-full'));
  if(button.hasAttribute('data-room'))startRoom();
  if(button.hasAttribute('data-room-start'))room?.start();
  if(button.dataset.seat!==undefined)room?.claim(Number(button.dataset.seat));
  if(button.dataset.phoneTactic)phoneTactic?.(button.dataset.phoneTactic);
});
window.addEventListener('pagehide',()=>{room?.close();match?.destroy();},{once:true});
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
if(isRoomCode(params.get('room')))phone(params.get('room'));
else if(preset)solo(preset);
else menu();
