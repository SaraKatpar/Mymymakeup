const outer = [61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146];
const inner = [78,191,80,81,82,13,312,311,310,415,308,324,318,402,317,14,87,178,88,95];
const cdn = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304';
const modelPath = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
let modulePromise;
let imageDetector;
async function detector(runningMode) {
  modulePromise ||= import(cdn + '/vision_bundle.mjs').then(async tasks => ({
    tasks, files:await tasks.FilesetResolver.forVisionTasks(cdn + '/wasm')
  })).catch(error=>{ modulePromise = null; throw error; });
  const {tasks,files} = await modulePromise;
  return tasks.FaceLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetPath:modelPath},
    runningMode,
    numFaces:1
  });
}

export function createMirror($) {
  const canvas = $('#preview');
  const ctx = canvas.getContext('2d');
  const video = $('#video');
  const status = $('#mirror-status');
  const intensity = $('#intensity');
  const compare = $('#compare');
  const sources = ['sample','upload','camera'];
  let color = '#8f303e';
  let source;
  let lips;
  let sampleData;
  let mode = 'sample';
  let stream;
  let tracker;
  let frame;
  let message = '';
  let sequence = 0;
  let before = false;

  function setStatus(text) {
    if (text !== message) status.textContent = text;
    message = text;
  }

  function draw() {
    if (!source) {
      ctx.clearRect(0,0,canvas.width,canvas.height);
      return;
    }
    const videoSource = source === video;
    const width = videoSource ? video.videoWidth : source.naturalWidth;
    const height = videoSource ? video.videoHeight : source.naturalHeight;
    if (!width || !height) return;
    const scale = 780 / Math.max(width,height);
    const w = Math.round(width*scale);
    const h = Math.round(height*scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.save();
    if (videoSource) {
      ctx.translate(w,0);
      ctx.scale(-1,1);
    }
    ctx.drawImage(source,0,0,w,h);
    if (lips && !before) {
      const path = new Path2D();
      for (const contour of lips) {
        contour.forEach(([x,y],index)=>path[index === 0 ? 'moveTo' : 'lineTo'](x*w,y*h));
        path.closePath();
      }
      ctx.globalCompositeOperation = 'soft-light';
      ctx.globalAlpha = +intensity.value / 100;
      ctx.fillStyle = color;
      ctx.fill(path,'evenodd');
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = +intensity.value / 360;
      ctx.fill(path,'evenodd');
    }
    ctx.restore();
  }

  function select(next) {
    sequence++;
    cancelAnimationFrame(frame);
    stream?.getTracks().forEach(track=>track.stop());
    stream = null;
    video.srcObject = null;
    tracker?.close();
    tracker = null;
    mode = next;
    source = null;
    lips = null;
    for (const name of sources) $('#'+name).setAttribute('aria-pressed',String(name === next));
    $('#camera').textContent = next === 'camera' ? 'Stop camera' : 'Use camera';
    draw();
    return sequence;
  }
  const contours = points => points ? [outer,inner].map(loop=>loop.map(i=>[points[i].x,points[i].y])) : null;

  async function loadPhoto(url, request, sample) {
    const photo = new Image();
    photo.src = url;
    try {
      await photo.decode();
      if (request !== sequence) return;
      source = photo;
      draw();
      if (sample) {
        sampleData ||= fetch('/assets/model-lips.json').then(response=>response.ok ? response.json() : null).catch(()=>null);
        lips = await sampleData;
        if (request !== sequence) return;
        if (lips) {
          draw();
          setStatus('Model portrait · Virtual shade preview');
          return;
        }
      }
      setStatus('Finding the lip contour…');
      imageDetector ||= detector('IMAGE').catch(error=>{ imageDetector = null; throw error; });
      const model = await imageDetector;
      if (request !== sequence) return;
      lips = contours(model.detect(photo).faceLandmarks[0]);
      draw();
      setStatus(lips ? (sample ? 'Model portrait · Virtual shade preview' : 'Your photo · Virtual shade preview') : 'No face detected. Try a well-lit, straight-on portrait.');
    } catch {
      if (request === sequence) setStatus(source ? 'Face tracking could not load. Try again or switch to the model.' : 'Could not open this image. Try a JPG or PNG.');
    }
  }
  const model = () => {
    const request = select('sample');
    setStatus('Loading model portrait…');
    loadPhoto('/assets/model.jpg',request,true);
  };
  $('#sample').onclick = model;
  $('#upload').onclick = () => $('#file').click();
  $('#file').onchange = async event=>{
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 15000000) {
      setStatus('Choose a photo under 15 MB.');
      return;
    }
    const request = select('upload');
    setStatus('Opening your photo…');
    const url = URL.createObjectURL(file);
    try { await loadPhoto(url,request,false); } finally { URL.revokeObjectURL(url); }
  };
  $('#camera').onclick = async ()=>{
    if (mode === 'camera') return model();
    if (!navigator.mediaDevices?.getUserMedia) return setStatus('Camera access is unavailable here. Upload a photo instead.');
    const request = select('camera');
    setStatus('Allow camera access to begin.');
    try {
      const opened = await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:720}},audio:false});
      if (request !== sequence) {
        opened.getTracks().forEach(track=>track.stop());
        return;
      }
      stream = opened;
      video.srcObject = stream;
      await video.play();
      if (request !== sequence) return;
      source = video;
      draw();
      setStatus('Loading camera tracking…');
      const ready = await detector('VIDEO');
      if (request !== sequence) {
        ready.close();
        return;
      }
      tracker = ready;
      let last = -1;
      const render = now=>{
        if (request !== sequence) return;
        try {
          if (video.readyState >= 2 && last !== video.currentTime) {
            last = video.currentTime;
            lips = contours(tracker.detectForVideo(video,now).faceLandmarks[0]);
            draw();
            setStatus(lips ? 'Live camera · Virtual shade preview' : 'Center your face in even light.');
          }
          frame = requestAnimationFrame(render);
        } catch {
          select('sample');
          loadPhoto('/assets/model.jpg',sequence,true);
        }
      };
      frame = requestAnimationFrame(render);
    } catch (error) {
      if (request !== sequence) return;
      select('sample');
      const fallback = sequence;
      const notice = error.name === 'NotAllowedError' ? 'Camera permission was denied. You can still upload a photo.' : 'Camera tracking is unavailable. You can still upload a photo.';
      setStatus(notice);
      await loadPhoto('/assets/model.jpg',fallback,true);
      if (fallback === sequence) setStatus(notice);
    }
  };
  intensity.oninput = ()=>{
    $('#intensity-value').textContent = intensity.value + '%';
    draw();
  };
  compare.onclick = ()=>{
    before = !before;
    compare.setAttribute('aria-pressed',String(before));
    compare.textContent = before ? 'Show after' : 'Show before';
    draw();
  };
  window.addEventListener('pagehide',()=>{ if (mode === 'camera') model(); });
  model();
  return {setShade(value){color = value; draw();}};
}
