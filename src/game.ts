import {Progression,equipment,type ItemId,MAX_LEVEL} from './progression';
import {drawCharacter, type CharacterMotion} from './character';
import {clamp, moveBody, overlaps, type Rect} from './world';
import {chapters, type ChapterId, type EnemyKind, type EnemySpawn} from './chapters';
import {drawTempleBackground,drawTempleWorld,drawTempleForeground,furnacePhase} from './temple';
import {drawPassBackground,drawPassWorld,drawPassForeground} from './pass';
import {drawRiverBackground,drawRiverWorld,drawRiverForeground,riverSurfaces} from './river';
import {drawRiverAttack,drawCrescent,planRiverAttack,rushBox,type RiverAttack} from './river-combat';
import {vows, type Vow} from './vows';

type State = 'title'|'vow'|'playing'|'paused'|'dead'|'chapter-complete'|'won';
type Enemy = Rect & CharacterMotion & {
  kind:EnemyKind; spawnY:number; cycle:number; hp:number; max:number; home:number;
  dir:number; timer:number; wind:number; stun:number; flash:number; dead:boolean; tagged:boolean;
  move?:RiverAttack;
};
type Particle={x:number;y:number;vx:number;vy:number;life:number;max:number;color:string;size:number};
type Shot=Rect & {vx:number;vy?:number;life:number;friendly:boolean;damage:number;turnIn?:number};

const simulationStep=1/60;

const enemyHealth: Record<EnemyKind,number> = {
  swordsman:60, archer:60, shade:40, spear:85, acolyte:60, reaver:88,
  boss:240, abbot:360, marshal:660,
};

function newEnemy({x,floor,kind}:EnemySpawn, boss:EnemyKind):Enemy {
  const max=enemyHealth[kind], h=kind===boss?76:54;
  return {
    x,y:floor-h,w:kind===boss?46:28,h,vx:0,vy:0,grounded:false,kind,hp:max,max,home:x,
    spawnY:floor-h,cycle:0,dir:-1,timer:1.3,wind:0,stun:0,flash:0,dead:false,tagged:false,
    stride:0,landing:0,hurt:0,cast:0,attack:0,heavy:kind===boss,parry:0,dash:0,move:undefined,
  };
}

function newPlayer() {
  return {
    x:110,y:410,w:26,h:54,vx:0,vy:0,grounded:false,dir:1,hp:100,chi:100,inv:0,dash:0,dashCD:0,
    attack:0,attackCD:0,heavy:false,parry:0,parryCD:0,jumps:0,coyote:0,jumpBuffer:0,stride:0,
    landing:0,hurt:0,cast:0,
  };
}

export class Sound {
 enabled=false;context:AudioContext|null=null;
 init(){if(!this.context)this.context=new AudioContext();void this.context.resume();}
 play(frequency:number,duration=.12,type:OscillatorType='sine',gain=.05){if(!this.enabled)return;this.init();const c=this.context!,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(frequency,c.currentTime);o.frequency.exponentialRampToValueAtTime(Math.max(30,frequency*.45),c.currentTime+duration);g.gain.setValueAtTime(gain,c.currentTime);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+duration);o.connect(g);g.connect(c.destination);o.start();o.stop(c.currentTime+duration);}
}

export class Game {
  ctx:CanvasRenderingContext2D;
  state:State='title';
  audio=new Sound();
  progression=new Progression();
  levelUpTimer=0;
  levelUpCount=0;
  rewardTexts:{x:number;y:number;text:string;life:number}[]=[];
  chapter:ChapterId=1;
  vow:Vow|null=null;
  seals=new Set<ChapterId>();
  get level(){return chapters[this.chapter];}
  get boss(){return this.enemies.find(e=>e.kind===this.level.boss)!;}
  get appearance(){
    return {...this.progression.appearance,sash:this.vow?vows[this.vow].color:undefined};
  }

  onProgress:()=>void=()=>{};
  onCharacter:()=>void=()=>{};
  onRest:()=>void=()=>{};
  onChapter:(chapter:ChapterId)=>void=()=>{};
  onState:(state:State)=>void=()=>{};
  onToast:(message:string)=>void=()=>{};
  onLocation:(name:string,objective:string)=>void=()=>{};

  keys=new Set<string>();
  pressed=new Set<string>();
  enemies:Enemy[]=[];
  particles:Particle[]=[];
  shots:Shot[]=[];
  player=newPlayer();
  camera=0;
  clock=0;
  elapsed=0;
  private last:number|null=null;
  private remainder=0;
  checkpoint=110;
  secret=false;
  rested=false;
  restedAt=new Set<number>();
  shake=0;
  attackHits=new Set<Enemy>();
  private dashHits=new Set<Enemy>();
  private queuedSwing:'light'|'heavy'|null=null;
  location='';
  deaths=0;

  constructor(public canvas:HTMLCanvasElement){
    this.ctx=canvas.getContext('2d')!;
    this.reset();
    window.addEventListener('keydown',e=>{
      const target=e.target as Element|null;
      if(e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || target?.closest?.('dialog,input,select,textarea,[contenteditable]'))return;
      if(e.code==='KeyC'&&!e.repeat){this.onCharacter();return;}
      if(e.code==='Escape'){if(!e.repeat)this.togglePause();return;}
      if(this.state!=='playing'||target?.closest?.('button,a'))return;
      if(['Space','ArrowLeft','ArrowRight','ArrowUp','ShiftLeft','ShiftRight'].includes(e.code))e.preventDefault();
      if(!e.repeat)this.press(e.code);
    });
    window.addEventListener('keyup',e=>this.release(e.code));
    window.addEventListener('blur',()=>{
      this.keys.clear();this.pressed.clear();
      if(this.state==='playing')this.togglePause();
    });
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden&&this.state==='playing')this.togglePause();
    });
    requestAnimationFrame(t=>this.frame(t));
  }

  press(key:string){this.keys.add(key);this.pressed.add(key);}
  release(key:string){this.keys.delete(key);}

  private clearCombat(){
    this.shots=[];this.particles=[];this.rewardTexts=[];
    this.keys.clear();this.pressed.clear();this.attackHits.clear();this.dashHits.clear();
    this.queuedSwing=null;this.shake=0;this.levelUpTimer=0;this.levelUpCount=0;
  }

  reset(chapter:ChapterId=this.chapter,carryJourney=false){
    this.chapter=chapter;
    this.enemies=this.level.enemies.map(spawn=>newEnemy(spawn,this.level.boss));
    this.state='title';this.clock=0;this.camera=0;this.checkpoint=110;this.secret=false;
    this.rested=false;this.restedAt.clear();this.location='';
    this.clearCombat();
    if(!carryJourney){
      this.elapsed=0;this.deaths=0;this.vow=null;this.seals.clear();this.progression=new Progression();
    }
    Object.assign(this.player,newPlayer(),{hp:this.progression.stats.maxHealth,chi:this.progression.stats.maxChi});
    this.onProgress();
    this.onChapter(chapter);
  }

  selectChapter(chapter:ChapterId){this.reset(chapter);this.setState('title');}

  start(){
    if(this.state==='chapter-complete'){
      this.reset(this.chapter===1?2:3,true);
      if(this.chapter===2)this.onToast('Chapter II · Temple of Embers · Beware the glowing furnace grates.');
    }else if(this.state==='won'){
      this.reset(1);
    }else if(this.state==='dead'){
      this.clearCombat();
      Object.assign(this.player,newPlayer(),{
        x:this.checkpoint, hp:this.progression.stats.maxHealth, chi:this.progression.stats.maxChi, inv:2,
      });
      this.camera=clamp(this.checkpoint-340,0,this.level.width-1280);
      this.enemies.forEach((e,i)=>{
        if(!e.dead) Object.assign(e,newEnemy(this.level.enemies[i],this.level.boss));
      });
    }
    if(this.state==='title'||this.state==='vow')this.clock=0;
    if(this.chapter===3&&!this.vow){this.setState('vow');return;}
    this.setState('playing');
  }

  chooseVow(id:Vow){
    if(this.state!=='vow'||this.chapter!==3||this.vow||!Object.hasOwn(vows,id))return false;
    this.vow=id;
    this.onProgress();
    this.start();
    return true;
  }

  setState(s:State){
    this.state=s;this.keys.clear();this.pressed.clear();this.queuedSwing=null;
    this.last=null;this.remainder=0;
    this.onState(s);
  }
  togglePause(){
    if(this.state==='playing')this.setState('paused');
    else if(this.state==='paused')this.setState('playing');
  }
  elapsedLabel(){
    return Math.floor(this.elapsed/60)+':'+String(Math.floor(this.elapsed%60)).padStart(2,'0');
  }
  frame(t:number){
    // Jump arcs, combo windows and skiff cycles must not depend on refresh rate.
    // Treat the first frame after a pause as a single tick and cap catch-up to six.
    if(this.state==='playing'){
      this.remainder+=this.last===null?simulationStep:clamp((t-this.last)/1000,0,.1);
      this.last=t;
      let advanced=false;
      while(this.state==='playing'&&this.remainder+1e-10>=simulationStep){
        this.remainder-=simulationStep;
        this.update(simulationStep);
        advanced=true;
      }
      if(advanced)this.render();
    }
    requestAnimationFrame(time=>this.frame(time));
  }

  burst(x:number,y:number,color:string,n=14){
    for(let i=0;i<n;i++){
      const a=i/n*Math.PI*2,speed=70+(i%5)*32;
      this.particles.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:.35+(i%3)*.12,max:.6,color,size:2+i%3});
    }
  }

  private die(){
    this.player.hp=0;
    this.deaths++;
    this.setState('dead');
  }

  /** True means a successful parry. Dodge and hit immunity must never grant a counter. */
  damage(amount:number,dir:number){
    const p=this.player;
    if(p.inv>0||p.dash>0||p.hp<=0)return false;
    if(p.parry>0){
      const stats=this.progression.stats;
      p.chi=clamp(p.chi+22,0,stats.maxChi);p.inv=.25;
      if(this.vow==='reed'){
        const heal=Math.min(stats.maxHealth-p.hp,12);
        p.hp+=heal;
        if(heal>0)this.rewardTexts.push({x:p.x+13,y:p.y-30,text:'+'+heal+' HP',life:1.2});
      }
      this.burst(p.x+13,p.y+23,this.vow==='reed'?vows.reed.color:'#ece8ad',26);
      this.audio.play(960,.25,'triangle');this.shake=4;
      return true;
    }
    p.hp=Math.max(0,p.hp-Math.max(1,amount-this.progression.stats.armor));
    p.hurt=.28;p.inv=1;p.vx=dir*260;p.vy=-190;
    this.burst(p.x+13,p.y+25,'#b76755');this.shake=7;
    this.audio.play(100,.2,'sawtooth');
    if(p.hp<=0)this.die();
    return false;
  }

  equip(id:ItemId){
    if(!this.progression.equip(id))return false;
    const stats=this.progression.stats;
    this.player.hp=Math.min(this.player.hp,stats.maxHealth);
    this.player.chi=Math.min(this.player.chi,stats.maxChi);
    this.onProgress();this.audio.play(520,.15,'triangle');return true;
  }

  defeatEnemy(e:Enemy){
    if(e.dead)return;
    e.dead=true;
    const reward=this.progression.reward(e.kind);
    this.rewardTexts.push({x:e.x+e.w/2,y:e.y-10,text:'+'+reward.xp+' XP',life:1.5});
    this.burst(e.x+e.w/2,e.y+e.h/2,'#dcc787',18);
    if(reward.levels>0){
      this.levelUpTimer=2.6;this.levelUpCount=reward.levels;
      this.player.hp=this.progression.stats.maxHealth;this.player.chi=this.progression.stats.maxChi;
      this.player.inv=Math.max(this.player.inv,.6);
      this.burst(this.player.x+13,this.player.y+25,'#f5dda0',48);
      this.audio.play(880,.7,'sine',.09);
    }
    if(e.kind===this.level.boss){
      this.location=''; // The objective changes even when the player stays in the arena.
      for(const shot of this.shots)if(!shot.friendly)shot.life=0;
      this.onToast(this.level.exitAction+' with F.'+(reward.drop?' '+equipment[reward.drop].name+' acquired.':''));
    }else if(reward.drop){
      this.onToast('Found '+equipment[reward.drop].name+' · C to view & equip');
    }
    this.onProgress();
  }

  hitEnemy(e:Enemy,amount:number){
    if(e.dead)return;
    e.tagged=true;e.hp-=amount;e.flash=.15;e.hurt=.2;
    // Once a river charge is locked, normal hits cannot slide its warning or
    // keep the Marshal permanently stunned. Parrying still breaks a rush.
    if(e.kind!=='marshal'&&!(e.kind==='reaver'&&(e.wind>0||e.dash>0))){
      e.stun=e.kind===this.level.boss?.15:.45;
      e.x=clamp(e.x+this.player.dir*12,0,this.level.width-e.w);
    }
    this.burst(e.x+e.w/2,e.y+25,'#d8c58c');
    this.player.chi=clamp(this.player.chi+6,0,this.progression.stats.maxChi);
    this.audio.play(240,.08,'triangle');this.shake=3;
    if(e.hp<=0)this.defeatEnemy(e);
    else if(e.kind==='marshal'&&e.hp<=e.max/2&&e.hp+amount>e.max/2){
      this.burst(e.x+e.w/2,e.y+e.h/2,'#97e0ee',40);
      this.onToast('High tide · Watch for three waterspouts');
    }
  }

  private movePlayer(dt:number) {
    const p=this.player,stats=this.progression.stats;
    for(const key of ['inv','dash','dashCD','attack','attackCD','parry','parryCD','coyote','jumpBuffer','landing','hurt','cast'] as const){
      p[key]=Math.max(0,p[key]-dt);
    }
    p.chi=clamp(p.chi+dt*stats.chiRegen,0,stats.maxChi);
    const has=(...keys:string[])=>keys.some(k=>this.keys.has(k));
    const tap=(...keys:string[])=>keys.some(k=>this.pressed.has(k));
    if(p.grounded){p.jumps=0;p.coyote=.1;}
    if(tap('Space','ArrowUp','KeyW'))p.jumpBuffer=.13;
    if(p.jumpBuffer>0&&(p.coyote>0||p.jumps<2)){
      p.vy=-610;p.jumps=p.coyote>0?1:p.jumps+1;p.coyote=0;p.jumpBuffer=0;
      this.burst(p.x+13,p.y+54,'#87a994',8);this.audio.play(410,.12);
    }
    if(p.dash<=0&&p.hurt<.12){
      const direction=Number(has('KeyD','ArrowRight'))-Number(has('KeyA','ArrowLeft'));
      p.vx=direction*245;if(direction)p.dir=direction;
    }
    if(tap('ShiftLeft','ShiftRight')&&p.dashCD===0&&p.chi>=stats.dashCost){
      p.dash=.18;p.dashCD=.6;p.chi-=stats.dashCost;
      this.dashHits.clear();
      this.audio.play(130,.15,'triangle');
    }
    if(p.dash>0){
      p.vx=p.dir*720;p.vy=0;
      const color=this.vow==='heron'?vows.heron.color:'#b6d6bc';
      this.particles.push({x:p.x+13,y:p.y+28,vx:0,vy:0,life:.25,max:.25,color,size:12});
    }
    if(tap('KeyL')&&p.parryCD===0){p.parry=.23;p.parryCD=.52;this.audio.play(700,.1);}
    // Buffer a single follow-up near the end of recovery. Holding a key never auto-attacks.
    if(tap('KeyJ','KeyK')&&p.attackCD<=.12)this.queuedSwing=tap('KeyK')?'heavy':'light';
    if(this.queuedSwing&&p.attackCD===0){
      p.heavy=this.queuedSwing==='heavy';p.attack=p.heavy?.4:.23;p.attackCD=p.heavy?.62:.3;
      this.queuedSwing=null;this.attackHits.clear();this.audio.play(p.heavy?150:330,.16,'triangle');
    }
    if(tap('KeyE')&&p.chi>=35){
      p.chi-=35;p.cast=.3;
      this.shots.push({x:p.x+13-(p.dir<0?54:0),y:p.y+12,w:54,h:36,vx:p.dir*660,life:1.25,friendly:true,damage:stats.chiDamage});
      this.audio.play(550,.4,'sine');this.burst(p.x,p.y+25,'#a1e5c8',15);
    }
    const oldX=p.x, wasGrounded=p.grounded, fallingSpeed=p.vy, oldStride=p.stride;
    moveBody(p,dt,riverSurfaces(this.level,this.clock),this.level.width);
    if(p.grounded){
      p.stride+=Math.abs(p.x-oldX)*.07;
      if(!wasGrounded&&fallingSpeed>150){
        p.landing=.15;this.burst(p.x+13,p.y+p.h,'#8ca28c',9);
      }else if(Math.floor(p.stride/Math.PI)!==Math.floor(oldStride/Math.PI)&&p.dash<=0){
        this.particles.push({x:p.x+13,y:p.y+p.h-2,vx:-p.dir*25,vy:-25,life:.25,max:.25,color:'#bbc5a866',size:3});
      }
    }
  }

  private advanceShots(dt:number) {
    const p=this.player;
    for(const s of this.shots){
      if(s.life<=0)continue;
      if(s.turnIn!==undefined&&!s.friendly&&s.turnIn>0){
        s.turnIn-=dt;
        if(s.turnIn<=0)s.vx=-s.vx;
      }
      s.x+=s.vx*dt;s.y+=(s.vy??0)*dt;s.life-=dt;
      if(s.friendly){
        for(const e of this.enemies)if(!e.dead&&overlaps(s,e)){
          this.hitEnemy(e,s.damage);s.life=0;break;
        }
      }else if(overlaps(s,p)){
        if(this.damage(s.damage,s.vx>0?1:-1)){
          s.friendly=true;s.vx=-s.vx;s.vy=-(s.vy??0);
          s.damage=this.progression.stats.chiDamage;
          if(s.turnIn!==undefined){
            // Even the return arc can be redirected to the Marshal.
            s.vx=Math.abs(s.vx)*(this.boss.x>s.x?1:-1);
            s.life=1.5;
          }
        }else s.life=0;
        if(this.state!=='playing')return;
      }
    }
    this.shots=this.shots.filter(s=>s.life>0);
  }

  private nearMarker(x:number,range:number) {
    return Math.abs(this.player.x-x)<range && Math.abs(this.player.y+this.player.h-480)<80;
  }

  private interact() {
    const p=this.player;
    const lantern=this.level.checkpoints.find(x=>this.nearMarker(x,95));
    if(lantern!==undefined){
      this.checkpoint=lantern-30;this.rested=true;this.restedAt.add(lantern);
      p.hp=this.progression.stats.maxHealth;p.chi=this.progression.stats.maxChi;
      this.onToast('Lantern kindled · Health & chi restored');
      this.audio.play(660,.5);
      this.onProgress();this.onRest();
    }else if(this.nearMarker(this.level.exit,100)){
      if(!this.boss.dead)this.onToast(this.level.locations.at(-1)!.objective+' first.');
      else{
        this.audio.play(220,2,'sine',.12);
        this.setState(this.chapter===3?'won':'chapter-complete');
      }
    }
  }

  private takeSeal(){
    const p=this.player,seal=this.level.seal;
    this.secret=true;this.seals.add(this.chapter);
    p.chi=this.progression.stats.maxChi;p.hp=clamp(p.hp+25,0,this.progression.stats.maxHealth);
    const id=this.chapter===3?'wake-knot':'jade-pendant';
    const found=this.progression.discover(id);
    this.onProgress();this.burst(seal.x+15,seal.y+25,'#abd9b1',30);
    this.onToast(found?'Jade seal · '+equipment[id].name+' found · C to equip':'Jade seal · Health & chi restored');
    this.audio.play(880,.5);
  }

  update(dt:number){
    if(this.state!=='playing')return;
    this.clock+=dt;this.elapsed+=dt;this.levelUpTimer=Math.max(0,this.levelUpTimer-dt);
    for(const text of this.rewardTexts){text.y-=dt*25;text.life-=dt;}
    this.rewardTexts=this.rewardTexts.filter(t=>t.life>0);
    this.shake=Math.max(0,this.shake-dt*25);
    this.movePlayer(dt);
    const p=this.player,stats=this.progression.stats;
    if(p.y>680){this.die();return;}
    const attackBox={x:p.dir===1?p.x+p.w-6:p.x-(p.heavy?94:69),y:p.y-4,w:p.heavy?100:75,h:66};
    const dashBox={x:p.x-8,y:p.y,w:p.w+16,h:p.h};
    for(const e of this.enemies){
      if(e.dead)continue;
      if(p.attack>0&&p.attack<(p.heavy?.3:.19)&&overlaps(attackBox,e)&&!this.attackHits.has(e)){
        this.attackHits.add(e);this.hitEnemy(e,p.heavy?stats.heavyDamage:stats.lightDamage);
      }
      if(!e.dead&&p.dash>0&&this.vow==='heron'&&overlaps(dashBox,e)&&!this.dashHits.has(e)){
        this.dashHits.add(e);this.hitEnemy(e,stats.lightDamage);
        this.burst(e.x+e.w/2,e.y+18,vows.heron.color,12);
      }
      if(!e.dead)this.updateEnemy(e,dt);
      if(this.state!=='playing')return;
    }
    this.level.hazards.forEach((h,i)=>{
      if(furnacePhase(this.clock,i)==='active'&&overlaps(p,h))this.damage(18,p.dir);
    });
    if(this.state!=='playing')return;
    this.advanceShots(dt);
    if(this.state!=='playing')return;
    for(const a of this.particles){
      a.x+=a.vx*dt;a.y+=a.vy*dt;a.vy+=160*dt;a.life-=dt;
    }
    this.particles=this.particles.filter(a=>a.life>0);
    if(!this.secret&&overlaps(p,this.level.seal))this.takeSeal();
    if(this.pressed.has('KeyF'))this.interact();
    if(this.state!=='playing')return;

    const sections=this.level.locations;
    let next=sections[0];
    for(const section of sections)if(p.x>=section.start)next=section;
    if(this.location!==next.name){
      this.location=next.name;
      const atExit=next===sections.at(-1)&&this.boss.dead;
      this.onLocation(next.name,atExit?this.level.exitAction:next.objective);
    }
    this.camera+=(clamp(p.x-340,0,this.level.width-1280)-this.camera)*Math.min(1,dt*5);
    this.pressed.clear();
  }

  private strike(e:Enemy, damage:number){
    if(this.damage(damage,e.dir)){
      this.hitEnemy(e,12);
      e.dash=0;e.attack=0;e.wind=0;e.move=undefined;e.stun=1.1;
    }
  }

  private stepRiverEnemy(e:Enemy,dt:number) {
    const p=this.player, marshal=e.kind==='marshal', surge=marshal&&e.hp<=e.max/2;
    const dx=p.x-e.x;
    if(e.dash>0&&e.move?.kind==='rush'){
      const remaining=e.move.end-e.x;
      const step=Math.min(Math.abs(remaining),e.move.speed*dt);
      e.vx=e.dir*e.move.speed;
      e.x+=step*Math.sign(remaining);
      e.dash=step===Math.abs(remaining)?0:Math.abs(e.move.end-e.x)/e.move.speed;
      if(overlaps(rushBox(e),p))this.strike(e,marshal?26:17);
      return;
    }
    if(e.wind>0&&e.move){
      e.wind=Math.max(0,e.wind-dt);
      if(e.wind>0)return;
      const move=e.move;
      e.cycle++;
      e.timer=surge?.68:marshal?1.05:1.25;
      e.attack=marshal?.4:.23;
      if(move.kind==='rush'){
        e.dash=Math.abs(move.end-e.x)/move.speed;
        if(overlaps(rushBox(e),p))this.strike(e,marshal?26:17);
        this.audio.play(156,.22,'triangle');
      }else if(move.kind==='spout'){
        e.cast=.32;
        for(const r of move.columns){
          this.burst(r.x+r.w/2,r.y+40,'#aadfef',12);
          if(overlaps(r,p))this.damage(23,e.dir);
        }
        this.audio.play(380,.34,'triangle');
      }else{
        e.cast=.32;
        const x=e.x+e.w/2-19;
        const free=e.dir>0?this.level.width-x-38:x;
        const turnIn=Math.min(.94,Math.max(0,free)/move.speed);
        this.shots.push({
          x,y:e.y+e.h/2-19,w:38,h:38,vx:e.dir*move.speed,turnIn,
          life:turnIn*2+.12,friendly:false,damage:20,
        });
        this.audio.play(550,.24,'triangle');
      }
      return;
    }
    if(Math.abs(dx)>(marshal?680:430))return;
    const arenaStart=this.level.locations.at(-1)!.start;
    if(marshal&&p.x<arenaStart)return;
    e.dir=dx>=0?1:-1;
    e.timer-=dt;
    const reach=marshal ? (e.cycle%3===1?610:380) : 206;
    if(e.timer<=0&&e.grounded&&Math.abs(dx)<reach&&(marshal||Math.abs(p.y-e.y)<100)){
      e.move=planRiverAttack(e,p,this.level);
      e.wind=e.move.wind;
    }else if(Math.abs(dx)>reach*.72){
      e.vx=e.dir*(surge?158:marshal?116:83);
    }
  }

  private stepGuard(e:Enemy,dt:number) {
    const p=this.player;
    const dx=p.x-e.x,boss=e.kind===this.level.boss,ranged=e.kind==='archer'||e.kind==='acolyte';
    const fury=e.kind==='abbot'&&e.hp<=e.max/2;
    if(e.wind<=0){
      e.dir=dx>=0?1:-1;
      if(Math.abs(dx)>=(boss?600:480))return;
      e.timer-=dt;
      const range=e.kind==='abbot'?380:ranged?440:e.kind==='spear'?132:e.kind==='boss'?125:73;
      if(Math.abs(dx)<range&&Math.abs(p.y-e.y)<(e.kind==='abbot'?260:ranged?280:110)&&e.timer<=0){
        e.wind=e.kind==='abbot'?(fury?.55:.8):e.kind==='spear'?.7:boss?.65:ranged?.7:.48;
      }else if(!ranged&&Math.abs(dx)>range-12){
        e.vx=e.dir*(e.kind==='shade'?112:e.kind==='abbot'?(fury?125:85):boss?95:68);
      }
      return;
    }
    e.wind=Math.max(0,e.wind-dt);
    if(e.wind>0)return;
    e.attack=boss?.4:.23;e.cast=ranged||e.kind==='abbot'?.3:0;
    if(ranged){
      const speed=e.kind==='acolyte'?290:360;
      const dy=e.kind==='acolyte'?clamp((p.y+25-(e.y+20))/Math.max(100,Math.abs(dx))*speed,-190,190):0;
      this.shots.push({x:e.x+14,y:e.y+20,w:e.kind==='acolyte'?18:26,h:e.kind==='acolyte'?18:5,vx:e.dir*speed,vy:dy,life:3,friendly:false,damage:15});
    }else if(e.kind==='abbot'&&e.cycle%2===0){
      const dy=clamp((p.y+25-(e.y+26))/Math.max(100,Math.abs(dx))*310,-150,150);
      for(const spread of fury?[-110,-55,0,55,110]:[-65,0,65]){
        this.shots.push({x:e.x+e.w/2,y:e.y+26,w:20,h:20,vx:e.dir*(fury?350:300),vy:dy+spread,life:3,friendly:false,damage:17});
      }
      this.audio.play(180,.25,'triangle');
    }else{
      const reach=e.kind==='spear'?125:boss?145:73;
      const box={x:e.dir>0?e.x-8:e.x-reach,y:e.y-5,w:reach+e.w+8,h:e.h+10};
      if(overlaps(box,p))this.strike(e,boss?24:e.kind==='spear'?18:14);
      if(!e.dead&&e.kind==='abbot'){
        for(const direction of [-1,1]){
          this.shots.push({x:e.x+e.w/2,y:452,w:44,h:26,vx:direction*(fury?440:340),life:2.2,friendly:false,damage:20});
        }
      }else if(!e.dead&&e.kind==='boss'&&e.hp<120){
        this.shots.push({x:e.x,y:446,w:45,h:28,vx:e.dir*390,life:2,friendly:false,damage:16});
      }
    }
    e.cycle++;e.timer=e.kind==='abbot'?(fury?.7:1.15):e.kind==='boss'?.9:ranged?1.65:1.4;
  }

  updateEnemy(e:Enemy,dt:number){
    for(const key of ['flash','attack','hurt','stun','cast'] as const)e[key]=Math.max(0,e[key]-dt);
    e.vx=0;
    const oldX=e.x;
    if(e.stun<=0){
      if(e.kind==='reaver'||e.kind==='marshal')this.stepRiverEnemy(e,dt);
      else this.stepGuard(e,dt);
    }
    // Rush travel uses a locked endpoint and already moved. Walking NPCs turn
    // back at dock edges instead of pursuing the player into a channel.
    if(e.x===oldX){
      const ahead=e.x+(e.dir>0?e.w+16:-16);
      if(e.grounded&&!this.level.platforms.some(f=>ahead>=f.x&&ahead<f.x+f.w&&Math.abs(f.y-(e.y+e.h))<10))e.vx=0;
      moveBody(e,dt,this.level.platforms,this.level.width);
    }
    if(e.grounded)e.stride+=Math.abs(e.x-oldX)*.07;
    if(e.y>680){if(e.tagged)this.defeatEnemy(e);else e.dead=true;}
  }
 polygon(points:number[][],color:string){const c=this.ctx;c.fillStyle=color;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();}
 render(){
   const c=this.ctx,t=this.clock,cam=this.camera;
   const compact=this.canvas.clientWidth>0&&this.canvas.clientWidth<740;
   if(this.chapter===3)drawRiverBackground(c,cam,t);
   else if(this.chapter===2)drawTempleBackground(c,cam,t);
   else drawPassBackground(c,this.level,cam,t);
   const vignette=c.createRadialGradient(640,290,170,640,290,740);
   vignette.addColorStop(0,'#07171b00');vignette.addColorStop(1,'#051115b0');
   c.fillStyle=vignette;c.fillRect(0,0,1280,600);
   c.save();
   if(this.shake>0)c.translate(Math.sin(t*91)*this.shake,Math.cos(t*73)*this.shake*.5);
   c.translate(-cam,0);
   if(this.chapter===3)drawRiverWorld(c,this.level,t,cam,compact);
   else if(this.chapter===2)drawTempleWorld(c,this.level,t,cam,compact);
   else drawPassWorld(c,this.level,cam);
 for(const x of this.level.checkpoints){
   this.lantern(x,400,this.restedAt.has(x));
   if(this.nearMarker(x,95))this.prompt(x,348,compact?'REST · USE':'F  ·  REST AT LANTERN',compact);
 }
 if(!this.secret){
   const seal=this.level.seal;
   c.save();c.translate(seal.x+15,seal.y+22+Math.sin(t*2)*5);
   c.shadowColor='#b4dfb5';c.shadowBlur=15;c.strokeStyle='#c0efc9';c.lineWidth=3;
   c.rotate(Math.PI/4);c.strokeRect(-8,-8,16,16);c.strokeRect(-3,-3,6,6);c.restore();
 }
 if(this.nearMarker(this.level.exit,100)){
   const action=this.boss.dead?(compact?'USE  ·  ':'F  ·  ')+this.level.exitAction:this.level.locations.at(-1)!.objective;
   this.prompt(this.level.exit,278,action.toUpperCase(),compact);
 }
 for(const e of this.enemies){
   if(e.dead||e.x<cam-750||e.x>cam+1740)continue;
   const center=e.x+e.w/2;
   if(e.move)drawRiverAttack(c,e,t,compact);
   drawCharacter(c,center,e.y+e.h,e.dir,e.kind,e,t,e.wind>0,e.flash>0,e.stun>0);
   if(e.hp<e.max&&e.kind!==this.level.boss){
     c.fillStyle='#142824';c.fillRect(center-20,e.y-25,40,5);
     c.fillStyle='#d6775a';c.fillRect(center-19,e.y-24,38*e.hp/e.max,3);
   }
   if(e.wind>0&&!e.move){
     const y=e.y-(e.kind===this.level.boss?50:43)-(compact?10:0),r=compact?24:12;
     c.save();c.fillStyle='#261f1c';c.beginPath();c.arc(center,y,r,0,Math.PI*2);c.fill();
     c.strokeStyle=e.wind<.23?'#ffdda4':'#df8d51';c.lineWidth=compact?6:3;
     c.beginPath();c.arc(center,y,r,-Math.PI/2,Math.PI*2*(1-e.wind/.8)-Math.PI/2);c.stroke();
     c.fillStyle='#ffda91';c.font=compact?'bold 36px serif':'bold 18px serif';c.textAlign='center';c.fillText('!',center,y+(compact?12:6));c.restore();
   }
 }
 const p=this.player;
 if(this.levelUpTimer>0){
  const progress=1-this.levelUpTimer/2.6;
  c.save();c.translate(p.x+13,p.y+30);c.globalAlpha=Math.min(1,this.levelUpTimer);c.strokeStyle='#f6dda0';c.lineWidth=2;c.shadowColor='#f4d28a';c.shadowBlur=18;
  for(let i=0;i<2;i++){c.beginPath();c.ellipse(0,0,26+progress*48+i*8,12+progress*35+i*8,progress*Math.PI,0,Math.PI*2);c.stroke();}
  for(let i=0;i<12;i++){const angle=i*Math.PI/6+progress*2;c.fillStyle='#ffe8ad';c.fillRect(Math.cos(angle)*(25+progress*60),Math.sin(angle)*(25+progress*60),3,7);}
  c.restore();
 }
 for(const text of this.rewardTexts){
   c.globalAlpha=Math.min(1,text.life);
   c.font=compact?'bold 32px sans-serif':'bold 14px sans-serif';c.textAlign='center';c.lineWidth=compact?6:3;
   c.strokeStyle='#182429';c.strokeText(text.text,text.x,text.y);
   c.fillStyle=text.text.endsWith('HP')?vows.reed.color:'#f2d79a';
   c.fillText(text.text,text.x,text.y);
 }
 c.globalAlpha=1;
 const appearance=this.appearance;
 if(p.dash>0){
   for(let i=3;i>0;i--){
     c.globalAlpha=.1+(3-i)*.07;
     drawCharacter(c,p.x+13-p.dir*i*24,p.y+p.h,p.dir,'player',p,t,false,false,false,appearance);
   }
   c.globalAlpha=1;
   if(this.vow==='heron'){
     c.save();c.translate(p.x+13,p.y+30);c.scale(p.dir,1);
     c.shadowColor=vows.heron.color;c.shadowBlur=12;
     this.polygon([[-95,3],[24,-7],[60,-2],[25,2]],vows.heron.color);
     this.polygon([[-81,9],[12,1],[47,8],[16,6]],'#fff3cf');c.restore();
   }
 }
 if(p.inv>0&&Math.floor(t*14)%2)c.globalAlpha=.55;
 drawCharacter(c,p.x+13,p.y+p.h,p.dir,'player',p,t,false,false,false,appearance);
 c.globalAlpha=1;
 if(p.cast>0){
   c.fillStyle='#c4edd4';c.shadowColor='#9cdbb9';c.shadowBlur=14;
   c.beginPath();c.arc(p.x+13+p.dir*30,p.y+22,4+p.cast*15,0,Math.PI*2);c.fill();c.shadowBlur=0;
 }
 if(p.parry>0){
   c.save();c.translate(p.x+13,p.y+26);c.scale(p.dir,1);
   c.strokeStyle=this.vow==='reed'?vows.reed.color:'#eadbb0';
   c.lineWidth=3;c.shadowColor=c.strokeStyle;c.shadowBlur=10;
   c.beginPath();c.arc(0,0,35,-1.3,1.3);c.stroke();c.restore();
 }
 if(p.attack>0){
   const progress=1-p.attack/(p.heavy?.4:.23);
   c.save();c.translate(p.x+13,p.y+23);if(p.dir<0)c.scale(-1,1);
   c.strokeStyle=p.heavy?'#e7d2a6':'#c9e3ce';c.shadowColor='#e6eccb';c.shadowBlur=12;c.lineWidth=p.heavy?10:5;
   c.beginPath();c.arc(0,0,p.heavy?90:65,-1.6+progress*.3,.9+progress*.6);c.stroke();c.restore();
 }
 for(const s of this.shots){
   if(s.turnIn!==undefined){drawCrescent(c,s.x+s.w/2,s.y+s.h/2,t,s.friendly);continue;}
   c.fillStyle=s.friendly?'#bdebd1':'#e2b07b';c.shadowColor=c.fillStyle;c.shadowBlur=s.friendly?20:5;
   if(s.friendly){
     c.beginPath();c.ellipse(s.x+s.w/2,s.y+s.h/2,10,25,s.vx<0?-.4:.4,0,Math.PI*2);c.fill();
   }else if(s.h>10){
     c.fillStyle='#efae70';c.beginPath();c.ellipse(s.x+s.w/2,s.y+s.h/2,s.w/2,s.h/2,0,0,Math.PI*2);c.fill();
     c.fillStyle='#ffe6b0';c.beginPath();c.arc(s.x+s.w/2,s.y+s.h/2,Math.min(s.w,s.h)/4,0,Math.PI*2);c.fill();
   }else c.fillRect(s.x,s.y,s.w,s.h);
   c.shadowBlur=0;
 }
 for(const a of this.particles){c.globalAlpha=clamp(a.life/a.max,0,1);c.fillStyle=a.color;c.fillRect(a.x,a.y,a.size,a.size);}c.globalAlpha=1;c.restore();
 if(this.chapter===3)drawRiverForeground(c,cam,t);
 else if(this.chapter===2)drawTempleForeground(c,cam);
 else drawPassForeground(c,cam,t);

 if(this.state==='playing'||this.state==='paused')this.hud(compact);
 }
 lantern(x:number,y:number,lit:boolean){const c=this.ctx;c.strokeStyle='#534e35';c.lineWidth=4;c.beginPath();c.moveTo(x+20,480);c.lineTo(x+20,y-25);c.lineTo(x,y-25);c.stroke();const glow=c.createRadialGradient(x,y,2,x,y,lit?65:42);glow.addColorStop(0,'#e9af6155');glow.addColorStop(1,'#e9af6100');c.fillStyle=glow;c.fillRect(x-70,y-70,140,140);c.fillStyle=lit?'#cd8560':'#a15e44';c.beginPath();c.ellipse(x,y,11,17,0,0,Math.PI*2);c.fill();c.fillStyle='#e1c48b';c.fillRect(x-10,y-12,20,2);c.fillRect(x-10,y+10,20,2);c.fillRect(x-1,y+17,2,12);}
  private prompt(x:number,y:number,text:string,compact:boolean){
    const c=this.ctx;
    c.save();
    const scale=compact?2.28:1;
    c.font='bold 14px sans-serif';c.textAlign='center';
    const w=c.measureText(text).width+34;
    const margin=w*scale/2+8;
    c.translate(clamp(x-this.camera,margin,1280-margin)+this.camera,y);
    c.scale(scale,scale);
    x=0;y=0;
    c.fillStyle='#102125f5';c.fillRect(x-w/2,y-21,w,32);
    c.strokeStyle='#c4ac7888';c.lineWidth=1;c.strokeRect(x-w/2,y-21,w,32);
    c.fillStyle='#f5db9c';c.fillText(text,x,y);
    this.polygon([[x-5,y+15],[x+5,y+15],[x,y+20]],'#f5db9c');
    c.restore();
  }

  // At phone widths the 1280 px drawing surface can be scaled down to a
  // quarter of its size. Keep three large readouts and move hints below play.
  private compactHud(){
    const c=this.ctx,p=this.player,rpg=this.progression,stats=rpg.stats;
    c.save();
    if(p.y<100)c.globalAlpha=.22;
    c.fillStyle='#09161ced';c.fillRect(0,0,1280,84);
    const bar=(x:number,label:string,color:string,value:number,max:number)=>{
      c.font='bold 36px sans-serif';c.fillStyle=color;c.textAlign='left';
      c.fillText(label,x,42);
      c.fillStyle='#f3f0dc';c.textAlign='right';
      c.fillText(label.startsWith('LV')&&rpg.level===MAX_LEVEL?'MAX':Math.floor(value)+' / '+max,x+386,42);
      c.fillStyle='#324546';c.fillRect(x,54,386,17);
      c.fillStyle=color;c.fillRect(x,54,386*clamp(value/max,0,1),17);
    };
    bar(22,'HP','#f5a078',p.hp,stats.maxHealth);
    bar(447,'CHI','#8dd8bf',p.chi,stats.maxChi);
    bar(872,'LV '+rpg.level,'#edcb86',rpg.level===MAX_LEVEL?rpg.nextXP:rpg.xp,rpg.nextXP);
    c.restore();
    const boss=this.boss;
    c.font='bold 36px sans-serif';c.textAlign='center';c.fillStyle='#09161ce6';
    if(p.x>=this.level.locations.at(-1)!.start&&!boss.dead){
      c.fillRect(156,507,968,87);
      const phase=boss.hp>boss.max/2?'':this.chapter===3?' · HIGH TIDE':this.chapter===2?' · EMBER FURY':'';
      c.fillStyle='#f3dfad';c.fillText(this.level.bossName+phase,640,550);
      c.fillStyle='#633e37';c.fillRect(185,565,910,16);
      c.fillStyle='#ef946e';c.fillRect(185,565,910*boss.hp/boss.max,16);
    }else if(this.levelUpTimer>0||p.x<430){
      const tip=this.chapter===1?'Tap Jump twice to climb':this.chapter===2?'Jump the glowing furnaces':'Jump when the ropes flash';
      const text=this.levelUpTimer>0?'Level '+rpg.level+' · Health and chi restored':tip;
      const w=c.measureText(text).width+66;
      c.fillRect(640-w/2,517,w,64);c.fillStyle='#f3dfad';c.fillText(text,640,561);
    }
  }

  hud(compact=false){
    const c=this.ctx,p=this.player,rpg=this.progression,stats=rpg.stats;
    c.save();
    if(compact){this.compactHud();c.restore();return;}
    c.save();
    if(p.x-this.camera<326&&p.y<174)c.globalAlpha=.27;
    c.fillStyle='#0d1b20d9';c.fillRect(24,21,284,125);
    c.strokeStyle='#dac89255';c.lineWidth=1;c.strokeRect(24,21,284,125);
    c.fillStyle=this.vow?vows[this.vow].color:'#e3e6ce';
    c.font='bold 13px sans-serif';c.textAlign='left';
    c.fillText(this.vow?vows[this.vow].name.toUpperCase():'THE WANDERER',40,44);
    c.textAlign='right';c.fillStyle='#ead39b';c.fillText('LV '+rpg.level,292,44);
    const meter=(name:string,y:number,color:string,value:number,max:number)=>{
      c.fillStyle='#c1cbc0';c.font='bold 11px sans-serif';c.textAlign='left';c.fillText(name,40,y+4);
      c.fillStyle='#344645';c.fillRect(95,y-4,132,8);
      c.fillStyle=color;c.fillRect(95,y-4,132*clamp(value/max,0,1),8);
      c.fillStyle='#e1e2cd';c.textAlign='right';c.fillText(name==='XP'&&rpg.level===MAX_LEVEL?'MAX':Math.floor(value)+' / '+max,292,y+4);
    };
    meter('HEALTH',64,'#df9577',p.hp,stats.maxHealth);
    meter('CHI',84,'#88cabb',p.chi,stats.maxChi);
    meter('XP',104,'#dcba6c',rpg.level===MAX_LEVEL?rpg.nextXP:rpg.xp,rpg.nextXP);
    c.textAlign='left';c.font='bold 11px sans-serif';
    c.fillStyle=p.parryCD>0?'#728682':'#b5d4bd';c.fillText('L · PARRY',40,132);
    c.fillStyle=p.dashCD>0||p.chi<stats.dashCost?'#728682':'#b5d4bd';c.fillText('SHIFT · DASH',124,132);
    c.fillStyle=p.chi<35?'#728682':'#b5d4bd';c.fillText('E · CHI',244,132);

    c.restore();
    c.textAlign='right';c.font='bold 14px sans-serif';
    c.fillStyle='#f2e5c5';c.shadowBlur=4;c.shadowColor='#06111b';
    c.fillText('CHAPTER '+this.level.roman+'  /  '+this.level.title.toUpperCase(),1248,40);
    c.font='bold 12px sans-serif';c.fillStyle='#c6d8ce';
    c.fillText(this.elapsedLabel()+'  ·  '+(this.secret?'JADE SEAL COLLECTED':'JADE SEAL —')+'  ·  '+this.deaths+' FALLS',1248,61);
    c.shadowBlur=0;
    if(this.levelUpTimer>0){
      c.save();c.globalAlpha=Math.min(1,this.levelUpTimer);
      c.fillStyle='#182921dd';c.fillRect(451,54,378,64);
      c.strokeStyle='#c7aa70';c.strokeRect(451,54,378,64);
      c.textAlign='center';c.fillStyle='#f1d99e';c.font='22px Georgia';
      c.fillText('LEVEL '+rpg.level+' · '+rpg.rank.toUpperCase(),640,82);
      c.fillStyle='#c6d2b6';c.font='12px sans-serif';
      c.fillText('+'+12*this.levelUpCount+' health · +'+8*this.levelUpCount+' chi · Stronger blade & chi · Fully restored',640,103);
      c.restore();
    }
    const boss=this.boss;
    if(p.x>=this.level.locations.at(-1)!.start&&!boss.dead){
      c.fillStyle='#102125ed';c.fillRect(375,524,530,51);
      c.fillStyle='#ebd7a8';c.textAlign='center';c.font='bold 14px serif';
      const phase=boss.hp>boss.max/2?'':this.chapter===3?' · HIGH TIDE':this.chapter===2?' · EMBER FURY':'';
      c.fillText(this.level.bossName+phase,640,546);
      c.fillStyle='#563e36';c.fillRect(395,555,490,8);
      c.fillStyle='#de8667';c.fillRect(395,555,490*boss.hp/boss.max,8);
      c.fillStyle='#e5c08a';c.fillRect(639,555,2,8);
    }else if(this.state==='playing'&&p.x<430){
      c.font='bold 14px sans-serif';c.textAlign='center';c.fillStyle='#e1d9b9';
      c.shadowBlur=4;c.shadowColor='#06111b';c.fillText(this.level.tip,640,556);
    }
    c.restore();
  }
}
