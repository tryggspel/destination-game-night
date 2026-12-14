import {game,ready,finishTurn,goal,clamp,charge,fixtures,resolve,valid,duration} from './rules.js';
import {arena,load,hitTest} from './arena.js';
import {enable,shotFX,whistle,mute} from './sound.js';
import {createCode,hostRoom,isRoomCode,joinRoom} from '../attack/room.js?v=shootout';
const $=sel=>document.querySelector(sel),root=$('#root'),params=new URLSearchParams(location.search);
const embedded=window.parent!==window&&params.has('program');
const esc=str=>String(str).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const studioSolo=embedded&&params.get('program')==='solo';
const cue=(label,goal=false)=>{if(embedded)parent.postMessage({type:'dgn-cue',label,goal},location.origin)};
const defaults=params.getAll('lag');
const sports=['Ishockey','Fotboll','Båda'];
let sport=Number(params.get('sport')??(embedded?2:0)),n=4;
if(![0,1,2].includes(sport))sport=0;
let conn,raf,timeout,pulse,dispose,serial=0;
let loaded;
const preload=()=>loaded ||=load();
const back=embedded?'<button class="quiet" data-exit>‹ Quizet</button>':'<button class="quiet" data-home>‹ Meny</button>';
const tabs=()=>'<div class="tabs">'+sports.map((label,j)=>`<button data-tab="${j}" aria-pressed="${sport===j}" class="${sport===j?'on':''}">${label}</button>`).join('')+'</div>';
function clear(){
 serial++;dispose?.();dispose=null;conn?.close();conn=null;cancelAnimationFrame(raf);clearTimeout(timeout);clearInterval(pulse);
 root.querySelectorAll('canvas').forEach(c=>c.width=c.height=1);
 root.innerHTML='';window.scrollTo(0,0);
}
function fixture(j){
 const f=fixtures[j];
 return `<div class="fixture"><div class="badges">${f.codes.map((code,i)=>`<img alt="${f.teams[i]}" src="${code}.${j?'png':'svg'}">`).join('')}</div>
 <div><small>${f.place} &nbsp; / &nbsp; ${f.league}</small><h3>${f.teams.join(' – ')}</h3></div></div>`;
}
function menu(){
 clear();root.innerHTML=`<section class="page hero"><header><div class="brand">Destination <em>Game Night</em></div><button data-film class="quiet">▶ &nbsp; Se filmen</button></header>
 <div class="stack"><small>O’Learys &nbsp; / &nbsp; Karlstad</small><h1>Straff<br><em>duellen</em></h1>
 ${tabs()}${sport===2?'<h3>Färjestad BK &nbsp; + &nbsp; Hammarby</h3>':fixture(sport)}
 <div class="row"><button class="primary play" data-solo>Träna själv</button><button class="play" data-tv>TV-tävling &nbsp; ↗</button></div></div>
 <footer><button class="quiet" data-info>Matchfakta</button><a href="../football/index.html" target="_top">Slutomgången ↗</a>${embedded?'<button data-exit>Quizet</button>':'<a href="../">Game Night ↗</a>'}</footer></section>`;
}
function info(){
 clear();root.innerHTML=`<section class="page stack"><article class="board stack">${back}<small>Matcharkiv &nbsp; / &nbsp; 2026</small><h2>Så gick det i verkligheten</h2>
 ${fixtures.map((f,i)=>`${fixture(i)}<p>${f.date} · ${i?'AIK – Hammarby':'Färjestad – Luleå'} <b>${f.score}</b>. ${f.info} <a href="${f.source}" target="_blank" rel="noopener">Källa hos ${f.league} ↗</a></p>`).join('')}
 <p>Fristående spel inspirerat av matcherna. Arenor och målvakter är illustrationer. Skotthastigheter och utfall beräknas i spelet. Klubbmärken tillhör respektive klubb.</p></article></section>`;
}
function setup(){
 clear();root.innerHTML=`<section class="page stack"><article class="board stack"><div class="row">${back}<small>TV-tävling &nbsp; / &nbsp; Karlstad</small></div>
 <h2>Vilka tävlar?</h2>${tabs()}
 <p>Varje lag skjuter ${sport===2?'en straff i varje sport':'tre straffar'}. Nästa lag styr målvakten i hemlighet. Flest mål vinner. Vid lika spelas upp till tre extra omgångar.${embedded?' Varje mål i grundomgången ger 5 quizpoäng. Vinnaren får 5 extra.':''}</p>
 <div class="row">${embedded?'':`<label>Antal lag &nbsp; <select id="count">${[2,3,4].map(i=>`<option ${i===n?'selected':''}>${i}</option>`).join('')}</select></label>`}</div>
 <div class="seats">${Array.from({length:n},(_,i)=>`<input aria-label="Lag ${i+1}" maxlength="18" value="${esc(defaults[i]||'Lag '+(i+1))}" ${embedded?'readonly':''}>`).join('')}</div>
 <div class="row"><button data-host class="primary">Visa QR-kod</button><button data-local>Spela på samma skärm</button></div><p role="status"></p></article></section>`;
 if($('#count'))$('#count').onchange=e=>{saveNames();n=Number(e.target.value);setup()};
}
function saveNames(){document.querySelectorAll('.seats input').forEach((el,i)=>defaults[i]=el.value.trim().slice(0,18)||'Lag '+(i+1))}
function pad(){
 return `<section class="pad"><div class="target"><i hidden></i></div><small>Kraft &nbsp; / &nbsp; Släpp i det gröna fältet</small><div class="gauge"><b></b></div>
 <p class="guide">Håll inne i målet. Dra för att sikta och släpp för att skjuta. Finta genom att börja på andra sidan.</p></section>`;
}
function input(node,s,send,preview=()=>{}){
 let ptr=null,start,aim,first,frame;
 const panel=$('.pad'),bar=panel.querySelector('b'),target=panel.querySelector('.target'),mark=target.querySelector('i');
 const tick=()=>{aim.power=charge(performance.now()-start);bar.style.left=aim.power*99+'%';preview(aim);frame=requestAnimationFrame(tick)};
 const move=e=>{
  if(ptr!==e.pointerId)return;
  const r=node.getBoundingClientRect(),g=goal(s);
  const a=(e.clientX-r.left)/r.width,b=(e.clientY-r.top)/r.height;
  const x=clamp(node===target?a*2-1:(a*1920-960)*2/g.w,-1.13,1.13);
  const y=clamp(node===target?1-b:(g.y-b*1080)/g.h,0,1.08);
  first??=x;aim={x,y,power:charge(performance.now()-start),fake:clamp(first,-1,1)};
  mark.style.left=(x+1)*50+'%';mark.style.top=(1-y)*100+'%';
 };
 function stop(){
  ptr=null;first=null;cancelAnimationFrame(frame);preview(null);mark.hidden=true;target.classList.remove('active');bar.style.left=0;
 }
 node.onpointerdown=e=>{
  if(ptr!==null||e.button!==0)return;
  e.preventDefault();enable();ptr=e.pointerId;node.setPointerCapture(ptr);start=performance.now();
  mark.hidden=false;target.classList.add('active');move(e);tick();
 };
 node.onpointermove=move;node.onpointercancel=stop;
 node.oncontextmenu=e=>e.preventDefault();
 node.onpointerup=e=>{
  if(ptr!==e.pointerId)return;
  move(e);stop();send(aim);
 };
 return ()=>{stop();node.onpointerdown=node.onpointermove=node.onpointerup=node.onpointercancel=null};
}
function full(){document.documentElement.requestFullscreen?.().catch(()=>{})}
async function host(mode){
 const solo=mode==='solo',remote=mode==='remote';
 if(!solo){
  saveNames();
  if(new Set(defaults.slice(0,n).map(x=>x.toLowerCase())).size!==n){$('[role=status]').textContent='Ge varje lag ett eget namn.';return}
 }
 enable();clear();const session=serial;
 root.innerHTML='<section class="page stack"><h2>Värmer upp…</h2></section>';
 try{await preload()}catch{if(session===serial)root.innerHTML='<div class="page stack"><h2>Arenan kunde inte laddas.</h2><button onclick="location.reload()">Ladda om</button></div>';return}
 if(session!==serial)return;
 const m=game(solo?['Träning']:defaults.slice(0,n),sport===2?(solo?[0,1,0,1,0,1]:[0,1]):Array(solo?5:3).fill(sport));
 let broadcast=()=>{},stage,aim,guard=null,release,stamp=0,painted=0,joined=[],newTurn=true;
 const unbind=()=>{release?.();release=null;aim=null};
 let tracking=0;
 function preview(i){
  if(!valid(i))return;
  tracking=performance.now();aim=i;
 }
 dispose=unbind;
 function turn(){
  clearTimeout(timeout);guard=null;newTurn=true;
  if(m.phase==='end'){broadcast();results(m,solo);return}
  if(remote){m.phase='guard';m.deadline=Date.now()+6500;timeout=setTimeout(openShot,6500)}
  else{m.phase='aim';m.deadline=solo?null:Date.now()+20000}
  broadcast();controls();whistle();
 }
 function openShot(){
  if(m.phase!=='guard')return;
  clearTimeout(timeout);m.phase='aim';m.deadline=Date.now()+20000;m.locked=guard!==null;broadcast();controls();whistle();
 }
 function shoot(i){
  if(m.phase!=='aim'||!valid(i))return;
  unbind();clearTimeout(timeout);m.phase='shot';
  m.shot=resolve(m.s,i,guard,Math.random(),hitTest);stamp=performance.now();m.deadline=Date.now()+duration*1000;
  shotFX(m.shot);broadcast();controls();
  setTimeout(()=>{
   if(serial===session&&m.phase==='shot')cue(m.teams[m.shooter].name+' · '+m.shot.result,m.shot.result==='MÅL');
  },1000*(m.shot.contact+m.shot.flight));
  timeout=setTimeout(()=>{finishTurn(m);turn()},duration*1000);
 }
 function controls(){
  unbind();const call=$('.call'),tools=$('.tools'),ph=m.phase,active=m.teams[m.shooter];
  const detail=$('.shot-detail');
  detail.hidden=ph!=='shot';
  if(ph==='shot'){
   const q=m.shot,f=fixtures[m.s],speed=q.speed;
   detail.innerHTML=`<small>${esc(active.name)} &nbsp; / &nbsp; ${f.sport}</small><h2>Skott på väg…</h2>
    <div class="row"><h3>${speed} km/h</h3><span class="soft">Kraft ${Math.round(q.p*100)} % &nbsp; · &nbsp; ${q.fake?'Fint':m.s?'Straff':'Handledsskott'}</span></div>
    <div class="map" aria-label="Skottplacering"><i hidden></i></div><small>${f.league} &nbsp; / &nbsp; ${f.date}</small><p>${f.info}</p>`;
   setTimeout(()=>{
    if(serial!==session||q!==m.shot)return;
    const mark=detail.querySelector('i');mark.hidden=false;
    mark.style.left=(q.x+1)*50+'%';mark.style.bottom=q.y*100+'%';
    detail.querySelector('h2').textContent=q.result+'!';
   },(q.contact+q.flight)*1000);
  }
  const cpu=studioSolo&&m.shooter!==0;
  const local=!cpu&&(!remote||!joined[m.shooter]);
  $('.stage').classList.toggle('solo',local);
  cue(active.name+' · '+fixtures[m.s].sport);
  call.hidden=ph==='shot';tools.hidden=ph==='shot'||solo||cpu;$('.pad').hidden=!(ph==='aim'&&local);
  if(ph==='guard')call.innerHTML='<small>Målvakt · Välj på mobilen</small>'+esc(m.teams[m.defender].name);
  if(ph==='aim'){
   call.innerHTML=local?'<small>'+esc(active.name)+'</small>Håll inne i målet och släpp för att skjuta':`<small>${m.locked?'Målvakten är redo':'Datorn står i mål'}</small>${esc(active.name)} skjuter`;
   if(local){
    const send=i=>shoot(i),preview=a=>aim=a;
    const a=input($('canvas'),m.s,send,preview),b=input($('.target'),m.s,send,preview);release=()=>{a();b()};
   }
   if(cpu){
    call.textContent=active.name+' skjuter';
    timeout=setTimeout(()=>shoot({x:Math.random()*1.8-.9,y:.12+Math.random()*.8,power:.39+Math.random()*.57,fake:0}),1300);
    return;
   }
   if(newTurn&&m.deadline){timeout=setTimeout(expire,Math.max(0,m.deadline-Date.now()));newTurn=false}
  }
 }
 function expire(){
  if(m.phase==='guard'){openShot();return}
  if(m.phase!=='aim')return;
  unbind();clearTimeout(timeout);m.phase='timeout';m.shot={result:'TIDEN UTE'};m.deadline=Date.now()+1500;
  $('.call').hidden=false;$('.call').textContent='Tiden ute · 0 mål';$('.tools').hidden=$('.pad').hidden=true;broadcast();
  timeout=setTimeout(()=>{finishTurn(m);turn()},1500);
 }
 function loop(now){
  if(session!==serial||m.phase==='end')return;
  if(now-painted>=(m.phase==='shot'?15:32)){
   const a=m.phase==='shot'?(now-stamp)/1000:0;
   if(remote&&joined[m.shooter]&&now-tracking>540)aim=null;
   stage.render(m.phase==='timeout'?{...m,shot:null}:m,now/1000,a,aim);
   $('.clock').textContent=m.deadline&&['aim','guard'].includes(m.phase)?Math.max(0,Math.ceil((m.deadline-Date.now())/1000))+' s':'';
   painted=now;
  }
  raf=requestAnimationFrame(loop);
 }
 function start(){
  if(m.phase!=='lobby')return;
  root.innerHTML=`<section class="stage ${remote?'':'solo'}"><div class="feed"><canvas aria-label="Sikta i målet och håll inne för att ladda"></canvas>
  <div class="top">${back}<button data-sound>Ljud på</button><button data-full>Helskärm</button><span class="clock"></span></div></div>
  <div class="call"></div>${pad()}<aside class="shot-detail stack" hidden></aside><div class="tools"><button class="quiet" data-pass>Avstå tur</button></div></section>`;
  const feed=$('.feed');
  const layout=()=>{
   const parent=matchMedia('(max-aspect-ratio:1/1)').matches?$('.stage'):feed;
   for(const el of [$('.call'),$('.pad'),$('.shot-detail'),$('.tools')])parent.append(el);
  };
  layout();window.addEventListener('resize',layout);dispose=()=>{unbind();window.removeEventListener('resize',layout)};
  $('[data-pass]').onclick=expire;
  stage=arena($('canvas'));ready(m);turn();raf=requestAnimationFrame(loop);
 }
 if(!remote){start();return}
 const code=createCode(),url=new URL(location.pathname,location.origin);url.searchParams.set('room',code);
 const qr=window.qrcode(0,'M');qr.addData(url.href);qr.make();
 root.innerHTML=`<section class="page grid"><div class="stack"><div class="row">${back}<button data-full>Helskärm</button></div><small>Destination Game Night / Karlstad</small><h2>Straffduellen</h2>
 <p>Skanna koden med en mobil per lag. Välj lag och håll sidan öppen.</p><div class="seats"></div>
 <button class="primary" data-start disabled>Starta tävlingen</button><p role="status">Ansluter till spelrummet… Det kan ta en stund.</p>
 <button class="quiet" data-same>Byt till samma skärm</button></div><div class="qr stack"><img src="${qr.createDataURL(12,48)}" alt="QR-kod till lagens kontroller">
 <a data-join href="${url.href}" target="_blank" rel="noopener">Öppna mobilkontrollen ↗</a><button data-share>Dela länken</button></div></section>`;
 $('[data-share]').onclick=async()=>{try{if(navigator.share)await navigator.share({url:url.href});else{await navigator.clipboard.writeText(url.href);$('[data-share]').textContent='Länk kopierad'}}catch{}};
 $('[data-start]').onclick=()=>{enable();conn.start()};$('[data-same]').onclick=()=>host('local');
 const driver={state:m,seatCount:n,start,close:()=>{},bind:fn=>broadcast=fn,control(seat,i){
  if(m.phase==='guard'&&seat===m.defender&&[-1,-.5,0,.5,1].includes(i?.guard)){guard=i.guard;openShot()}
  else if(m.phase==='aim'&&seat===m.shooter){if(i?.preview)preview(i);else shoot(i)}
 }};
 conn=hostRoom(code,defaults,v=>{
  if(serial!==session)return;
  const previous=joined;joined=v.seats;
  if(m.phase==='lobby'){
   $('.seats').innerHTML=m.teams.map((t,j)=>`<div class="seat">${esc(t.name)}<em>${joined[j]?'Redo':'Väntar'}</em></div>`).join('');
   $('[data-start]').disabled=!joined.every(Boolean);
  }else if(m.phase==='aim'&&previous[m.shooter]!==joined[m.shooter])controls();
 },status=>{if(session===serial&&$('[role=status]'))$('[role=status]').textContent=status==='ready'?'Rummet är öppet':'Återansluter… Kontrollera nätverket eller välj samma skärm.'},driver);
}
function results(m,solo){
 dispose?.();dispose=null;cancelAnimationFrame(raf);
 const winners=m.active.map(i=>m.teams[i].name),single=winners.length===1;
 const scores=m.teams.map((t,i)=>5*t.shots.slice(0,m.series.length).filter(Boolean).length+(single&&m.active.includes(i)?5:0));
 const t=m.teams[0],title=solo?t.goals+' av '+t.shots.length+' mål':single?esc(winners[0])+' vinner':'Delad seger';
 cue(title.replace(/&amp;/g,'&'));
 let best='';
 if(solo){try{const key='dgn-strike-'+sport;const record=Math.max(t.goals,Number(localStorage.getItem(key))||0);localStorage.setItem(key,record);best='Personbästa på enheten · '+record}catch{}}
 root.innerHTML=`<section class="page stack"><article class="board stack"><small>Slutresultat &nbsp; / &nbsp; ${sports[sport]}</small><h2>${title}</h2>
 ${m.teams.map((t,i)=>({t,i})).sort((a,b)=>b.t.goals-a.t.goals).map(({t,i})=>`<div class="seat"><span>${esc(t.name)} <span class="stars">${t.shots.map(v=>v?'●':'○').join(' ')}</span></span><em>${t.goals} mål${embedded&&!solo?' · +'+scores[i]+' p':''}</em></div>`).join('')}
 <p>${best||'Fylld cirkel betyder mål. Tom cirkel betyder miss.'}</p>
 <div class="row">${embedded&&!solo?'<button class="primary" data-points>För över poäng till quizet</button>':''}<button data-${solo?'solo':'tv'}>Spela igen</button>${back}</div></article></section>`;
 if($('[data-points]'))$('[data-points]').onclick=()=>parent.postMessage({type:'dgn-strike',scores},location.origin);
}
function phone(code){
 clear();let seat=null,v,key='',offset=0,unbind,hold,feedback='';
 root.innerHTML='<div class="phone"><section class="stack"><small>Destination Game Night · Mobilkontroll</small><p id="net">Ansluter…</p><div class="stack" id="screen"></div></section></div>';
 const screen=$('#screen');
 function draw(){
  if(!v)return;
  if(v.game!=='skott'){screen.textContent='Öppna QR-koden som visas i Straffduellen.';return}
  const next=[v.round,v.phase,seat,...(seat===null?v.seats:[]),feedback].join('|');
  if(next===key)return;
  key=next;unbind?.();unbind=null;
  if(seat===null){
   screen.innerHTML='<h2>Välj ditt lag</h2>'+v.teams.map((t,i)=>`<button data-seat="${i}" ${v.seats[i]||v.phase!=='lobby'?'disabled':''}>${esc(t.name)} ${v.seats[i]?'· upptaget':''}</button>`).join('')+'<p>'+esc(feedback)+'</p>';
   screen.querySelectorAll('button').forEach(el=>el.onclick=()=>{enable();conn.claim(Number(el.dataset.seat));el.disabled=true});
   return;
  }
  const team=v.teams[seat],who=esc(team.name),shooter=esc(v.teams[v.shooter]?.name);
  let html=`<small>${who} &nbsp; / &nbsp; ${team.goals} mål &nbsp; <span class="clock"></span></small>`;
  if(v.phase==='lobby')html+='<h2>Du är med</h2><p>Följ storbilden. Håll mobilen vaken tills det är din tur.</p>';
  if(v.phase==='end')html+='<h2>'+ (v.active.includes(seat)?(v.active.length>1?'Delad seger!':'Ni vann!'):'Tävlingen är slut')+'</h2>';
  if(v.phase==='guard')html+=seat===v.defender?
    '<h2>Rädda skottet</h2><p>Välj var du täcker, sett från skytten. Ditt val är hemligt.</p><div class="zones">'+
    [[-1,'Högt vänster'],[0,'Mitten'],[1,'Högt höger'],[-.5,'Lågt vänster'],[.5,'Lågt höger']].map(([d,label])=>`<button data-guard="${d}">${label}</button>`).join('')+'</div>':
    '<h2>'+(seat===v.shooter?'Gör dig redo':shooter+' skjuter')+'</h2><p>Målvakten väljer sida.</p>';
  if(v.phase==='aim')html+=seat===v.shooter?'<h2>'+fixtures[v.s].sport+' · Skjut!</h2>'+pad():'<h2>'+shooter+' skjuter</h2><p>Följ storbilden.</p>';
  if(v.phase==='shot'||v.phase==='timeout')html+='<h2>'+shooter+'</h2><p>Se utfallet på storbilden.</p>';
  screen.innerHTML=html;
  function submit(i){
   if(hold===v.round+'|'+v.phase)return;
   hold=v.round+'|'+v.phase;const turn=v.round,phase=v.phase;
   conn.control(i,turn);scribe();
   function scribe(){
    if(!v||v.phase!==phase||v.round!==turn)return;
    screen.innerHTML='<h2>Val skickat</h2><p>Följ storbilden.</p>';
    setTimeout(()=>{if(v?.round===turn&&v.phase===phase){conn?.control(i,turn);scribe()}},900);
   }
  }
  screen.querySelectorAll('[data-guard]').forEach(el=>el.onclick=()=>submit({guard:Number(el.dataset.guard)}));
  if($('.target')){
   let sent=0;
   unbind=input($('.target'),v.s,submit,i=>{
    if(i&&performance.now()-sent>140){
     sent=performance.now();
     conn.control({...i,preview:true},v.round);
    }
   });
  }
 }
 pulse=setInterval(()=>{if($('.clock')&&v?.deadline&&['guard','aim'].includes(v.phase))$('.clock').textContent=Math.max(0,Math.ceil((v.deadline-Date.now()-offset)/1000))+' s'},150);
 dispose=()=>{unbind?.();v=null};
 conn=joinRoom(code,msg=>{
  if(msg.type==='claimed'){seat=msg.seat;feedback=''}
  if(['notice','replaced'].includes(msg.type)){seat=null;feedback=msg.message||'Platsen är öppen på en annan mobil.'}
  if(msg.type==='state'){v=msg.view;offset=v.now-Date.now()}
  draw();
 },status=>$('#net').textContent=status==='connected'?'Ansluten till TV:n':'Ansluter till TV:n…');
}
async function trailer(){
 enable();clear();const session=serial;
 root.innerHTML='<section class="stage"><div class="feed"><canvas></canvas><div class="top">'+back+'<a class="btn quiet" href="straffduellen.mp4">Öppna MP4</a><button data-full>Helskärm</button></div></div></section>';
 const music=new Audio('music.m4a');
 const playback=music.play().catch(()=>{});
 dispose=()=>music.pause();
 const {film}=await import('./film.js');if(session!==serial)return;
 const clip=await film($('canvas'));if(session!==serial)return;
 await playback;if(session!==serial)return;
 if(music.readyState>0)music.currentTime=0;
 const t0=performance.now();
 function frame(t){
  if(session!==serial)return;
  const time=music.paused?(t-t0)/1000:music.currentTime;
  if(time>=27){menu();return}
  clip.frame(time);raf=requestAnimationFrame(frame);
 }
 raf=requestAnimationFrame(frame);
}
root.addEventListener('click',e=>{
 const d=e.target.closest('button')?.dataset;if(!d)return;
 if('home'in d)menu();
 if('info'in d)info();
 if('tv'in d)setup();
 if('tab'in d){const inSetup=Boolean($('.seats'));if(inSetup)saveNames();sport=+d.tab;inSetup?setup():menu()}
 if('film'in d){
  const turn=serial+1;
  trailer().catch(()=>{
   if(serial!==turn)return;
   clear();
   root.innerHTML='<section class="page stack">'+back+'<h2>Spela filmen</h2><video controls playsinline preload="metadata" style="width:100%;max-height:68dvh" src="straffduellen.mp4"></video><a href="straffduellen.mp4">Öppna MP4 direkt</a></section>';
  });
 }
 if('solo'in d)host('solo');
 if('host'in d)host('remote');
 if('local'in d)host('local');
 if('full'in d)full();
 if('sound'in d)e.target.textContent=mute()?'Ljud av':'Ljud på';
 if('exit'in d)parent.postMessage({type:'dgn-exit'},location.origin);
});
if(isRoomCode(params.get('room')))phone(params.get('room'));
else if(studioSolo)host('local');
else if(embedded||params.has('tv'))setup();
else menu();
