const $ = id => document.getElementById(id);
const MAX_HAND=18;
const CARD_TYPES=[
 {id:"bronze-sword",name:"青銅の剣",kind:"weapon",atk:4,price:3,art:"⚔",element:"none"},
 {id:"battle-axe",name:"戦斧",kind:"weapon",atk:8,price:8,art:"🪓",element:"none"},
 {id:"flame-spear",name:"炎の槍",kind:"weapon",atk:12,price:12,art:"🔱",element:"fire"},
 {id:"wind-blade",name:"風切り",kind:"weapon",atk:14,price:16,art:"🗡",element:"wood"},
 {id:"heavy-sword",name:"大剣",kind:"weapon",atk:16,price:18,art:"⚔️",element:"none"},
 {id:"plus-attack",name:"攻撃強化",kind:"boost",atk:5,price:8,art:"✚",element:"none"},
 {id:"wood-shield",name:"木の盾",kind:"armor",def:4,price:4,art:"🛡",element:"none"},
 {id:"iron-shield",name:"鉄の盾",kind:"armor",def:7,price:8,art:"⛨",element:"none"},
 {id:"fire-ward",name:"火除け",kind:"armor",def:12,price:9,art:"🔥",element:"fire"},
 {id:"water-ward",name:"水鏡",kind:"armor",def:12,price:9,art:"💧",element:"water"},
 {id:"wood-ward",name:"木守り",kind:"armor",def:12,price:9,art:"🍃",element:"wood"},
 {id:"earth-ward",name:"土壁",kind:"armor",def:12,price:9,art:"⛰",element:"earth"},
 {id:"heal",name:"生命の泉",kind:"misc",heal:8,price:8,art:"✚"},
 {id:"mana",name:"魔力の雫",kind:"misc",mp:5,price:6,art:"✧"},
 {id:"coin",name:"金貨袋",kind:"misc",money:10,price:0,art:"￥"},
 {id:"flame-miracle",name:"火の玉",kind:"miracle",mpCost:3,atk:8,price:0,art:"🔥",element:"fire"},
 {id:"ice-miracle",name:"氷結",kind:"miracle",mpCost:4,atk:10,price:0,art:"❄",element:"water"},
 {id:"dark-miracle",name:"闇の呪い",kind:"miracle",mpCost:6,atk:8,price:0,art:"☾",element:"dark"},
 {id:"light-miracle",name:"光の矢",kind:"miracle",mpCost:5,atk:9,price:0,art:"☼",element:"light"}
];
let game=null, cpuTimer=null, selected=new Set(), phase="action", pendingAttack=null;
function copyCard(base){return {...base,uid:crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random()};}
function randomCard(){return copyCard(CARD_TYPES[Math.floor(Math.random()*CARD_TYPES.length)]);}
function guaranteedHand(){
 const hand=[copyCard(CARD_TYPES[1]),copyCard(CARD_TYPES[6])];
 while(hand.length<9) hand.push(randomCard());
 return hand;
}
function showScreen(which){["home","battle","result"].forEach(id=>$(id).classList.toggle("hidden",id!==which));}
function home(){clearTimeout(cpuTimer);showScreen("home");}
function startGame(){
 clearTimeout(cpuTimer);const name=$("prophetName").value.trim()||"預言者";
 game={player:{name,hp:40,mp:10,money:20,hand:guaranteedHand(),alive:true,usedMiracles:[]},enemy:{name:"ユニレ",hp:40,mp:10,money:20,hand:guaranteedHand(),alive:true,usedMiracles:[]},turn:"player",over:false,turnNo:1};
 $("playerNameDisplay").textContent=name;$("enemyName").textContent="ユニレ";selected.clear();phase="action";showScreen("battle");$("battleLog").textContent="9枚の神器を授かりました。あなたのターンです。";render();banner("G.F.1");
}
function banner(text){const el=$("battleBanner");el.textContent=text;el.classList.remove("show");void el.offsetWidth;el.classList.add("show");}
function me(){return game[game.turn];}function foe(){return game[game.turn==="player"?"enemy":"player"];}
function addDraw(p,n=1){for(let i=0;i<n;i++){if(p.hand.length<MAX_HAND)p.hand.push(randomCard());else p.hand.splice(Math.floor(Math.random()*p.hand.length),1,randomCard());}}
function render(){
 if(!game)return;
 const p=game.player,e=game.enemy;
 $("playerHpText").textContent=p.hp;$("playerMpText").textContent=p.mp;$("playerMoneyText").textContent=p.money;
 $("enemyHpText").textContent=e.hp;$("enemyMpText").textContent=e.mp;$("enemyMoneyText").textContent=e.money;
 $("turnLabel").textContent=game.over?"昇天":game.turn==="player"?"あなたのターン":"相手のターン";
 $("enemyStatus").textContent=phase==="defense"?"攻撃を受けています":"神器を構えている";
 $("hand").replaceChildren();
 p.hand.forEach(c=>{
  const b=document.createElement("button");b.className="gf-card "+(c.kind==="weapon"||c.kind==="boost"?"weapon":c.kind==="armor"?"armor":c.kind==="miracle"?"miracle":"misc")+(selected.has(c.uid)?" selected":"");
  b.dataset.art=c.art;b.disabled=game.turn!=="player"||game.over;
  const title=document.createElement("strong");title.textContent=c.name;
  const val=document.createElement("small");val.textContent=c.atk?((c.kind==="boost"?"+攻":"攻")+c.atk):c.def?"守"+c.def:c.mpCost?"MP"+c.mpCost:c.heal?"HP+"+c.heal:c.mp?"MP+"+c.mp:c.money?"￥+"+c.money:"神器";
  b.append(title,val);b.addEventListener("click",()=>selectCard(c.uid));$("hand").append(b);
 });
 $("handCount")?.remove();
 $("actionHint").textContent=phase==="defense"?"防具を選択して決定。使わない場合は許す。":game.turn==="player"?"武器・奇跡・雑貨を選択してください":"相手の行動中…";
 $("prayBtn").disabled=game.turn!=="player"||game.over||phase==="defense"||p.hand.some(c=>c.kind==="weapon"||c.kind==="boost");
 $("confirmActionBtn").textContent=phase==="defense"?"防御する":"決定";
 $("selectionText").textContent=[...selected].map(id=>p.hand.find(c=>c.uid===id)?.name).filter(Boolean).join("、")||"なし";
 $("selectionPanel").style.display=phase==="defense"?"flex":"flex";
}
function selectCard(uid){
 if(game.turn!=="player"||game.over)return;
 const c=game.player.hand.find(x=>x.uid===uid);if(!c)return;
 if(phase==="defense"&&c.kind!=="armor")return;
 if(phase==="action"&&c.kind==="armor")return;
 if(c.kind==="miracle"&&game.player.mp<c.mpCost){$("battleLog").textContent="MPが足りません。";return;}
 if(c.kind==="boost"&&!game.player.hand.some(x=>x.kind==="weapon")){$("battleLog").textContent="攻撃強化は武器と一緒に使用します。";return;}
 if(selected.has(uid))selected.delete(uid);else{
  if((c.kind==="weapon"||c.kind==="miracle"||c.kind==="misc")&&phase==="action"){
   selected.clear();selected.add(uid);
  }else selected.add(uid);
 }
 render();
}
function removeSelected(){selected.clear();render();}
function confirmAction(){
 if(phase==="defense"){resolveDefense([...selected]);return;}
 if(!selected.size){$("battleLog").textContent="使用する神器を選んでください。";return;}
 const cards=[...selected].map(id=>game.player.hand.find(c=>c.uid===id)).filter(Boolean);
 const main=cards.find(c=>["weapon","miracle","misc"].includes(c.kind));
 if(!main){$("battleLog").textContent="武器を1枚選び、必要なら攻撃強化を追加してください。";return;}
 if(main.kind==="weapon"){
  const boosts=cards.filter(c=>c.kind==="boost");const power=main.atk+boosts.reduce((s,c)=>s+c.atk,0);
  const element=boosts.length&&boosts.some(c=>c.element!==main.element)?"none":main.element;
  cards.forEach(c=>discard(game.player,c));selected.clear();$("battleLog").textContent=main.name+"で攻撃！";
  beginAttack({power,element,source:main.name,attacker:"player"});
 }else if(main.kind==="miracle"){
  game.player.mp-=main.mpCost;game.player.usedMiracles.push(main.name);selected.clear();
  $("battleLog").textContent=main.name+"の奇跡を起こした。MPを"+main.mpCost+"消費。";
  beginAttack({power:main.atk,element:main.element,source:main.name,attacker:"player",miracle:true});
 }else useMisc(main);
}
function discard(p,c){const i=p.hand.findIndex(x=>x.uid===c.uid);if(i>=0)p.hand.splice(i,1);}
function beginAttack(attack){
 pendingAttack=attack;phase="defense";game.turn="enemy";render();
 $("battleLog").textContent="攻撃「"+attack.source+"」 "+attack.power+"！相手が防御を選択中…";
 cpuTimer=setTimeout(()=>cpuDefense(),750);
}
function elementBlocked(attack,armor){
 if(attack.element==="none")return true;
 if(attack.element==="dark"||attack.element==="light")return false;
 return armor.element===attack.element;
}
function resolveDefense(armorCards){
 clearTimeout(cpuTimer);
 const target=game.player,attack=pendingAttack;if(!attack)return;
 let defense=0,blockedByElement=false;
 armorCards.forEach(c=>{defense+=c.def||0;if(elementBlocked(attack,c))blockedByElement=true;discard(target,c);});
 let damage=blockedByElement?0:Math.max(0,attack.power-defense);
 if(attack.element==="dark"&&damage>0)damage=target.hp;
 target.hp=Math.max(0,target.hp-damage);
 $("battleLog").textContent=armorCards.length?("防具"+armorCards.length+"枚で防御。"+damage+"ダメージを受けた。"):("許すを選択。"+damage+"ダメージを受けた。");
 pendingAttack=null;phase="action";afterAttack();
}
function cpuDefense(){
 if(!game||game.over)return;
 const p=game.enemy,attack=pendingAttack;let armor=p.hand.filter(c=>c.kind==="armor");
 const suitable=armor.filter(c=>elementBlocked(attack,c));
 let chosen=[];
 if(suitable.length)chosen=[suitable[0]];
 else if(armor.length&&armor[0].def>=attack.power)chosen=[armor[0]];
 let defense=chosen.reduce((s,c)=>s+c.def,0);
 chosen.forEach(c=>discard(p,c));
 let damage=chosen.some(c=>elementBlocked(attack,c))?0:Math.max(0,attack.power-defense);
 if(attack.element==="dark"&&damage>0)damage=p.hp;
 p.hp=Math.max(0,p.hp-damage);
 $("battleLog").textContent="ユニレは"+(chosen.length?"防具を使用。":"攻撃を許した。")+" "+damage+"ダメージ。";
 pendingAttack=null;phase="action";if(checkWinner())return;
 enemyTurnEnd();
}
function afterAttack(){if(checkWinner())return;addDraw(game.player);game.turn="player";game.turnNo++;render();}
function enemyTurnEnd(){if(checkWinner())return;addDraw(game.player);game.turn="player";game.turnNo++;render();}
function useMisc(c){
 const p=game.player;discard(p,c);selected.clear();
 if(c.heal)p.hp=Math.min(40,p.hp+c.heal);
 if(c.mp)p.mp=Math.min(40,p.mp+c.mp);
 if(c.money)p.money+=c.money;
 $("battleLog").textContent=c.name+"を使用。";addDraw(p);game.turn="enemy";render();cpuTurn();
}
function pray(){
 if($("prayBtn").disabled)return;
 addDraw(game.player,1);$("battleLog").textContent="祈りを捧げ、神器を1枚授かった。";game.turn="enemy";render();cpuTurn();
}
function cpuTurn(){
 phase="action";addDraw(game.enemy);render();cpuTimer=setTimeout(()=>{
  if(!game||game.over)return;
  const e=game.enemy,p=game.player;
  const miracle=e.hand.find(c=>c.kind==="miracle"&&e.mp>=c.mpCost&&c.atk>=8);
  const weapon=e.hand.find(c=>c.kind==="weapon");
  const heal=e.hand.find(c=>c.heal&&e.hp<=28);
  if(heal){e.hp=Math.min(40,e.hp+heal.heal);discard(e,heal);$("battleLog").textContent="ユニレは"+heal.name+"を使用。";}
  else if(miracle){e.mp-=miracle.mpCost;e.usedMiracles.push(miracle.name);$("battleLog").textContent="ユニレが"+miracle.name+"を起こした！";beginEnemyAttack({power:miracle.atk,element:miracle.element,source:miracle.name});return;}
  else if(weapon){discard(e,weapon);$("battleLog").textContent="ユニレが"+weapon.name+"で攻撃！";beginEnemyAttack({power:weapon.atk,element:weapon.element,source:weapon.name});return;}
  else{$("battleLog").textContent="ユニレは祈った。";addDraw(e);}
  addDraw(p);game.turn="player";game.turnNo++;render();
 },650);
}
function beginEnemyAttack(attack){
 pendingAttack=attack;phase="defense";game.turn="player";selected.clear();render();
 $("battleLog").textContent="ユニレの攻撃！防具を選ぶか、何も選ばず許してください。";
 $("confirmActionBtn").textContent="防御する";
}
function useMiracles(){const names=game.player.usedMiracles;if(!names.length){$("battleLog").textContent="まだ起こした奇跡はありません。";return;}$("battleLog").textContent="起こした奇跡："+names.join("・");}
function checkWinner(){
 if(game.player.hp<=0||game.enemy.hp<=0){
  game.over=true;showScreen("result");$("resultTitle").textContent=game.enemy.hp<=0?"勝利":"敗北";$("resultText").textContent=game.enemy.hp<=0?"相手を昇天させました。":"あなたは昇天しました。";return true;
 }return false;
}
function renderDefenseConfirm(){phase="defense";render();}
function openRules(){
 $("modalTitle").textContent="教典 — 基本の掟";
 $("modalBody").innerHTML="<p>初期状態：HP40・MP10・￥20・手札9枚。手札の上限は18枚です。</p><ul><li>自分の番は神器を授かり、攻撃・奇跡・雑貨・祈るのいずれかを行います。</li><li>武器は1枚、攻撃強化は武器に追加できます。</li><li>攻撃されたら防具を複数枚選択できます。何も使わなければ「許す」です。</li><li>奇跡はMPを消費し、使用後も手札に残ります。</li><li>HPが0になると昇天。相手を昇天させれば勝利です。</li></ul><p>※現在は基本ルールを実装した開発版です。全神器・全属性効果・取引・複数人戦は順次実装対象です。</p>";
 $("modal").classList.remove("hidden");
}
$("startBtn").addEventListener("click",startGame);
$("homeBtn").addEventListener("click",home);
$("againBtn").addEventListener("click",startGame);
$("resultHomeBtn").addEventListener("click",home);
$("brandHome").addEventListener("click",e=>{e.preventDefault();home();});
$("rulesBtn").addEventListener("click",openRules);
$("rulesHomeBtn").addEventListener("click",openRules);
$("closeModal").addEventListener("click",()=>$("modal").classList.add("hidden"));
$("modal").addEventListener("click",e=>{if(e.target===$("modal"))$("modal").classList.add("hidden");});
$("clearSelectionBtn").addEventListener("click",removeSelected);
$("confirmActionBtn").addEventListener("click",confirmAction);
$("prayBtn").addEventListener("click",pray);
$("miraclesBtn").addEventListener("click",useMiracles);
$("prophetName").addEventListener("keydown",e=>{if(e.key==="Enter")startGame();});
