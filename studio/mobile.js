import {createVirtualCamera} from './background.js?v=smooth-studio1';
import {FIXTURES} from '../football/data.js';

const QUESTIONS_MS = 15_000;
const MIN_QUESTION_MS = 6100;
const escape = text => String(text).replace(/[&<>"']/g, char => ({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;',
})[char]);

export function openMobileStudio(app, createStudio) {
  const stylesheet=document.createElement('link');
  stylesheet.rel='stylesheet';
  stylesheet.href='./studio/mobile.css';
  document.head.append(stylesheet);
  document.body.className='mobile-studio-view';
  app.innerHTML=`<main class="mobile-studio">
    <header class="mobile-masthead"><img src="assets/olearys-original.jpg" width="100" height="36" alt="O’Learys">
      <a href="?view=auto">Destination Game Night</a></header>
    <div class="mobile-header"><h1>Mobilstudion</h1><p>Spela själv eller med fyra lag i studion. Programbilden, kameran och resultatet blir en film.</p></div>
    <section class="mobile-play" data-mobile-play></section>
    <section class="dgn-football mobile-football" data-mobile-football hidden></section>
    <p class="mobile-notice" data-mobile-notice role="status" hidden></p>
    <div data-mobile-production></div>
  </main>`;
  const controls=app.querySelector('[data-mobile-play]');
  const notice=app.querySelector('[data-mobile-notice]');
  const production=app.querySelector('[data-mobile-production]');
  const footballPanel=app.querySelector('[data-mobile-football]');
  let state=DGN.create(['Ditt lag','Nord','Syd','Väst']);
  let step='setup';
  let playMode='solo';
  let activeTeam=1;
  let facing='user';
  let microphone=true;
  let cameraReady=false;
  let backdrop=true;
  let backdropState='idle';
  let busy=false;
  let chosen=null;
  let stageTimer;
  let selectionTimer;
  let advanceAllowed=0;
  let football;
  let footballResult;
  let footballRound=0;
  let footballScores=[];
  let wakeLock;
  const studio=createStudio(path=>path, showNotice, {mobile:true});
  studio.mount(production);
  studio.update(DGN.view(state,0));
  const backdropText={
    idle:'', loading:'Förbereder personfriläggning… Kameran tonas in i studion under tiden.',
    ready:'Studiobakgrunden är aktiv och följer med i programfilen.',
    fallback:'Personfriläggningen är inte tillgänglig. Kameran tonas in i programbilden.',
  };
  const preparingBackdrop=()=>backdrop && cameraReady && backdropState==='loading';
  const startLabel=()=>preparingBackdrop()?'Förbereder studion…':cameraReady?'Spela och spela in':'Spela in utan kamera';
  function updateBackdrop(status) {
    backdropState=status;
    const badge=controls.querySelector('[data-backdrop-status]');
    if (badge) badge.textContent=backdropText[status];
    const start=controls.querySelector('[data-mobile="start"]');
    if (start && !busy) {
      start.disabled=preparingBackdrop();
      start.textContent=startLabel();
    }
  }
  studio.setVirtualBackdrop(backdrop,createVirtualCamera,updateBackdrop);
  const previewIntro=()=>DGN.view(DGN.reduce(state,{type:'INTRO'}),0);
  studio.prepareFilm(previewIntro());

  function showNotice(message) {
    notice.hidden=!message;
    notice.textContent=message;
  }
  function mark(action, time=Date.now()) {
    state=DGN.reduce(state,action,time);
    studio.update(DGN.view(state,0,time));
  }
  const realTeams=()=>playMode==='teams';
  function ownLabel() { return realTeams() ? state.teams[activeTeam-1].name : 'Ditt lag'; }
  function render() {
    const view=DGN.view(state,activeTeam);
    const now=Date.now();
    const card=view.card;
    let html;
    if (step==='setup') {
      html=`<h2>Kamera och ljud</h2>
        <p>${new URLSearchParams(location.search).get('uhd')==='1'?'4K kräver hög prestanda och cirka 200 MB per minut. <a style="color:white" href="?view=studio">Byt till HD</a>':'HD · <a style="color:white" href="?view=studio&uhd=1">Välj inspelning i 4K</a>'}</p><label>Vilka spelar?
        <select data-mobile-mode ${busy?'disabled':''}><option value="solo" ${realTeams()?'':'selected'}>Jag spelar mot tre datorlag</option>
          <option value="teams" ${realTeams()?'selected':''}>Fyra lag i studion</option></select></label>
        <p>${cameraReady ? 'Kameran är redo. Kontrollera utsnittet i programbilden.' : 'Välj kamera och tillåt åtkomst i Safari.'}</p>
        <div class="mobile-actions"><button data-mode-camera="user" aria-pressed="${cameraReady && facing==='user'}" ${busy?'disabled':''}>Främre kameran</button>
        <button data-mode-camera="environment" aria-pressed="${cameraReady && facing==='environment'}" ${busy?'disabled':''}>Bakre kameran</button></div>
        <label><input type="checkbox" data-mobile-mic ${microphone?'checked':''} ${busy?'disabled':''}> Spela in mikrofonen</label>
        <label><input type="checkbox" data-mobile-background ${backdrop?'checked':''} ${busy?'disabled':''}> Virtuell studiobakgrund</label>
        <p data-backdrop-status role="status">${backdropText[backdropState]}</p>
        <button class="mobile-primary" data-mobile="start" ${busy||preparingBackdrop()?'disabled':''}>${busy?'Förbereder…':startLabel()}</button>`;
    } else if (step==='intro') html='<h2>Vinjett</h2><p>Inspelningen är igång. Första ledtråden kommer strax.</p>';
    else if(step==='strike') {
      html='<h2>Straffduellen</h2><p>Spelbilden och kameran följer med i inspelningen.</p><button data-mobile="football-skip">Avbryt och fortsätt quizet</button>';
    }
    else if (step==='bonus') {
      const current=realTeams()?state.teams[footballRound].name+' · anfall '+(footballRound+1)+'/4':'Spela som IK Sirius';
      html=`<p class="mobile-kicker">Slutomgången · ${escape(current)}</p><h2>${footballResult?'Anfallet är klart':'Guldet på spel'}</h2>
      ${footballResult ? `<p>${escape(footballScores.map(x=>x.name+' '+x.points+' p').join(' · '))}</p>
        <button class="mobile-primary" data-mobile="football-next">${realTeams()&&footballRound<3?'Nästa lag':'Fortsätt quizet'}</button>`
        : '<p>Styr på planen och håll inne Skjut för mer kraft.</p><button data-mobile="football-skip">Fortsätt till quizet</button>'}`;
    } else if (view.phase==='podium' || step==='saved') {
      const ranking=[...state.teams].sort((a,b)=>b.score-a.score);
      const winner=ranking.filter(team=>team.score===ranking[0].score).map(team=>escape(team.name)).join(' & ');
      html=`<p class="mobile-kicker">${step==='saved'?'Programmet är klart':'Finalresultat'}</p><h2>${winner} · ${ranking[0].score} poäng</h2>
        <ul class="mobile-ranking">${ranking.map(team=>`<li><b>${escape(team.name)}</b><span>${team.score} p</span></li>`).join('')}</ul>
        <p>${step==='saved' && studio.hasFilm() ? 'Spela upp, dela eller spara filmen under Programbild.' : 'Slutresultatet spelas in och filmen färdigställs automatiskt.'}</p>
        ${step==='saved'?'<a class="mobile-button" href="?view=studio">Spela ett nytt program</a>':''}`;
    } else if (step==='stopped') {
      html=`<h2>Inspelningen avslutades tidigt</h2><p>${studio.hasFilm()?'Delen som spelades in finns under Programbild.':'Ingen färdig film kunde skapas.'}</p>
        <a class="mobile-button" href="?view=studio">Börja om</a>`;
    } else if (card && DGN.TIMED.has(view.phase)) {
      const locked=view.answers[activeTeam]?.locked;
      const opened=now>=view.opensAt;
      html=`<p class="mobile-kicker">${card.stage?`Ledtråd ${card.stage}/3 · ${card.value} poäng`:`Fråga ${card.number}/${card.count} · ${escape(card.category)}`} <span data-mobile-clock></span></p>
        <h2>${escape(card.clue || card.question)}</h2>
        ${realTeams()?`<div class="mobile-team-tabs" aria-label="Välj lag">${view.teams.map(team=>`
          <button data-mobile-team="${team.id}" aria-pressed="${activeTeam===team.id}"
            ${view.answers[team.id]?.locked?'disabled':''}>${escape(team.name)}${view.answers[team.id]?.locked?' ✓':''}</button>`).join('')}</div>`:''}
        ${locked?'<p role="status">Ditt svar är låst.</p>':choiceButtons(card.options,!opened||now>=view.deadline)}
        <div class="mobile-actions">
          ${!locked?`<button class="mobile-primary" data-mobile="lock" ${!opened||chosen===null||now>=view.deadline?'disabled':''}>Lås svaret</button>`:''}
          ${card.stage&&card.stage<3&&!locked?`<button data-mobile="next" ${busy||now<advanceAllowed?'disabled':''}>Nästa ledtråd</button>`:''}
        </div>`;
    } else if (card) {
      const destination=view.phase==='destination_result';
      html=`<p class="mobile-kicker">${destination?'Resmålet är avslöjat':'Facit'}</p><h2>${escape(card.options[card.correct])}</h2>
        ${card.fact?`<p>${escape(card.fact)}</p>`:''}
        <p>${realTeams()?view.teams.map(team=>escape(team.name)+' '+team.score+' p').join(' · '):'Ditt lag · '+view.teams[0].score+' poäng'}</p>
        ${view.phase==='q3_result'?'<button class="mobile-primary" data-mobile="strike" '+(busy||now<advanceAllowed?'disabled':'')+'>Spela Straffduellen</button>':''}
        <button data-mobile="${view.phase==='q3_result'?'bonus':'next'}" ${busy||now<advanceAllowed?'disabled':''}>${view.phase==='q3_result'?'Spela Slutomgången':'Nästa moment'}</button>`;
    }
    const focus=document.activeElement?.dataset.mobile;
    controls.innerHTML=html || '<p>Förbereder nästa scen…</p>';
    if (focus==='lock'||focus==='bonus-lock') controls.querySelector(`[data-mobile="${focus}"]`)?.focus({preventScroll:true});
    updateClock();
  }
  function choiceButtons(options, disabled=false) {
    return `<div class="mobile-choices" role="group" aria-label="Välj svar">${options.map((option,i)=>
      `<button data-mobile-choice="${i}" aria-pressed="${chosen===i}" ${disabled?'disabled':''}>${escape(option)}</button>`).join('')}</div>`;
  }
  function updateClock() {
    const clock=controls.querySelector('[data-mobile-clock]');
    if (!clock || !state.deadline) return;
    const label=Date.now()<state.opensAt?'Vinjett':Math.max(0,Math.ceil((state.deadline-Date.now())/1000))+' s';
    if (clock.textContent!==label) clock.textContent=label;
  }
  async function keepAwake() {
    if (step==='setup' || !studio.recording() || wakeLock && !wakeLock.released) return;
    try { wakeLock=await navigator.wakeLock?.request('screen'); } catch {}
  }
  async function finalize() {
    clearTimeout(stageTimer);
    clearTimeout(selectionTimer);
    if (studio.recording()) await studio.stop();
    closeFootball();
    studio.disconnectPhone();
    step=studio.hasFilm()?'saved':'stopped';
    wakeLock?.release().catch(()=>{});
    render();
  }
  function scheduleRender(time) {
    clearTimeout(selectionTimer);
    selectionTimer=setTimeout(render, Math.max(0,time-Date.now()+30));
  }
  async function advance(first=false) {
    if (busy) return;
    busy=true;
    clearTimeout(stageTimer);
    clearTimeout(selectionTimer);
    chosen=null;
    render();
    const action={type:first?'START':'NEXT'};
    const candidate=DGN.reduce(state,action);
    await studio.prepareFilm(DGN.view(candidate,0));
    const now=Date.now();
    state=DGN.reduce(state,action,now);
    if (state.deadline) state.deadline=state.opensAt+(realTeams()?28_000:QUESTIONS_MS);
    activeTeam=state.teams.find(team=>!state.answers[DGN.roundKey(state.phase)]?.[team.id])?.id || 1;
    studio.update(DGN.view(state,0,now));
    step='quiz';
    busy=false;
    advanceAllowed=now+(state.deadline?MIN_QUESTION_MS:state.phase==='destination_result'?12_000:3200);
    if (state.deadline) {
      scheduleRender(state.opensAt);
      // A second render enables the skip button once its clue has aired.
      setTimeout(()=>{if (state.phase===candidate.phase) render();},MIN_QUESTION_MS+40);
      const answers=state.answers[DGN.roundKey(state.phase)];
      const ready=realTeams()?state.teams.every(team=>answers[team.id]):Boolean(answers[1]);
      stageTimer=setTimeout(advance, ready ? MIN_QUESTION_MS+35 : state.deadline-now+35);
    } else if (state.phase==='podium') stageTimer=setTimeout(finalize,7400);
    else scheduleRender(advanceAllowed);
    render();
  }
  function placeAnswer() {
    if (chosen===null || !DGN.TIMED.has(state.phase) || busy) return;
    try {
      mark({type:'LOCK',team:activeTeam,choice:chosen});
      const card=DGN.view(state,activeTeam).card;
      const answers=()=>state.answers[card.key];
      if (!realTeams() && (!card.stage || card.stage===3)) for (const team of state.teams.slice(1)) {
        if (!answers()[team.id]) mark({type:'LOCK',team:team.id,choice:Math.floor(Math.random()*4)});
      }
      chosen=null;
      const nextTeam=realTeams() && state.teams.find(team=>!answers()[team.id]);
      if (nextTeam) activeTeam=nextTeam.id;
      else {
        clearTimeout(stageTimer);
        stageTimer=setTimeout(advance,Math.max(350,advanceAllowed-Date.now()));
      }
      render();
    } catch (error) { showNotice(error.message); }
  }
  function closeFootball() {
    studio.setFootball(null);
    football?.destroy();
    football=null;
    footballPanel.hidden=true;
    footballPanel.replaceChildren();
  }
  function startStrike(){
    closeFootball();
    step='strike';render();
    const frame=document.createElement('iframe');
    const url=new URL('../shootout/',import.meta.url);
    url.searchParams.set('program',realTeams()?'studio':'solo');
    state.teams.forEach(t=>url.searchParams.append('lag',t.name));
    frame.src=url.href;
    frame.title='Straffduellen';
    frame.allow='autoplay; fullscreen; clipboard-write; web-share';
    frame.style='display:block;width:100%;height:90dvh;border:0';
    footballPanel.hidden=false;
    footballPanel.append(frame);
    let label='Karlstad · Matchstart';
    studio.setFootball(()=>({strike:true,label,surface:frame.contentDocument?.querySelector('canvas')}));
    const receive=event=>{
      if(event.origin!==location.origin||event.source!==frame.contentWindow||step!=='strike')return;
      const data=event.data;
      if(data?.type==='dgn-cue'){
        label=data.label;
        if(data.goal)studio.footballCue('Mål');
      }
      if(data?.type==='dgn-strike'){
        mark({type:'SHOOTOUT',scores:data.scores});
        finishFootball();
      }else if(data?.type==='dgn-exit')finishFootball();
    };
    window.addEventListener('message',receive);
    football={destroy(){window.removeEventListener('message',receive)}};
    footballPanel.scrollIntoView({block:'start'});
  }
  async function startFootball() {
    step='bonus';footballResult=null;
    render();
    closeFootball();
    footballPanel.hidden=false;
    footballPanel.innerHTML='<p>Laddar Gamla Ullevi…</p>';
    const css=new URL('../football/style.css',import.meta.url);
    if(!document.querySelector('[data-studio-football-style]')){
      const style=document.createElement('link');
      style.rel='stylesheet';style.href=css.href;style.dataset.studioFootballStyle='';
      document.head.append(style);
    }
    try {
      const {mountMatch}=await import('../football/match-ui.js');
      if(step!=='bonus')return;
      const name=realTeams()?state.teams[footballRound].name:'Ditt lag';
      football=mountMatch(footballPanel,{fixture:FIXTURES[0],tv:true,capture:true,contestant:name,
        onEvent:studio.footballCue,onFinish(view){
          footballResult=view.result;
          const points=view.result.score[0]>0?3:view.result.stats[0].on>0?1:0;
          footballScores.push({name,points});
          render();
        },
      });
      studio.setFootball(football.view);
      footballPanel.scrollIntoView({block:'nearest'});
    } catch {showNotice('3D-planen kunde inte starta här. Fortsätt till quizet.');}
  }
  function finishFootball() {
    closeFootball();
    step='quiz';
    advance();
  }
  controls.addEventListener('change',async event=>{
    if (event.target.matches('[data-mobile-mode]')) {
      playMode=event.target.value;
      state=DGN.create(realTeams()?['Lag 1','Lag 2','Lag 3','Lag 4']:['Ditt lag','Nord','Syd','Väst']);
      studio.update(DGN.view(state,0));
      render();
      return;
    }
    if (event.target.matches('[data-mobile-background]')) {
      backdrop=event.target.checked;
      studio.setVirtualBackdrop(backdrop,createVirtualCamera,updateBackdrop);
      if (!backdrop) updateBackdrop('idle');
      return;
    }
    if (!event.target.matches('[data-mobile-mic]')) return;
    microphone=event.target.checked;
    if (cameraReady) await connectCamera(facing);
  });
  async function connectCamera(nextFacing) {
    if (busy) return;
    busy=true;
    cameraReady=false;
    facing=nextFacing;
    updateBackdrop('idle');
    showNotice('');
    render();
    try {
      await studio.connectPhone({facing,microphone});
      cameraReady=true;
    } catch (error) {
      showNotice(error.name==='NotAllowedError' ? 'Safari har inte gett sidan kamera- eller mikrofonåtkomst. Tillåt åtkomst i webbplatsinställningarna och försök igen.' : (error.message || 'Kameran kunde inte starta.'));
    } finally { busy=false;render(); }
  }
  async function startShow() {
    busy=true;
    showNotice('');
    render();
    try {
      await studio.start();
      step='intro';
      await studio.prepareFilm(previewIntro());
      mark({type:'INTRO'});
      keepAwake();
      stageTimer=setTimeout(()=>advance(true),7500);
    } catch (error) {
      showNotice(error.message || 'Inspelningen kunde inte starta.');
      if (studio.recording()) await studio.stop();
      step='setup';
    } finally { busy=false;render(); }
  }
  controls.addEventListener('click',async event=>{
    const button=event.target.closest('button');
    if (!button || button.disabled || busy) return;
    if (button.dataset.modeCamera) { await connectCamera(button.dataset.modeCamera); return; }
    if (button.dataset.mobileTeam) { activeTeam=Number(button.dataset.mobileTeam);chosen=null;render();return; }
    if (button.dataset.mobileChoice!==undefined) {
      chosen=Number(button.dataset.mobileChoice);
      render();
      controls.querySelector(`[data-mobile-choice="${chosen}"]`)?.focus({preventScroll:true});
      return;
    }
    switch (button.dataset.mobile) {
      case 'start': await startShow(); break;
      case 'next': await advance(); break;
      case 'lock': placeAnswer(); break;
      case 'strike': startStrike();break;
      case 'bonus': footballRound=0;footballScores=[];await startFootball();break;
      case 'football-next':
        if(realTeams()&&footballRound<3){footballRound++;await startFootball();}
        else finishFootball();
        break;
      case 'football-skip': finishFootball();break;
    }
  });
  document.addEventListener('visibilitychange',()=>{
    if (document.visibilityState==='visible' && studio.recording()) {
      keepAwake();
      showNotice('Håll Mobilstudion öppen under inspelningen. Bakgrundsläge kan pausa kamera och ljud.');
    }
  });
  setInterval(()=>{
    if (step==='quiz') updateClock();
    if (['intro','quiz','bonus','strike'].includes(step) && !studio.recording() &&
        !production.querySelector('[data-monitor]')?.textContent.includes('SLUTFÖR')) {
      if (state.phase==='podium') finalize();
      else {
        clearTimeout(stageTimer);clearTimeout(selectionTimer);
        closeFootball();
        studio.disconnectPhone();
        step='stopped';render();
      }
    }
  },300);
  render();
}
