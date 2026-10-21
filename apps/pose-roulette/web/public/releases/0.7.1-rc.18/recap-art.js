/* Deterministic, short-form edit templates. No camera recording, external media,
 * copyrighted tracks, invented draw, or modification of the original photo. */
(()=>{'use strict';
  const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ease=p=>1-Math.pow(1-clamp(p),4);
  const mix=(a,b,p)=>a+(b-a)*p;
  const palette={snap:{bg:'#17121f',paper:'#fff5e8',accent:'#d7f361',ink:'#22192b'},editorial:{bg:'#171c21',paper:'#eee6d9',accent:'#c6d7d0',ink:'#1a292b'},chaos:{bg:'#211335',paper:'#f7eafb',accent:'#aff4db',ink:'#361740'}};
  function create({canvas,wheel,pose,shot,cutout,spin,options={}}){
    const ctx=canvas.getContext('2d',{alpha:false}),W=canvas.width,H=canvas.height;
    const style=palette[options.style]?options.style:'snap',p=palette[style],quiet=!!options.reducedMotion;
    const duration=8200,seed=String(spin.winnerId||'pose').split('').reduce((v,c)=>(v*31+c.charCodeAt(0))>>>0,13);
    let randState=seed||7;const random=()=>{randState=(Math.imul(1664525,randState)+1013904223)>>>0;return randState/4294967296;};
    const confetti=Array.from({length:45},()=>({x:random()*720,y:random()*800-400,spin:random()*8,vy:110+random()*230,size:6+random()*13,tone:random()>.5?p.accent:p.paper}));
    function c(w,h){return Object.assign(document.createElement('canvas'),{width:w,height:h});}
    function fit(im,x,y,w,h,cover=false){const k=(cover?Math.max:Math.min)(w/im.width,h/im.height);ctx.drawImage(im,x+(w-im.width*k)/2,y+(h-im.height*k)/2,im.width*k,im.height*k);}
    function backdrop(im){const b=c(720,1280),bc=b.getContext('2d'),k=Math.max(760/im.width,1320/im.height);bc.fillStyle=p.bg;bc.fillRect(0,0,720,1280);bc.filter='blur(25px)';bc.drawImage(im,(720-im.width*k)/2,(1280-im.height*k)/2,im.width*k,im.height*k);bc.filter='none';bc.fillStyle=style==='editorial'?'#0610169e':'#1208198c';bc.fillRect(0,0,720,1280);return b;}
    const shotBG=backdrop(shot),poseBG=backdrop(pose);
    function text(str,x,y,size=30,color=p.paper,weight=850,align='center'){
      ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';ctx.font=`${weight} ${size}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(str,x,y);
    }
    function tracked(str,x,y,size=12,space=3,color=p.paper){
      ctx.font=`600 ${size}px system-ui`;ctx.fillStyle=color;ctx.textBaseline='middle';ctx.textAlign='left';
      const chars=[...str],width=chars.reduce((w,c)=>w+ctx.measureText(c).width+space,0)-space;let xx=x-width/2;
      for(const c of chars){ctx.fillText(c,xx,y);xx+=ctx.measureText(c).width+space;}
    }
    function pill(str,x,y,angle=0,color=p.accent,sz=25){
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.font=`850 ${sz}px system-ui`;const width=ctx.measureText(str).width+38;
      ctx.fillStyle='#09061055';ctx.beginPath();ctx.roundRect(-width/2+4,-26+7,width,52,12);ctx.fill();
      ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(-width/2,-26,width,52,12);ctx.fill();text(str,0,0,sz,p.ink);ctx.restore();
    }
    function star(x,y,r=20,angle=0){
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,k=i%2?r*.25:r;const xx=Math.cos(a)*k,yy=Math.sin(a)*k;i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);}ctx.closePath();ctx.fillStyle=p.accent;ctx.fill();ctx.restore();
    }
    function doodle(x,y,scale=1){ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.lineWidth=4;ctx.strokeStyle=p.accent;ctx.beginPath();ctx.moveTo(-40,-14);ctx.bezierCurveTo(0,35,46,-24,80,3);ctx.lineTo(67,-9);ctx.moveTo(80,3);ctx.lineTo(61,9);ctx.stroke();ctx.restore();}
    function footer(t){
      tracked('POSE ROULETTE',360,1210,11,3,p.paper);
      ctx.globalAlpha=.35;ctx.fillStyle=p.paper;ctx.fillRect(72,1173,576,2);ctx.globalAlpha=1;ctx.fillStyle=p.accent;ctx.fillRect(72,1173,576*clamp(t/duration),2);
    }
    function paper(im,t,{angle=0,z=1,label='',width=580,height=815,y=600}={}){
      ctx.save();ctx.translate(360,y);ctx.rotate(angle);ctx.scale(z,z);ctx.shadowColor='#0007';ctx.shadowBlur=30;ctx.shadowOffsetY=16;
      ctx.fillStyle=p.paper;ctx.fillRect(-width/2,-height/2,width,height);ctx.shadowBlur=0;ctx.shadowOffsetY=0;
      ctx.fillStyle=p.bg;ctx.fillRect(-width/2+15,-height/2+15,width-30,height-85);
      fit(im,-width/2+15,-height/2+15,width-30,height-85);
      if(label)text(label,0,height/2-37,18,p.ink,700);ctx.restore();
    }
    function wheelScene(t){
      const local=clamp((t-420)/2550),rotation=spin.start+spin.travel*ease(local);
      if(style==='editorial'){
        tracked('CHANCE / STUDY 01',360,127,14,5);text('The wheel decides.',360,228,43,p.paper,450);
      }else{
        const intro=quiet?1:ease(t/520);ctx.save();ctx.translate(360,185);ctx.rotate(style==='chaos'?-.06:-.025);ctx.scale(intro,intro);
        text(style==='chaos'?'NO PLAN.':'LET THE',0,-36,style==='chaos'?64:58);text(style==='chaos'?'ALL POSE.':'WHEEL COOK.',0,30,style==='chaos'?65:61,p.accent);ctx.restore();
      }
      const enter=quiet?1:ease((t-200)/600),bounce=quiet?1:1+.045*Math.sin(clamp(local)*Math.PI);
      ctx.save();ctx.translate(360+(1-enter)*300,658);ctx.scale((.84+.16*enter)*bounce,(.84+.16*enter)*bounce);
      ctx.shadowColor='#0006';ctx.shadowBlur=30;ctx.fillStyle=p.paper;ctx.beginPath();ctx.arc(0,0,314,0,2*Math.PI);ctx.fill();ctx.shadowBlur=0;
      ctx.save();ctx.rotate(rotation);ctx.drawImage(wheel,-301,-301,602,602);ctx.restore();
      ctx.fillStyle=p.accent;ctx.beginPath();ctx.moveTo(-23,-336);ctx.lineTo(23,-336);ctx.lineTo(0,-292);ctx.closePath();ctx.fill();
      ctx.beginPath();ctx.arc(0,0,57,0,Math.PI*2);ctx.fillStyle=p.bg;ctx.fill();text(local>.985?'THAT ONE':'SPIN',0,0,16);ctx.restore();
      if(style!=='editorial'){
        star(91,330,quiet?24:24+5*Math.sin(t/160),t/700);star(648,926,29,-t/950);
        if(t>750)pill(local>.95?'THE WHEEL HAS SPOKEN.':'NO OVERTHINKING.',360,1060,style==='chaos'?.07:-.025,p.accent,23);
      }else tracked(local>.95?'SELECTED':'LEAVE SOMETHING TO CHANCE',360,1075,13,3);
    }
    function pickScene(t){
      const local=(t-3150)/1300,enter=quiet?1:ease(local/.24);
      ctx.drawImage(poseBG,0,0);ctx.fillStyle=style==='chaos'?'#2113356e':'#100c1638';ctx.fillRect(0,0,720,1280);
      tracked(style==='editorial'?'01 / THE REFERENCE':'OKAY. YOUR TURN.',360,92,14,3);
      const tilt=quiet?0:style==='editorial'?.008:style==='chaos'?-.065+.035*Math.sin(local*2):-.035;
      paper(pose,t,{angle:tilt,z:.87+.13*enter,label:style==='editorial'?'THE REFERENCE':'THE INSPO',y:610});
      if(style==='chaos'&&cutout){
        ctx.save();ctx.globalAlpha=.9;ctx.translate(578,768);ctx.rotate(.12);ctx.scale(.52*enter,.52*enter);fit(cutout,-210,-410,420,650);ctx.restore();
        pill('WAIT FOR IT',196,1050,-.12,p.accent,27);doodle(530,1030,1.15);star(619,183,32,t/500);
      }else if(style==='snap'){
        pill('POSE SELECTED',346,1065,-.04,p.accent,29);doodle(544,219,1);star(84,1033,19);
      }else tracked('A REFERENCE, NOT A RULE.',360,1088,13,3);
    }
    function finalScene(t){
      const local=(t-4450)/(duration-4450),reveal=quiet?1:ease(local/.16);
      ctx.drawImage(shotBG,0,0);
      const big=style==='editorial'?'02 / THE PHOTOGRAPH':style==='chaos'?'PLOT TWIST.':'THE SHOT.';
      tracked(style==='editorial'?'02 / THE PHOTOGRAPH':'FROM THE WHEEL TO REAL LIFE',360,88,13,3);
      if(style==='editorial'){
        ctx.save();const z=quiet?1:1+.023*local;ctx.translate(360,620);ctx.scale(z,z);fit(shot,-324,-448,648,896);ctx.restore();
        ctx.strokeStyle='#efe4d658';ctx.lineWidth=1;ctx.strokeRect(34,161,652,916);
        text(options.caption||'A little chance. A good frame.',360,1117,20,p.paper,400);
      }else{
        const tilt=quiet?0:(style==='chaos'?.035:-.02)*(1-local*.7);
        ctx.save();ctx.translate(0,(1-reveal)*145);paper(shot,t,{angle:tilt,z:quiet?1:mix(.78,1.0,reveal)*(1+.018*local),label:options.caption||'YOU, BUT WITH A PLOT.',width:622,height:918,y:622});ctx.restore();
        const bounce=quiet?1:1+.06*Math.sin(Math.min(1,local/.3)*Math.PI);
        ctx.save();ctx.translate(360,140);ctx.scale(bounce,bounce);pill(big,0,0,style==='chaos'?-.085:.025,p.accent,37);ctx.restore();
        if(style==='chaos'){
          if(!quiet)for(const f of confetti){const seconds=(t-4450)/1000,yy=f.y+f.vy*seconds;if(yy<0||yy>1130)continue;ctx.save();ctx.translate(f.x,yy);ctx.rotate(f.spin+seconds*2);ctx.fillStyle=f.tone;ctx.globalAlpha=clamp(1-(seconds-1.7)/2);ctx.fillRect(-f.size/2,-3,f.size,6);ctx.restore();}
          star(81,989,25,t/800);star(654,360,21,-t/500);doodle(521,1096,1);
        }else{star(72,285,26,-.15);star(643,1080,24,.1);}
      }
      if(!quiet&&local<.095){
        // One soft accent wipe. No strobe or repeated full-screen flash.
        const wipe=clamp(local/.095),x=-800+wipe*1600;ctx.save();ctx.globalAlpha=.24*(1-wipe);ctx.fillStyle=p.accent;ctx.translate(x,0);ctx.rotate(-.10);ctx.fillRect(0,-200,210,1680);ctx.restore();
      }
    }
    function draw(ms){
      const t=clamp(ms,0,duration);ctx.save();ctx.scale(W/720,H/1280);ctx.fillStyle=p.bg;ctx.fillRect(0,0,720,1280);
      const gradient=ctx.createRadialGradient(520,250,30,400,460,920);gradient.addColorStop(0,style==='chaos'?'#6b467b45':style==='editorial'?'#6e8d8c18':'#87556b2b');gradient.addColorStop(1,'#00000000');ctx.fillStyle=gradient;ctx.fillRect(0,0,720,1280);
      if(t<3150)wheelScene(t);else if(t<4450)pickScene(t);else finalScene(t);
      footer(t);ctx.restore();
    }
    return {draw,duration,width:W,height:H,style,dispose(){shotBG.width=shotBG.height=poseBG.width=poseBG.height=1;}};
  }
  window.PoseRecapArt={create};
})();
