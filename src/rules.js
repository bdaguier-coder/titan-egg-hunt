export const ROUND_SECONDS=180;
export const EGG_COUNT=36;
export const EGG_TYPES=[{name:'Classique',points:10,color:'#83b7ac'},{name:'Rare',points:25,color:'#b7a3d6'},{name:'Doré',points:50,color:'#e4bb58'},{name:'Légendaire',points:100,color:'#e0e6fa'}];
export const MEDALS=[{min:800,name:'Légendaire'},{min:450,name:'Or'},{min:200,name:'Argent'},{min:0,name:'Bronze'}];
export function medalFor(score){return MEDALS.find(m=>score>=m.min).name;}
export function formatTime(s){s=Math.max(0,Math.ceil(s));return `${Math.floor(s/60).toString().padStart(2,'0')}:${(s%60).toString().padStart(2,'0')}`;}
export function shuffle(a,rng=Math.random){const b=a.slice();for(let i=b.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[b[i],b[j]]=[b[j],b[i]];}return b;}
export function chooseEggs(sites,rng=Math.random){const starter=sites.find(x=>x.x===0&&x.z===43&&!x.roof);const ground=(starter?[starter,...shuffle(sites.filter(x=>!x.roof&&x!==starter),rng).slice(0,22)]:shuffle(sites.filter(x=>!x.roof),rng).slice(0,23)),roof=shuffle(sites.filter(x=>x.roof),rng).slice(0,13);let picked=ground.concat(roof);if(picked.length<EGG_COUNT)picked=shuffle(sites,rng).slice(0,EGG_COUNT);const tiers=shuffle([...Array(22).fill(0),...Array(8).fill(1),...Array(4).fill(2),3,3],rng);return shuffle(picked,rng).map((p,i)=>({...p,tier:tiers[i],id:i,collected:false}));}
export function loadSafe(key,fallback){try{const x=JSON.parse(localStorage.getItem(key));return x??fallback;}catch{return fallback;}}
export function saveSafe(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}}
export function addScore(scores,entry){return [...scores,entry].filter(e=>Number.isFinite(e.score)&&Number.isFinite(e.seconds)&&typeof e.name==='string').sort((a,b)=>b.score-a.score||b.eggs-a.eggs||b.seconds-a.seconds).slice(0,20);}
