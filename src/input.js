export class Controls {
 constructor(onLook,onAction){this.keys=new Set();this.stick={x:0,y:0};this.run=false;this.enabled=false;this.lookId=null;this.stickId=null;this.onLook=onLook;this.onAction=onAction;
  const zone=document.querySelector('#joystick'),knob=document.querySelector('#stick-knob'),look=document.querySelector('#look-zone');
  const move=e=>{const r=zone.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,dx=e.clientX-cx,dy=e.clientY-cy,len=Math.hypot(dx,dy),max=r.width*.32,k=Math.min(1,max/(len||1));this.stick.x=dx*k/max;this.stick.y=-dy*k/max;knob.style.transform=`translate(${dx*k}px,${dy*k}px)`;};
  zone.addEventListener('pointerdown',e=>{if(!this.enabled||this.stickId!==null)return;e.preventDefault();zone.setPointerCapture(e.pointerId);this.stickId=e.pointerId;move(e);});zone.addEventListener('pointermove',e=>{if(e.pointerId===this.stickId)move(e)});const up=e=>{if(e.pointerId===this.stickId){this.stickId=null;this.stick.x=this.stick.y=0;knob.style.transform='';}};zone.addEventListener('pointerup',up);zone.addEventListener('pointercancel',up);zone.addEventListener('lostpointercapture',up);
  let lastX=0,lastY=0,startX=0,startY=0,dragging=false,pressedAt=0;
  look.addEventListener('pointerdown',e=>{
   if(!this.enabled||this.lookId!==null||(e.button!=null && e.button!==0))return;
   e.preventDefault();this.lookId=e.pointerId;startX=lastX=e.clientX;startY=lastY=e.clientY;
   dragging=false;pressedAt=performance.now();look.setPointerCapture(e.pointerId);
  });
  look.addEventListener('pointermove',e=>{
   if(e.pointerId!==this.lookId||!this.enabled)return;
   if(!dragging && Math.hypot(e.clientX-startX,e.clientY-startY)<7)return;
   dragging=true;this.onLook((e.clientX-lastX)*.006,(e.clientY-lastY)*.005);lastX=e.clientX;lastY=e.clientY;
  });
  look.addEventListener('pointerup',e=>{
   if(e.pointerId!==this.lookId)return;
   this.lookId=null;
   if(this.enabled&&!dragging && Math.hypot(e.clientX-startX,e.clientY-startY)<7 && performance.now()-pressedAt<450){
    this.onAction('grapple',{x:e.clientX,y:e.clientY});
   }
  });
  const cancel=e=>{if(e.pointerId===this.lookId)this.lookId=null;};
  look.addEventListener('pointercancel',cancel);look.addEventListener('lostpointercapture',cancel);
  for(const action of ['jump','grapple','sword'])document.querySelector('#'+action).addEventListener('pointerdown',e=>{if(!this.enabled)return;e.preventDefault();e.stopPropagation();this.onAction(action);});
  document.querySelector('#draw')?.addEventListener('pointerdown',e=>{if(this.enabled){e.preventDefault();this.onAction('draw');}});
  const sprint=document.querySelector('#sprint');sprint.addEventListener('pointerdown',e=>{if(!this.enabled)return;e.preventDefault();this.run=!this.run;sprint.classList.toggle('active',this.run);});
  window.addEventListener('keydown',e=>{if(e.target.matches('input,select'))return;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(!e.repeat){if(e.code==='Escape'||e.code==='KeyP')this.onAction('pause');if(this.enabled&&e.code==='Space')this.onAction('jump');if(this.enabled&&e.code==='KeyE')this.onAction('grapple');if(this.enabled&&e.code==='KeyC')this.onAction('city');if(this.enabled&&e.code==='KeyJ')this.onAction('drop');if(this.enabled&&e.code==='KeyH')this.onAction('mount');if(this.enabled&&e.code==='KeyR')this.onAction('draw');if(this.enabled&&e.code==='KeyF')this.onAction('sword');}this.keys.add(e.code);});window.addEventListener('keyup',e=>this.keys.delete(e.code));window.addEventListener('blur',()=>this.reset());
 }
 vector(){let x=this.stick.x,y=this.stick.y;for(const k of ['KeyD','ArrowRight'])if(this.keys.has(k))x++;for(const k of ['KeyA','KeyQ','ArrowLeft'])if(this.keys.has(k))x--;for(const k of ['KeyW','KeyZ','ArrowUp'])if(this.keys.has(k))y++;for(const k of ['KeyS','ArrowDown'])if(this.keys.has(k))y--;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l;}return {x,y,running:this.run||this.keys.has('ShiftLeft')||this.keys.has('ShiftRight')};}
 reset(){this.keys.clear();this.stick.x=this.stick.y=0;this.lookId=this.stickId=null;this.run=false;document.querySelector('#sprint')?.classList.remove('active');document.querySelector('#stick-knob').style.transform='';}
}
