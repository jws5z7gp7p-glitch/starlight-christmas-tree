(() => {
  'use strict';
  function readPose(points,aspect,holding) {
    const distance=(a,b)=>Math.hypot((points[a].x-points[b].x)*aspect,points[a].y-points[b].y);
    const width=Math.max(.035,distance(5,17),distance(0,9)*.76);
    const gap=distance(4,8)/width;
    let extended=0,curled=0;
    for(const [base,joint,tip] of [[5,6,8],[9,10,12],[13,14,16],[17,18,20]]) {
      const outer=distance(0,tip),middle=distance(0,joint);
      if(outer>middle*1.13 && distance(base,tip)>distance(base,joint)*1.46)extended++;
      if(outer<middle*1.08 || distance(base,tip)<distance(base,joint)*1.29)curled++;
    }
    // In a fist the index fingertip is tucked into the palm even if it touches the thumb.
    const pinch=gap<(holding?.50:.32) && (extended>=1 || distance(0,8)>distance(0,5)*1.13);
    const name=pinch?'pinch':(extended>=3 && gap>.40?'open':(curled>=3?'fist':'neutral'));
    return {name,x:1-(points[4].x+points[8].x)*.5,y:(points[4].y+points[8].y)*.5};
  }
  function connect(root,onShape,cards) {
    const button=root.querySelector('.gesture-switch'), label=button.querySelector('.gesture-label');
    const note=root.querySelector('.gesture-message'), cursor=root.querySelector('.hand-cursor');
    let model=null,stream=null,video=null,frame=0,session=0,active=false,loading=false,download=null;
    let lastTime=-1,lastInference=0,missingTime=0,candidate='',since=0,stable='',handCard=false,aim=null;
    function say(message) { if(note.textContent!==message)note.textContent=message; note.hidden=!message; }
    function releaseCamera() {
      if(frame) cancelAnimationFrame(frame);frame=0;
      download?.abort();download=null;
      stream?.getTracks().forEach(track=>track.stop());stream=null;
      if(video){video.pause();video.srcObject=null;video.remove();video=null;}
      active=false;loading=false;lastTime=-1;lastInference=0;missingTime=0;aim=null;
      if(handCard)cards.close();handCard=false;stable='';candidate='';since=0;
      cursor.hidden=true;root.dataset.hand='off';button.setAttribute('aria-pressed','false');label.textContent='手势互动';
    }
    function stop(){session++;releaseCamera();say('');}
    async function fetchModel(signal,report) {
      const {FilesetResolver,HandLandmarker}=await import('./hand/vision_bundle.mjs');
      const base=new URL('./hand/',document.baseURI);
      const files=await FilesetResolver.forVisionTasks(new URL('wasm',base).href);
      const settings={runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.48,minHandPresenceConfidence:.48,minTrackingConfidence:.50};
      if(typeof DecompressionStream!=='function') {
        return HandLandmarker.createFromOptions(files,{...settings,baseOptions:{modelAssetPath:new URL('hand_landmarker.task',base).href,delegate:'CPU'}});
      }
      const list=await fetch(new URL('downloads.json',base),{signal});
      if(!list.ok)throw new Error('Hand asset manifest unavailable');
      const manifest=await list.json(),wasm=files.wasmBinaryPath.includes('nosimd')?manifest.basic:manifest.simd;
      const groups=[wasm,manifest.model],parts=groups.map(()=>[]),queue=[];
      groups.forEach((group,g)=>group.forEach(([name,size],i)=>queue.push({g,i,name,size})));
      const total=queue.reduce((sum,item)=>sum+item.size,0);
      let received=0,next=0,lastPercent=-1;
      async function worker() {
        while(next<queue.length){
          const job=queue[next++];let block;
          for(let attempt=0;attempt<3;attempt++){
            if(signal.aborted)throw new DOMException('Cancelled','AbortError');
            const request=new AbortController(),cancel=()=>request.abort();
            signal.addEventListener('abort',cancel,{once:true});
            const deadline=setTimeout(cancel,45000);
            try {
              const reply=await fetch(new URL(job.name,base),{signal:request.signal});
              if(!reply.ok)throw new Error('Hand asset unavailable');
              block=await reply.arrayBuffer();
              if(block.byteLength!==job.size)throw new Error('Incomplete hand asset');
              break;
            } catch(err) {if(signal.aborted||attempt===2)throw err;}
            finally {clearTimeout(deadline);signal.removeEventListener('abort',cancel);}
          }
          parts[job.g][job.i]=block;received+=block.byteLength;
          const percent=Math.min(99,Math.floor(100*received/total));
          if(percent!==lastPercent){report('正在加载手势识别 '+percent+'%');lastPercent=percent;}
        }
      }
      await Promise.all(Array.from({length:6},()=>worker()));
      const inflate=blocks=>new Response(new Blob(blocks).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      const [binary,weights]=await Promise.all(parts.map(inflate));
      if(signal.aborted)throw new DOMException('Cancelled','AbortError');
      const binaryURL=URL.createObjectURL(new Blob([binary],{type:'application/wasm'}));
      report('正在启动手势识别…');
      try {return await HandLandmarker.createFromOptions({...files,wasmBinaryPath:binaryURL},{...settings,baseOptions:{modelAssetBuffer:new Uint8Array(weights),delegate:'CPU'}});}
      finally {URL.revokeObjectURL(binaryURL);}
    }
    function consider(pose,now) {
      const rect=root.getBoundingClientRect(),x=rect.left+Math.min(.97,Math.max(.03,pose.x))*rect.width,y=rect.top+Math.min(.97,Math.max(.03,pose.y))*rect.height;
      aim=aim?{x:aim.x+(x-aim.x)*.59,y:aim.y+(y-aim.y)*.59}:{x,y};
      cursor.style.left=(aim.x-rect.left)+'px';cursor.style.top=(aim.y-rect.top)+'px';cursor.hidden=false;
      if(candidate!==pose.name){candidate=pose.name;since=now;return;}
      if(candidate===stable || now-since<(candidate==='neutral'?145:100))return;
      if(stable==='pinch' && handCard){cards.close();handCard=false;}
      stable=candidate;root.dataset.hand=stable;
      if(stable==='open')onShape(true);
      else if(stable==='fist')onShape(false);
      else if(stable==='pinch'&&!cards.isOpen()) {onShape(true);cards.selectNearest(aim.x,aim.y);handCard=true;}
    }
    function tick(now) {
      if(!active)return;
      if(!document.hidden && video && video.readyState>=2 && video.currentTime!==lastTime && now-lastInference>=77) {
        lastTime=video.currentTime;lastInference=now;
        try {
          const found=model.detectForVideo(video,now).landmarks;
          if(found.length) {
            missingTime=0;say('张开手掌散开 · 握拳聚拢 · 捏合看卡');consider(readPose(found[0],video.videoWidth/video.videoHeight,stable==='pinch'),now);
          } else {
            missingTime ||= now;
            if(now-missingTime>420){cursor.hidden=true;candidate='';stable='';aim=null;root.dataset.hand='waiting';if(handCard){cards.close();handCard=false;}say('请将一只手放到镜头前。');}
          }
        } catch(error) {stop();say('手势识别暂时不可用，可以点按下方按钮。');return;}
      }
      frame=requestAnimationFrame(tick);
    }
    async function start() {
      if(active||loading){stop();return;}
      if(!navigator.mediaDevices?.getUserMedia){say('此浏览器无法使用摄像头，可以点按下方按钮。');return;}
      const id=++session;loading=true;label.textContent='取消手势';root.dataset.hand='loading';say('允许摄像头后即可用手势。画面只在本机识别。');
      try {
        const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:480},height:{ideal:360},frameRate:{ideal:18,max:24}},audio:false});
        if(id!==session){media.getTracks().forEach(t=>t.stop());return;}
        stream=media;
        video=document.createElement('video');video.muted=true;video.playsInline=true;video.autoplay=true;video.setAttribute('aria-hidden','true');video.style.cssText='position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:0;pointer-events:none';
        root.append(video);video.srcObject=media;await video.play();
        if(id!==session)return;
        if(!model){
          say('正在加载手势识别 0%');const controller=new AbortController();download=controller;
          const loaded=await fetchModel(controller.signal,message=>{if(id===session)say(message);});
          if(id!==session){loaded.close();return;}
          model=loaded;download=null;
        }
        if(id!==session)return;
        active=true;loading=false;button.setAttribute('aria-pressed','true');label.textContent='关闭手势';root.dataset.hand='waiting';say('请将一只手放到镜头前。');
        frame=requestAnimationFrame(tick);
      } catch(error) {
        if(id!==session)return;
        releaseCamera();
        say(error.name==='NotAllowedError'?'摄像头权限未开启，仍可点按散开星光或查看贺卡。':(error.name==='NotFoundError'?'没有找到摄像头，仍可使用触屏或鼠标。':'暂时无法开启手势，可以再次尝试或直接点按。'));
      }
    }
    button.addEventListener('click',start);
    window.addEventListener('pagehide',stop);
  }
  window.NoelHands={connect};
})();
