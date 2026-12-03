import {titanLineup} from './titan-factory.js';

export const TITAN_TOTAL = 100;
export const TITAN_PROTOCOL = 4;

function random(seed, id) {
 let state = (seed ^ Math.imul(id + 1, 0x9e3779b9)) >>> 0;
 return () => {
  state ^= state << 13;
  state ^= state >>> 17;
  state ^= state << 5;
  return (state >>> 0) / 4294967296;
 };
}

export function invasionProfiles(catalog, seed, count = TITAN_TOTAL) {
 return titanLineup(catalog, count, seed).map((base, id) => {
  const rand = random(seed, id);
  const height = id === 0 && seed === 0 ? base.height : id === 98 ? 3 : id === 99 ? 15 :
   Math.max(3, Math.min(15, base.height * (.80 + rand() * .36)));
  return {
   ...base, height, personId: id,
   breadth: .86 + rand() * .28,
   limbRatio: .90 + rand() * .20,
   neckRatio: .84 + rand() * .33,
   tint: .92 + rand() * .15,
   gait: id % 12,
   expression: ['neutral','curiosity','detected','aggressive','surprise'][id%5],
   phase: rand() * Math.PI * 2,
   tempo: .88 + rand() * .24,
   amplitude: .82 + rand() * .32,
   bias: rand() - .5,
   disposition: {
    pace: .87 + rand() * .29,
    aggression: .81 + rand() * .37,
    persistence: 2.8 + rand() * 6.7,
    range: 27 + rand() * 18,
    hearing: 13 + rand() * 18,
    curiosity: 1 + rand() * 1.7,
    motion: rand() * 7,
    playerInterest: rand() * 10 - 4,
   },
  };
 });
}

export function eliminateTitan(titan) {
 if (!titan || titan.defeated) return false;
 titan.health = 0;
 titan.defeated = true;
 titan.fallTime = 0;
 titan.chasing = false;
 titan.route = null;
 return true;
}

export function titansRemaining(titans) {
 return titans.reduce((count, titan) => count + Number(!titan.defeated), 0);
}
