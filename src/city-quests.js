export const ITEMS = {
 bread:{name:'Miche de pain',use:'Manger'},
 water:{name:'Gourde',use:'Boire'},
 remedy:{name:'Baume',use:'Se soigner'},
 coat:{name:'Plastron de cuir',use:'Équiper'},
 gas:{name:'Cartouche de gaz',use:'Recharger'},
 sling:{name:'Fronde',use:'Lancer une pierre'},
 letter:{name:'Lettre scellée'},
 grain:{name:'Sac de grain'},
 book:{name:'Registre des remparts',use:'Lire'},
 spring:{name:'Ressort de forge'},
 signet:{name:'Cachet de cuivre'},
 provisions:{name:'Panier de provisions'},
};

export const CONTRACTS = [
 {id:'letter',title:'La lettre du moulin',steps:['talk:baker','talk:guard'],item:'letter',coins:4,
  offer:'Porte cette lettre à la garde. Le meunier a noté quelque chose près de la porte nord.',
  tasks:['Parler à Agnès, la boulangère','Livrer la lettre à la capitaine Maud'],
  done:'Le moulin a entendu gronder la muraille. Je double la garde.'},
 {id:'grain',title:'Le grain du soir',steps:['talk:farmer','take:grain','talk:baker'],item:'grain',coins:4,
  offer:'Un sac est resté sous la halle. Apporte-le à Agnès pour sa prochaine fournée.',
  tasks:['Parler à Robin, le fermier','Ramasser le grain sous la halle','Apporter le grain à Agnès'],
  done:'La fournée est sauvée. Prends quelques pièces.'},
 {id:'book',title:'Le plan des souterrains',steps:['talk:guard','take:book','talk:guard'],item:'book',coins:5,
  offer:'Le registre a disparu de la réserve. Cherche dans le coffre de la ruelle. Le plan du refuge y est dessiné.',
  tasks:['Parler à la capitaine Maud','Trouver le registre dans le coffre','Rendre le registre à Maud'],
  done:'Voici le passage vers le refuge. Je vais y poster quelqu’un.'},
 {id:'repair',title:'Un ressort pour la forge',steps:['talk:smith','take:spring','talk:smith'],item:'spring',coins:4,reward:'gas',
  offer:'Un ressort est tombé près de l’écurie. Avec lui, je peux rouvrir ma réserve de gaz.',
  tasks:['Parler à Étienne, le forgeron','Retrouver le ressort près de l’écurie','Rapporter le ressort à Étienne'],
  done:'Le mécanisme tient. Voilà une cartouche de la réserve.'},
 {id:'hen',title:'La fugue de Rousse',steps:['talk:farmer','feed:poule','talk:farmer'],coins:3,reward:'bread',
  offer:'Rousse s’éloigne de l’étal dès que j’ai le dos tourné. Du grain dans le creux de la main la ramènera.',
  tasks:['Parler à Robin, le fermier','Nourrir la poule Rousse au marché','Prévenir Robin'],
  done:'Je l’entends déjà picorer. Garde cette miche.'},
 {id:'signal',title:'La cloche du refuge',after:120,steps:['talk:guard','use:bell','talk:guard'],coins:6,reward:'coat',
  offer:'La brèche vient de céder. Fais sonner la cloche du marché pour indiquer le refuge aux habitants.',
  tasks:['Demander les ordres à Maud','Faire sonner la cloche','Revenir auprès de Maud'],
  done:'Les rues savent où se replier. Ce plastron est pour toi.'},
 {id:'aid',title:'Du baume pour le blessé',after:120,steps:['talk:medic','take:remedy','talk:smith'],item:'remedy',coins:6,
  offer:'Étienne s’est blessé en dégrafant le volet de la forge. Prends le baume dans l’armoire et apporte-le-lui.',
  tasks:['Parler à Ysabeau, la soigneuse','Chercher le baume dans l’armoire','Apporter le baume à Étienne'],
  done:'Le bandage tient. Je garde la forge ouverte aussi longtemps que possible.'},
 {id:'signet',title:'Le cachet égaré',steps:['talk:medic','take:signet','talk:medic'],item:'signet',coins:3,
  offer:'J’ai laissé mon cachet dans le tiroir près de l’étal. Il me faut une empreinte pour les ordonnances.',
  tasks:['Parler à Ysabeau','Fouiller le tiroir de l’étal','Rapporter le cachet à Ysabeau'],
  done:'C’est bien le mien. Je peux préparer les ordonnances.'},
 {id:'provisions',title:'La réserve de la garde',steps:['talk:baker','take:provisions','talk:guard'],item:'provisions',coins:3,
  offer:'La garde n’a pas mangé. Un panier de croûtes et de pommes attend près du banc.',
  tasks:['Parler à Agnès','Prendre le panier de provisions','Porter les provisions à Maud'],
  done:'Je ferai distribuer ces provisions à la relève.'},
 {id:'missing',title:'Les nouvelles de Robin',steps:['talk:medic','talk:farmer','talk:medic'],coins:3,
  offer:'Robin devait venir changer son pansement. Retrouve-le près des étals et donne-moi de ses nouvelles.',
  tasks:['Parler à Ysabeau','Retrouver Robin sur la place','Revenir auprès de Ysabeau'],
  done:'Il va bien, alors. Je garderai le matériel prêt pour ce soir.'},
 {id:'warning',title:'Alerter la relève',after:120,steps:['talk:smith','talk:guard'],coins:5,reward:'water',
  offer:'De la poussière descend du rempart. Va prévenir Maud que les ateliers ferment.',
  tasks:['Parler à Étienne pendant l’invasion','Avertir Maud à l’entrée du marché'],
  done:'J’envoie la relève vers les ateliers. Bois avant de reprendre la route.'},
 {id:'escort',title:'Le dernier du marché',after:120,steps:['talk:farmer','escort:refuge'],coins:8,reward:'remedy',
  offer:'J’attendais ma sœur. Il faut partir. Montre-moi la route jusqu’au refuge.',
  tasks:['Proposer à Robin de rejoindre le refuge','Accompagner Robin jusque dans le refuge'],
  done:'On est à couvert. Merci d’avoir attendu que je te rejoigne.'},
];

export class QuestLog{
 constructor(contracts=CONTRACTS){this.contracts=contracts;this.progress=new Map();}
 get(q){return this.progress.get(q.id)??0;}
 available(event,time){
  return this.contracts.filter(q=>time>=(q.after??0)&&q.steps[this.get(q)]===event);
 }
 advance(q,event){
  const step=this.get(q);
  if(q.steps[step]!==event)return null;
  const next=step+1;
  this.progress.set(q.id,next);
  return {next,complete:next===q.steps.length};
 }
}
