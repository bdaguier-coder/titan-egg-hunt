export function titanDetail(distance,quality,previous){
 const near=quality==='high'?45:quality==='low'?20:32;
 const far=quality==='high'?105:quality==='low'?62:82;
 if(distance<near+(previous===0?3:0))return 0;
 if(distance<far+(previous===1?6:0))return 1;
 const distant=quality==='high'?175:quality==='low'?116:143;
 return distance<distant+(previous===2?9:0)?2:3;
}
