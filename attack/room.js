import {createMatch, lockPick, publicView, resolveRound, startRound} from './rules.js';

const PEER_ROOT = 'dgn-attack-v1-';
const VALID_ID = /^[a-f0-9]{24}$/;
export const isRoomCode = code => VALID_ID.test(code || '');
export const createCode = () => Array.from(
  crypto.getRandomValues(new Uint8Array(12)), byte => byte.toString(16).padStart(2, '0')
).join('');
const send = (connection, data) => {
  if (connection?.open) connection.send(data);
};

export function hostRoom(code, names, onState, onStatus) {
  const match = createMatch(names);
  const seats = Array.from({length: 4}, () => ({token: null, active: null}));
  const clients = new Set();
  const peer = new Peer(PEER_ROOT + code);
  let timer;

  function publish() {
    const view = { ...publicView(match, Date.now()), seats: seats.map(s => Boolean(s.active)) };
    onState(view);
    for (const connection of clients) send(connection, { type: 'state', view });
  }
  function scheduleTurn() {
    clearTimeout(timer);
    timer = setTimeout(tick, Math.max(0, match.deadline-Date.now()));
  }
  function tick() {
    const now = Date.now();
    if (match.phase === 'replay') {
      if (now >= match.deadline) startRound(match, now);
    } else resolveRound(match, now);
    publish();
    if (match.deadline !== null) scheduleTurn();
  }

  peer.on('open', () => { onStatus('ready'); publish(); });
  peer.on('error', error => onStatus(error.type || 'offline'));
  peer.on('disconnected', () => {
    onStatus('reconnecting');
    if (!peer.destroyed) peer.reconnect();
  });
  peer.on('connection', connection => {
    let seat = null;
    const drop = () => {
      clients.delete(connection);
      if (seat !== null && seats[seat].active === connection) seats[seat].active = null;
      publish();
    };
    connection.on('close', drop);
    connection.on('error', drop);
    connection.on('open', () => {
      if (clients.size >= 24) { connection.close(); return; }
      clients.add(connection);
      publish();
    });
    connection.on('data', data => {
      if (!data || !clients.has(connection)) return;
      if (data.type === 'claim' && seat === null && Number.isInteger(data.seat) &&
          seats[data.seat] && VALID_ID.test(data.token || '')) {
        const requested = seats[data.seat];
        if ((requested.token && requested.token !== data.token &&
            (requested.active || match.phase !== 'lobby')) || (match.phase !== 'lobby' && !requested.token)) {
          send(connection, {type: 'notice', message: 'Lagplatsen är upptagen.'});
          return;
        }
        seat = data.seat;
        const previous = requested.active;
        requested.token = data.token;
        requested.active = connection;
        if (previous !== connection) previous?.close();
        send(connection, {type: 'claimed', seat});
        publish();
      }
      if (data.type === 'pick' && seat !== null && seats[seat].active === connection &&
          lockPick(match, seat, data.lane, data.round, Date.now())) {
        if (Object.keys(match.picks).length === seats.length) tick();
        else publish();
      }
    });
  });
  publish();
  return {
    start() {
      if (seats.every(s => s.active) && startRound(match, Date.now())) {
        publish();
        scheduleTurn();
      }
    },
    close() { clearTimeout(timer); peer.destroy(); },
  };
}

export function joinRoom(code, onMessage, onStatus) {
  const peer = new Peer();
  const storageKey = 'dgn-attack-seat:' + code;
  let saved = null;
  try { saved = JSON.parse(sessionStorage.getItem(storageKey)); } catch {}
  const token = VALID_ID.test(saved?.token || '') ? saved.token : createCode();
  let desired = Number.isInteger(saved?.seat) && saved.seat >= 0 && saved.seat < 4 ? saved.seat : null;
  let connection;
  let reconnectTimer;
  let connectTimeout;
  let closed = false;

  function scheduleReconnect() {
    if (closed) return;
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(connect, 1800);
  }
  function connect() {
    if (closed || peer.destroyed || peer.disconnected || !peer.id || connection?.open) return;
    const link = peer.connect(PEER_ROOT + code, {reliable: true, serialization: 'json'});
    connection = link;
    clearTimeout(connectTimeout);
    connectTimeout = setTimeout(() => {
      if (connection !== link || link.open) return;
      connection = null;
      link.close();
      onStatus('waiting');
      scheduleReconnect();
    }, 8500);
    link.on('open', () => {
      if (connection !== link) { link.close(); return; }
      clearTimeout(connectTimeout);
      onStatus('connected');
      if (desired !== null) send(link, {type: 'claim', seat: desired, token});
    });
    link.on('data', message => {
      if (connection !== link || !message) return;
      if (message.type === 'claimed') {
        desired = message.seat;
        try { sessionStorage.setItem(storageKey, JSON.stringify({seat: desired, token})); } catch {}
      } else if (message.type === 'notice') desired = null;
      onMessage(message);
    });
    function lost() {
      if (connection !== link || closed) return;
      clearTimeout(connectTimeout);
      connection = null;
      onStatus('waiting');
      link.close();
      scheduleReconnect();
    }
    link.on('close', lost);
    link.on('error', lost);
  }
  peer.on('open', connect);
  peer.on('error', error => {
    if (closed) return;
    if (error.type === 'peer-unavailable') {
      const previous = connection;
      connection = null;
      clearTimeout(connectTimeout);
      previous?.close();
    }
    onStatus('waiting');
    scheduleReconnect();
  });
  peer.on('disconnected', () => {
    if (closed) return;
    if (!connection?.open) onStatus('waiting');
    if (!peer.destroyed) peer.reconnect();
  });
  return {
    claim(seat) { send(connection, {type: 'claim', seat, token}); },
    pick(lane, round) { send(connection, {type: 'pick', lane, round}); },
    close() {
      closed = true;
      clearTimeout(reconnectTimer);
      clearTimeout(connectTimeout);
      peer.destroy();
    },
  };
}
