import * as THREE from './vendor/three.module.min.js';
import {FIELD,visual} from './engine.js';

const PI=Math.PI, TAU=2*PI;
const color=value=>new THREE.Color(value);
const skins=['#edd0ab','#c88e62','#ab704d','#71452f','#e3b18a','#926047','#eac3a1','#b87950'];
const hairColors=['#25211d','#33271e','#170f0b','#120f11','#715137','#291b18'];
function canvas(w,h,paint) {
  const img=document.createElement('canvas');
  img.width=w;img.height=h;
  const ctx=img.getContext('2d');
  paint(ctx,w,h);
  return img;
}
function texture(img) {
  const tex=new THREE.CanvasTexture(img);
  tex.colorSpace=THREE.SRGBColorSpace;return tex;
}
function rng(seed) {
  let n=seed;
  return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
}
function fieldTexture() {
  const rand=rng(7198);
  return texture(canvas(1536,1024,(ctx,w,h)=>{
    ctx.fillStyle='#284732';ctx.fillRect(0,0,w,h);
    for(let i=0;i<14;i++){
      ctx.fillStyle=i%2?'#3d653c':'#335938';
      ctx.fillRect(i*w/14,0,w/14+1,h);
    }
    for(let i=0;i<125000;i++){
      const green=45+rand()*67|0, light=rand()>.51;
      ctx.fillStyle=light?'rgba(181,193,109,.079)':`rgba(15,${green},31,.12)`;
      const x=rand()*w,y=rand()*h;
      ctx.fillRect(x,y,rand()*2.9+.3,rand()*1.3+.3);
    }
    for(let i=0;i<2400;i++){
      ctx.fillStyle=rand()>.47?'rgba(193,201,133,.10)':'rgba(34,58,25,.16)';
      ctx.fillRect(rand()*w,rand()*h,rand()*11,rand()*3);
    }
  }));
}
function crowdTexture() {
  const rand=rng(12011);
  const crowd=['#142437','#233c60','#8499b4','#dde5df','#2f4556','#123574','#4f4664','#2a282a','#323036','#8a633e'];
  return texture(canvas(1024,328,(ctx,w,h)=>{
    const g=ctx.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#1b2434');g.addColorStop(1,'#0e111a');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    for(let row=0;row<16;row++){
      const belt=20.5*row;ctx.fillStyle=row%4===0?'#344459':'#1c2433';ctx.fillRect(0,belt+16,w,4);
      for(let col=0;col<129;col++){
        if(rand()<.07)continue;
        const x=col*8+rand()*4-2,y=belt+rand()*5;
        ctx.fillStyle=crowd[Math.floor(rand()*crowd.length)];
        ctx.beginPath();ctx.roundRect(x-2,y+5,7+rand()*2,10+rand()*3,2);ctx.fill();
        ctx.fillStyle=skins[Math.floor(rand()*skins.length)];
        ctx.beginPath();ctx.arc(x+1.5,y+4,1.8+rand()*1.4,0,TAU);ctx.fill();
        if(rand()>.865){ctx.fillStyle=rand()>.5?'#adc5de':'#3b70b7';ctx.fillRect(x-1,y+7,2,7);}
      }
    }
    for(const x of [65,316,568,815]){
      ctx.fillStyle='#1f2b3d';ctx.fillRect(x,0,12,h);
      for(let y=0;y<h;y+=20.5){ctx.fillStyle='#47546a';ctx.fillRect(x,y,12,2);}
    }
  }));
}
function kitTexture(kit,stripe) {
  return texture(canvas(256,128,(ctx,w,h)=>{
    ctx.fillStyle=kit;ctx.fillRect(0,0,w,h);
    if(stripe){ctx.fillStyle=stripe;for(let i=0;i<8;i+=2)ctx.fillRect(i*w/8,0,w/8,h);}
    ctx.fillStyle='#e7e5d9';ctx.fillRect(6,1,w-12,5);ctx.fillRect(0,h-4,w,3);
    ctx.globalAlpha=.12;ctx.fillStyle='#112139';for(let i=0;i<w;i+=5)ctx.fillRect(i,0,.7,h);
  }));
}
function sphere(radius=1,width=12,height=8){return new THREE.SphereGeometry(radius,width,height);}
function mesh(geometry,material,x,y,z,parent){
  const n=new THREE.Mesh(geometry,material);n.position.set(x,y,z);parent.add(n);return n;
}
function lineMesh(points,material,parent){
  const geo=new THREE.BufferGeometry().setFromPoints(points.map(p=>new THREE.Vector3(...p)));
  const line=new THREE.LineSegments(geo,material);parent.add(line);return line;
}
function soccerLines(root) {
  const paint=new THREE.MeshBasicMaterial({color:'#efece1'});
  const height=.015;
  function stripe(x1,z1,x2,z2,width=.115) {
    const length=Math.hypot(x2-x1,z2-z1);
    const m=mesh(new THREE.PlaneGeometry(length,width),paint,(x1+x2)/2,height,(z1+z2)/2,root);
    m.rotation.set(-PI/2,0,-Math.atan2(z2-z1,x2-x1),'XYZ');
  }
  function box(x,z,w,h){
    const l=x-w/2,r=x+w/2,t=z-h/2,b=z+h/2;
    stripe(l,t,r,t);stripe(l,b,r,b);stripe(l,t,l,b);stripe(r,t,r,b);
  }
  function arc(x,z,r,from,to){
    const ring=mesh(new THREE.RingGeometry(r-.057,r+.057,Math.max(14,Math.round((to-from)*12)),1,-to,to-from),paint,x,height,z,root);
    ring.rotation.x=-PI/2;
  }
  box(0,0,105,68);stripe(0,-34,0,34);
  arc(0,0,9.15,0,TAU);
  mesh(new THREE.CircleGeometry(.17,16),paint,0,height,0,root).rotation.x=-PI/2;
  for(const d of [-1,1]){
    box(d*(FIELD.x-8.25),0,16.5,40.32);box(d*(FIELD.x-2.75),0,5.5,18.32);
    mesh(new THREE.CircleGeometry(.16,14),paint,d*(FIELD.x-11),height,0,root).rotation.x=-PI/2;
    if(d===1)arc(41.5,0,9.15,2.214,4.069);
    else arc(-41.5,0,9.15,-.927,.927);
    for(const s of [-1,1]){
      const angle=Math.atan2(-s,-d);
      arc(d*FIELD.x,s*FIELD.z,1,angle-PI/4,angle+PI/4);
    }
  }
}
function goal(root,d) {
  const frame=new THREE.MeshStandardMaterial({color:'#f9f8ee',metalness:.31,roughness:.36});
  const net=new THREE.LineBasicMaterial({color:'#d2e8e4',transparent:true,opacity:.39});
  for(const s of [-1,1]){
    mesh(new THREE.CylinderGeometry(.062,.062,2.44,12),frame,d*52.5,1.22,s*3.66,root);
    mesh(new THREE.CylinderGeometry(.038,.038,2.27,8),frame,d*54.2,1.135,s*3.66,root);
  }
  const bar=mesh(new THREE.CylinderGeometry(.062,.062,7.44,12),frame,d*52.5,2.445,0,root);
  bar.rotation.x=PI/2;
  const netPoints=[];
  function segment(x,y,z,a,b,c){netPoints.push([x*d,y,z],[a*d,b,c]);}
  for(let i=0;i<=36;i++){
    const z=-3.66+i*7.32/36;segment(54.22,.04,z,54.22,2.27,z);segment(54.22,2.27,z,52.53,2.44,z);
  }
  for(let i=0;i<=14;i++){
    const y=.04+i*2.23/14;segment(54.22,y,-3.66,54.22,y,3.66);
    for(const z of [-3.66,3.66])segment(54.22,y,z,52.54,y*.99+.16,z);
  }
  for(const z of [-3.66,3.66])for(let i=0;i<9;i++){
    const x=52.55+i*1.67/8;segment(x,.04,z,x,2.44-(x-52.55)*.101,z);
  }
  lineMesh(netPoints,net,root);
}
function sky() {
  return texture(canvas(512,512,(ctx,w,h)=>{
    const g=ctx.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#1b3457');g.addColorStop(.34,'#49647d');g.addColorStop(.66,'#bb8981');g.addColorStop(1,'#414857');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    const rand=rng(51);
    for(let i=0;i<162;i++){
      const y=rand()*h, x=rand()*w,r=rand()*110+5;
      const shade=ctx.createRadialGradient(x,y,0,x,y,r);shade.addColorStop(0,'rgba(165,181,199,.09)');shade.addColorStop(1,'rgba(165,181,199,0)');
      ctx.fillStyle=shade;ctx.fillRect(x-r,y-r,r*2,r*2);
    }
  }));
}
function stadium(scene,fixture) {
  const surface=fieldTexture();surface.anisotropy=6;
  const turf=new THREE.MeshStandardMaterial({map:surface,roughness:.96});
  const field=mesh(new THREE.PlaneGeometry(125,86),turf,0,0,0,scene);field.rotation.x=-PI/2;field.receiveShadow=true;
  soccerLines(scene);goal(scene,1);goal(scene,-1);
  const base=new THREE.MeshStandardMaterial({color:'#293345',roughness:.82});
  const support=new THREE.MeshStandardMaterial({color:'#53627a',metalness:.34,roughness:.57});
  const roof=new THREE.MeshStandardMaterial({color:'#212d3e',metalness:.32,roughness:.54,side:THREE.DoubleSide});
  const seatTex=crowdTexture();seatTex.wrapS=THREE.RepeatWrapping;seatTex.repeat.x=1.75;
  const seats=new THREE.MeshBasicMaterial({map:seatTex,side:THREE.DoubleSide});
  const top=new THREE.MeshBasicMaterial({color:'#b8c5d5'});
  const lit=new THREE.MeshBasicMaterial({color:'#e4eeff'});
  const lightFog=new THREE.MeshBasicMaterial({color:'#879dbe',transparent:true,opacity:.16,depthWrite:false,blending:THREE.AdditiveBlending});
  function slope(length,angle,x,z,lift=0){
    const stand=new THREE.Group();stand.position.set(x,lift,z);stand.rotation.y=angle;scene.add(stand);
    mesh(new THREE.BoxGeometry(length,1.8,1.3),base,0,.91,-.50,stand);
    for(let row=0;row<14;row++){
      const step=mesh(new THREE.BoxGeometry(length,.52,1.05),base,0,1.3+row*.43,-1.05-row*.80,stand);
      if(row%4===0)step.material=support;
    }
    const panel=mesh(new THREE.PlaneGeometry(length,12.4),seats,0,4.75,-6.25,stand);
    panel.rotation.x=-1.05;
    mesh(new THREE.BoxGeometry(length,.52,.62),support,0,7.85,-12.1,stand);
    // Narrow roof fascia, upper windows, and repeating structural bays.
    const windows=mesh(new THREE.BoxGeometry(length,2.6,.6),base,0,9.4,-12.1,stand);
    windows.material.roughness=.54;
    const overhang=mesh(new THREE.BoxGeometry(length,.40,11.1),roof,0,12.7,-8.25,stand);overhang.rotation.x=-.14;
    mesh(new THREE.BoxGeometry(length,.24,.25),top,0,11.87,-2.62,stand);
    for(let i=0;i<Math.floor(length/7);i++){
      const p=-length/2+3.6+i*7;
      mesh(new THREE.BoxGeometry(.115,4.0,.22),support,p,10.1,-11.72,stand);
      mesh(new THREE.BoxGeometry(.15,.16,9.3),support,p,12.24,-7.7,stand).rotation.x=-.14;
      if(i%2===0){
        mesh(new THREE.BoxGeometry(2.35,.43,.28),support,p,11.65,-2.37,stand);
        for(let column=0;column<6;column++)for(let row=0;row<2;row++){
          mesh(new THREE.BoxGeometry(.30,.135,.08),lit,p+(column-2.5)*.367,11.58+row*.16,-2.195,stand);
        }
        const bloom=mesh(new THREE.PlaneGeometry(2.9,.85),lightFog,p,11.68,-2.08,stand);
        bloom.material.side=THREE.DoubleSide;
      }
    }
  }
  const scale=fixture.id==='djurgarden'?1.26:fixture.id==='kalmar'?.85:1;
  slope(101,0,0,-41,(scale-1)*8);
  slope(62,PI/2,-61,1,-.25);
  slope(62,-PI/2,61,1,-.25);
  const corners=[[-55,-35.7,PI/4],[55,-35.7,-PI/4]];
  for(const [x,z,angle] of corners){
    const tower=new THREE.Group();tower.position.set(x,0,z);tower.rotation.y=angle;scene.add(tower);
    mesh(new THREE.BoxGeometry(11,10.2,5.1),base,0,4.7,-3.3,tower);
    mesh(new THREE.BoxGeometry(12,.34,5.6),roof,0,9.95,-3.2,tower);
    for(let i=0;i<5;i++){
      const left=-4.1+i*2.08;
      mesh(new THREE.BoxGeometry(1.72,1.52,.17),support,left,7.8,-.64,tower);
      mesh(new THREE.BoxGeometry(1.51,1.30,.19),new THREE.MeshBasicMaterial({color:i%3===0?'#aaa782':'#384b62'}),left,7.8,-.56,tower);
      mesh(new THREE.BoxGeometry(1.8,.12,.19),top,left,7.0,-.52,tower);
    }
    const access=new THREE.MeshBasicMaterial({color:'#162333'});
    mesh(new THREE.BoxGeometry(2.6,2.7,.17),access,0,1.57,-.61,tower);
    mesh(new THREE.BoxGeometry(3,.19,.3),lit,0,3,-.55,tower);
  }
  const concourse=new THREE.MeshStandardMaterial({color:'#3c5355',roughness:.72});
  const outer=mesh(new THREE.PlaneGeometry(128,4.9),concourse,0,.002,-37.5,scene);outer.rotation.x=-PI/2;
  for(const direction of [-1,1]){
    const apron=mesh(new THREE.PlaneGeometry(8,72),concourse,direction*57,.003,0,scene);apron.rotation.x=-PI/2;
  }
  const backdrop = sky();
  scene.background=backdrop;
  const fascia=texture(canvas(1024,80,(ctx,w,h)=>{
    ctx.fillStyle='#122034';ctx.fillRect(0,0,w,h);
    for(let i=0;i<4;i++){
      const x=i*w/4;ctx.fillStyle=i%2?'#182a44':'#223b57';ctx.fillRect(x,3,w/4-3,73);
      ctx.fillStyle='#e7f2fc';ctx.font='800 16px system-ui';ctx.textAlign='center';
      ctx.fillText(['DESTINATION GAME NIGHT','SLUTOMGÅNGEN',fixture.city.toUpperCase(),'MATCHSTUDION'][i],x+128,46);
    }
  }));
  fascia.wrapS=THREE.RepeatWrapping;fascia.repeat.x=2;
  const signs=new THREE.MeshBasicMaterial({map:fascia,side:THREE.DoubleSide});
  mesh(new THREE.PlaneGeometry(109,.94),signs,0,.57,-38,scene);
  mesh(new THREE.PlaneGeometry(74,.94),signs,-56,.57,0,scene).rotation.y=PI/2;
  mesh(new THREE.PlaneGeometry(74,.94),signs,56,.57,0,scene).rotation.y=-PI/2;
  const cornerMat=new THREE.MeshStandardMaterial({color:'#dfbd72',roughness:.74});
  for(const x of [-52.5,52.5])for(const z of [-34,34]){
    mesh(new THREE.CylinderGeometry(.016,.016,1.53,6),support,x,.77,z,scene);
    const pennant=mesh(new THREE.PlaneGeometry(.31,.22),cornerMat,x+.155,1.44,z,scene);
    pennant.material.side=THREE.DoubleSide;
  }
}
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const UP=V(0,1,0);
function bodyGeometry(){
  return new THREE.LatheGeometry([
    [.03,-.35],[.21,-.35],[.239,-.24],[.222,-.08],[.247,.10],[.286,.23],[.26,.28],[.15,.355],[.076,.36],[.01,.36],
  ].map(p=>new THREE.Vector2(...p)),16);
}
function actorRig(scene,fixture,teamOrder) {
  const base=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.68,metalness:.04});
  const shadowMat=new THREE.MeshBasicMaterial({map:texture(canvas(64,64,ctx=>{
    const g=ctx.createRadialGradient(32,32,1,32,32,30);
    g.addColorStop(0,'rgba(0,0,0,.67)');g.addColorStop(.6,'rgba(0,0,0,.37)');g.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
  })),transparent:true,depthWrite:false});
  const bodyMeshes=teamOrder.map((side)=>{
    const mat=new THREE.MeshStandardMaterial({map:kitTexture(fixture.kits[side],fixture.stripes[side]),roughness:.73});
    const body=new THREE.InstancedMesh(bodyGeometry(),mat,10);scene.add(body);return body;
  });
  const numberAtlas=texture(canvas(512,128,(ctx)=>{
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 48px Bahnschrift, system-ui';
    for(let i=0;i<12;i++){
      const col=i%8,row=i>7?1:0;ctx.fillStyle='#f4f3e7';ctx.strokeStyle='#242835';ctx.lineWidth=3;
      ctx.strokeText(String(i+1),col*64+32,row*64+32);ctx.fillText(String(i+1),col*64+32,row*64+32);
    }
  }));
  function part(geometry,material,count) {
    const batch=new THREE.InstancedMesh(geometry,material,count);
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);batch.frustumCulled=false;scene.add(batch);return batch;
  }
  bodyMeshes.forEach(mesh=>{mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.frustumCulled=false;});
  const keepers=part(bodyGeometry(),base,2);
  const ballCap=sphere(1,14,10),limb=new THREE.CylinderGeometry(.86,1,1,12),oval=sphere(1,12,8);
  const head=part(ballCap,base,22),hair=part(ballCap,base,22),waist=part(oval,base,22),neck=part(oval,base,22);
  const sleeves=part(limb,base,44),forearms=part(limb,base,44),hands=part(oval,base,44);
  const shorts=part(limb,base,44),knees=part(limb,base,44),socks=part(limb,base,44),shoes=part(oval,base,44);
  const shadows=part(new THREE.PlaneGeometry(1,1),shadowMat,22);
  const signMat=new THREE.MeshBasicMaterial({map:numberAtlas,transparent:true,depthWrite:false,side:THREE.DoubleSide});
  const numbers=[];
  for(let i=0;i<22;i++){
    const geo=new THREE.PlaneGeometry(.26,.26);
    const number=[1,2,4,5,3,6,8,7,10,11,9][i%11]-1;
    const uv=geo.attributes.uv,tileX=(number%8)/8,tileY=number>7?0:.5;
    for(let at=0;at<uv.count;at++)uv.setXY(at,tileX+uv.getX(at)/8,tileY+uv.getY(at)*.5);
    uv.needsUpdate=true;
    const mesh=new THREE.Mesh(geo,signMat);scene.add(mesh);numbers.push(mesh);
  }
  const draft=new THREE.Object3D(), root=new THREE.Matrix4(), world=new THREE.Matrix4();
  const pivot=new THREE.Quaternion(), local=new THREE.Euler(), matrix=new THREE.Matrix4();
  const midpoint=V(0,0,0), axis=V(0,0,0), limbRotation=new THREE.Quaternion();
  function write(target,id,x,y,z,sx,sy,sz,tint,angle=0) {
    draft.position.set(x,y,z);draft.rotation.set(angle,0,0);draft.scale.set(sx,sy,sz);draft.updateMatrix();
    world.multiplyMatrices(root,draft.matrix);target.setMatrixAt(id,world);
    if(tint)target.setColorAt(id,tint);
  }
  function segment(target,id,start,end,radius,tint) {
    midpoint.copy(start).add(end).multiplyScalar(.5);
    axis.copy(end).sub(start);
    const length=axis.length();
    limbRotation.setFromUnitVectors(UP,axis.normalize());
    matrix.compose(midpoint,limbRotation,V(radius,length+.02,radius));
    world.multiplyMatrices(root,matrix);target.setMatrixAt(id,world);target.setColorAt(id,tint);
  }
  const kitColors=teamOrder.map(side=>color(fixture.kits[side]));
  const shortColors=teamOrder.map(side=>color(fixture.shorts[side]));
  const skinColors=skins.map(color), hairTones=hairColors.map(color);
  const bootColors=['#ece8d5','#ded241','#aadbfb','#223242','#a22c33'].map(color);
  const keeperColors=['#cc6a45','#65a868'].map(color);
  const batches=[...bodyMeshes,keepers,head,hair,waist,neck,sleeves,forearms,hands,shorts,knees,socks,shoes,shadows];
  for(const batch of [...bodyMeshes,keepers,head,shorts,socks])batch.castShadow=true;
  const selection=mesh(new THREE.RingGeometry(.64,.74,32),new THREE.MeshBasicMaterial({color:'#f2dc78',transparent:true,opacity:.9,side:THREE.DoubleSide}),0,.033,0,scene);
  selection.rotation.x=-PI/2;
  const cursorShape=new THREE.Shape();cursorShape.moveTo(-.22,.20);cursorShape.lineTo(.22,.20);cursorShape.lineTo(0,-.08);cursorShape.closePath();
  const cursor=mesh(new THREE.ShapeGeometry(cursorShape),new THREE.MeshBasicMaterial({color:'#f8e98e',side:THREE.DoubleSide}),0,2.3,0,scene);
  function paint(view,camera,time) {
    view.actors.forEach((value,i)=>{
      const [x,z,turn,dx,dz,kick,dive,diveSide]=value;
      const speed=Math.hypot(dx,dz),phase=time*(5.2+speed*.61)+(i*1.76);
      const moving=Math.min(1,speed/6);
      const bob=Math.abs(Math.sin(phase))*.065*moving;
      const side=i<11?0:1,keeper=i%11===0;
      const kit=keeper?keeperColors[side]:kitColors[side];
      const trunks=shortColors[side],skin=skinColors[(i*3+Math.floor(i/4))%skinColors.length];
      const socksColor=keeper?keeperColors[side]:kit;
      const lean=dive?Math.sin(dive*PI/.66)*diveSide*.92:0;
      local.set(0,PI/2-turn,lean,'YXZ');
      pivot.setFromEuler(local);
      const height=[1.0,1.035,.965,1.01][i%4];
      root.compose(V(x,bob+(dive?Math.abs(lean)*.18:0),z),pivot,V(height,height,height));
      write(head,i,0,1.84,.027,.120,.154,.118,skin);
      write(hair,i,0,1.915,-.018,.123,.103,.119,hairTones[i%hairTones.length]);
      write(neck,i,0,1.68,0,.071,.086,.073,skin);
      write(keeper?keepers:bodyMeshes[side],keeper?side:i%11-1,0,1.31,.007,1,1,.65,keeper?kit:null);
      write(waist,i,0,.986,0,.22,.123,.148,trunks);
      for(const sign of [-1,1]){
        const idx=i*2+(sign===1?1:0),stride=Math.sin(phase+(sign===1?PI:0))*moving;
        const k=kick&&sign===1?Math.sin(kick/.30*PI)*.57:0;
        const hip=V(sign*.125,.99,0), knee=V(sign*.135,.582+Math.max(0,stride)*.17,stride*.25+k*.57);
        const ankle=V(sign*.132,.120+Math.max(0,-stride)*.12+(k?.13:0),stride*.36+k*.88);
        const shin=knee.clone().lerp(ankle,.32);
        segment(shorts,idx,hip,hip.clone().lerp(knee,.58),.122,trunks);
        segment(knees,idx,hip.clone().lerp(knee,.57),shin,.078,skin);
        segment(socks,idx,shin,ankle,.067,socksColor);
        write(shoes,idx,ankle.x,ankle.y-.044,ankle.z+.073,.071,.063,.151,bootColors[i%bootColors.length],k*.70);
        const shoulder=V(sign*.245,1.53,0),elbow=V(sign*(.34+Math.abs(stride)*.025),1.27,-stride*.18);
        const wrist=V(sign*.313,1.05,-stride*.28+.105);
        segment(sleeves,idx,shoulder,shoulder.clone().lerp(elbow,.63),.085,kit);
        segment(forearms,idx,shoulder.clone().lerp(elbow,.64),wrist,.054,skin);
        write(hands,idx,wrist.x,wrist.y,wrist.z,.048,.077,.046,skin);
      }
      draft.position.set(x,.023,z);draft.rotation.set(-PI/2,0,0);draft.scale.set(1.55,1.01,1);draft.updateMatrix();
      shadows.setMatrixAt(i,draft.matrix);
      const number=numbers[i];number.matrixAutoUpdate=false;
      draft.position.set(0,1.39,-.164);draft.rotation.set(0,PI,0);draft.scale.set(1,1,1);draft.updateMatrix();
      number.matrix.multiplyMatrices(root,draft.matrix);number.matrixWorldNeedsUpdate=true;
    });
    for(const batch of batches){batch.instanceMatrix.needsUpdate=true;if(batch.instanceColor)batch.instanceColor.needsUpdate=true;}
    const actor=view.actors[view.control];
    selection.position.set(actor[0],.033,actor[1]);
    cursor.position.set(actor[0],2.20,actor[1]);cursor.quaternion.copy(camera.quaternion);
    selection.visible=cursor.visible=!view.replay;
  }
  return {paint};
}
function batchArena(scene) {
  scene.updateMatrixWorld(true);
  const groups=new Map();
  scene.traverse(node=>{
    if (!node.isMesh || node.receiveShadow || Array.isArray(node.material)) return;
    if(!groups.has(node.material))groups.set(node.material,[]);
    groups.get(node.material).push(node);
  });
  const point=V(0,0,0), normalMatrix=new THREE.Matrix3();
  for(const [material,nodes] of groups){
    if(nodes.length<2)continue;
    const position=[],normal=[],uv=[];
    for(const node of nodes){
      const shape=node.geometry.index?node.geometry.toNonIndexed():node.geometry;
      const attributes=shape.attributes;
      normalMatrix.getNormalMatrix(node.matrixWorld);
      for(let i=0;i<attributes.position.count;i++){
        point.fromBufferAttribute(attributes.position,i).applyMatrix4(node.matrixWorld);
        position.push(point.x,point.y,point.z);
        point.fromBufferAttribute(attributes.normal,i).applyNormalMatrix(normalMatrix);
        normal.push(point.x,point.y,point.z);
        uv.push(attributes.uv.getX(i),attributes.uv.getY(i));
      }
      if(shape!==node.geometry)shape.dispose();
      node.geometry.dispose();
      node.removeFromParent();
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    scene.add(new THREE.Mesh(geometry,material));
  }
}

function footballTexture() {
  return texture(canvas(384,192,(ctx,w,h)=>{
    ctx.fillStyle='#e5e3d9';ctx.fillRect(0,0,w,h);
    function poly(x,y,r,points,angle) {
      ctx.beginPath();
      for(let i=0;i<points;i++){
        const a=angle+i*TAU/points;
        const xx=x+Math.sin(a)*r,yy=y+Math.cos(a)*r;
        i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);
      }
      ctx.closePath();ctx.fill();ctx.stroke();
    }
    ctx.lineWidth=1.5;ctx.strokeStyle='#a5aca6';
    for(let row=0;row<3;row++)for(let i=-1;i<7;i++){
      const x=i*68+(row%2)*34,y=row*69+27;
      ctx.fillStyle=(i+row)%3===0?'#20283a':'#d7ded6';poly(x,y,27,6,PI/6);
      ctx.fillStyle=(i+row)%3===0?'#42648c':'#bbc4bc';poly(x,y,10,5,PI/6);
    }
  }));
}

export function createScene(surface,fixture,teams,options={}) {
  const renderer=new THREE.WebGLRenderer({canvas:surface,alpha:false,antialias:true,powerPreference:'high-performance',
    preserveDrawingBuffer:options.capture===true});
  renderer.setClearColor(0x15273b);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.10;
  const scene=new THREE.Scene();
  scene.fog=new THREE.FogExp2('#879cab',.0053);
  scene.add(new THREE.HemisphereLight('#d8e6ff','#4d5837',1.64));
  const overhead=new THREE.DirectionalLight('#fff1d2',2.37);
  overhead.position.set(-42,65,41);scene.add(overhead);
  overhead.castShadow=true;
  const shadowCamera=overhead.shadow.camera;
  shadowCamera.left=-64;shadowCamera.right=64;shadowCamera.top=61;shadowCamera.bottom=-61;
  shadowCamera.near=8;shadowCamera.far=155;shadowCamera.updateProjectionMatrix();
  overhead.shadow.mapSize.set(1024,1024);overhead.shadow.normalBias=.035;overhead.shadow.bias=-.0002;
  const rim=new THREE.DirectionalLight('#9bbdf0',.83);
  rim.position.set(32,19,-54);scene.add(rim);
  stadium(scene,fixture);
  batchArena(scene);
  const camera=new THREE.PerspectiveCamera(42,16/9,.1,240);
  camera.position.set(2,34,52);
  const look=V(14,0,0);
  const people=actorRig(scene,fixture,teams);
  const ball=mesh(new THREE.SphereGeometry(.237,18,14),new THREE.MeshStandardMaterial({map:footballTexture(),roughness:.68}),0,.24,0,scene);
  const shadow=mesh(new THREE.CircleGeometry(.26,18),new THREE.MeshBasicMaterial({color:'#102919',transparent:true,opacity:.3}),0,.027,0,scene);shadow.rotation.x=-PI/2;
  let previous=V(0,0,0), preset='broadcast',first=true;
  const ideal=V(0,0,0), target=V(0,0,0);
  let width=0,height=0;
  function resize(w,h){
    const ratio=options.capture?1:Math.min(devicePixelRatio||1,w<650?1.45:1.75);
    if(w===width&&h===height)return;
    width=w;height=h;
    renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);
    camera.aspect=w/h;camera.updateProjectionMatrix();
  }
  function paint(match,time) {
    const view=visual(match);
    const [x,y,z]=view.ball;
    const active=view.actors[view.control];
    const point=Math.max(-36,Math.min(38,x*.87+5));
    const narrow = width/height<1.60;
    if(view.replay){
      ideal.set(Math.max(-48,Math.min(48,x-7.5)),8.7,z+16.8);
      target.set(x+3.1,1.1,z*.91);
    } else if(preset==='tactical'){
      ideal.set(point-9,narrow?60:57,38);
      target.set(point+6,0,z*.19);
    } else {
      ideal.set(point-7,narrow?29:25,Math.max(33,(narrow?45:42)+z*.25));
      target.set(point+7,.6,z*(narrow?.40:.47));
    }
    if(first){camera.position.copy(ideal);look.copy(target);first=false;}
    camera.position.lerp(ideal,view.replay?.09:.075);look.lerp(target,.098);camera.lookAt(look);
    people.paint(view,camera,time/1000);
    ball.position.set(x,y,z);
    if(!view.replay){
      ball.rotation.x+=(z-previous.z)*4;
      ball.rotation.z-=(x-previous.x)*4;
    }
    previous.set(x,y,z);shadow.position.set(x,.027,z);
    shadow.material.opacity=.35/(1+y*1.5);
    cursorComfort(active,look,view.replay);
    renderer.render(scene,camera);
  }
  function cursorComfort(active,focus,replay) {
    const fov=replay?42:matchFocusDistance(active,focus)>57?47:41;
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
  }
  function matchFocusDistance(active,focus){return Math.hypot(active[0]-focus.x,active[1]-focus.z);}
  return {
    paint,resize,
    camera(mode){preset=mode;},
    destroy(){
      scene.traverse(obj=>{
        obj.geometry?.dispose();const materials=Array.isArray(obj.material)?obj.material:[obj.material];
        for(const mat of materials){mat?.map?.dispose();mat?.dispose();}
      });
      scene.background?.dispose();
      renderer.dispose();renderer.forceContextLoss();
    },
  };
}
