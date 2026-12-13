const ACTIONS={pass:'Passa',through:'Djupled',shoot:'Skjut',pressure:'Pressa',switch:'Byt spelare',sprint:'Sprint'};

export function attachControls(target,{movement,action,active=()=>true,tactical=()=>{}}) {
  target.innerHTML=`<div class="dgn-pad" role="group" aria-label="Rörelse">
    <div class="dgn-stick" data-stick><i></i><span>STYR</span></div>
    <div class="dgn-buttons" role="group" aria-label="Fotbollskontroller">
      <button data-foot="sprint">Sprint</button><button data-foot="through">Djupled</button><button data-foot="shoot" class="dgn-shoot">Skjut <i></i></button>
      <button data-foot="switch">Byt spelare</button><button data-foot="pass" class="dgn-pass">Passa</button><button data-foot="pressure">Pressa</button>
    </div></div>`;
  const stick=target.querySelector('[data-stick]');
  const shot=target.querySelector('[data-foot="shoot"]');
  const held=new Set();
  const keys=new Set();
  const pointers=new Map();
  const cleanup=new AbortController();
  const listen={signal:cleanup.signal};
  let shootStart=null;
  let stickId=null;
  let axes=[0,0];
  const code={KeyJ:'pass',KeyL:'through',KeyK:'shoot',KeyQ:'switch',KeyE:'pressure',ShiftLeft:'sprint',ShiftRight:'sprint'};
  const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],KeyA:[-1,0],KeyD:[1,0],KeyW:[0,-1],KeyS:[0,1]};
  function emit(){
    const mv=axes.slice();
    for(const key of keys){
      if(!directions[key])continue;
      mv[0]+=directions[key][0];mv[1]+=directions[key][1];
    }
    const magnitude=Math.max(1,Math.hypot(...mv));
    movement({x:mv[0]/magnitude,z:mv[1]/magnitude,sprint:held.has('sprint'),pressure:held.has('pressure')});
  }
  function begin(name, key){
    if(!active()||!ACTIONS[name])return;
    if(name==='shoot'){
      if(shootStart)return;
      shootStart={key,at:performance.now()};
      shot.classList.add('charging');
    } else if (name==='sprint'||name==='pressure'){
      held.add(name);emit();
    } else action(name);
  }
  function finish(name,key,cancel=false) {
    if(name==='shoot'&&shootStart?.key===key){
      const seconds=(performance.now()-shootStart.at)/1000;
      shootStart=null;shot.classList.remove('charging');
      if(!cancel&&active()) action('shoot',Math.min(1,.38+seconds*.83));
    } else if (name==='sprint'||name==='pressure'){
      held.delete(name);emit();
    }
  }
  function point(event){
    const bounds=stick.getBoundingClientRect();
    const x=(event.clientX-bounds.left-bounds.width/2)/(bounds.width*.33);
    const y=(event.clientY-bounds.top-bounds.height/2)/(bounds.height*.33);
    const length=Math.max(1,Math.hypot(x,y));
    axes=[x/length,y/length];
    stick.style.setProperty('--dx',axes[0]*29+'px');
    stick.style.setProperty('--dy',axes[1]*29+'px');
    emit();
  }
  stick.addEventListener('pointerdown',event=>{
    if(!active()||stickId!==null)return;
    event.preventDefault();stickId=event.pointerId;stick.setPointerCapture(stickId);point(event);
  },listen);
  stick.addEventListener('pointermove',event=>{if(event.pointerId===stickId)point(event);},listen);
  for(const name of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(name,event=>{
    if(event.pointerId!==stickId)return;
    stickId=null;axes=[0,0];stick.style.removeProperty('--dx');stick.style.removeProperty('--dy');emit();
  },listen);
  target.querySelectorAll('button[data-foot]').forEach(button=>{
    button.addEventListener('pointerdown',event=>{
      if(!active())return;
      event.preventDefault();button.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId,button.dataset.foot);begin(button.dataset.foot,event.pointerId);
    },listen);
    for(const kind of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(kind,event=>{
      if(!pointers.has(event.pointerId))return;
      finish(pointers.get(event.pointerId),event.pointerId,kind!=='pointerup');pointers.delete(event.pointerId);
    },listen);
    // Keep button keyboard activation and assistive-technology clicks available.
    button.addEventListener('click',event=>{
      if(event.detail===0&&active()&&button.dataset.foot!=='sprint') action(button.dataset.foot,.60);
    },listen);
  });
  window.addEventListener('keydown',event=>{
    if(!active()||event.repeat||['INPUT','SELECT','TEXTAREA'].includes(event.target?.tagName))return;
    if(directions[event.code]){
      event.preventDefault();keys.add(event.code);emit();
    } else if(code[event.code]){
      event.preventDefault();begin(code[event.code],event.code);
    } else if(event.code==='KeyC')tactical();
  },listen);
  window.addEventListener('keyup',event=>{
    if(directions[event.code]){keys.delete(event.code);emit();}
    if(code[event.code])finish(code[event.code],event.code);
  },listen);
  const reset=()=>{
    held.clear();keys.clear();pointers.clear();stickId=null;axes=[0,0];shootStart=null;
    stick.style.removeProperty('--dx');stick.style.removeProperty('--dy');shot.classList.remove('charging');emit();
  };
  window.addEventListener('blur',reset,listen);
  return {reset,destroy(){reset();cleanup.abort();target.replaceChildren();}};
}
