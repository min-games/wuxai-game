import type {Chapter} from './chapters';
import type {Rect} from './world';

type Context = CanvasRenderingContext2D;
const circle=Math.PI*2;
function polygon(c:Context,points:number[][],color:string|CanvasGradient) {
  c.fillStyle=color;c.beginPath();
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.closePath();c.fill();
}

function niche(c:Context,x:number,index:number){
  c.save();c.translate(x,0);
  c.fillStyle='#241d27';c.fillRect(-127,80,254,400);
  c.strokeStyle='#93603f7a';c.lineWidth=2;c.strokeRect(-118,95,236,356);
  // Each arched opening is inlaid with a circular lattice against a cold sky.
  c.save();c.beginPath();c.arc(0,202,78,Math.PI,0);
  c.lineTo(78,328);c.lineTo(-78,328);c.closePath();c.clip();
  const sky=c.createLinearGradient(0,117,0,338);
  sky.addColorStop(0,'#25313e');sky.addColorStop(.6,'#71918f');sky.addColorStop(1,'#283748');
  c.fillStyle=sky;c.fillRect(-80,115,160,216);
  polygon(c,[[-80,211],[-27,259],[23,211+(index%3)*23],[40,218],[80,159],[80,340],[-80,340]],'#425761');
  polygon(c,[[-80,202],[-44,229],[-25,223],[26,272],[49,251],[80,249],[80,334],[-80,334]],'#323e4a');
  c.strokeStyle='#201d26';c.lineWidth=4;
  for(let i=-3;i<4;i++){
    c.beginPath();c.moveTo(i*23,118);c.lineTo(i*23,330);c.stroke();
  }
  for(const radius of [61,68]){
    c.beginPath();c.arc(0,202,radius,0,circle);c.stroke();
  }
  c.lineWidth=3;
  for(const y of [185,221,265,276]){
    c.beginPath();c.moveTo(-80,y);c.lineTo(80,y);c.stroke();
  }
  c.restore();
  const ray=c.createLinearGradient(0,160,124,435);
  ray.addColorStop(0,'#d3e4c21c');ray.addColorStop(1,'#c9d7c200');
  polygon(c,[[-57,159],[22,159],[211,440],[27,440]],ray);
  polygon(c,[[38,170],[52,170],[220,440],[186,440]],ray);

  // Fictional bronze guardians guarding a bank of votive candles.
  c.fillStyle='#171920';c.beginPath();c.arc(0,354,65,0,circle);c.fill();
  c.strokeStyle='#785037';c.lineWidth=3;
  for(const radius of [57,64]){c.beginPath();c.arc(0,354,radius,0,circle);c.stroke();}
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    polygon(c,[[0,408],[54,409],[39,374],[46,350],[23,363],[8,359],[0,375]],'#503b31');
    polygon(c,[[10,374],[41,357],[35,370],[25,376],[31,383],[46,399],[12,390]],'#795340');
    polygon(c,[[7,344],[28,320],[25,344],[14,359]],'#896143');
    c.fillStyle='#c38a54';c.fillRect(27,372,9,2);c.fillRect(30,376,8,2);
    c.restore();
  }
  polygon(c,[[-20,337],[0,325],[20,337],[15,364],[0,381],[-15,364]],'#644632');
  polygon(c,[[-20,337],[0,325],[20,337],[0,342]],'#b58458');
  polygon(c,[[-15,347],[0,352],[15,347],[6,357],[0,355],[-6,357]],'#1c1820');
  c.fillStyle='#ebb46d';c.fillRect(-10,351,5,2);c.fillRect(5,351,5,2);
  c.fillStyle='#403236';c.fillRect(-99,412,198,33);
  c.fillStyle='#91603e';c.fillRect(-100,410,200,5);
  for(let k=-4;k<=4;k++){
    const h=6+Math.abs(3*k)%7;
    c.fillStyle='#a1663f';c.fillRect(21*k-2,410-h,4,h);
    c.fillStyle='#f6c170';c.beginPath();c.ellipse(21*k,406-h,1.5,3,0,0,circle);c.fill();
  }
  c.restore();
}

function column(c:Context,x:number,w:number) {
  const paint=c.createLinearGradient(x,0,x+w,0);
  paint.addColorStop(0,'#211922');paint.addColorStop(.25,'#68322b');
  paint.addColorStop(.37,'#843a2e');paint.addColorStop(.7,'#45232b');paint.addColorStop(1,'#1d171e');
  c.fillStyle=paint;c.fillRect(x,82,w,398);
  c.fillStyle='#392a2b';c.fillRect(x-7,442,w+14,38);
  for(const y of [121,128,420,442,447,468]){
    c.fillStyle='#88563c';c.fillRect(x-5,y,w+10,4);
    c.fillStyle='#cc915359';c.fillRect(x-4,y,w+4,1);
  }
  for(let i=0;i<3;i++){
    c.fillStyle='#432629';c.fillRect(x-8-i*15,110-i*12,w+16+i*30,12);
    c.fillStyle='#a06942';c.fillRect(x-7-i*15,117-i*12,w+14+i*30,2);
  }
}

function banner(c:Context,x:number,time:number){
  const sway=Math.sin(time*1.8+x)*5;
  c.save();c.translate(x,81);
  const silk=c.createLinearGradient(-37,0,37,0);
  silk.addColorStop(0,'#571d23');silk.addColorStop(.38,'#8b362d');silk.addColorStop(1,'#481b22');
  polygon(c,[[-37,0],[37,0],[37+sway,164],[sway,139],[-37+sway,164]],silk);
  c.strokeStyle='#cb965255';c.lineWidth=2;
  c.beginPath();c.moveTo(-29,0);c.lineTo(-29+sway,148);c.lineTo(sway,129);
  c.lineTo(29+sway,148);c.lineTo(29,0);c.stroke();
  c.beginPath();c.arc(0,61,23,0,circle);c.stroke();
  c.fillStyle='#f0b669b0';c.font='24px serif';c.textAlign='center';c.fillText('誓',0,69);
  c.fillRect(sway-1,140,2,31);c.fillRect(sway-3,166,6,14);
  c.restore();
}

export function drawTempleBackground(c:Context,camera:number,time:number){
  c.save();
  const sky=c.createLinearGradient(0,0,0,600);
  sky.addColorStop(0,'#15131d');sky.addColorStop(.64,'#593335');sky.addColorStop(1,'#221722');
  c.fillStyle=sky;c.fillRect(0,0,1280,600);
  const wallOffset=camera*.18;
  for(let i=Math.floor(wallOffset/333)-1;i<Math.floor(wallOffset/333)+5;i++){
    niche(c,i*333-wallOffset+124,i);
  }
  const midOffset=camera*.55;
  c.fillStyle='#291b21';c.fillRect(0,46,1280,43);
  for(let i=0;i<20;i++){
    const x=i*72-midOffset%72;
    c.fillStyle='#241a20';c.fillRect(x-52,0,22,49);
    c.fillStyle='#885231';c.fillRect(x-42,52,36,2);c.fillRect(x-42,72,36,2);
    polygon(c,[[x-24,55],[x-10,63],[x-24,71],[x-38,63]],'#754830');
  }
  for(let i=Math.floor(midOffset/465)-1;i<Math.floor(midOffset/465)+4;i++){
    const x=i*465-midOffset;
    column(c,x+4,36);banner(c,x+234,time);
    c.strokeStyle='#a87848';c.lineWidth=1;
    c.beginPath();c.moveTo(x+352,86);c.lineTo(x+352,156);c.lineTo(x+330,214);
    c.lineTo(x+374,214);c.lineTo(x+352,156);c.stroke();
    flame(c,x+352,210,time,.96);
    polygon(c,[[x+328,211],[x+375,211],[x+362,225],[x+343,225]],'#704b35');
    c.fillStyle='#edac5f';c.fillRect(x+328,211,47,3);
  }
  const haze=c.createLinearGradient(0,259,0,465);
  haze.addColorStop(0,'#d4734200');haze.addColorStop(.72,'#d778402e');haze.addColorStop(1,'#431f2900');
  c.fillStyle=haze;c.fillRect(0,259,1280,209);
  for(let i=0;i<70;i++){
    const x=((i*131+time*7-camera*.36+2100)%1400)-30,y=463-(i*67+time*(11+i%5))%360;
    c.fillStyle=i%3===0?'#ffb96e99':'#ebdcaf33';c.fillRect(x,y,i%3===0?2:1,2);
  }
  c.restore();
}

export function furnacePhase(time:number,index:number){
  const phase=(time+index*1.1)%4;
  return phase<1?'warning':phase<2?'active':'idle';
}

export function flame(c:Context,x:number,y:number,time:number,scale=1){
  c.save();c.translate(x,y);c.scale(scale,scale);
  const flicker=Math.sin(time*15+x)*3;
  const glow=c.createRadialGradient(0,-8,0,0,-8,79);
  glow.addColorStop(0,'#ffb653aa');glow.addColorStop(.45,'#ee70263b');glow.addColorStop(1,'#d85b2c00');
  c.fillStyle=glow;c.fillRect(-79,-87,158,158);
  polygon(c,[[-8,0],[-11,-11],[-4,-27-flicker],[1,-16],[5,-35+flicker],[12,-10],[8,0]],'#f37530');
  polygon(c,[[-4,0],[-5,-12],[2,-24-flicker],[7,-9],[4,0]],'#ffdf83');
  c.fillStyle='#fff2b1';c.beginPath();c.ellipse(0,-6,3,6,0,0,circle);c.fill();
  c.restore();
}

export function drawFurnace(c:Context,h:Rect,time:number,index:number,compact=false){
  const phase=furnacePhase(time,index);
  c.fillStyle='#211923';c.fillRect(h.x-6,476,h.w+12,14);
  c.strokeStyle='#ae7242';c.lineWidth=2;c.strokeRect(h.x-6,474,h.w+12,8);
  for(let j=0;j<5;j++){
    const x=h.x+8+j*16;c.fillStyle=phase==='idle'?'#a36a44':'#ffb45b';c.fillRect(x,476,9,3);
    if(phase==='active')flame(c,x+4,477,time+j,1.1+(j%2)*.25);
  }
  if(phase==='warning'){
    const progress=(time+index*1.1)%4;
    c.fillStyle='#ffaf4836';c.fillRect(h.x,h.y,h.w,h.h);
    c.fillStyle='#ffad58aa';c.fillRect(h.x,480,h.w,-h.h*progress);
    c.save();c.translate(h.x+h.w/2,h.y-18);if(compact)c.scale(2.25,2.25);
    c.fillStyle='#271b20';c.fillRect(-40,-18,80,25);
    c.fillStyle='#ffd18a';c.font='bold 14px sans-serif';c.textAlign='center';
    c.fillText('JUMP',0,0);c.restore();
  }
}

export function drawTempleWorld(c:Context,chapter:Chapter,time:number,camera=0,compact=false){
  const near=(x:number,w=100)=>x+w>camera-90&&x<camera+1370;
  for(const x of [330,920,1810,2590,3100,3870,4480,5120]){
    if(near(x))column(c,x,25);
  }
  for(const p of chapter.platforms){
    if(!near(p.x,p.w))continue;
    c.fillStyle=p.h>30?'#281f26':'#553736';c.fillRect(p.x,p.y,p.w,p.h);
    c.fillStyle='#d4aa69';c.fillRect(p.x,p.y,p.w,3);
    c.fillStyle='#825334';c.fillRect(p.x,p.y+4,p.w,6);
    for(let x=p.x+9;x<p.x+p.w-38;x+=48){
      if(!near(x))continue;
      if(p.h>30){
        c.strokeStyle='#a36a4344';c.lineWidth=1;c.strokeRect(x,p.y+15,38,16);
        c.fillStyle='#513132';c.fillRect(x,p.y+36,37,26);
        c.fillStyle='#1c1720';c.fillRect(x+5,p.y+68,28,50);
      }else{
        c.fillStyle='#b9884e';c.fillRect(x+12,p.y+7,9,3);
        polygon(c,[[x+4,p.y+19],[x+35,p.y+19],[x+19,p.y+27]],'#724337');
      }
    }
  }
  for(const x of [350,1260,2490,3420,4180,4960]){
    if(!near(x))continue;
    c.fillStyle='#755339';c.fillRect(x-7,428,14,52);c.fillRect(x-16,421,32,7);
    c.fillStyle='#d49750';c.fillRect(x-17,421,34,2);c.fillRect(x-10,435,20,3);
    flame(c,x,421,time);
  }
  chapter.hazards.forEach((h,i)=>{if(near(h.x))drawFurnace(c,h,time,i,compact);});
  const x=chapter.exit;
  if(!near(x))return;
  c.fillStyle='#654a3b';c.fillRect(x-58,452,116,28);
  c.fillStyle='#bea071';c.fillRect(x-65,449,130,5);
  c.fillStyle='#bc9b62';c.fillRect(x-25,395,50,54);
  c.strokeStyle='#e1c38e';c.strokeRect(x-19,401,38,43);
  c.font='20px serif';c.fillStyle='#4b352c';c.textAlign='center';c.fillText('誓',x,429);
  for(const side of [-1,1]){
    c.fillStyle='#b49465';c.fillRect(x+side*77-3,413,6,35);
    flame(c,x+side*77,413,time,.6);
  }
}

export function drawTempleForeground(c:Context,camera:number){
  const offset=camera*1.24;c.save();c.globalAlpha=.8;
  for(let i=Math.floor(offset/680)-1;i<Math.floor(offset/680)+3;i++){
    const x=i*680-offset+65;
    c.fillStyle='#151820';c.fillRect(x,505,50,95);
    c.fillStyle='#725743';c.fillRect(x-7,505,64,9);
    polygon(c,[[x-16,505],[x+66,505],[x+52,487],[x-2,487]],'#201e26');
  }
  c.restore();
}
