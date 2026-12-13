import {createMatch, LANES, lockPick, publicView, resolveRound, roleIndex, ROLES, ROUND_COUNT, startRound} from './rules.js';
import {createCode, hostRoom, isRoomCode, joinRoom} from './room.js?v=relay1';

const app = document.querySelector('#app');
const params = new URLSearchParams(location.search);
const code = params.get('room');
const names = params.getAll('lag');
const escape = text => String(text).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const titles = {block: 'Brytning!', save: 'Räddning!', goal: 'Mål!', miss: 'Inget avslut'};
const local = new URL(location.href);
local.search = '';
local.hash = '';
const matchName = 'Spela anfallet';
const embedded = Boolean(window.frameElement?.closest('dialog'));
if (embedded) document.body.dataset.embedded = '';
const roleOf = id => ROLES[roleIndex(id, view.round)];
let mode = 'menu';
let view;
let room;
let roomCode;
let status = '';
let seat = null;
let choice = null;
let choosingRound = -1;
let sending = false;
let sendGuard;
let notice = '';
let clockDelta = 0;
let soloMatch;
let audioContext;
let crowd;
let loadAudio;
let sound = false;
let lastSoundRound = -1;

function inviteLink() {
  const invite = new URL(local);
  invite.searchParams.set('room', roomCode);
  return invite.href;
}

function renderMenu() {
  return `<section class="hero"><p class="eyebrow">Destination Game Night · Fotboll</p>
    <h1>${matchName}</h1>
    <p>Slå passningen, läs motståndet, sikta på mål eller rädda. Fyra lag växlar roll efter varje anfall.</p>
    <div class="actions"><button data-action="solo">Spela själv</button><button class="secondary" data-action="host">Spela med fyra mobiler</button></div>
    ${notice ? `<p role="status">${escape(notice)}</p>` : ''}</section>`;
}
function inviteMarkup() {
  const url = inviteLink();
  const qr = typeof qrcode === 'function' && qrcode(0, 'M');
  if (qr) { qr.addData(url); qr.make(); }
  return `<section class="panel"><h2>Anslut mobilerna</h2>
    <p>Skanna koden eller dela länken. Välj ett lag på varje mobil.</p>
    ${qr ? `<img class="invite-img" src="${qr.createDataURL(5, 20)}" width="185" height="185" alt="QR-kod till matchrummet">` : ''}
    <div class="actions"><button class="secondary" data-action="share">Dela inbjudan</button></div>
    <a class="invite-link" href="${escape(url)}" target="_blank" rel="noopener">${escape(url)}</a>
    ${notice ? `<p role="status">${escape(notice)}</p>` : ''}</section>`;
}
function lobbySeats() {
  return `<ul class="seats">${view.teams.map(team => `<li style="--team:${team.color}"><b>${escape(team.name)}</b><i>${view.seats[team.id] ? 'Redo' : 'Väntar'}</i></li>`).join('')}</ul>`;
}
function renderHostLobby() {
  const ready = view.seats.filter(Boolean).length;
  return `<div class="lobby-grid"><section class="panel"><p class="eyebrow">Matchrum · ${ready}/4 lag</p>
    <h1 class="lobby-title">${matchName}</h1>
    ${lobbySeats()}
    <p aria-live="polite">${status === 'ready' ? 'Starta matchen när alla fyra lag är redo.' : 'Ansluter till matchtjänsten…'}</p>
    <div class="actions"><button data-action="start" ${ready === 4 ? '' : 'disabled'}>Starta matchen</button></div>
    </section>${inviteMarkup()}</div>`;
}
function renderJoinLobby() {
  const message = notice || (status === 'connected' ? 'Välj ditt lag.' : 'Söker efter matchrummet… Låt TV-vyn vara öppen.');
  if (seat !== null && status === 'connected') {
    return `<section class="panel"><p class="eyebrow">${escape(view?.teams[seat]?.name || 'Lag ' + (seat+1))}</p>
      <h1 class="lobby-title">Ni är med</h1><p>Vänta på att producenten startar matchen.</p></section>`;
  }
  return `<section class="panel"><p class="eyebrow">Anslut till matchen</p><h1 class="lobby-title">${matchName}</h1>
    <p aria-live="polite">${escape(message)}</p>
    ${status === 'connected' && view?.phase === 'lobby' ? `<ul class="seats">${view.teams.map(team =>
      `<li style="--team:${team.color}"><button class="secondary" data-action="claim" data-seat="${team.id}" ${view.seats[team.id] ? 'disabled' : ''}>
        <b>${escape(team.name)}</b><i>${view.seats[team.id] ? 'Upptagen' : 'Välj lag'}</i></button></li>`).join('')}</ul>` : ''}
    ${status === 'connected' && view && view.phase !== 'lobby' ? '<p>Matchen har börjat. Använd samma flik om ni redan valt ett lag.</p>' : ''}
    ${status !== 'connected' ? '<a class="button secondary" href="./?play=solo">Testa ensam</a>' : ''}</section>`;
}
function field() {
  const replay = view.replay;
  const laneY = [27, 50, 73];
  const passY = laneY[replay?.pass] ?? 50;
  const goalY = [40, 50, 60];
  const shotY = goalY[replay?.shot] ?? 50;
  const lastX = replay?.result === 'goal' ? 95 : replay?.result === 'save' ? 87 : replay?.result === 'block' ? 56 : replay?.pass !== null ? 68 : 24;
  const lastY = replay?.result === 'goal' || replay?.result === 'save' ? shotY : passY;
  const role = roleIndex(seat, view.round);
  const target = !replay && seat !== null && choice !== null
    ? [role < 2 ? (role === 0 ? 68 : 56) : 89, (role < 2 ? laneY : goalY)[choice]]
    : null;
  const positions = [[24,50], [56,laneY[replay?.block] ?? 60], [68,replay ? passY : 42], [87,goalY[replay?.save] ?? 50]];
  return `<div class="pitch ${replay ? 'replay' : ''}" aria-hidden="true">
    <div class="lines"><i class="center-circle"></i><i class="box left"></i><i class="box"></i></div><i class="goal"></i>
    ${view.teams.map(team => {
      const [x,y] = positions[roleIndex(team.id, view.round)];
      return `<span class="token" style="--team:${team.color};--x:${x}%;--y:${y}%">${team.id+1}</span>`;
    }).join('')}
    ${target ? `<i class="target" style="--x:${target[0]}%;--y:${target[1]}%"></i>` : ''}
    <i class="ball" style="--x:24%;--y:50%;--mx:${replay?.pass === null ? 24 : replay?.result === 'block' ? 56 : 68}%;--my:${passY}%;--fx:${lastX}%;--fy:${lastY}%"></i>
    ${replay ? '<span class="replay-tag">REPRIS</span>' : ''}</div>`;
}
function scoreboard() {
  return `<section class="scoreboard" aria-label="Matchpoäng">${view.teams.map(team => `<div class="score-card" style="--team:${team.color}">
      <b>${escape(team.name)}</b><strong>${team.score}</strong><small>${roleOf(team.id).title}${view.phase === 'turn' && view.locked.includes(team.id) ? ' · Klar' : ''}</small>
    </div>`).join('')}</section>`;
}
function replayText() {
  const {result, award} = view.replay;
  const story = {
    block: 'Försvaret läste passningen och bröt anfallet.',
    save: 'Målvakten läste skottet och räddade.',
    goal: 'Passningen gick fram och skottet satt.',
    miss: 'Anfallet hann inte till avslut.',
  }[result];
  const pointsText = view.teams.filter(team => award[team.id]).map(team =>
    escape(team.name) + ' +' + award[team.id]).join(' · ');
  return `<section class="panel result" role="status"><p class="eyebrow">Anfall ${view.round+1}</p>
    <h2>${titles[result]}</h2><p>${story}</p>${pointsText ? `<strong>${pointsText}</strong>` : ''}
    ${mode === 'solo' ? '<div class="actions"><button data-action="next">Fortsätt</button></div>' : ''}</section>`;
}
function phoneControls() {
  const role = roleOf(seat);
  const locked = view.locked.includes(seat);
  return `<section class="panel">
    <p class="eyebrow">${mode === 'solo' ? 'Provspel' : escape(view.teams[seat].name)} · ${role.verb}</p><h2>${role.title}</h2>
    ${locked ? '<p role="status">Draget är låst. Väntar på övriga lag.</p>' : `
      <p>${role.prompt}</p>
      <div class="choices" role="group" aria-label="Välj riktning">${LANES.map((lane, i) =>
        `<button class="secondary" data-action="choose" data-lane="${i}" aria-pressed="${choice === i}">${lane}</button>`).join('')}</div>
      <button class="lock" data-action="lock" ${choice === null || sending ? 'disabled' : ''}>${sending ? 'Låser…' : 'Lås draget'}</button>`}
    ${notice ? `<p role="status">${escape(notice)}</p>` : ''}</section>`;
}
function renderMatch() {
  return `<header class="match-heading"><div><p class="eyebrow">Bonusmatch · Anfall ${view.round+1} av ${ROUND_COUNT}</p>
      <h1>${matchName}</h1></div>${view.phase === 'turn' && view.deadline !== null ? '<div class="clock" aria-label="Tid kvar" data-clock></div>' : ''}</header>
    <div class="play-grid"><div>${field()}${scoreboard()}</div>
    ${view.phase === 'replay' ? replayText() : mode === 'host' ?
      `<section class="panel"><p class="eyebrow">Lagen gör sina drag</p><h2>Välj riktning</h2>
        <p>Varje lag låser sitt drag på mobilen. TV:n visar sedan hur anfallet slutar.</p>
        <strong class="locked-count">${view.locked.length} av 4 har låst</strong></section>` : phoneControls()}</div>
    ${mode === 'host' && status !== 'ready' ? '<p role="status">Matchrummet återansluter…</p>' : ''}
    ${mode !== 'join' ? `<div class="footer-actions"><button class="secondary sound" data-action="sound" aria-pressed="${sound}">Ljud ${sound ? 'på' : 'av'}</button></div>` : ''}`;
}
function renderFinish() {
  const rankings = [...view.teams].sort((a,b) => b.score-a.score);
  const high = rankings[0].score;
  const winners = rankings.filter(team => team.score === high).map(team => escape(team.name));
  return `<section class="panel"><p class="eyebrow">Slutresultat · Fyra anfall</p><h1 class="lobby-title">${winners.length === 1 ? winners[0] + ' vinner!' : 'Delad seger!'}</h1>
    ${winners.length > 1 ? `<p>${winners.join(' · ')}</p>` : ''}
    <ul class="seats">${rankings.map(team => `<li style="--team:${team.color}"><b>${escape(team.name)}</b><strong>${team.score} poäng</strong></li>`).join('')}</ul>
    <div class="actions">${mode === 'solo' ? '<button data-action="solo">Spela igen</button>' :
      mode === 'host' ? '<a class="button" href="./">Ny match</a>' : ''}
      ${embedded ? '<button class="secondary" data-action="exit">Fortsätt quizet</button>' :
        '<a class="button secondary" href="../?view=auto">Till TV-demon</a>'}</div></section>`;
}
function render() {
  const focusAction = document.activeElement?.dataset?.action;
  const focusedLane = document.activeElement?.dataset?.lane;
  const markup = mode === 'menu' ? renderMenu() :
    mode === 'host' && view?.phase === 'lobby' ? renderHostLobby() :
    mode === 'join' && (status !== 'connected' || seat === null || !view || view.phase === 'lobby') ? renderJoinLobby() :
    view?.phase === 'finished' ? renderFinish() : view ? renderMatch() : '<p>Öppnar matchrummet…</p>';
  document.body.dataset.mode = mode;
  app.innerHTML = markup;
  if (focusAction === 'choose' && focusedLane !== undefined) app.querySelector(`[data-lane="${Number(focusedLane)}"]`)?.focus({preventScroll:true});
  if (focusAction === 'lock') app.querySelector('[data-action="lock"]')?.focus({preventScroll:true});
  updateClock();
}
function updateClock() {
  const clock = app.querySelector('[data-clock]');
  if (!clock || view?.deadline === null) return;
  const remaining = Math.max(0, Math.ceil((view.deadline-Date.now()-clockDelta)/1000));
  const value = remaining + ' s';
  if (clock.textContent !== value) clock.textContent = value;
}
function accept(next) {
  view = next;
  clockDelta = next.now - Date.now();
  if (view.round !== choosingRound || view.locked.includes(seat) || view.phase !== 'turn') {
    choice = null;
    choosingRound = view.round;
    sending = false;
    clearTimeout(sendGuard);
  }
  render();
  if (mode !== 'join' && view.phase === 'replay' && view.round !== lastSoundRound) {
    lastSoundRound = view.round;
    cue(view.replay.result);
  }
}
function beginSolo() {
  room?.close();
  room = null;
  mode = 'solo';
  choice = null;
  notice = '';
  seat = 0;
  lastSoundRound = -1;
  soloMatch = createMatch(['Ditt lag', 'Nord', 'Syd', 'Väst']);
  startRound(soloMatch, Date.now(), false);
  accept(publicView(soloMatch, Date.now()));
}
function advanceSolo() {
  if (!startRound(soloMatch, Date.now(), false)) return;
  accept(publicView(soloMatch, Date.now()));
}
function lockSolo() {
  const now = Date.now();
  if (!lockPick(soloMatch, seat, choice, view.round, now)) return;
  for (const team of soloMatch.teams.slice(1)) lockPick(soloMatch, team.id, Math.floor(Math.random()*LANES.length), view.round, now);
  resolveRound(soloMatch, now);
  accept(publicView(soloMatch, now));
}
function beginHost() {
  if (typeof window.mqtt?.connect !== 'function') { notice = 'Matchtjänsten kunde inte laddas. Testa Spela själv så länge.'; render(); return; }
  mode = 'host';
  notice = '';
  roomCode = createCode();
  try {
    room = hostRoom(roomCode, names, accept, nextStatus => {
      status = nextStatus;
      notice = nextStatus === 'ready' ? '' : 'Matchrummet försöker ansluta. Ni kan testa ensamläget från startsidan.';
      render();
    });
  } catch {
    mode = 'menu';
    notice = 'Webbläsaren kunde inte öppna matchrummet. Prova ensamläget.';
    render();
  }
}
function beginJoin() {
  mode = 'join';
  if (typeof window.mqtt?.connect !== 'function') { status = 'waiting'; render(); return; }
  room = joinRoom(code, message => {
    if (message.type === 'claimed') { seat = message.seat; notice = ''; render(); }
    else if (message.type === 'notice') { seat = null; notice = message.message; render(); }
    else if (message.type === 'replaced') { seat = null; notice = 'Lagplatsen öppnades på en annan mobil.'; render(); }
    else if (message.type === 'state') accept(message.view);
  }, nextStatus => {
    status = nextStatus;
    if (status !== 'connected') sending = false;
    render();
  });
  render();
}
async function share() {
  const url = inviteLink();
  try {
    if (navigator.share) await navigator.share({title: matchName, url});
    else if (navigator.clipboard) { await navigator.clipboard.writeText(url); notice = 'Inbjudningslänken är kopierad.'; }
    else notice = 'Öppna länken under QR-koden för att dela den.';
  } catch (error) {
    if (error.name !== 'AbortError') notice = 'Öppna länken under QR-koden för att dela den.';
  }
  render();
}
function toggleSound() {
  if (sound) { sound = false; audioContext?.suspend().catch(() => {}); render(); return; }
  try {
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    audioContext.resume().catch(() => {});
    sound = true;
    loadAudio ||= fetch('../assets/audience.mp3').then(response => response.arrayBuffer())
      .then(data => audioContext.decodeAudioData(data)).then(buffer => { crowd = buffer; }).catch(() => {});
  } catch {}
  render();
}
function cue(result) {
  if (!sound || !audioContext || audioContext.state !== 'running') return;
  const when = audioContext.currentTime + 1.85;
  const tone = audioContext.createOscillator();
  const volume = audioContext.createGain();
  tone.frequency.setValueAtTime(result === 'goal' ? 660 : 430, when);
  tone.frequency.setValueAtTime(result === 'goal' ? 880 : 310, when+.13);
  volume.gain.setValueAtTime(.055, when);
  volume.gain.exponentialRampToValueAtTime(.001, when+.3);
  tone.connect(volume).connect(audioContext.destination);
  tone.start(when);
  tone.stop(when+.34);
  if (result !== 'goal' || !crowd) return;
  const clip = audioContext.createBufferSource();
  const gain = audioContext.createGain();
  clip.buffer = crowd;
  gain.gain.value = .18;
  clip.connect(gain).connect(audioContext.destination);
  clip.start(when, 0, Math.min(1.7, crowd.duration));
}
app.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (!button || button.disabled) return;
  switch (button.dataset.action) {
    case 'solo': beginSolo(); break;
    case 'host': beginHost(); break;
    case 'start': room.start(); break;
    case 'share': share(); break;
    case 'claim': room.claim(Number(button.dataset.seat)); break;
    case 'choose': choice = Number(button.dataset.lane); render(); break;
    case 'lock':
      if (choice === null || sending || view?.phase !== 'turn') return;
      if (mode === 'solo') lockSolo();
      else {
        sending = true;
        room.pick(choice, view.round);
        clearTimeout(sendGuard);
        sendGuard = setTimeout(() => { sending = false; render(); }, 1800);
        render();
      }
      break;
    case 'next': advanceSolo(); break;
    case 'sound': toggleSound(); break;
    case 'exit': window.frameElement?.closest('dialog')?.close(); break;
  }
});
window.addEventListener('pagehide', () => room?.close());
window.addEventListener('pageshow', event => { if (event.persisted && room) location.reload(); });
setInterval(updateClock, 250);
if (isRoomCode(code)) beginJoin();
else if (params.get('play') === 'solo') beginSolo();
else if (params.get('play') === 'host') beginHost();
else render();
