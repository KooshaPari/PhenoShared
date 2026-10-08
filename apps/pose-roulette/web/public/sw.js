'use strict';
const VERSION='0.7.1-rc.25';
const PREFIX='pose-roulette:'+self.registration.scope+':',CACHE=PREFIX+VERSION;
const ASSETS=['./', './model-assets.js', './job-lifecycle.js', './tracking-state.js', './mesh-safety.js', './reference-orientation.js', './vendor/thin-plate-spline-0.1.0.LICENSE', './vendor/thin-plate-spline-0.1.0.js', './releases/CHAT-RELEASE-TEMPLATE.md', './CHANGELOG.engineering.md', './release.json', './VERSIONING.md', './CHANGELOG.md', './changelog.html', './index.html', './upgrade.css', './masks.js', './mask-worker.js', './pose-semantics.js', './registration.js', './tps-adapter.js', './person-engine.js', './person-worker.js', './pose-fit.js', './pose-engine.js', './pose-worker.js', './preprocess.js', './coach.js', './recap-art.js', './recap.js', './camera.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-180.png', './releases/0.7.1-rc.25/model-assets.js', './releases/0.7.1-rc.25/masks.js', './releases/0.7.1-rc.25/pose-fit.js', './releases/0.7.1-rc.25/pose-engine.js', './releases/0.7.1-rc.25/pose-semantics.js', './releases/0.7.1-rc.25/job-lifecycle.js', './releases/0.7.1-rc.25/preprocess.js', './releases/0.7.1-rc.25/recap-art.js', './releases/0.7.1-rc.25/recap.js', './releases/0.7.1-rc.25/registration.js', './releases/0.7.1-rc.25/mesh-safety.js', './releases/0.7.1-rc.25/tps-adapter.js', './releases/0.7.1-rc.25/person-engine.js', './releases/0.7.1-rc.25/camera.js', './releases/0.7.1-rc.25/tracking-state.js', './releases/0.7.1-rc.25/coach.js', './releases/0.7.1-rc.25/mask-worker.js', './releases/0.7.1-rc.25/pose-worker.js', './releases/0.7.1-rc.25/person-worker.js', './releases/0.7.1-rc.25/reference-orientation.js'];
const URLS=ASSETS.map(p=>new URL(p,self.registration.scope).href);
const MODEL_CACHE='pose-roulette-ai-assets-4.8';
const AI_PREFIXES=['https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/','https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/','https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/','https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(URLS))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);url.hash='';
  if(AI_PREFIXES.some(p=>url.href.startsWith(p))){
    event.respondWith(caches.open(MODEL_CACHE).then(async cache=>{
      const cached=await cache.match(event.request);if(cached)return cached;
      const response=await fetch(event.request);if(response.ok&&response.type!=='opaque')try{await cache.put(event.request,response.clone());}catch(_){}
      return response;
    }));return;
  }
  url.search='';if(!URLS.includes(url.href))return;
  if(event.request.mode==='navigate'){
    event.respondWith(fetch(event.request).then(response=>{
      if(!response.ok)throw new Error('Offline');event.waitUntil(caches.open(CACHE).then(c=>c.put(url.href,response.clone())));return response;
    }).catch(()=>caches.match(url.href).then(c=>c||caches.match(new URL('./index.html',self.registration.scope).href))));
  }else event.respondWith(caches.open(CACHE).then(c=>c.match(url.href)).then(c=>c||fetch(event.request)));
});
