const modelBase='https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation@0.1.1675465747/';
const MAX_EDGE=384;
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
  const mask=matte.getContext('2d');
  const picture=foreground.getContext('2d');
  let session;
  let closed=false;
  let pending=false;
  let ready=false;
  let failed=false;
  let next=0;
  let videoTime=-1;
  let initializingTimer;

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
      mask.clearRect(0,0,matte.width,matte.height);
      mask.drawImage(result.segmentationMask,0,0,matte.width,matte.height);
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
      for (const canvas of [input,matte,foreground]) {canvas.width=width;canvas.height=height;}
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
      picture.drawImage(matte,0,0);
      picture.globalCompositeOperation='source-in';
      picture.drawImage(video,0,0,foreground.width,foreground.height);
      picture.globalCompositeOperation='source-over';
      return foreground;
    },
    close() {
      closed=true;
      clearTimeout(initializingTimer);
      closeSession();
    },
  };
}
