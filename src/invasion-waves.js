export const INVASION_WAVES = Object.freeze([
 Object.freeze({at:120,cap:3}),
 Object.freeze({at:180,cap:8}),
 Object.freeze({at:300,cap:16}),
 Object.freeze({at:480,cap:25}),
]);

export function waveCapacity(elapsed,waves=INVASION_WAVES){
 return waves.findLast(wave=>elapsed>=wave.at)?.cap??0;
}

export function remainingSlots(titans,elapsed,waves){
 const active=titans.filter(t=>!t.defeated&&t.role!=='reserve').length;
 return Math.max(0,waveCapacity(elapsed,waves)-active);
}

export function invasionSchedule(input){
 if(!Array.isArray(input)||!input.length)return INVASION_WAVES;
 let previousTime=-1,previousCap=0;
 for(const wave of input){
  if(!wave||!Number.isInteger(wave.at)||!Number.isInteger(wave.cap)||
   wave.at<=previousTime||wave.cap<previousCap||wave.cap>100||wave.cap<1)return INVASION_WAVES;
  previousTime=wave.at;previousCap=wave.cap;
 }
 return input.map(({at,cap})=>({at,cap}));
}
