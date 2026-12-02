const profiles = {
 low:    {label:'Économie',native:.72,area:1280*720,shadows:'off',textures:'low',distance:'near',effects:'off'},
 medium: {label:'Standard',native:1,area:1920*1080,shadows:'low',textures:'medium',distance:'normal',effects:'low'},
 high:   {label:'Haute définition',native:1,area:2560*1440,shadows:'high',textures:'high',distance:'far',effects:'high'},
 ultra:  {label:'Ultra',native:1,area:Infinity,shadows:'ultra',textures:'high',distance:'max',effects:'high'},
 auto:   {label:'Automatique',native:1,area:Infinity,shadows:'low',textures:'medium',distance:'normal',effects:'low'}
};
export const profileLabels = Object.fromEntries(Object.entries(profiles).map(([id,p])=>[id,p.label]));
export const graphicOptions = {
 resolution:{preset:'Selon le profil',native:'Native',f80:'80 %',f65:'65 %',adaptive:'Dynamique'},
 shadows:{preset:'Selon le profil',off:'Désactivées',low:'Standard',high:'Haute définition',ultra:'Ultra'},
 textures:{preset:'Selon le profil',low:'Économie',medium:'Standard',high:'Haute définition'},
 distance:{preset:'Selon le profil',near:'Courte',normal:'Standard',far:'Longue',max:'Maximale'},
 effects:{preset:'Selon le profil',off:'Désactivés',low:'Ciel et atmosphère',high:'Ciel, atmosphère et détails'}
};
export const viewDistances = {
 near:{close:24,mid:56,town:156,terrain:196,shops:44,far:670},
 normal:{close:36,mid:97,town:265,terrain:290,shops:66,far:1250},
 far:{close:47,mid:126,town:345,terrain:380,shops:78,far:1250},
 max:{close:62,mid:155,town:460,terrain:480,shops:92,far:1250}
};

export function normalizeGraphics(settings) {
 if(!Object.hasOwn(profiles,settings.quality))settings.quality='auto';
 for(const [key,options] of Object.entries(graphicOptions)){
  if(!Object.hasOwn(options,settings[key]))settings[key]='preset';
 }
}

export function graphicsConfig(settings,{mobile=false,software=false,safe=false}={}) {
 const id=Object.hasOwn(profiles,settings.quality)?settings.quality:'auto';
 const config={...profiles[id],id,target:mobile?30:60};
 if(id==='auto'&&mobile)Object.assign(config,{area:1280*800,shadows:'off',distance:'near',effects:'low'});
 if(id==='auto'&&software)Object.assign(config,{area:1280*720,shadows:'off',textures:'low',distance:'near',effects:'off'});
 for(const key of ['shadows','textures','distance','effects']){
  if(settings[key]&&settings[key]!=='preset')config[key]=settings[key];
 }
 if(software)config.shadows='off';
 if(safe)Object.assign(config,{native:.75,area:960*540,shadows:'off',textures:'low',distance:'near',effects:'off'});
 config.resolution=safe?'preset':settings.resolution??'preset';
 config.adaptive=config.resolution==='adaptive'||(config.resolution==='preset'&&id==='auto');
 return config;
}

export function resolutionBounds(config,width,height,dpr,hardware,software=false) {
 const base=Math.min(hardware.width/width,hardware.height/height);
 const native=Math.min(dpr,base);
 const preset=Math.min(native*config.native,Math.sqrt(config.area/(width*height)),software?.8:Infinity);
 const fixed={native,f80:native*.8,f65:native*.65};
 const max=fixed[config.resolution]??preset;
 return {max,min:Math.min(max,software?.45:.6)};
}

export class AdaptiveResolution {
 reset(max,min,adaptive,target,initial=max) {
  Object.assign(this,{max,min,adaptive,target,ratio:Math.max(min,Math.min(max,initial)),down:0,up:0,hold:1.75});
 }
 sample(seconds,fps) {
  if(!this.adaptive||seconds>.5)return false;
  this.hold=Math.max(0,this.hold-seconds);
  if(this.hold>0)return false;
  this.down=fps<this.target*.84?this.down+seconds:0;
  this.up=fps>this.target*.96?this.up+seconds:0;
  const change=this.down>=1.15?-.075:this.up>=4?.075:0;
  if(!change)return false;
  const next=Math.max(this.min,Math.min(this.max,this.ratio+change));
  this.down=this.up=0;
  if(next===this.ratio)return false;
  this.ratio=next;this.hold=change<0?1.5:3;
  return true;
 }
}
