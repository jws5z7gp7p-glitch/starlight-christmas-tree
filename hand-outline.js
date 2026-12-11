(() => {
  'use strict';

  // This small first-pass tracker can run as soon as a camera frame arrives.
  // The landmark model takes over when the higher-precision assets are ready.
  function createReader() {
    const canvas=document.createElement('canvas'), context=canvas.getContext('2d',{willReadFrequently:true});
    let w=0,h=0,mask,labels,queue,depth,visited,stamp=0,previous=null;
    const diagonal=Math.SQRT2, samples=96;
    const directions=Array.from({length:samples},(_,i)=>[Math.cos(i*2*Math.PI/samples),Math.sin(i*2*Math.PI/samples)]);

    function allocate(width,height) {
      w=canvas.width=width;h=canvas.height=height;
      mask=new Uint8Array(w*h);labels=new Int32Array(w*h);queue=new Int32Array(w*h);
      depth=new Float32Array(w*h);visited=new Uint32Array(w*h);stamp=0;
    }
    function segment(pixels) {
      for(let i=0,p=0;i<mask.length;i++,p+=4) {
        const r=pixels[p],g=pixels[p+1],b=pixels[p+2];
        const cr=.5*r-.419*g-.081*b,cb=-.169*r-.331*g+.5*b;
        mask[i]=r>35&&r>g*.99&&r>b*1.07&&r-Math.min(g,b)>12&&cr>Math.max(6,.105*r+1)&&cr<75&&cb>-62&&cb<10?1:0;
      }
      labels.fill(0);
      for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++) {
        const i=y*w+x;
        const count=mask[i-w-1]+mask[i-w]+mask[i-w+1]+mask[i-1]+mask[i]+mask[i+1]+mask[i+w-1]+mask[i+w]+mask[i+w+1];
        if(count>=5)labels[i]=-1;
      }
    }
    function components() {
      const found=[];let id=0;
      const neighbors=[-w-1,-w,-w+1,-1,1,w-1,w,w+1];
      for(let start=w+1;start<labels.length-w;start++) {
        if(labels[start]!==-1)continue;
        id++;let end=1,left=w,right=0,top=h,bottom=0;queue[0]=start;labels[start]=id;
        for(let j=0;j<end;j++) {
          const i=queue[j],x=i%w,y=Math.floor(i/w);
          left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
          for(const step of neighbors){const k=i+step;if(labels[k]===-1){labels[k]=id;queue[end++]=k;}}
        }
        const bw=right-left+1,bh=bottom-top+1;
        if(end>w*h*.014&&end<w*h*.64&&bw>=12&&bh>=12&&bw/bh>.21&&bw/bh<4.8)found.push({id,area:end,left,right,top,bottom});
      }
      return found.sort((a,b)=>b.area-a.area).slice(0,3);
    }
    function palm(part) {
      const {id,left,right,top,bottom}=part;depth.fill(0);
      for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++) {
        const i=y*w+x;
        if(labels[i]===id)depth[i]=Math.min(depth[i-1]+1,depth[i-w]+1,depth[i-w-1]+diagonal,depth[i-w+1]+diagonal);
      }
      let center=0,radius=0;
      for(let y=bottom;y>=top;y--)for(let x=right;x>=left;x--) {
        const i=y*w+x;
        if(labels[i]!==id)continue;
        depth[i]=Math.min(depth[i],depth[i+1]+1,depth[i+w]+1,depth[i+w-1]+diagonal,depth[i+w+1]+diagonal);
        if(depth[i]>radius){radius=depth[i];center=i;}
      }
      return {x:center%w,y:Math.floor(center/w),radius};
    }
    function fingerGaps(part,center) {
      // Count separate pieces of the silhouette on a ring outside the palm.
      let best=0;
      for(const scale of [1.38,1.63,1.9,2.15]) {
        const hits=directions.map(([dx,dy])=>{
          const x=Math.round(center.x+center.radius*scale*dx),y=Math.round(center.y+center.radius*scale*dy);
          return x>=part.left&&x<=part.right&&y>=part.top&&y<=part.bottom&&labels[y*w+x]===part.id;
        });
        const start=hits.indexOf(false);
        if(start<0)continue;
        let length=0,pieces=0;
        for(let i=1;i<=samples;i++){
          if(hits[(i+start)%samples])length++;
          else {if(length>=2)pieces++;length=0;}
        }
        best=Math.max(best,pieces);
      }
      return best;
    }
    function fingerRing(part,center) {
      // The closed thumb/index loop surrounds a small island of background.
      const {id,area,left,right,top,bottom}=part;
      const neighbors=[-w,-1,1,w];let best=null;stamp++;
      for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++) {
        const start=y*w+x;
        if(labels[start]===id||visited[start]===stamp)continue;
        let end=1,sx=0,sy=0,touchesEdge=false;queue[0]=start;visited[start]=stamp;
        for(let j=0;j<end;j++){
          const i=queue[j],px=i%w,py=Math.floor(i/w);sx+=px;sy+=py;
          for(const step of neighbors) {
            const k=i+step,kx=k%w,ky=Math.floor(k/w);
            if(kx<left||kx>right||ky<top||ky>bottom){touchesEdge=true;continue;}
            if(labels[k]!==id&&visited[k]!==stamp){visited[k]=stamp;queue[end++]=k;}
          }
        }
        if(touchesEdge||end<Math.max(6,area*.009)||end>area*.23)continue;
        const cx=sx/end,cy=sy/end;
        if(Math.hypot(cx-center.x,cy-center.y)<center.radius*.66)continue;
        if(!best||end>best.size)best={x:cx,y:cy,size:end};
      }
      return best;
    }
    function read(input) {
      const iw=input.videoWidth||input.naturalWidth,ih=input.videoHeight||input.naturalHeight;
      if(!context||!iw||!ih)return null;
      const scale=144/Math.max(iw,ih),width=Math.max(4,Math.round(iw*scale)),height=Math.max(4,Math.round(ih*scale));
      if(width!==w||height!==h)allocate(width,height);
      context.drawImage(input,0,0,w,h);segment(context.getImageData(0,0,w,h).data);
      const now=performance.now();if(previous&&now-previous.time>2200)previous=null;
      let selected=null;
      for(const part of components()) {
        const center=palm(part);
        if(center.radius<3)continue;
        const fingers=fingerGaps(part,center),ring=fingerRing(part,center);
        const fill=part.area/((part.right-part.left+1)*(part.bottom-part.top+1));
        const open=fingers>=5||(fingers===4&&fill<.62)||(fingers===3&&fill<.55);
        const closed=(fingers<=2&&fill>.46)||(fingers<=4&&fill>.55);
        const name=ring?'pinch':open?'open':closed?'fist':'neutral';
        const cx=center.x/w,cy=center.y/h;
        const distance=previous?Math.hypot(cx-previous.x,cy-previous.y):1;
        const linked=distance<.36;
        if(!linked&&name!=='open'&&name!=='pinch')continue;
        const score=(linked?2.5-distance*3:0)+(name==='neutral'?0:1)+Math.min(.6,part.area/(w*h)*2);
        if(!selected||score>selected.score)selected={name,score,cx,cy,focus:ring||center};
      }
      if(!selected)return null;
      previous={x:selected.cx,y:selected.cy,time:now};
      return {name:selected.name,x:1-selected.focus.x/w,y:selected.focus.y/h};
    }
    return {read,reset(){previous=null;}};
  }
  window.NoelOutline={createReader};
})();
