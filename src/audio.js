// Original adaptive score and effects, synthesized locally. No external audio service.
export class Soundscape {
 constructor(){this.ctx=null;this.enabled=true;this.music=true;this.mode='menu';this.tension=0;this.beat=0;this.next=0;}
 async start(){if(!this.ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;this.ctx=new C();this.master=this.ctx.createGain();this.master.gain.value=.42;this.master.connect(this.ctx.destination);this.score=this.ctx.createGain();this.score.connect(this.master);this.fx=this.ctx.createGain();this.fx.connect(this.master);this.noise=this.ctx.createBuffer(1,this.ctx.sampleRate*2,this.ctx.sampleRate);const d=this.noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1);const n=this.ctx.createBufferSource();n.buffer=this.noise;n.loop=true;const filter=this.ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=320;const g=this.ctx.createGain();g.gain.value=.035;n.connect(filter);filter.connect(g);g.connect(this.master);n.start();}await this.ctx.resume();this.next=this.ctx.currentTime+.08;}
 configure(enabled,music){this.enabled=enabled;this.music=music;if(this.master)this.master.gain.setTargetAtTime(enabled?.42:0,this.ctx.currentTime,.08);}
 tone(freq,time,duration,vol,type='sine',target=this.fx){if(!this.ctx||!this.enabled)return;const c=this.ctx,o=c.createOscillator(),g=c.createGain(),f=c.createBiquadFilter();o.type=type;o.frequency.value=freq;f.type='lowpass';f.frequency.value=type==='sawtooth'?850:3500;g.gain.setValueAtTime(0,time);g.gain.linearRampToValueAtTime(vol,time+.025);g.gain.exponentialRampToValueAtTime(.0001,time+duration);o.connect(f);f.connect(g);g.connect(target);o.start(time);o.stop(time+duration+.05);}
 noiseHit(vol=.2,duration=.15,cutoff=400){if(!this.ctx||!this.enabled)return;const c=this.ctx,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=this.noise;f.type='lowpass';f.frequency.value=cutoff;g.gain.setValueAtTime(vol,c.currentTime);g.gain.exponentialRampToValueAtTime(.0001,c.currentTime+duration);s.connect(f);f.connect(g);g.connect(this.fx);s.start();s.stop(c.currentTime+duration);}
 collect(tier){if(!this.ctx)return;const t=this.ctx.currentTime;[0,4,7,12].slice(0,tier+2).forEach((n,i)=>this.tone(523.25*2**(n/12),t+i*.065,.38,.13));}
 step(roof=false){this.noiseHit(roof?.10:.07,.075,roof?1700:700);}
 titan(distance){if(!this.ctx)return;this.noiseHit(Math.max(.025,.3-distance*.004),.48,100);this.tone(37,this.ctx.currentTime,.7,.1,'sine');}
 jump(){if(this.ctx)this.tone(200,this.ctx.currentTime,.15,.06,'triangle');}
 grapple(){this.noiseHit(.12,.38,2300);if(this.ctx)this.tone(680,this.ctx.currentTime,.28,.07,'triangle');}
 capture(){if(!this.ctx)return;this.mode='capture';const t=this.ctx.currentTime;[55,58.27,82.4,110].forEach(f=>this.tone(f,t,3.5,.13,'sawtooth',this.score));this.noiseHit(.35,.8,160);}
 bite(intense){if(!this.ctx)return;const t=this.ctx.currentTime;
  this.tone(54,t,.22,intense?.24:.11,'triangle');this.noiseHit(intense?.27:.095,.14,intense?1250:480);
  if(intense){this.tone(86,t+.04,.15,.10,'sawtooth');this.tone(42,t+.11,.33,.12);}
 }
 success(){if(!this.ctx)return;const t=this.ctx.currentTime;[261.6,329.6,392,523.25,659.25,783.99].forEach((f,i)=>this.tone(f,t+i*.13,1.5,.13,'triangle',this.score));}
 update(active,tension=0){if(!this.ctx)return;this.tension=tension;if(active&&this.enabled&&this.ctx.currentTime>(this.bellAt??18)){
  const t=this.ctx.currentTime;this.bellAt=t+31;this.tone(389,t,2,.035);this.tone(617,t+.055,1.2,.015);}
  if(!active||!this.music||!this.enabled||this.mode==='capture'){this.next=this.ctx.currentTime+.05;return;}const c=this.ctx;const interval=tension>.2?.24:.36;while(this.next<c.currentTime+.15){const b=this.beat++,t=this.next,root=[146.83,130.81,164.81,110][Math.floor(b/16)%4];if(b%4===0){[1,1.5,2].forEach((m,i)=>this.tone(root*m,t,interval*6,.035,'sawtooth',this.score));this.tone(root/2,t,interval*3,.07,'triangle',this.score);}const seq=[0,7,12,3,7,10,14,7];this.tone(root*2**(seq[b%8]/12),t,interval*2,.035,'triangle',this.score);if(tension>.15&&b%2===0)this.tone(45,t,.18,.1,'sine',this.score);this.next+=interval;}}
}
