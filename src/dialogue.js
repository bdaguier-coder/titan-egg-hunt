import {Vector3, MathUtils} from '../vendor/three.module.js';

export const occupations=['le repas','la cuisine','le commerce','les jeux','la conversation','l’atelier','les livraisons','la lecture','le repos','la relève','la ronde','le nourrissage'];

const answers=[
 'La soupe est sur le feu. On garde une place pour ceux qui rentrent tard.',
 'Je prépare les miches du marché. Les premières sont déjà au comptoir.',
 'Je tiens le comptoir aujourd’hui. Les paniers de farine partent avant midi.',
 'On jouait à se cacher. Tu as vu les petits passages entre les maisons ?',
 'On échange les nouvelles du quartier. Chacun a vu quelque chose de différent.',
 'Je répare les tabourets de l’atelier. Celui-ci n’aura bientôt plus un pied bancal.',
 'Je livre les caisses aux halles. Je passe par les rues les plus larges.',
 'Je lis un vieux livre sur les remparts. La poterne nord y est dessinée.',
 'Je fais une pause avant la prochaine ronde.',
 'La relève arrive par le nord. Elle remonte tout le long de la grande rue.',
 'Je fais le tour du quartier. Les petites portes donnent souvent sur une cour.',
 'Je nourris les poules. Quand elles se dispersent, je les retrouve près du marché.',
];

export function citizenLines(entity,command,threat){
 if(command==='quest')return ['Tu as besoin d’aide ?','Une poule du marché a faim. Donne-lui du grain et je préviendrai la fermière.','Je vais regarder près du marché.'];
 if(threat)return ['Qu’est-ce qui se passe ?','Un Titan est dans le quartier ! Mets-toi à l’abri dans une maison.'];
 if(entity.kind==='éclaireur')return ['Tu sais où trouver un abri ?', 'Suis les rues larges et repère les portes ouvertes. Le radar te donne la direction de la brèche.'];
 return ['Qu’est-ce que tu fais ici ?',answers[entity.job],entity.group==='enfant'?'On se retrouve plus tard ?':'Merci, je te laisse continuer.'];
}

export class Dialogue{
 constructor(game){
  this.g=game;this.bubble=document.getElementById('dialogue-bubble');
  this.controls=document.getElementById('dialogue-controls');
  this.next=document.getElementById('dialogue-next');
  this.next.onclick=()=>this.advance();
  document.getElementById('dialogue-close').onclick=()=>this.close();
  this.point=new Vector3();
 }
 open(person,lines,onComplete){
  if(!person||!Array.isArray(lines)||!lines.length||!lines.every(line=>typeof line==='string'))return;
  this.close();
  this.person=person;this.onComplete=onComplete;this.lines=lines.slice(0,4).map(line=>line.slice(0,220));this.turn=0;
  this.person.chatUntil=this.g.time+20;
  this.controls.hidden=false;this.show();
 }
 show(){
  this.bubble.firstElementChild.textContent=this.turn%2?(this.person.name??'Éclaireur'):'Toi';
  this.bubble.lastElementChild.textContent=this.lines[this.turn];
  this.next.textContent=this.turn===this.lines.length-1?'Terminer':'Continuer';
 }
 advance(){
  if(!this.person)return;
  if(++this.turn===this.lines.length){const finish=this.onComplete;this.close();finish?.();return;}
  this.show();
 }
 close(){
  if(this.person)this.person.chatUntil=0;
  this.person=null;this.onComplete=null;this.bubble.hidden=true;this.controls.hidden=true;
 }
 update(){
  const g=this.g,n=this.person;
  if(!n)return;
  if(!['playing','paused'].includes(g.state)||n.dead||n.held||n.p.distanceTo(g.player.root.position)>7){this.close();return;}
  const speaker=this.turn%2?n:null;
  if(!speaker||g.settings.pov&&speaker.p.distanceTo(g.camera.position)<.65){
   this.bubble.hidden=false;
   this.bubble.style.left='50%';this.bubble.style.top='72%';
   return;
  }
  this.point.copy(speaker.p);this.point.y+=1.9*(speaker.stature??1);
  this.point.project(g.camera);
  this.bubble.hidden=false;
  if(this.point.z>1||this.point.z< -1||Math.abs(this.point.x)>1.12||Math.abs(this.point.y)>1.12){
   this.bubble.style.left='50%';this.bubble.style.top='72%';
   return;
  }
  this.bubble.style.left=MathUtils.clamp((1+this.point.x)*50,17,83)+'%';
  this.bubble.style.top=MathUtils.clamp((1-this.point.y)*50,26,84)+'%';
 }
}
