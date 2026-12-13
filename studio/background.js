const modelBase='https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation@0.1.1675465747/';
const MAX_EDGE=384;
const FOREGROUND_EDGE=1000;
let runtime;

function loadRuntime() {
  if (typeof window.SelfieSegmentation==='function') return Promise.resolve(window.SelfieSegmentation);
  if (!runtime) runtime=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=modelBase+'selfie_segmentation.js';
    script.crossOrigin='anonymous';
    let timer;
    function cleanup() {
      clearTimeout(timer);
      script.onload=script.onerror=null;
    }
    function failed() {
      cleanup();
      script.remove();
      reject(new Error('Studiobakgrunden kunde inte laddas.'));
    }
    script.onload=()=>{
      const Constructor=window.SelfieSegmentation;
      if (typeof Constructor!=='function') {failed();return;}
      cleanup();
      resolve(Constructor);
    };
    script.onerror=failed;
    timer=setTimeout(failed,12000);
    document.head.append(script);
  }).catch(error=>{runtime=null;throw error;});
  return runtime;
}

export function createVirtualCamera(video, onStatus) {
  const input=document.createElement('canvas');
  const matte=document.createElement('canvas');
  const foreground=document.createElement('canvas');
  const pixels=input.getContext('2d',{alpha:false});
  const mask=matte.getContext('2d',{willReadFrequently:true});
  const picture=foreground.getContext('2d');
  let session;
  let closed=false;
  let pending=false;
  let ready=false;
  let failed=false;
  let next=0;
  let videoTime=-1;
  let initializingTimer;
  let border;
  let bounds=null;

  function refineMask(result) {
    const {width,height}=matte;
    mask.clearRect(0,0,width,height);
    mask.drawImage(result.segmentationMask,0,0,width,height);
    const image=mask.getImageData(0,0,width,height);
    const data=image.data;
    const alpha=border;
    for(let i=0;i<alpha.length;i++)alpha[i]=data[i*4+3];
    let left=width,right=0,top=height,bottom=0,present=0;
    for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
      const i=y*width+x;
      const smooth=(alpha[i]*4+alpha[i-1]+alpha[i+1]+alpha[i-width]+alpha[i+width])*.125/255;
      const shifted=Math.max(0,Math.min(1,(smooth-.24)/.54));
      const feather=shifted*shifted*(3-2*shifted);
      const edge=Math.min(1,Math.min(x,width-1-x)/(width*.048),(height-1-y)/(height*.084),y/(height*.037));
      data[i*4+3]=Math.round(feather*edge*255);
      if(feather>.74){
        left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
        present++;
      }
    }
    for(let x=0;x<width;x++){data[x*4+3]=0;data[((height-1)*width+x)*4+3]=0;}
    for(let y=0;y<height;y++){data[(y*width)*4+3]=0;data[(y*width+width-1)*4+3]=0;}
    mask.putImageData(image,0,0);
    if(present<width*height*.008)return;
    const values=[left/width,Math.max(0,(top-3)/height),right/width,Math.min(1,(bottom+4)/height)];
    bounds=bounds?values.map((v,i)=>bounds[i]*.80+v*.20):values;
  }
  function closeSession() {
    if (!pending && session) {
      const previous=session;
      session=null;
      Promise.resolve().then(()=>previous.close()).catch(()=>{});
    }
  }
  function unavailable() {
    if (closed || failed) return;
    failed=true;
    ready=false;
    clearTimeout(initializingTimer);
    closeSession();
    onStatus('fallback');
  }
  onStatus('loading');
  initializingTimer=setTimeout(unavailable,22000);
  loadRuntime().then(Constructor=>{
    if (closed || failed) return;
    session=new Constructor({locateFile:file=>modelBase+file});
    session.setOptions({modelSelection:1});
    session.onResults(result=>{
      if (closed || failed) return;
      refineMask(result);
      if (!ready) {
        clearTimeout(initializingTimer);
        ready=true;
        onStatus('ready');
      }
    });
  }).catch(unavailable);

  function estimate(time) {
    if (!session || failed || closed || pending || time<next || video.currentTime===videoTime ||
        !video.videoWidth || !video.videoHeight || video.readyState<2) return;
    videoTime=video.currentTime;
    const scale=MAX_EDGE/Math.max(video.videoWidth,video.videoHeight);
    const width=Math.max(1,Math.round(video.videoWidth*scale));
    const height=Math.max(1,Math.round(video.videoHeight*scale));
    if (input.width!==width || input.height!==height) {
      for (const canvas of [input,matte]) {canvas.width=width;canvas.height=height;}
      const fullSize=Math.min(1,FOREGROUND_EDGE/Math.max(video.videoWidth,video.videoHeight));
      foreground.width=Math.max(1,Math.round(video.videoWidth*fullSize));
      foreground.height=Math.max(1,Math.round(video.videoHeight*fullSize));
      picture.imageSmoothingQuality='high';
      border=new Uint8ClampedArray(width*height);
      bounds=null;
      if (ready) {ready=false;onStatus('loading');}
      session.setOptions({modelSelection:width>=height ? 1 : 0});
    }
    pixels.drawImage(video,0,0,width,height);
    pending=true;
    const began=performance.now();
    const watchdog=setTimeout(unavailable,6500);
    Promise.resolve().then(()=>session.send({image:input})).catch(unavailable).finally(()=>{
      clearTimeout(watchdog);
      pending=false;
      next=performance.now()+Math.max(110,Math.min(600,(performance.now()-began)*1.5));
      if (closed || failed) closeSession();
    });
  }
  return {
    paint(time) {
      estimate(time);
      if (!ready || video.readyState<2 || !video.videoWidth ||
          Math.abs(video.videoWidth/video.videoHeight-foreground.width/foreground.height)>.04) return null;
      picture.clearRect(0,0,foreground.width,foreground.height);
      picture.drawImage(matte,0,0,foreground.width,foreground.height);
      picture.globalCompositeOperation='source-in';
      picture.drawImage(video,0,0,foreground.width,foreground.height);
      picture.globalCompositeOperation='source-over';
      return {image:foreground,bounds};
    },
    close() {
      closed=true;
      clearTimeout(initializingTimer);
      closeSession();
    },
  };
}
