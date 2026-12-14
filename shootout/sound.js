let ctx,master;
export function enable(){
 if(!window.AudioContext&&!window.webkitAudioContext)return;
 if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();master.gain.value=.45;master.connect(ctx.destination)}
 ctx.resume().catch(()=>{});
}
function synth(freq,to,vol,duration,noise=false,delay=0){
 if(!ctx)return;
 const time=ctx.currentTime+delay;
 const env=ctx.createGain();env.connect(master);
 env.gain.setValueAtTime(.0001,time);env.gain.exponentialRampToValueAtTime(vol,time+.01);env.gain.exponentialRampToValueAtTime(.0001,time+duration);
 let src;
 if(noise){
  const buf=ctx.createBuffer(1,Math.floor(ctx.sampleRate*duration),ctx.sampleRate);
  const a=buf.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
  src=ctx.createBufferSource();src.buffer=buf;
  const filter=ctx.createBiquadFilter();filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=.7;
  src.connect(filter);filter.connect(env);
 }else{
  src=ctx.createOscillator();src.frequency.setValueAtTime(freq,time);src.frequency.exponentialRampToValueAtTime(to,time+duration);src.connect(env);
 }
 src.start(time);src.stop(time+duration);
}
export function shotFX(q){
 synth(q.s?165:410,38,.85,.23,false,q.contact);
 synth(q.s?520:3000,0,.81,.21,true,q.contact);
 const d=q.flight+q.contact;
 if(q.result==='MÅL'){
  [185,233,277,370].forEach(f=>synth(f,f-.8,.17,1.8,false,d+.06));
  synth(820,0,.95,2.4,true,d);synth(480,0,.68,2.7,true,d+.23);
 }else if(['RIBBA','STOLPE'].includes(q.result))synth(924,888,.65,.56,false,d);
 else synth(320,0,.98,1.2,true,d);
}
export function whistle(){synth(1660,1850,.12,.32);synth(65,32,.5,.5)}
export function mute(){if(master)master.gain.value=master.gain.value?0:.45;return !master?.gain.value}
