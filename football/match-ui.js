import {TACTICS} from './data.js';
import {begin,createMatch,enqueue,FIXED_STEP,minute,publicResult,setTactic,step} from './engine.js';
import {createScene} from './scene.js';
import {attachControls} from './controls.js';

export const clean = text=>String(text).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
export const decimal = value=>value.toFixed(2).replace('.',',');
export const teamNames = fixture=>[fixture.home,fixture.away];
export const historicalStats = fixture=>[
  ['Bollinnehav',fixture.possession.map(x=>x+' %')],
  ['Skott',fixture.shots],
  ['xG (FotMob)',fixture.xg.map(decimal)],
];
function anchors(fixture){
  return `<a href="${fixture.source}" target="_blank" rel="noopener">Matchstatistik · FotMob ↗</a>`;
}
export function archiveMarkup(fixture){
  return `<section class="dgn-archive"><div class="dgn-archive-title"><div><p class="dgn-eyebrow">Verkligt slutresultat · 29 nov 2026</p>
  <h2>${fixture.home} <b>${fixture.score.join('–')}</b> ${fixture.away}</h2></div></div>
  <p>${fixture.report}</p><div class="dgn-match-numbers">${historicalStats(fixture).map(([label,score])=>
    `<div><b>${score[0]}</b><span>${label}</span><b>${score[1]}</b></div>`).join('')}</div>
  ${anchors(fixture)}${fixture.reportSource?` <a href="${fixture.reportSource}" target="_blank" rel="noopener">Matchreferat ↗</a>`:''}</section>`;
}
export function simulatedMarkup(fixture,result,order){
  const one=order.indexOf(0),two=order.indexOf(1);
  const rows=[
    ['Bollinnehav',result.stats.map(s=>s.ball+' %')],
    ['Skott',result.stats.map(s=>s.shots)],
    ['Skott på mål',result.stats.map(s=>s.on)],
    ['Passningar',result.stats.map(s=>s.complete+'/'+s.passes)],
  ];
  return `<section class="dgn-archive dgn-comparison"><p class="dgn-eyebrow">Ditt spelresultat</p>
    <h2>${fixture.home} <b>${result.score[one]}–${result.score[two]}</b> ${fixture.away}</h2>
    <div class="dgn-match-numbers">${rows.map(([label,values])=>`<div><b>${values[one]}</b><span>${label}</span><b>${values[two]}</b></div>`).join('')}</div>
    </section>`;
}
function createAmbience() {
  let ac;
  let crowd;
  let sound=false;
  async function toggle(){
    sound=!sound;
    try {
      if(!ac)ac=new (window.AudioContext||window.webkitAudioContext)();
      if(sound){
        await ac.resume();cue('whistle');
        crowd ||= fetch(new URL('../assets/audience.mp3',import.meta.url)).then(r=>r.arrayBuffer()).then(buf=>ac.decodeAudioData(buf)).catch(()=>null);
      }
    } catch {sound=false;}
    return sound;
  }
  function cue(name) {
    if(!sound||!ac||ac.state!=='running')return;
    const when=ac.currentTime;
    const osc=ac.createOscillator(),gain=ac.createGain();
    let stops=.18;
    if(name==='kick'){osc.type='triangle';osc.frequency.setValueAtTime(141,when);osc.frequency.exponentialRampToValueAtTime(61,when+.11);}
    else if(name==='goal'){osc.frequency.setValueAtTime(440,when);osc.frequency.setValueAtTime(660,when+.12);stops=.37;}
    else{osc.type='sine';osc.frequency.setValueAtTime(1850,when);osc.frequency.setValueAtTime(2100,when+.07);}
    gain.gain.setValueAtTime(.055,when);gain.gain.exponentialRampToValueAtTime(.001,when+stops);
    osc.connect(gain).connect(ac.destination);osc.start(when);osc.stop(when+stops+.02);
    if(name==='goal') crowd?.then(buffer=>{
      if(!buffer||!sound||ac.state!=='running')return;
      const clip=ac.createBufferSource(),mix=ac.createGain();
      clip.buffer=buffer;mix.gain.value=.19;
      clip.connect(mix).connect(ac.destination);clip.start(0,0,Math.min(2.4,buffer.duration));
    });
  }
  return {toggle,cue,dispose(){ac?.close().catch(()=>{});}};
}
export function mountMatch(root,{
  fixture,tv=false,full=false,capture=false,contestant='',remote=false,autostart=false,onFinish=()=>{},onEvent=()=>{},
}){
  const m=createMatch(fixture,{tv,full});
  const names=teamNames(fixture);
  root.classList.add('dgn-match');
  root.innerHTML=`<div class="dgn-stage"><canvas class="dgn-game-canvas" aria-label="Fotbollsmatch på en tredimensionell plan"></canvas>
    <div class="dgn-match-top"><div class="dgn-score">
      <span class="dgn-clock" data-clock>${full?0:fixture.minute}′</span><strong>${fixture.short[0]}</strong><b data-score>${full?'0–0':fixture.start.join('–')}</b><strong>${fixture.short[1]}</strong>
    </div><span class="dgn-stage-label">${contestant?clean(contestant):'SPELSCENARIO'}</span></div>
    <div class="dgn-incident" data-incident hidden></div>
    <div class="dgn-kickoff" data-kickoff><p class="dgn-eyebrow">${clean(fixture.arena)}</p><h2>${clean(contestant||fixture.caption)}</h2>
      <p>${remote?'Mobilerna styr tur för tur. Matchen visas här.':'Du spelar som '+clean(names[fixture.controlled])+'.'}</p><button class="dgn-primary" data-start>Starta matchen</button></div>
    <canvas class="dgn-radar" data-radar width="158" height="98" aria-hidden="true"></canvas>
    <div class="dgn-energy" aria-label="Spelarens ork"><i data-energy></i></div></div>
    <div class="dgn-match-controls"></div><div class="dgn-match-toolbar"><div class="dgn-tactics" role="group" aria-label="Taktik">${TACTICS.map(t=>`<button data-tactic="${t.id}" aria-pressed="${t.id==='wide'}">${t.name}</button>`).join('')}</div>
      <div class="dgn-broadcast-options"><button data-cam aria-pressed="false">Taktisk kamera</button><button data-sound aria-pressed="false">Ljud av</button></div></div>
    <p class="dgn-shape" data-shape></p>
    ${!remote?`<p class="dgn-keyboard">WASD/pilar styr · J passar · L djupled · håll K för skott · E pressar · Q byter spelare · Shift sprintar</p>`:''}
    <div class="dgn-results" data-results hidden></div>`;
  const elements=Object.fromEntries(['clock','score','incident','kickoff','radar','energy','shape','results'].map(id=>[id,root.querySelector('[data-'+id+']')]));
  const surface=root.querySelector('.dgn-game-canvas');
  const stage=root.querySelector('.dgn-stage');
  const context=elements.radar.getContext('2d');
  const controlsTarget=root.querySelector('.dgn-match-controls');
  let renderer;
  try {renderer=createScene(surface,fixture,m.teams,{capture});}
  catch (error) {
    root.innerHTML='<div class="dgn-load-error"><h2>3D-planen kunde inte starta</h2><p>Öppna spelet i Safari eller Chrome med WebGL 2.</p></div>';
    throw error;
  }
  const sounds=createAmbience();
  const listener=new AbortController();
  const observe={signal:listener.signal};
  let handle, controls, last=performance.now(), lag=0, refreshAt=0, priorEvent=-1, sent=false, tactical=false, paintedAt=0;
  const view=()=>({surface,fixture,order:m.teams,contestant,result:publicResult(m),tactic:m.tactic});
  function resize(){
    const w=stage.clientWidth||960,h=stage.clientHeight||540;
    const scale=capture&&w<680?680/w:1;
    renderer.resize(Math.round(w*scale),Math.round(h*scale));
  }
  const observer=new ResizeObserver(resize);observer.observe(stage);resize();
  function drawRadar(){
    context.clearRect(0,0,158,98);
    context.fillStyle='#15382edb';context.fillRect(0,0,158,98);
    context.strokeStyle='#98afa5';context.lineWidth=1;context.strokeRect(4,4,150,90);
    context.beginPath();context.moveTo(79,4);context.lineTo(79,94);context.stroke();
    context.beginPath();context.arc(79,49,12,0,2*Math.PI);context.stroke();
    for(const p of m.players){
      context.fillStyle=p.id===m.control?'#ffde82':p.side?'#f4ecdf':'#79c3ff';
      context.beginPath();context.arc(79+p.x*1.41,49+p.z*1.29,p.id===m.control?3.5:2.2,0,2*Math.PI);context.fill();
    }
    context.fillStyle='#fff';context.fillRect(77+m.ball.x*1.41,47+m.ball.z*1.29,4,4);
  }
  function labelShape(){
    const t=TACTICS.find(t=>t.id===m.tactic);
    elements.shape.textContent=`Med boll ${t.withBall} · Utan boll ${t.withoutBall} · ${t.hint}`;
    root.querySelectorAll('[data-tactic]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.tactic===m.tactic)));
  }
  labelShape();
  function start(){
    begin(m);elements.kickoff.hidden=true;sounds.cue('whistle');
  }
  function swapCamera(){
    tactical=!tactical;renderer.camera(tactical?'tactical':'broadcast');
    root.querySelector('[data-cam]').setAttribute('aria-pressed',String(tactical));
  }
  function input(vector){m.input=vector;}
  function play(action,power){enqueue(m,action,power);if(['pass','through','shoot'].includes(action))sounds.cue('kick');}
  if(!remote) controls=attachControls(controlsTarget,{movement:input,action:play,active:()=>m.phase==='play',tactical:swapCamera});
  root.addEventListener('click',async event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(button.hasAttribute('data-start'))start();
    if(button.hasAttribute('data-cam'))swapCamera();
    if(button.hasAttribute('data-sound')){
      const status=await sounds.toggle();
      button.textContent=status?'Ljud på':'Ljud av';
      button.setAttribute('aria-pressed',String(status));
    }
    if(button.dataset.tactic&&!remote){setTactic(m,button.dataset.tactic);labelShape();}
  },observe);
  if(remote)root.querySelector('.dgn-tactics').hidden=true;
  if(autostart)start();
  function frame(now){
    const delta=Math.min(.09,(now-last)/1000);
    last=now;lag+=delta;
    while(lag>=FIXED_STEP){step(m,FIXED_STEP);lag-=FIXED_STEP;}
    if(now-refreshAt>=75||m.serial!==priorEvent){
      refreshAt=now;
      const order=[m.teams.indexOf(0),m.teams.indexOf(1)];
      elements.score.textContent=order.map(i=>m.score[i]).join('–');
      elements.clock.textContent=m.phase==='finished'?'SLUT':minute(m)+'′';
      elements.energy.style.transform=`scaleX(${m.players[m.control].stamina})`;
      elements.incident.hidden=!m.notice||!m.event||m.phase==='finished';
      elements.incident.textContent=m.phase==='replay'?'REPRIS · '+m.event:m.event;
      drawRadar();
      if(m.serial!==priorEvent){
        if(m.event.startsWith('Mål')) sounds.cue('goal');
        if(m.event==='Slut')sounds.cue('whistle');
        if(m.event)onEvent(m.event);
        priorEvent=m.serial;
      }
    }
    if(!capture||now-paintedAt>=28||m.phase==='finished'){renderer.paint(m,now);paintedAt=now;}
    if(m.phase==='finished'&&!sent){
      sent=true;
      elements.results.hidden=false;
      if(!tv)elements.results.innerHTML=simulatedMarkup(fixture,publicResult(m),m.teams)+archiveMarkup(fixture);
      onFinish(view());
      return;
    }
    handle=requestAnimationFrame(frame);
  }
  handle=requestAnimationFrame(frame);
  return {
    view,input,play,start,
    tactic(id){setTactic(m,id);labelShape();},
    destroy(){observer.disconnect();listener.abort();cancelAnimationFrame(handle);controls?.destroy();sounds.dispose();renderer.destroy();root.replaceChildren();},
  };
}
