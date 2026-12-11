(() => {
  'use strict';
  const tau = 2 * Math.PI;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const mix = (a, b, t) => a + (b-a)*t;
  function randomSource(seed) {
    return () => { seed = (Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; };
  }
  function glow(ctx,x,y,rx,ry,color,opacity) {
    ctx.save(); ctx.translate(x,y); ctx.scale(rx,ry);
    const gradient=ctx.createRadialGradient(0,0,0,0,0,1);
    gradient.addColorStop(0,'rgba('+color+','+opacity+')'); gradient.addColorStop(.42,'rgba('+color+','+opacity*.39+')'); gradient.addColorStop(1,'rgba('+color+',0)');
    ctx.fillStyle=gradient; ctx.fillRect(-1,-1,2,2); ctx.restore();
  }
  function paintNight(g,w,h) {
    const random=randomSource(41128);
    const grad=g.createLinearGradient(0,0,0,h);
    for(const [at,col] of [[0,'#030817'],[.29,'#08132d'],[.55,'#0d2645'],[.73,'#173554'],[1,'#071225']]) grad.addColorStop(at,col);
    g.fillStyle=grad; g.fillRect(0,0,w,h);
    glow(g,w*.71,h*.31,w*.53,h*.45,'22,62,112',.46);
    for(let i=0; i<Math.min(680,Math.max(170,w*h/2300)); i++) {
      const x=random()*w, y=Math.pow(random(),1.18)*h*.74, r=.27+random()*.78;
      g.beginPath(); g.arc(x,y,r,0,tau); g.fillStyle='rgba(212,228,255,'+(.17+random()*.65)+')';g.fill();
      if(i%37===0) {g.fillStyle='#c4e3f09a';g.fillRect(x-r*2.6,y-.33,r*5.2,.66);g.fillRect(x-.33,y-r*2.6,.66,r*5.2);}
    }
    g.save(); g.globalCompositeOperation='screen';
    function curtain(layer) {
      const base=(u)=>h*(layer===0 ? .325+.067*Math.sin(tau*(u*1.23+.09))+.041*Math.sin(tau*(u*2.71-.11)) : .42+.079*Math.sin(tau*(u*1.13-.08))+.048*Math.sin(tau*(u*2.19+.23)));
      const step=Math.max(1.1,w/740);
      for(let x=-step; x<w+step; x+=step) {
        const u=x/w, y=base(u), wave=.5+.5*Math.sin(u*31+layer*2+2*Math.sin(u*11));
        const shape=.20+.80*Math.pow(wave,.63);
        const len=h*(.047+.125*shape)*(.76+.24*Math.sin(u*120+3*Math.sin(u*22)));
        const intensity=(layer===0?.92:.68)*(.38+.62*shape)*(.65+.35*Math.pow(Math.sin(u*286+Math.sin(u*72)),2));
        const gx=g.createLinearGradient(0,y-len,0,y+len*.25);
        gx.addColorStop(0,'rgba(61,77,205,0)'); gx.addColorStop(.37,'rgba(55,79,251,'+intensity*.29+')');
        gx.addColorStop(.70,'rgba(16,157,223,'+intensity*.37+')'); gx.addColorStop(.82,'rgba(35,222,234,'+intensity*.67+')');
        gx.addColorStop(.92,'rgba(29,128,216,'+intensity*.27+')'); gx.addColorStop(1,'rgba(22,90,174,0)');
        g.beginPath(); g.moveTo(x-len*.19,y-len); g.lineTo(x+step*1.1-len*.19,y-len); g.lineTo(x+step*1.12,y+len*.25); g.lineTo(x,y+len*.25);g.closePath();g.fillStyle=gx;g.fill();
      }
      g.beginPath();for(let x=-2;x<=w+4;x+=3){const y=base(x/w);if(x===-2)g.moveTo(x,y);else g.lineTo(x,y);}
      g.lineWidth=Math.max(.7,h/1100);g.strokeStyle=layer===0?'#54e4ee61':'#5bc6fc46';g.shadowColor='#18bafa';g.shadowBlur=h*.016;g.stroke();g.shadowBlur=0;
    }
    curtain(0); curtain(1);g.restore();
    const horizon=.73*h;
    function ridgePlane(layer) {
      const stops=[], stride=w/(layer?11:15);
      for(let x=-stride;x<w+stride;) {
        const span=stride*(.56+random()*.98);
        const low=h*(layer?.69:.63), height=h*(layer?.056:.092);
        stops.push([x,low+(.35+random()*.5)*height]);
        stops.push([x+span*(.30+random()*.39),low-(.05+Math.pow(random(),1.4)*1.18)*height]);
        x+=span;
      }
      g.beginPath();g.moveTo(stops[0][0],horizon+h*.04);for(const [x,y] of stops)g.lineTo(x,y);g.lineTo(stops[stops.length-1][0],horizon+h*.04);g.closePath();
      g.fillStyle=layer?'#112747':'#1c3b65';g.fill();
      for(let i=1;i<stops.length-1;i+=2) {
        const [x,y]=stops[i], [lx,ly]=stops[i-1], [rx,ry]=stops[i+1];
        const foot=x+stride*(.11+random()*.25);
        g.beginPath();g.moveTo(x,y);g.lineTo(rx,ry);g.lineTo(foot,horizon+h*.035);g.closePath();g.fillStyle=layer?'#0d2040':'#183050';g.fill();
        const f=.23+random()*.26;
        g.beginPath();g.moveTo(x,y);g.lineTo(mix(x,rx,f*.70),mix(y,ry,f*.70));g.lineTo(mix(x,foot,.23),mix(y,horizon,.24));g.lineTo(mix(x,lx,.24),mix(y,ly,.37));g.lineTo(mix(x,lx,.38),mix(y,ly,.31));g.lineTo(mix(x,lx,f),mix(y,ly,f));g.closePath();
        g.fillStyle=layer?'#2d486b':(i%3?'#40648b':'#547ea8');g.fill();
      }
    }
    ridgePlane(0);ridgePlane(1);
    const ground=g.createLinearGradient(0,h*.70,0,h);ground.addColorStop(0,'#1e3c60');ground.addColorStop(.12,'#162e4c');ground.addColorStop(.49,'#101e38');ground.addColorStop(1,'#050e21');
    g.beginPath();g.moveTo(0,h);
    const edge=(u)=>h*(.745+.018*Math.sin(7*u-.7)+.012*Math.cos(12*u));
    for(let x=0;x<=w+5;x+=5)g.lineTo(x,edge(x/w));g.lineTo(w,h);g.closePath();g.fillStyle=ground;g.fill();
    for(let i=0;i<Math.min(280,w/3);i++) {
      const x=random()*w, y=edge(x/w)+random()*h*.015;
      const s=h*(.005+Math.pow(random(),2)*.038);
      g.fillStyle=random()<.5?'#10223a':'#122941';g.beginPath();g.moveTo(x,y-s);g.lineTo(x+s*.20,y);g.lineTo(x-s*.20,y);g.closePath();g.fill();
    }
    glow(g,w*.59,h*.775,w*.65,h*.06,'70,122,165',.24);
    for(let i=0;i<1150;i++) { const x=random()*w,y=h*(.753+random()*.24);if(y<edge(x/w))continue;g.fillStyle='rgba(157,189,217,'+(random()*.11)+')';g.fillRect(x,y,.5+random()*2.8,.52); }
  }

  const cards=[
    {title:'圣诞小鸭',wish:'愿你被温暖的小事包围。',pos:'0% 0%',angle:3.34,y:2.83},
    {title:'雪夜木屋',wish:'愿每一次晚归，都有灯为你亮着。',pos:'100% 0%',angle:.22,y:3.78},
    {title:'木马工坊',wish:'愿你永远留着一份童心。',pos:'0% 100%',angle:2.22,y:1.30},
    {title:'初雪来信',wish:'愿你想念的人，也正好想起你。',pos:'100% 100%',angle:5.78,y:1.75}
  ];
  function createCards(root) {
    const orbit=root.querySelector('.card-orbits'), dialog=root.querySelector('.photo-viewer');
    const frame=dialog.querySelector('.photo-frame'), photo=dialog.querySelector('.photo-image');
    const heading=dialog.querySelector('h2'), blessing=dialog.querySelector('.photo-blessing');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const thumbs=cards.map((item,index)=>{
      const button=document.createElement('button'); button.type='button'; button.className='orbit-card';
      button.setAttribute('aria-label','查看贺卡：'+item.title); button.style.setProperty('--photo-pos',item.pos);
      const border=document.createElement('span');border.className='mini-frame';button.append(border);
      button.addEventListener('click',()=>open(index,button));orbit.append(button);return button;
    });
    let index=0, last=-1, source=null, focusOrigin=null, animation=null;
    function show(i) {
      index=(i+cards.length)%cards.length;const c=cards[index];last=index;
      photo.style.setProperty('--photo-pos',c.pos);photo.setAttribute('aria-label',c.title);
      heading.textContent=c.title;blessing.textContent=c.wish;
    }
    function open(i,origin=thumbs[i]) {
      if(isOpen()){show(i);return;}
      root.dispatchEvent(new Event('noel:reveal'));
      source=origin;focusOrigin=document.activeElement;show(i);
      if(typeof dialog.showModal==='function') dialog.showModal();
      else {dialog.setAttribute('open','');dialog.setAttribute('data-inline','');dialog.querySelector('.photo-close').focus();}
      const from=thumbs[index].getBoundingClientRect(),to=frame.getBoundingClientRect();
      if(!reduced.matches && typeof frame.animate==='function') {
        const dx=from.x+from.width/2-to.x-to.width/2,dy=from.y+from.height/2-to.y-to.height/2;
        animation?.cancel();
        animation=frame.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+Math.max(.06,from.width/to.width)+') rotateY(-68deg) rotate(-7deg)'},{transform:'none'}],{duration:620,easing:'cubic-bezier(.16,.75,.22,1)'});
      }
    }
    function isOpen(){return dialog.hasAttribute('open');}
    function close(){if(!isOpen())return;if(typeof dialog.close==='function')dialog.close();else {dialog.removeAttribute('open');dialog.dispatchEvent(new Event('close'));}}
    function selectNearest(x,y) {
      if(isOpen())return;
      let nearest=0,min=Infinity;
      thumbs.forEach((b,i)=>{const rect=b.getBoundingClientRect(),d=Math.hypot(rect.x+rect.width/2-x,rect.y+rect.height/2-y);if(d<min){min=d;nearest=i;}});
      open(nearest,thumbs[nearest]);
    }
    function update(view,project,time,spread) {
      const margin=view.w<650?27:42, foot=view.h-(view.h<470?53:94);
      thumbs.forEach((button,i)=>{
        const c=cards[i], a=c.angle+time*.115;
        const rx=2.40+.42*spread, z=Math.sin(a)*(1.27+spread*.65);
        const p=project(Math.cos(a)*rx,c.y+.105*Math.sin(time*.9+i*1.7)+spread*.18*Math.cos(a),z);
        const x=clamp(p.x,margin,view.w-margin),y=clamp(p.y,view.h<470?66:96,foot);
        const width=clamp(p.scale*(.49+.05*Math.sin(a)),view.w<650?35:39,71);
        const physical=Math.max(44,width+8),angle=6*Math.sin(a+time*.19),turn=18*Math.sin(a*.96);
        button.style.width=physical+'px';button.style.height=(physical+2)+'px';
        button.style.transform='translate('+x.toFixed(2)+'px,'+y.toFixed(2)+'px) translate(-50%,-50%) perspective(200px) rotateY('+turn.toFixed(1)+'deg) rotate('+angle.toFixed(1)+'deg)';
        button.style.zIndex=String(Math.round(p.depth*10+70));
      });
    }
    root.querySelector('.album-open').addEventListener('click',e=>open((last+1)%cards.length,e.currentTarget));
    dialog.querySelector('.photo-next').addEventListener('click',()=>show(index+1));
    dialog.querySelector('.photo-prev').addEventListener('click',()=>show(index-1));
    dialog.querySelector('.photo-close').addEventListener('click',close);
    dialog.addEventListener('click',e=>{if(e.target===dialog)close();});
    dialog.addEventListener('keydown',e=>{if(e.key==='Escape'&&dialog.hasAttribute('data-inline'))close();if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();show(index+(e.key==='ArrowRight'?1:-1));}});
    dialog.addEventListener('close',()=>{animation?.cancel();const back=focusOrigin instanceof HTMLButtonElement?focusOrigin:source;back?.focus({preventScroll:true});});
    return {update,close,selectNearest,isOpen};
  }

  const wrapping=[
    ['#b33748','#632238','#ed7271','#ffe1a5'],['#167f81','#104a5c','#5dbab1','#f9d596'],
    ['#bd5944','#81352f','#ef8e68','#fce3c2'],['#d6a551','#805831','#f2ca78','#aa3842'],
    ['#457597','#2b486c','#7da2bc','#fbe6bb']
  ];
  function createPresents() {
    const random=randomSource(273453);
    return Array.from({length:42},(_,i)=>{
      const a=i*2.39996+random()*.24, r=1.33+random()*.78, size=.105+Math.pow(random(),1.12)*.26;
      const b=random()*tau, t=random()*2-1;
      return {x:Math.cos(a)*r,y:.01,z:Math.sin(a)*r, size,h:size*(.63+random()*.54), angle:random()*tau, hue:wrapping[i%wrapping.length],
        gx:Math.cos(b)*(2.50+1.85*random()),gz:Math.sin(b)*(1.3+1.9*random()),gy:2.55+t*2.92, phase:random()*tau};
    });
  }
  function drawParcels(back,front,view,project,boxes,time,s) {
    const horizontal=clamp(view.w/view.h*1.26,.74,1.78);
    const sorted=boxes.map(box=>{
      const a=box.phase;
      const x=mix(box.x,box.gx*horizontal+Math.sin(time*.37+a)*.24,s);
      const y=mix(box.y,box.gy+Math.sin(time*.68+a)*.22,s)+Math.sin(s*Math.PI)*.5;
      const z=mix(box.z,box.gz+Math.cos(time*.38+a)*.24,s);
      return {box,x,y,z,depth:project(x,y,z).depth};
    }).sort((a,b)=>a.depth-b.depth);
    for(const item of sorted) {
      const {box,x,y,z,depth}=item;
      const g=depth<project(0,Math.max(0,y),0).depth?back:front;
      const angle=box.angle+time*.31*s, ca=Math.cos(angle),sa=Math.sin(angle);
      const tilt=s*Math.sin(time*.7+box.phase)*.34, ct=Math.cos(tilt),st=Math.sin(tilt);
      const half=box.size*.5, tall=box.h;
      const vertex=(x0,y0,z0)=>{
        const yy=y0*ct-x0*st,xx=x0*ct+y0*st;
        return project(x+xx*ca-z0*sa,y+yy,z+xx*sa+z0*ca);
      };
      const points=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([dx,dz])=>vertex(dx*half,0,dz*half));
      const lid=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([dx,dz])=>vertex(dx*half,tall,dz*half));
      function quad(p,color,highlight=false) {g.fillStyle=color;g.beginPath();g.moveTo(p[0].x,p[0].y);for(let j=1;j<4;j++)g.lineTo(p[j].x,p[j].y);g.closePath();g.fill();if(highlight){const grad=g.createLinearGradient(p[0].x,p[0].y,p[2].x+.02,p[2].y+.02);grad.addColorStop(0,'#15182d47');grad.addColorStop(.68,'#ffedc809');grad.addColorStop(1,'#fff2d32f');g.fillStyle=grad;g.fill();g.strokeStyle='#fff3d63b';g.lineWidth=.52;g.stroke();}}
      function along(a,b,t){return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)};}
      function ribbon(p,color) {quad([along(p[0],p[1],.41),along(p[0],p[1],.58),along(p[3],p[2],.58),along(p[3],p[2],.41)],color);}
      const sides=[0,1,2,3].map((j)=>{const k=(j+1)%4;return {j,k,depth:points[j].depth+points[k].depth};}).sort((a,b)=>a.depth-b.depth);
      for(const {j,k} of sides.slice(-2)){const face=[points[j],points[k],lid[k],lid[j]];quad(face,box.hue[j%2],true);ribbon(face,box.hue[3]);}
      quad(lid,box.hue[2],true);ribbon(lid,box.hue[3]);ribbon([lid[1],lid[2],lid[3],lid[0]],box.hue[3]);
      const top=vertex(0,tall,0), r=Math.max(1.2,top.scale*box.size*.22);
      g.strokeStyle=box.hue[3];g.lineWidth=Math.max(.75,r*.23);g.beginPath();g.moveTo(top.x,top.y);g.bezierCurveTo(top.x-r*1.8,top.y-r*1.15,top.x-r*.26,top.y-r*1.5,top.x,top.y);g.bezierCurveTo(top.x+r*.42,top.y-r*1.6,top.x+r*1.65,top.y-r*.9,top.x,top.y);g.stroke();
    }
  }
  function drawSkyMotion(g,view,time) {
    const {w,h}=view;g.save();g.globalCompositeOperation='screen';
    for(let layer=0;layer<2;layer++) {
      g.beginPath();
      for(let i=0;i<=96;i++){const u=i/96;const y=h*(layer===0?.325+.067*Math.sin(tau*(u*1.23+.09))+.041*Math.sin(tau*(u*2.71-.11)):.42+.079*Math.sin(tau*(u*1.13-.08))+.048*Math.sin(tau*(u*2.19+.23)));const yy=y+h*.0027*Math.sin(time*.40+u*15+layer);if(!i)g.moveTo(0,yy);else g.lineTo(u*w,yy);}
      const ink=g.createLinearGradient(0,0,w,0);const peak=.48+.24*Math.sin(time*.18+layer*2);ink.addColorStop(0,'#46aefe00');ink.addColorStop(peak,'#36ddff74');ink.addColorStop(1,'#5395ff00');g.strokeStyle=ink;g.lineWidth=Math.max(1.1,h*.003);g.shadowColor='#208dff';g.shadowBlur=h*.012;g.stroke();
    }g.restore();
  }
  const sparkleRandom=randomSource(13052);
  const crystals=Array.from({length:170},(_,i)=>({a:sparkleRandom()*tau,v:sparkleRandom()*2-1,r:.37+sparkleRandom()*.65,p:sparkleRandom()*tau,i}));
  function drawGlitter(g,view,project,time,spread) {
    if(spread<.07)return;g.save();g.globalCompositeOperation='screen';
    for(const c of crystals){const a=c.a+time*.065,rr=Math.sqrt(1-c.v*c.v)*c.r,tw=.5+.5*Math.sin(c.p+time*(.85+c.r));const size=(.018+.048*tw)*spread;
      const p=project(Math.cos(a)*rr*4.32*view.cloudWidth*spread,2.85+c.v*c.r*3.78*spread+.13*Math.sin(c.p+time*.50),Math.sin(a)*rr*3.1*spread);
      const rad=Math.max(.55,p.scale*size);const warm=c.i%8===0;const rgb=warm?'255,210,160':'173,219,255';g.globalAlpha=spread*(.4+.55*tw);glow(g,p.x,p.y,rad*3,rad*3,rgb,.63);
      if(tw>.65 && c.i%3===0){g.fillStyle=warm?'#fff0c8':'#e2f8ff';g.beginPath();g.moveTo(p.x,p.y-rad*1.6);g.lineTo(p.x+rad*.16,p.y-rad*.16);g.lineTo(p.x+rad*1.2,p.y);g.lineTo(p.x+rad*.13,p.y+rad*.16);g.lineTo(p.x,p.y+rad*1.6);g.lineTo(p.x-rad*.15,p.y+rad*.15);g.lineTo(p.x-rad*1.2,p.y);g.lineTo(p.x-rad*.16,p.y-rad*.16);g.closePath();g.fill();}
    }g.restore();
  }
  window.NoelWorld={paintNight,createPresents,drawParcels,createCards,drawSkyMotion,drawGlitter};
})();
