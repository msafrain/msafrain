(()=> {
'use strict';
const root=document.getElementById('mSafrain'),canvas=document.getElementById('mood-visualizer'),btn=document.getElementById('mood-visualizer-toggle'),player=document.getElementById('mSound'),ctx=canvas.getContext('2d');
const W=1200,H=675,cx=W/2,horizon=302;
let active=false,clock=0,distance=0,energy=0,beat=0,previous=0,raf=0,rotation=0;
const fingers=new Map();let lastSingle=null,lastTwist=null;
let driveSpeed=60,bodyX=0,bodyY=0,bodyRoll=0,bodyVX=0,bodyVY=0,bodyVR=0,tailPulse=0;
const motionHistory=[],beatHistory=[];
function historyAt(hist,t,fallback){if(!hist.length)return fallback;for(let i=hist.length-1;i>=0;i--){if(hist[i].t<=t){if(i===hist.length-1)return hist[i];let a=hist[i],b=hist[i+1],f=Math.max(0,Math.min(1,(t-a.t)/(b.t-a.t||1))),o={};for(let k in a)o[k]=typeof a[k]==='number'?a[k]+(b[k]-a[k])*f:a[k];return o}}return hist[0]}

const gentle=matchMedia('(prefers-reduced-motion: reduce)');
function resize(){if(!active)return;const d=Math.min(devicePixelRatio||1,1.6),r=canvas.getBoundingClientRect();canvas.width=Math.max(1,Math.round(r.width*d));canvas.height=Math.max(1,Math.round(r.height*d));draw();}

const rand=n=>{let v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v)};
const stars=Array.from({length:160},(_,i)=>[rand(i+11)*W,rand(i+301)*horizon*.94,rand(i+700)*1.45+.35,rand(i+1300)]);
function path(pts,fill,stroke,lw=1){ctx.beginPath();for(let i=0;i<pts.length;i++)i?ctx.lineTo(...pts[i]):ctx.moveTo(...pts[i]);ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke()}}
function line(x,y,x2,y2,col,w=1){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);
 // Low-cost emerald halo around the mesh; red car uses its own red shadow.
 if(col.startsWith('rgba(0,')||col.startsWith('rgba(17,192,')||col.startsWith('rgba(14,')||col.startsWith('rgba(31,')){
  const opacity=parseFloat(col.slice(col.lastIndexOf(',')+1));
  if(opacity>.16){ctx.strokeStyle='rgba(0,225,146,'+Math.min(.16,opacity*.24)+')';ctx.lineWidth=w+2.5;ctx.stroke();}
 }
 ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke()}
function glow(x,y,r,col){let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)}
function terrainHeight(j,k,side){if(j===0)return 0;let a=rand(k*17+j*7+side*712);return (Math.sin(j*.76)*.48+.62)*(2.5+7.5*a)+2.2*Math.sin(k*.37+j*.73+side)}
function project(x,z,y=0){let p=8.8/z;return [cx+x*50*p,horizon+(5.4-y)*50*p]}
function draw(){
 // The overlay is cleared to transparent each frame. No solid fills.
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
 // Uniform scaling keeps the half-sun circular at any viewport aspect ratio.
 const portrait=canvas.width<canvas.height;
 const sy=portrait?Math.min(canvas.width/382,canvas.height/H*.82):canvas.height/H;
 ctx.setTransform(sy,0,0,sy,(canvas.width-W*sy)/2,(canvas.height-H*sy)/2);
 ctx.translate(W/2,H/2);ctx.rotate(rotation);if(portrait)ctx.translate(0,-42);ctx.translate(-W/2,-H/2);
 ctx.lineCap='round';ctx.lineJoin='round';
 // Sparse emerald star points: outlined, not filled.
 for(const [x,y,r,a] of stars){
  if(a<.43||(y<=horizon&&Math.hypot(x-cx,y-horizon)<180))continue;
  ctx.strokeStyle='rgba(0,141,100,'+(.10+a*.23)+')';ctx.lineWidth=.65;
  ctx.beginPath();ctx.arc(x,y,r*.7,0,Math.PI*2);ctx.stroke();
 }
 // Upper semicircle only; both ends sit exactly on the horizon line.
 const mr=174+beat*3,mx=cx,my=horizon;
 ctx.save();ctx.shadowColor='#00f0a1';ctx.shadowBlur=7+beat*7;
 ctx.strokeStyle='rgba(0,161,104,'+(.88+beat*.11)+')';ctx.lineWidth=2.3;
 ctx.beginPath();ctx.arc(mx,my,mr,Math.PI,Math.PI*2);ctx.stroke();ctx.restore();
 // Tangent horizon across the sun's diameter and road vanishing point.
 const horizonWidth=Math.hypot(canvas.width,canvas.height)/sy;
 line(cx-horizonWidth,horizon,cx+horizonWidth,horizon,'rgba(0,168,111,.60)',1.55);
 // Unfilled terrain triangles flow toward the camera on both sides.
 const roadHalf=4.8,near=6.1,far=114,step=5.2;
 // Delayed world-space geometry uses the actual past travelled distance, not duplicated random meshes.
 const trailSamples=[{lag:.047,alpha:.22},{lag:.105,alpha:.115},{lag:.175,alpha:.052}].map(v=>({lag:v.lag,alpha:v.alpha,delta:Math.max(0,distance-historyAt(motionHistory,clock-v.lag,{distance}).distance)}));
 let shift=distance%step,base=Math.floor(distance/step),zs=[];
 for(let k=0;k<24;k++){let z=near+k*step-shift;if(z>near-1.6)zs.push([z,k+base])}
 if(zs[0][0]>near)zs.unshift([zs[0][0]-step,zs[0][1]-1]);
 for(const s of [-1,1]){
  for(let k=zs.length-2;k>=0;k--){
   let [z,n]=zs[k],[z2,n2]=zs[k+1];if(z<=2)continue;
   for(let j=0;j<7;j++){
    const x=s*(roadHalf+j*3.8),x2=s*(roadHalf+(j+1)*3.8);
    const ya=terrainHeight(j,n,s),yb=terrainHeight(j+1,n,s),yc=terrainHeight(j+1,n2,s),yd=terrainHeight(j,n2,s);
    const a=project(x,z,ya),b=project(x2,z,yb),c=project(x2,z2,yc),d=project(x,z2,yd);
    // Each previous exposure follows the same hill vertices at a greater z (where they were in time).
    // Near the car the delay trails spread apart; distant hills stay crisp at the vanishing point.
    if(z<54&&j<6){
     const nearFade=Math.max(0,1-z/57)*Math.max(.28,1-j*.095);
     for(let ti=trailSamples.length-1;ti>=0;ti--){
      const t=trailSamples[ti];if(t.delta<.35)continue;
      const zz=z+t.delta,zz2=z2+t.delta,aa=project(x,zz,ya),bb=project(x2,zz,yb),cc=project(x2,zz2,yc),dd=project(x,zz2,yd);
      const col='rgba(4,198,133,'+(t.alpha*nearFade)+')';
      line(...aa,...bb,col,.9);line(...aa,...dd,col,.8);
      if(ti===0)line(...aa,...cc,col,.65);
     }
    }
    const laggedBeat=historyAt(beatHistory,clock-Math.max(0,(118-z)*.0035),{value:0}).value;
    const opacity=Math.min(.76,.14+9/z+laggedBeat*.075),color='rgba(0,155,103,'+opacity+')',diag='rgba(17,192,127,'+(opacity*.86)+')';
    line(...a,...b,color,1.05);line(...a,...d,color,1.05);line(...a,...c,diag,.8);line(...b,...c,color,.85);
   }
  }
 }
 // Road geometry, all surfaces remain transparent.
 for(let j=-4;j<=4;j++){
  const x=j*1.2;
  line(cx,horizon,...project(x,near-1.2),'rgba(0,155,102,'+(j%4===0?.8:.43)+')',j%4===0?1.8:1);
 }
 for(const [z] of zs){
  if(z<2)continue;
  // A short fading trail of the moving grid, in the gridline's actual previous positions.
  if(z<48){
   for(let ti=trailSamples.length-1;ti>=0;ti--){
    const tr=trailSamples[ti];if(tr.delta<.35)continue;
    const oldZ=z+tr.delta,fade=Math.max(0,1-z/50);
    line(...project(-roadHalf,oldZ),...project(roadHalf,oldZ),'rgba(4,202,134,'+(tr.alpha*fade)+')',ti===0?1.1:.8);
    line(...project(0,oldZ),...project(0,oldZ+1.5),'rgba(4,184,128,'+(tr.alpha*fade)+')',.85);
   }
  }
  const wave=historyAt(beatHistory,clock-Math.max(0,(118-z)*.0035),{value:0}).value;
  line(...project(-roadHalf,z),...project(roadHalf,z),'rgba(0,157,110,'+Math.min(.76,.1+4.8/z+wave*.2)+')',z<18?1.65:1);
  for(let s of [-1,1]){
   let p=project(s*roadHalf,z);ctx.strokeStyle='rgba(0,151,100,.65)';ctx.lineWidth=1;ctx.strokeRect(p[0]-1,p[1]-1,2,2);
   if(z<38){
    // Edge reflectors and their preceding light smear. Unlike the car, they are world-locked.
    const top=project(s*(roadHalf+.16),z,.48),base=project(s*(roadHalf+.16),z);
    line(...base,...top,'rgba(0,140,98,.43)',Math.min(1.4,15/z));
    const trail=project(s*(roadHalf+.16),z+driveSpeed*.09,.48);
    line(...trail,...top,'rgba(0,210,141,.20)',.9);
    ctx.strokeStyle='rgba(0,175,114,'+Math.min(.76,.35+wave*.35)+')';ctx.strokeRect(top[0]-1.6,top[1]-1.6,3.2,3.2);
   }
  }
  line(...project(0,z),...project(0,z+1.5),'rgba(0,121,82,.59)',Math.max(1,20/z));
 }
 // Receding wireframe gantries.
 for(let n=0;n<4;n++){let z=16+n*30-(distance%30);if(z<7)continue;let a=project(-5.2,z),b=project(-5.2,z,5.2),c=project(5.2,z,5.2),d=project(5.2,z);ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.quadraticCurveTo(cx,b[1]-70*8.8/z,...c);ctx.lineTo(...d);ctx.strokeStyle='rgba(0,153,102,'+Math.min(.44,6/z)+')';ctx.lineWidth=Math.max(1,24/z);ctx.stroke()}
 // Long emerald motion trails, thin and unfilled.
 for(let j=0;j<22;j++){
  const z=7+((j*6.7-distance*1.55)%130+130)%130,side=j%2===0?-1:1,x=side*(5.2+rand(j+80)*9.2);
  if(z>32)continue;
  let p=project(x,z,.3+rand(j+200)*1.3),q=project(x,z+2.9+beat*2.1,.3+rand(j+200)*1.3);
  line(...p,...q,'rgba(0,166,111,'+(Math.min(.4,5/z)+beat*.09)+')',1.35);
 }
 // Anessa — 1971 VW Beetle, rear view; wedding decorations deliberately omitted.
 // Damped chassis and delayed chase-camera weighting, rather than a rigid sprite.
 const pose=historyAt(motionHistory,clock-.045,{x:bodyX,y:bodyY,roll:bodyRoll,pulse:tailPulse});
 const carX=cx+pose.x,carY=544+pose.y;
 // Delayed exposure silhouettes become bigger as they fall nearer the camera.
 // They are drawn oldest first, and are only thin strokes, never solid fills.
 function echoBeetle(p,offset,sc,alpha){
  ctx.save();ctx.translate(cx+p.x,544+p.y+offset);ctx.rotate(p.roll);ctx.scale(sc,sc);
  ctx.globalAlpha=alpha;ctx.strokeStyle='#263238';ctx.lineWidth=2;ctx.shadowColor='rgba(38,50,56,.5)';ctx.shadowBlur=3+offset*.04;
  ctx.beginPath();ctx.moveTo(-72,5);ctx.bezierCurveTo(-78,-17,-79,-51,-66,-76);ctx.bezierCurveTo(-55,-101,-30,-109,0,-109);ctx.bezierCurveTo(30,-109,55,-101,66,-76);ctx.bezierCurveTo(79,-51,78,-17,72,5);ctx.stroke();
  ctx.beginPath();ctx.moveTo(-58,-42);ctx.quadraticCurveTo(-65,-64,-45,-83);ctx.quadraticCurveTo(0,-94,45,-83);ctx.quadraticCurveTo(65,-64,58,-42);ctx.quadraticCurveTo(0,-36,-58,-42);ctx.stroke();
  ctx.beginPath();ctx.moveTo(-62,-20);ctx.quadraticCurveTo(0,-34,62,-20);ctx.bezierCurveTo(69,6,66,32,48,44);ctx.quadraticCurveTo(0,77,-48,44);ctx.bezierCurveTo(-66,32,-69,6,-62,-20);ctx.stroke();
  for(const side of [-1,1]){
   ctx.beginPath();ctx.moveTo(side*69,-6);ctx.bezierCurveTo(side*92,-9,side*106,7,side*110,34);ctx.quadraticCurveTo(side*116,60,side*94,68);ctx.lineTo(side*52,54);ctx.stroke();
   ctx.save();ctx.strokeStyle='#ec2642';ctx.shadowColor='#ff2847';ctx.shadowBlur=6;ctx.beginPath();ctx.ellipse(side*82,24,9,13,side*-.09,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  ctx.beginPath();ctx.moveTo(-107,53);ctx.quadraticCurveTo(-83,68,-38,68);ctx.lineTo(38,68);ctx.quadraticCurveTo(83,68,107,53);ctx.stroke();ctx.restore();
 }
 const echoDelays=[[.32,.055],[.20,.105],[.10,.19]];
 for(const [lag,opacity] of echoDelays){
  const p=historyAt(motionHistory,clock-lag,pose);
  const offset=driveSpeed*lag*2.6;
  echoBeetle(p,offset,1+lag*.40,opacity);
 }
 // Electric slipstream: continuously shifting jagged emerald arcs surrounding the moving car.
 // Smoothly interpolate noise rather than flashing the whole screen.
 function lightningNoise(i,side,layer){
  const k=clock*(layer===0?8.5:6.5),n=Math.floor(k),f=k-n,u=f*f*(3-2*f);
  return (rand(i*19+n*37+side*149+layer*776)*(1-u)+rand(i*19+(n+1)*37+side*149+layer*776)*u)-.5;
 }
 function electricPath(points,alpha,strength){
  ctx.save();ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));
  // Diffuse green halo, brighter emerald filament, then narrow mint-white core.
  ctx.strokeStyle='rgba(0,235,157,'+(alpha*.12)+')';ctx.lineWidth=10+strength*7;ctx.stroke();
  ctx.strokeStyle='rgba(0,228,148,'+(alpha*.24)+')';ctx.lineWidth=5.5+strength*3;ctx.stroke();
  ctx.shadowColor='#09f7ac';ctx.shadowBlur=6+strength*6;ctx.strokeStyle='rgba(0,161,104,'+(alpha*.83)+')';ctx.lineWidth=2.3+strength*.9;ctx.stroke();
  ctx.shadowBlur=2;ctx.strokeStyle='rgba(137,255,213,'+(alpha*.9)+')';ctx.lineWidth=.85;ctx.stroke();ctx.restore();
 }
 const electricStrength=.30+beat*.48+tailPulse*.17;
 for(const side of [-1,1]){
  // Arc starts beside the upper fender and extends down and out along the wake.
  const points=[];
  for(let i=0;i<=12;i++){
   const f=i/12,lag=f*.30,p=historyAt(motionHistory,clock-lag,pose);
   const width=101+f*44+f*f*70;
   const j=lightningNoise(i,side,0)*(7+f*22)*(.7+electricStrength);
   points.push([cx+p.x+side*(width+j),544+p.y-16+f*(135+driveSpeed*.85)+lightningNoise(i+40,side,0)*8]);
  }
  electricPath(points,.54+electricStrength*.2,electricStrength);
  // Secondary fork, weaker and shorter, grows a beat after its main branch.
  const late=historyAt(beatHistory,clock-.12,{value:0}).value;
  const forkStart=5,basePt=points[forkStart],fork=[basePt];
  for(let k=1;k<=5;k++)fork.push([basePt[0]+side*(k*11+lightningNoise(k+20,side,1)*12),basePt[1]+k*12+lightningNoise(k+50,side,1)*10]);
  electricPath(fork,.21+late*.27,.15+late*.4);
 }
 // Tail-light and air-wake paths are built from real past chassis positions.
 // Their length increases with actual smoothed speed; they fade away instead of duplicating the full car.
 for(const side of [-1,1]){
  const t0={x:carX+side*80,y:carY+27};
  for(let i=0;i<3;i++){
   let a=historyAt(motionHistory,clock-(i+1)*.047,pose),b=historyAt(motionHistory,clock-(i+2)*.047,pose);
   const spread=side*(i+1)*2.3,dy=driveSpeed*.047*(i+1)*1.5;
   let x1=i===0?t0.x:cx+a.x+side*80+spread, y1=i===0?t0.y:544+a.y+27+dy;
   let x2=cx+b.x+side*80+side*(i+2)*2.3,y2=544+b.y+27+driveSpeed*.047*(i+2)*1.5;
   line(x1,y1,x2,y2,'rgba(255,43,64,'+(.23-i*.06)+')',1.4-i*.26);
  }
  for(let i=0;i<3;i++){
   let past=historyAt(motionHistory,clock-.07*(i+1),pose);
   let x=cx+past.x+side*(96+i*5),y=544+past.y+48+(i+1)*driveSpeed*.09;
   line(x,y,x+side*4,y+9,'rgba(0,189,129,'+(.21-i*.055)+')',.95);
  }
 }
 ctx.save();ctx.translate(carX,carY);ctx.rotate(pose.roll);ctx.scale(1+beat*.006,1+beat*.006);
 const red='rgba(8,12,15,.96)',redDetail='rgba(30,39,43,.88)',redFine='rgba(67,78,83,.70)',lamp='rgba(240,20,42,'+(.78+pose.pulse*.19)+')';
 ctx.shadowColor='rgba(20,32,34,.36)';ctx.shadowBlur=1.8;
 function contour(fn,color=red,width=1.6){ctx.beginPath();fn(ctx);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
 // Tall rounded cabin, rear roof seam and characteristic rear window.
 contour(c=>{c.moveTo(-72,5);c.bezierCurveTo(-78,-17,-79,-51,-66,-76);c.bezierCurveTo(-55,-101,-30,-109,0,-109);c.bezierCurveTo(30,-109,55,-101,66,-76);c.bezierCurveTo(79,-51,78,-17,72,5)},red,2.4);
 contour(c=>{c.moveTo(-69,-27);c.bezierCurveTo(-68,-54,-64,-78,-48,-89);c.quadraticCurveTo(0,-105,48,-89);c.bezierCurveTo(64,-78,68,-54,69,-27)},redFine,1.15);
 contour(c=>{c.moveTo(-58,-42);c.quadraticCurveTo(-63,-48,-61,-63);c.quadraticCurveTo(-58,-79,-45,-83);c.quadraticCurveTo(0,-94,45,-83);c.quadraticCurveTo(58,-79,61,-63);c.quadraticCurveTo(63,-48,58,-42);c.quadraticCurveTo(0,-36,-58,-42);c.closePath()},redDetail,2.0);
 contour(c=>{c.moveTo(-54,-45);c.quadraticCurveTo(-58,-54,-56,-64);c.quadraticCurveTo(-52,-76,-42,-79);c.quadraticCurveTo(0,-89,42,-79);c.quadraticCurveTo(52,-76,56,-64);c.quadraticCurveTo(58,-54,54,-45);c.quadraticCurveTo(0,-41,-54,-45)},redFine,1.0);
 // Rear window parcel shelf and seats, outlined through the glass.
 contour(c=>{c.moveTo(-55,-47);c.quadraticCurveTo(0,-52,55,-47)},redFine,.9);
 contour(c=>{c.moveTo(-38,-48);c.quadraticCurveTo(-38,-66,-27,-67);c.quadraticCurveTo(-15,-68,-14,-48)},redFine,.8);
 contour(c=>{c.moveTo(14,-48);c.quadraticCurveTo(15,-68,27,-67);c.quadraticCurveTo(38,-66,38,-48)},redFine,.8);
 // Cooling vents directly beneath the rear window, in two curved banks.
 for(const side of [-1,1]){
  ctx.save();ctx.scale(side,1);
  contour(c=>{c.moveTo(8,-35);c.quadraticCurveTo(35,-39,61,-33);c.lineTo(60,-25);c.quadraticCurveTo(31,-30,8,-27);c.closePath()},redDetail,1.45);
  for(let i=0;i<12;i++){const x=11+i*4.1,y=-35-Math.sin((i/11)*Math.PI)*2;line(x,y,x+.2,y+7,redFine,.9)}
  ctx.restore();
 }
 // Engine lid: classic narrow upper shoulders, broad curved bottom and license light.
 contour(c=>{c.moveTo(-62,-20);c.quadraticCurveTo(0,-34,62,-20);c.bezierCurveTo(67,-3,63,28,48,44);c.quadraticCurveTo(33,60,0,61);c.quadraticCurveTo(-33,60,-48,44);c.bezierCurveTo(-63,28,-67,-3,-62,-20);c.closePath()},red,2.1);
 contour(c=>{c.moveTo(-31,-15);c.quadraticCurveTo(0,-21,31,-15)},redFine,1.05);
 line(0,-27,0,-5,redFine,.95);
 contour(c=>{c.moveTo(-7,-9);c.quadraticCurveTo(0,-13,7,-9);c.lineTo(6,-5);c.lineTo(-6,-5);c.closePath()},redDetail,1.2);
 contour(c=>{c.moveTo(-23,20);c.quadraticCurveTo(0,17,23,20);c.lineTo(22,39);c.lineTo(-22,39);c.closePath()},redDetail,1.35);
 contour(c=>{c.moveTo(-5,45);c.quadraticCurveTo(0,43,5,45);c.lineTo(5,50);c.lineTo(-5,50);c.closePath()},redFine,1.2);
 // Bulbous rear fenders, upright oval tail lamps and rear tires.
 for(const side of [-1,1]){
  ctx.save();ctx.scale(side,1);
  contour(c=>{c.moveTo(69,-6);c.bezierCurveTo(92,-9,106,7,110,34);c.quadraticCurveTo(115,49,107,61);c.quadraticCurveTo(95,72,74,66);c.lineTo(52,54)},red,2.35);
  contour(c=>{c.moveTo(76,2);c.quadraticCurveTo(97,3,103,31);c.quadraticCurveTo(111,56,94,62)},redFine,1.05);
  contour(c=>{c.moveTo(76,61);c.lineTo(76,75);c.quadraticCurveTo(91,81,103,75);c.lineTo(105,60)},red,1.6);
  // Visible tire grooves move as the wheels rotate.
  for(let j=0;j<4;j++){const yy=62+((j*4+distance*3.4)%14);line(84,yy,96,yy+1,redFine,.72)}
  ctx.save();ctx.shadowColor='#ff2847';ctx.shadowBlur=5+pose.pulse*7;
  contour(c=>{c.ellipse(82,24,9,13,-.09,0,Math.PI*2)},lamp,2);
  contour(c=>{c.ellipse(82,24,6.4,10,-.09,0,Math.PI*2)},'rgba(250,61,73,.76)',1.1);
  line(76,24,88,24,'rgba(252,62,73,.78)',.9);ctx.restore();
  // Chrome bumper guard and its curved joining seam.
  contour(c=>{c.moveTo(65,55);c.quadraticCurveTo(62,60,64,72);c.lineTo(70,73);c.quadraticCurveTo(73,62,70,55);c.closePath()},redDetail,1.5);
  ctx.restore();
 }
 // Thin curved chrome bumper, with smaller inner edge and two exhaust outlets.
 contour(c=>{c.moveTo(-107,53);c.quadraticCurveTo(-83,68,-38,68);c.lineTo(38,68);c.quadraticCurveTo(83,68,107,53)},red,2.5);
 contour(c=>{c.moveTo(-106,56);c.quadraticCurveTo(-83,72,-38,72);c.lineTo(38,72);c.quadraticCurveTo(83,72,106,56)},redDetail,1.25);
 for(const side of [-1,1]){contour(c=>{c.ellipse(side*39,75,4.6,2.4,0,0,Math.PI*2)},redFine,.9);}
 ctx.shadowBlur=0;
 ctx.restore();
}
const sync=document.getElementById('beat-sync');
const promptText=sync.textContent;
const supported=!!(navigator.mediaDevices?.getDisplayMedia && window.AudioContext);
let session=null, requestId=0;
function stopSync(message=promptText){
 requestId++;
 if(session){
  session.stream?.getTracks().forEach(track=>track.stop());
  session.context.close().catch(()=>{});
  session=null;
 }
 sync.disabled=false;
 sync.textContent=message;
 sync.setAttribute('aria-pressed','false');
}
sync.addEventListener('click',async e=>{
 e.stopPropagation();
 if(session){stopSync();return;}
 const id=++requestId;
 sync.disabled=true;
 try{
  const context=new AudioContext();
  session={context};
  const stream=await navigator.mediaDevices.getDisplayMedia({
   video:true,audio:{suppressLocalAudioPlayback:false},
   selfBrowserSurface:'include',preferCurrentTab:true,systemAudio:'exclude'
  });
  if(id!==requestId){stream.getTracks().forEach(track=>track.stop());return;}
  session.stream=stream;
  const audio=stream.getAudioTracks()[0];
  const surface=stream.getVideoTracks()[0]?.getSettings().displaySurface;
  stream.getVideoTracks().forEach(track=>track.stop());
  if(!audio || (surface && surface!=='browser')){
   stopSync('Retry · Choose a browser tab and share tab audio');return;
  }
  audio.onended=()=>{if(id===requestId)stopSync()};
  await context.resume();
  if(id!==requestId)return;
  const source=context.createMediaStreamSource(stream);
  const analyser=context.createAnalyser();
  analyser.fftSize=2048;
  analyser.smoothingTimeConstant=.25;
  source.connect(analyser);
  Object.assign(session,{source,analyser,bins:new Uint8Array(analyser.frequencyBinCount),
   floor:.1,previousBass:0,lastHit:-Infinity});
  sync.disabled=false;
  sync.textContent='Tab audio connected · Stop sync';
  sync.setAttribute('aria-pressed','true');
 }catch(err){
  if(id===requestId)stopSync(err.name==='NotAllowedError'?promptText:'Audio unavailable · Retry sync');
 }
});
function sampleBass(s,t,dt){
 s.analyser.getByteFrequencyData(s.bins);
 const limit=Math.ceil(180*s.analyser.fftSize/s.context.sampleRate);
 let bass=0;
 for(let i=1;i<limit;i++)bass+=s.bins[i]/255;
 bass/=limit-1;
 const rise=bass-s.previousBass;
 if(bass>.09 && bass>s.floor*1.12 && rise>.025 && t-s.lastHit>210){
  beat=gentle.matches ? .08:Math.min(1,.48+rise*3);
  s.lastHit=t;
 }
 s.previousBass=bass;
 s.floor+=(bass-s.floor)*(1-Math.exp(-dt*3));
 return bass;
}

function update(t){
 if(!active)return;
 let dt=Math.min(.045,Math.max(0,(t-previous)/1000));previous=t;
 let target=session?.analyser?sampleBass(session,t,dt):null;
 if(gentle.matches) dt*=.16;
 if(target===null){
 target=.14+.08*Math.sin(clock*2.6);
 if(Math.floor(clock*1.85)!==Math.floor((clock+dt)*1.85))beat=gentle.matches ? .08:.53;
 }
 energy+=(target-energy)*.15;beat*=Math.pow(.025,dt);clock+=dt;
 // Smooth acceleration and damped spring response. Near and far mesh retain the same world speed.
 driveSpeed+=(57+energy*44+beat*34-driveSpeed)*(1-Math.exp(-dt*3.2));
 distance+=dt*driveSpeed;
 const tx=8*Math.sin(clock*.78)+2.5*Math.sin(clock*1.38+.6);
 const ty=1.6*Math.sin(distance*.43)+.8*Math.sin(distance*.83)-beat*1.8;
 const tr=.012*Math.sin(clock*.78-1)+.008*Math.sin(distance*.44);
 bodyVX+=(tx-bodyX)*dt*46;bodyVX*=Math.exp(-dt*8);bodyX+=bodyVX*dt;
 bodyVY+=(ty-bodyY)*dt*85;bodyVY*=Math.exp(-dt*10);bodyY+=bodyVY*dt;
 bodyVR+=(tr-bodyRoll)*dt*48;bodyVR*=Math.exp(-dt*8);bodyRoll+=bodyVR*dt;
 tailPulse+=(beat-tailPulse)*(1-Math.exp(-dt*5));
 motionHistory.push({t:clock,x:bodyX,y:bodyY,roll:bodyRoll,pulse:tailPulse,distance});
 beatHistory.push({t:clock,value:beat});
 while(motionHistory.length>2&&motionHistory[1].t<clock-1.25)motionHistory.shift();
 while(beatHistory.length>2&&beatHistory[1].t<clock-1.25)beatHistory.shift();
 draw();raf=requestAnimationFrame(update);
}
function toggle(val){
 sync.hidden=!val||!supported;
 if(!val)stopSync();
 active=val;canvas.hidden=!val;root.classList.toggle('mood-visualizing',val);btn.setAttribute('aria-pressed',String(val));
 if(val){window.addEventListener('resize',resize);resize();previous=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(update)}
 else{cancelAnimationFrame(raf);fingers.clear();resetGestureReference();canvas.classList.remove('mood-dragging');window.removeEventListener('resize',resize);rotation=0;canvas.width=canvas.height=1;}
}
// Visualizer orientation: mouse or one finger drags, two fingers twist.
function resetGestureReference(){
 const pts=[...fingers.values()];
 lastSingle=pts.length===1?pts[0]:null;
 lastTwist=pts.length>=2?Math.atan2(pts[1].y-pts[0].y,pts[1].x-pts[0].x):null;
}
canvas.addEventListener('pointerdown',e=>{
 if(!active||(e.pointerType==='mouse'&&e.button!==0))return;
 e.preventDefault();fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);
 canvas.classList.add('mood-dragging');resetGestureReference();
});
canvas.addEventListener('pointermove',e=>{
 if(!active||!fingers.has(e.pointerId))return;
 e.preventDefault();fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 const pts=[...fingers.values()];
 if(pts.length>=2){
  const current=Math.atan2(pts[1].y-pts[0].y,pts[1].x-pts[0].x);
  if(lastTwist!==null){let delta=current-lastTwist;delta=Math.atan2(Math.sin(delta),Math.cos(delta));rotation+=delta;}
  lastTwist=current;lastSingle=null;
 }else{
  if(lastSingle)rotation+=(pts[0].x-lastSingle.x)*.008+(pts[0].y-lastSingle.y)*.0025;
  lastSingle=pts[0];lastTwist=null;
 }
 rotation=Math.atan2(Math.sin(rotation),Math.cos(rotation));
});
function endGesture(e){fingers.delete(e.pointerId);resetGestureReference();if(!fingers.size)canvas.classList.remove('mood-dragging');}
canvas.addEventListener('pointerup',endGesture);
canvas.addEventListener('pointercancel',endGesture);
canvas.addEventListener('lostpointercapture',endGesture);
canvas.addEventListener('dblclick',()=>{rotation=0;draw()});
btn.addEventListener('click',e=>{
 e.stopPropagation(); // Keep visualizer clicks separate from playlist analytics.
 toggle(!active);
});
document.addEventListener('keydown',e=>{
 if(active && e.key==='Escape'){
  e.stopImmediatePropagation();
  toggle(false);
  btn.focus({preventScroll:true});
 }
},true);
window.addEventListener('pagehide',()=>{if(active)toggle(false)});
})();
