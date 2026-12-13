const BROKER = 'wss://broker.emqx.io:8084/mqtt';
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const aes = {name:'AES-GCM',length:256};
const ecdh = {name:'ECDH',namedCurve:'P-256'};
const bytes = size => crypto.getRandomValues(new Uint8Array(size));
const hex = data => Array.from(new Uint8Array(data), value => value.toString(16).padStart(2,'0')).join('');

export const createCode = () => hex(bytes(12));
export const isRoomCode = code => typeof code === 'string' && /^[a-f0-9]{24}$/.test(code);

export async function identity() {
  const keys = await crypto.subtle.generateKey(ecdh,true,['deriveKey']);
  return {
    key: await crypto.subtle.exportKey('jwk',keys.publicKey),
    async shared(remote) {
      const publicKey=await crypto.subtle.importKey('jwk',remote,ecdh,true,[]);
      return crypto.subtle.deriveKey({name:'ECDH',public:publicKey},keys.privateKey,aes,false,['encrypt','decrypt']);
    },
  };
}

export async function relay(code, inbox, onPacket, onStatus) {
  const digest = await crypto.subtle.digest('SHA-256',encoder.encode('dgn-attack-v2|'+code));
  const index = await crypto.subtle.digest('SHA-256',encoder.encode('dgn-route|'+code));
  const roomKey = await crypto.subtle.importKey('raw',digest,aes,false,['encrypt','decrypt']);
  const prefix = 'dgn/attack/'+hex(index).slice(0,40)+'/';
  const client = mqtt.connect(BROKER,{clientId:'dgn-'+createCode(),connectTimeout:8000,reconnectPeriod:1700,
    clean:true,queueQoSZero:false,keepalive:18,resubscribe:false});
  let incoming = Promise.resolve();
  let active = true;
  client.on('connect',()=>{
    client.subscribe(prefix+inbox,{qos:1},error=>{
      if (active) onStatus(error?'waiting':'ready');
    });
  });
  client.on('offline',()=>{if(active) onStatus('waiting');});
  client.on('error',()=>{if(active) onStatus('waiting');});
  client.on('close',()=>{if(active) onStatus('waiting');});
  client.on('message',(_,buffer)=>{
    if (!active || buffer.length>9000) return;
    incoming=incoming.then(async()=>{
      if (!active) return;
      const envelope=JSON.parse(decoder.decode(buffer));
      if (!isRoomCode(envelope.from) || !Array.isArray(envelope.data) || !Array.isArray(envelope.iv) || envelope.iv.length!==12) return;
      const decrypt=async (key=roomKey)=>{
        const plaintext=await crypto.subtle.decrypt({name:aes.name,iv:Uint8Array.from(envelope.iv),
          additionalData:encoder.encode(inbox+'|'+envelope.from)},key,Uint8Array.from(envelope.data));
        return JSON.parse(decoder.decode(plaintext));
      };
      await onPacket(envelope.from,envelope.hello===true,decrypt);
    }).catch(()=>{});
  });

  async function send(to, from, payload, key) {
    if (!active || !client.connected) return;
    const iv=bytes(12);
    const data=await crypto.subtle.encrypt({name:aes.name,iv,additionalData:encoder.encode(to+'|'+from)},
      key||roomKey,encoder.encode(JSON.stringify(payload)));
    if (!active || !client.connected) return;
    client.publish(prefix+to,JSON.stringify({from,hello:!key,iv:[...iv],data:[...new Uint8Array(data)]}),{qos:1,retain:false});
  }
  return {
    send(to,from,payload,key) { send(to,from,payload,key).catch(()=>{}); },
    close() { active=false;client.end(true); },
  };
}
