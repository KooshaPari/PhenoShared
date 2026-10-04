/* v4 — optional short-form export. Synthesized sound needs no microphone.
 * All motion replays the actual immutable spin descriptor. The saved original
 * is never recompressed; only this second video uses rendered copies. */
(()=>{'use strict';
  let latest=null,active=null;const prepared=new WeakMap();
  window.addEventListener('pose-spin',e=>{latest=Object.freeze({...e.detail});});
  const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
  async function image(src){const im=new Image();im.src=src;await im.decode();return im;}
  async function decode(blob,max=1800){
    const url=URL.createObjectURL(blob);try{
      const im=await image(url),k=Math.min(1,max/Math.max(im.width,im.height));
      const c=canvas(Math.max(1,Math.round(im.width*k)),Math.max(1,Math.round(im.height*k)));c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c;
    }finally{URL.revokeObjectURL(url);}
  }
  function preparePhoto(blob){
    if(!prepared.has(blob)){
      const promise=decode(blob).catch(error=>{if(prepared.get(blob)===promise)prepared.delete(blob);throw error;});
      prepared.set(blob,promise);
    }
    return prepared.get(blob);
  }
  function match(id){return latest?.winnerId===id?latest:null;}
  function cancel(){active?.cancel();}
  function supported(){return typeof MediaRecorder!=='undefined'&&typeof HTMLCanvasElement.prototype.captureStream==='function';}
  function sound(context,destination,start,duration,style){
    const gain=context.createGain();gain.gain.value=style==='editorial'?.12:.22;gain.connect(destination);
    const bpm=style==='editorial'?104:132,beat=60/bpm;
    let seed=97;const noise=context.createBuffer(1,Math.round(context.sampleRate*.18),context.sampleRate),data=noise.getChannelData(0);
    for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=(seed/4294967296*2-1)*(1-i/data.length);}
    function tone(t,from,to,length,amp,type='sine'){
      const o=context.createOscillator(),g=context.createGain();o.type=type;o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+length);
      g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(amp,t+.004);g.gain.exponentialRampToValueAtTime(.001,t+length);o.connect(g);g.connect(gain);o.start(t);o.stop(t+length+.01);
    }
    function tick(t,amp=.10){const n=context.createBufferSource(),g=context.createGain();n.buffer=noise;g.gain.value=amp;n.connect(g);g.connect(gain);n.start(t);}
    for(let t=0,n=0;t<duration;t+=beat,n++){
      tone(start+t,120,42,.14,.65);if(style!=='editorial')tick(start+t+beat/2,.13);
      if(n%4===2)tick(start+t,.24);
    }
    for(let t=.6;t<2.94;t+=.10+(t/3)*.12)tone(start+t,820,520,.028,.13);
    tone(start+3.15,660,880,.12,.25);tone(start+3.29,880,1100,.13,.18);
    tone(start+4.45,135,38,.22,.85);tick(start+4.45,.4);
    if(style==='chaos'){tone(start+4.51,320,690,.18,.13,'triangle');tone(start+4.68,680,390,.14,.11,'triangle');}
    return gain;
  }
  async function create({spin,photo,reference,referencePrepared=null,options={},progress=()=>{}}){
    if(!supported())throw new Error('This browser cannot export a canvas video. Your original photo is unaffected.');
    if(!spin)throw new Error('Spin a pose first. A different or invented spin will not be substituted.');
    if(active)throw new Error('A recap is already being rendered.');
    let rejectCancellation;
    const cancellation=new Promise((_,reject)=>{rejectCancellation=reject;});cancellation.catch(()=>{});
    const token={cancelled:false,cancel(){this.cancelled=true;rejectCancellation(new Error('Recap cancelled. Your original photo is still available.'));}};active=token;
    async function bounded(promise,ms,message){let timer;try{return await Promise.race([promise,cancellation,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(message)),ms);})]);}finally{clearTimeout(timer);}}
    let stream,recorder,frame,wake,ended,renderer,audio,audioDestination,watchdog,drainTimer,preparedPhoto,imagesReady=false,encodingError=null;
    const hidden=()=>{if(document.hidden)token.cancel();};document.addEventListener('visibilitychange',hidden);
    try{
      // Create/resume under the original button gesture, before asynchronous image work.
      if(options.sound){try{const Audio=window.AudioContext||window.webkitAudioContext;if(Audio){audio=new Audio();audioDestination=audio.createMediaStreamDestination();await bounded(audio.resume(),5000,'Audio startup timed out; export will be silent.');if(audio.state!=='running'){audio.close().catch(()=>{});audio=null;audioDestination=null;}}}catch(_){if(audio)audio.close().catch(()=>{});audio=null;audioDestination=null;}}
      if(token.cancelled)throw new Error('Recap cancelled. Your original photo is still available.');
      progress('Preparing the edit. The clean original stays untouched…');
      preparedPhoto=preparePhoto(photo);
      const [wheel,pose,shot,cutout]=await bounded(Promise.all([image(spin.wheel),
        referencePrepared?.source instanceof Blob?decode(referencePrepared.source):decode(reference),
        preparedPhoto,referencePrepared?.cutout instanceof Blob?decode(referencePrepared.cutout,1200):null]),20000,'Recap image preparation timed out. Retry or use a smaller image.');imagesReady=true;
      if(token.cancelled)throw new Error('Recap cancelled. Your photo is still available.');
      const hasAudio=!!audioDestination;
      const types=hasAudio?['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm']:['video/mp4;codecs=avc1.42E01E','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'];
      const mimeType=types.find(t=>MediaRecorder.isTypeSupported(t));
      if(!mimeType)throw new Error('No supported video encoder. The original photo is unaffected.');
      const high=options.quality==='1080',width=high?1080:720,height=high?1920:1280,fps=high?30:24;
      const c=canvas(width,height);renderer=PoseRecapArt.create({canvas:c,wheel,pose,shot,cutout,spin,options});
      const fullDuration=renderer.duration;
      const segment=options.segment&&Number.isFinite(options.segment.start)&&Number.isFinite(options.segment.end)
        ?{start:Math.max(0,Math.min(fullDuration,options.segment.start)),end:Math.max(0,Math.min(fullDuration,options.segment.end))}:null;
      if(segment&&segment.end<=segment.start+120)throw new Error('Template clip window is too short.');
      const offset=segment?.start||0,duration=segment?segment.end-segment.start:fullDuration;
      renderer.draw(offset);stream=c.captureStream(fps);
      if(hasAudio)for(const track of audioDestination.stream.getAudioTracks())stream.addTrack(track);
      recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:high?8500000:4500000,audioBitsPerSecond:128000});
      const chunks=[];
      ended=new Promise((resolve,reject)=>{
        recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data);};
        recorder.onerror=e=>{encodingError=e.error||new Error('Video encoding failed.');reject(encodingError);};
        recorder.onstop=()=>resolve();
      });ended.catch(()=>{});
      let wakeAbandoned=false;
      if(navigator.wakeLock)try{const pending=navigator.wakeLock.request('screen');pending.then(lock=>{if(wakeAbandoned||token.cancelled||active!==token)lock.release().catch(()=>{});}).catch(()=>{});wake=await bounded(pending,2000,'Wake lock unavailable.');}catch(_){wakeAbandoned=true;}
      if(token.cancelled)throw new Error('Recap cancelled. Your original photo is still available.');
      recorder.start(250);
      const startAudio=audio?.currentTime||0;
      if(audio&&!segment)sound(audio,audioDestination,startAudio,duration/1000,options.style||'snap');
      const started=performance.now();let last=-Infinity,rendered=0;
      await Promise.race([cancellation,new Promise((resolve,reject)=>{
        watchdog=setTimeout(()=>{cancelAnimationFrame(frame);reject(new Error('Video export timed out. Keep this tab visible and retry at 720p.'));},duration*2.5+6000);
        function tick(now){
          if(token.cancelled||encodingError){reject(encodingError||new Error('Recap cancelled. Your original photo is still available.'));return;}
          const elapsed=audio?(audio.currentTime-startAudio)*1000:now-started;
          if(elapsed-last>=1000/fps-2){renderer.draw(offset+Math.min(elapsed,duration));last=elapsed;rendered++;progress(`Rendering ${options.segment?.label||options.style||'snap'} · ${Math.min(100,Math.round(elapsed/duration*100))}% · keep this tab open`);}
          if(elapsed>=duration){resolve();}else frame=requestAnimationFrame(tick);
        }frame=requestAnimationFrame(tick);
      })]);
      clearTimeout(watchdog);
      if(recorder.state!=='inactive')recorder.stop();
      await Promise.race([ended,cancellation,new Promise((_,reject)=>{drainTimer=setTimeout(()=>reject(new Error('The encoder did not finish. Retry at 720p.')),10000);})]);clearTimeout(drainTimer);
      if(token.cancelled)throw new Error('Recap cancelled. Your original is still available.');
      const type=recorder.mimeType||mimeType,blob=new Blob(chunks,{type});if(!blob.size)throw new Error('The encoder returned an empty video.');
      const ext=type.toLowerCase().includes('mp4')?'mp4':'webm';
      const base=options.segment?.fileBase||`pose-${options.style||'snap'}-${new Date().toISOString().replace(/[:.]/g,'-')}`;
      return {blob,name:`${base}.${ext}`,width,height,duration:duration/1000,type,sound:hasAudio&&!segment,style:options.style||'snap',renderedFrames:rendered,
        warning:rendered<duration/1000*fps*.65?'This device rendered slowly. Try 720p or Reduce motion.':options.sound&&!hasAudio?'Sound was unavailable in this browser; this export is silent.':''};
    }finally{
      if(!imagesReady&&prepared.get(photo)===preparedPhoto)prepared.delete(photo);
      clearTimeout(watchdog);clearTimeout(drainTimer);document.removeEventListener('visibilitychange',hidden);cancelAnimationFrame(frame);
      if(recorder&&recorder.state!=='inactive')recorder.stop();ended?.catch(()=>{});stream?.getTracks().forEach(t=>t.stop());
      // Teardown APIs can also stall. Never hold the next export hostage to them.
      if(active===token)active=null;
      if(audio)try{audio.close().catch(()=>{});}catch(_){}if(wake)wake.release().catch(()=>{});renderer?.dispose();
    }
  }
  window.PoseRecap={create,cancel,match,supported,preparePhoto};
})();
