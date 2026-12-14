import {createMatch, lockPick, publicView, resolveRound, startRound} from './rules.js';
import {createCode, identity, isRoomCode, relay} from './relay.js';
export {createCode,isRoomCode};

const PRESENCE_MS = 15_000;
const HEARTBEAT_MS = 3000;

export function hostRoom(code, names, onState, onStatus, driver=null) {
  const match=driver?.state || createMatch(names);
  const hostId=createCode();
  const seats=Array.from({length:driver?.seatCount ?? 4},()=>({token:null,client:null}));
  const clients=new Map();
  let network;
  let timer;
  let serial=0;
  let latest;
  let closed=false;
  const connected=seat=>Boolean(seat.client && (clients.get(seat.client)?.lastSeen||0)>Date.now()-PRESENCE_MS);

  function send(id,payload) {
    const client=clients.get(id);
    if (client) network?.send(id,hostId,payload,client.key);
  }
  function publish() {
    const view={...(driver ? {...match,now:Date.now()} : publicView(match,Date.now())),seats:seats.map(connected)};
    latest={type:'state',view,seq:++serial};
    onState(view);
    for(const [id,client] of clients) if(client.synced) send(id,latest);
  }
  function tick() {
    const now=Date.now();
    if (match.phase==='replay') {
      if (now>=match.deadline) startRound(match,now);
    } else resolveRound(match,now);
    publish();
    scheduleTurn();
  }
  function scheduleTurn() {
    clearTimeout(timer);
    if (match.deadline!==null) timer=setTimeout(tick,Math.max(0,match.deadline-Date.now()));
  }
  function claim(id,client,data) {
    if (!Number.isInteger(data.seat)||!seats[data.seat]||!isRoomCode(data.token)) return;
    const requested=seats[data.seat];
    if (client.seat!==null &&
        (client.seat!==data.seat || seats[client.seat].client!==id)) return;
    if ((requested.token && requested.token!==data.token && (connected(requested)||match.phase!=='lobby')) ||
        (match.phase!=='lobby'&&!requested.token)) {
      send(id,{type:'notice',message:'Lagplatsen är upptagen.'});
    } else {
      const previous=clients.get(requested.client);
      if (previous && requested.client!==id) { previous.seat=null; send(requested.client,{type:'replaced'}); }
      requested.token=data.token;
      requested.client=id;
      client.seat=data.seat;
      send(id,{type:'claimed',seat:data.seat});
    }
    publish();
  }
  const clean=setInterval(()=>{
    let changed=false;
    for(const [id,client] of clients) {
      if (client.lastSeen>Date.now()-PRESENCE_MS) continue;
      clients.delete(id);
      if (client.seat!==null&&seats[client.seat].client===id) {seats[client.seat].client=null;changed=true;}
    }
    if(changed) publish();
  },HEARTBEAT_MS);

  (async()=>{
    const host=await identity();
    if(closed)return;
    network=await relay(code,'host',async (id,hello,decrypt)=>{
      if(hello){
        const data=await decrypt();
        if(data.type!=='hello'||(clients.size>=24&&!clients.has(id)))return;
        if(!clients.has(id)) clients.set(id,{key:await host.shared(data.key),seat:null,lastSeen:Date.now(),synced:false});
        network.send(id,hostId,{type:'welcome',key:host.key});
        return;
      }
      const client=clients.get(id);
      if(!client)return;
      const data=await decrypt(client.key);
      client.lastSeen=Date.now();
      if(data.type==='beat'){
        if(latest && data.seq<latest.seq) send(id,{...latest,view:{...latest.view,now:Date.now()}});
        else send(id,{type:'beat'});
        return;
      }
      if(data.type==='bye'){
        clients.delete(id);
        if(client.seat!==null&&seats[client.seat].client===id) seats[client.seat].client=null;
        publish();return;
      }
      if(data.type==='sync') client.synced=true;
      if(data.type==='claim'||data.type==='sync'&&data.seat!==null) claim(id,client,data);
      if(data.type==='sync') publish();
      if(driver&&data.type==='control'&&client.seat!==null&&seats[client.seat].client===id&&
          data.round===match.round) driver.control(client.seat,data.input);
      if(!driver&&data.type==='pick'&&client.seat!==null&&seats[client.seat].client===id&&
          lockPick(match,client.seat,data.lane,data.round,Date.now())) {
        if(Object.keys(match.picks).length===seats.length)tick();
        else publish();
      }
    },onStatus);
    if(closed)network.close();
  })().catch(()=>onStatus('waiting'));
  driver?.bind(publish);
  publish();
  return {
    start(){
      if(!seats.every(connected))return;
      if(driver)driver.start();
      else if(startRound(match,Date.now())) {publish();scheduleTurn();}
    },
    close(){closed=true;clearTimeout(timer);clearInterval(clean);driver?.close();network?.close();},
  };
}

export function joinRoom(code,onMessage,onStatus) {
  const id=createCode();
  const storageKey='dgn-attack-seat:'+code;
  let saved;
  try {saved=JSON.parse(sessionStorage.getItem(storageKey));} catch {}
  const token=isRoomCode(saved?.token)?saved.token:createCode();
  let seat=Number.isInteger(saved?.seat)&&saved.seat>=0&&saved.seat<4?saved.seat:null;
  let network;
  let pair;
  let privateKey;
  let lastSeen=0;
  let serial=-1;
  let closed=false;
  let synced=false;
  let ready=false;
  let round=0;
  let requested=null;
  function hello(){if(ready)network?.send('host',id,{type:'hello',key:pair.key});}
  function send(payload){if(ready&&privateKey)network?.send('host',id,payload,privateKey);}
  function linkLost(){
    privateKey=null;
    synced=false;
    serial=-1;
    onStatus('waiting');
    hello();
  }
  const pulse=setInterval(()=>{
    if(!ready)return;
    if(!privateKey || lastSeen<Date.now()-PRESENCE_MS){linkLost();return;}
    if(!synced)send({type:'sync',seat,token});
    else if(requested!==null) send({type:'claim',seat:requested,token});
    else send({type:'beat',seq:serial});
  },HEARTBEAT_MS);
  (async()=>{
    pair=await identity();
    if(closed)return;
    network=await relay(code,id,async (_,helloPacket,decrypt)=>{
      if(helloPacket){
        const data=await decrypt();
        if(data.type!=='welcome'||privateKey)return;
        privateKey=await pair.shared(data.key);
        lastSeen=Date.now();
        send({type:'sync',seat,token});
        return;
      }
      if(!privateKey)return;
      const data=await decrypt(privateKey);
      lastSeen=Date.now();
      if(data.type==='beat')return;
      if(data.type==='state'){
        if(data.seq<=serial)return;
        serial=data.seq;
        round=data.view.round;
        if(!synced){synced=true;onStatus('connected');}
      }
      if(data.type==='claimed'){
        seat=data.seat;
        requested=null;
        try{sessionStorage.setItem(storageKey,JSON.stringify({seat,token}));}catch{}
      } else if(data.type==='notice'||data.type==='replaced'){seat=null;requested=null;}
      onMessage(data);
    },status=>{
      ready=status==='ready';
      linkLost();
    });
    if(closed)network.close();
  })().catch(()=>onStatus('waiting'));
  return {
    claim(target){requested=target;send({type:'claim',seat:target,token});},
    pick(lane,turn){if(turn===round)send({type:'pick',lane,round:turn});},
    control(input,turn){if(turn===round)send({type:'control',input,round:turn});},
    close(){closed=true;clearInterval(pulse);network?.close();},
  };
}
