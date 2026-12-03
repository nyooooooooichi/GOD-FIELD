const $ = id => document.getElementById(id);
const MAX_HAND=18, MAX_STAT=99;
const TYPES=[
{id:"w1",name:"ハチェット",kind:"weapon",attack:4,element:"none",art:"🪓"},
{id:"w2",name:"ワンダーソード",kind:"weapon",attack:10,element:"none",art:"⚔"},
{id:"wf",name:"ブレイズブレイド",kind:"weapon",attack:5,element:"fire",art:"🔥"},
{id:"ww",name:"氷結ハンマー",kind:"weapon",attack:4,element:"water",art:"❄"},
{id:"wt",name:"夢の木づち",kind:"weapon",attack:4,element:"wood",art:"🍃"},
{id:"we",name:"ダイヤモンドソード",kind:"weapon",attack:13,element:"earth",art:"💎"},
{id:"wl",name:"聖剣",kind:"weapon",attack:9,element:"light",art:"☼"},
{id:"wd",name:"死神のカマ",kind:"weapon",attack:10,element:"dark",art:"☾"},
{id:"p5",name:"戦士の弓",kind:"plus",attack:5,element:"none",art:"🏹"},
{id:"p8",name:"サイキックカード",kind:"plus",attack:8,element:"none",art:"✧"},
{id:"a4",name:"アイアンシールド",kind:"armor",defense:4,element:"none",art:"🛡"},
{id:"a7",name:"はがねのかぶと",kind:"armor",defense:7,element:"none",art:"⛨"},
{id:"af",name:"フレイムシールド",kind:"armor",defense:5,element:"fire",art:"🔥"},
{id:"aw",name:"アイスシールド",kind:"armor",defense:5,element:"water",art:"❄"},
{id:"at",name:"森の盾",kind:"armor",defense:6,element:"wood",art:"🍃"},
{id:"ae",name:"大地のよろい",kind:"armor",defense:8,element:"earth",art:"⛰"},
{id:"al",name:"きらきらドレス",kind:"armor",defense:10,element:"light",art:"☼"},
{id:"heal",name:"スマイルのしずく",kind:"misc",heal:5,art:"💧"},
{id:"mp",name:"スマイルの花",kind:"misc",mp:5,art:"🌼"},
{id:"cash",name:"ロマンスウォーター",kind:"misc",heal:15,art:"💧"},
{id:"mp10",name:"ハートの花",kind:"misc",mp:10,art:"🌸"},
{id:"mf",name:"＜火の玉＞",kind:"miracle",mpCost:2,attack:2,element:"fire",art:"🔥"},
{id:"mw",name:"＜氷＞",kind:"miracle",mpCost:2,attack:4,element:"water",art:"❄"},
{id:"mt",name:"＜大木＞",kind:"miracle",mpCost:3,attack:6,element:"wood",art:"🌳"},
{id:"me",name:"＜岩＞",kind:"miracle",mpCost:4,attack:8,element:"earth",art:"⛰"},
{id:"ml",name:"＜泉＞",kind:"miracle",mpCost:7,heal:10,art:"💧"},
{id:"md",name:"＜闇＞",kind:"miracle",mpCost:5,attack:5,element:"dark",art:"☾"}
];
let game=null,timer=null,selected=new Set(),phase="action",incoming=null,itemMode=false;
function makeCard(t){return {...t,uid:String(Date.now())+Math.random()};}
function draw(p,n=1){for(let i=0;i<n;i++)if(p.hand.length<MAX_HAND)p.hand.push(makeCard(TYPES[Math.floor(Math.random()*TYPES.length)]));}
function initialHand(){let h=[makeCard(TYPES[1]),makeCard(TYPES[10])];while(h.length<9)h.push(makeCard(TYPES[Math.floor(Math.random()*TYPES.length)]));return h;}
function makePlayer(name){return {name,hp:40,mp:10,money:20,hand:initialHand(),miracles:[]};}
function show(which){["home","battle","result"].forEach(id=>$(id).classList.toggle("hidden",id!==which));$("homeTopbar").classList.toggle("hidden",which==="battle");}
function startGame(){clearTimeout(timer);let name=$("prophetName").value.trim()||"預言者";game={player:makePlayer(name),enemy:makePlayer("ユニレ"),turn:"player",over:false};phase="action";incoming=null;selected.clear();itemMode=false;show("battle");$("battleLog").textContent="神器を9枚授かりました。あなたの番です。";render();}
function home(){clearTimeout(timer);show("home");}
function log(s){$("battleLog").textContent=s;}
function render(){
 if(!game)return;let p=game.player,e=game.enemy;
 [["playerHpText",p.hp],["playerMpText",p.mp],["playerMoneyText",p.money],["enemyHpText",e.hp],["enemyMpText",e.mp],["enemyMoneyText",e.money]].forEach(x=>$(x[0]).textContent=x[1]);
 $("playerNameDisplay").textContent=p.name;$("enemyName").textContent=e.name;
 $("turnLabel").textContent=phase==="defense"?"防御中":"あなたのターン";
 $("enemyStatus").textContent=phase==="defense"?"攻撃を受けています":"待機中";
 $("hand").replaceChildren();
 p.hand.forEach(c=>{let b=document.createElement("button");let k=c.kind==="weapon"||c.kind==="plus"?"weapon":c.kind==="armor"?"armor":c.kind==="miracle"?"miracle":"misc";b.className="gf-card "+k+(selected.has(c.uid)?" selected":"");b.dataset.art=c.art;
 b.disabled=game.turn!=="player"||game.over||(phase==="defense"&&(c.kind!=="armor"||(incoming&&!canBlock(incoming.a.element,c.element||"none"))))||(phase==="action"&&c.kind==="armor");
 let t=document.createElement("strong");t.textContent=c.name;let v=document.createElement("small");
 v.textContent=c.attack!==undefined?(c.kind==="plus"?"+攻":"攻")+c.attack:c.defense!==undefined?"守"+c.defense:c.mpCost!==undefined?"MP"+c.mpCost:c.heal?"HP+"+c.heal:c.mp?"MP+"+c.mp:c.money?"￥+"+c.money:"雑貨";
 b.append(t,v);b.addEventListener("click",()=>toggle(c.uid));$("hand").append(b);});
 $("actionHint").textContent=phase==="defense"?"防具を選んで防御。使わない場合は許す。":"神器を選択。攻撃用カードがなければ祈れます。";
 $("prayBtn").disabled=game.turn!=="player"||phase!=="action"||p.hand.some(c=>c.kind==="weapon"||c.kind==="plus");
 $("useItemBtn").disabled=game.turn!=="player"||phase!=="action"||!p.hand.some(c=>c.kind==="misc");
 $("useItemBtn").classList.toggle("active",itemMode);
 $("useItemBtn").textContent=itemMode?"道具を選択中（もう一度押すと解除）":"道具を使う";
 $("confirmActionBtn").textContent=phase==="defense"?"防御する":"使用する";
 $("selectionText").textContent=[...selected].map(id=>p.hand.find(c=>c.uid===id)?.name).filter(Boolean).join("、")||"なし";
 $("miraclesBtn").disabled=game.turn!=="player";
}
function toggle(id){if(!game||game.turn!=="player"||game.over)return;let c=game.player.hand.find(x=>x.uid===id);if(!c)return;
 if(phase==="defense"&&(c.kind!=="armor"||(incoming&&!canBlock(incoming.a.element,c.element||"none"))))return;if(phase==="action"&&c.kind==="armor")return;
 if(phase==="action"&&c.kind==="misc"&&!itemMode)return;
 if(phase==="action"&&itemMode&&c.kind!=="misc")return;
 if(c.kind==="miracle"&&game.player.mp<c.mpCost){log("MPが足りません。");return;}
 if(selected.has(id))selected.delete(id);else if(phase==="action"&&["weapon","miracle","misc"].includes(c.kind)){selected.clear();selected.add(id);}else selected.add(id);render();}
function consume(p,cards,refill=true){cards.forEach(c=>{let i=p.hand.findIndex(x=>x.uid===c.uid);if(i>=0)p.hand.splice(i,1);});if(refill)draw(p,cards.length);}
function buildAttack(cards){let power=cards.reduce((n,c)=>n+(c.attack||0),0),els=[...new Set(cards.map(c=>c.element||"none"))],element=els.length===1?els[0]:"none";
 if(els.includes("light")&&els.every(x=>["light","fire","water","wood","earth"].includes(x)))element=els.find(x=>x!=="light")||"light";
 return {power,element,source:cards.map(c=>c.name).join("＋")};}
function act(){if(!game)return;if(phase==="defense"){defend([...selected].map(id=>game.player.hand.find(c=>c.uid===id)).filter(Boolean));return;}
 let chosen=[...selected].map(id=>game.player.hand.find(c=>c.uid===id)).filter(Boolean),main=chosen.find(c=>itemMode?c.kind==="misc":["weapon","plus","miracle"].includes(c.kind));
 if(!main){log("使う神器を選択してください。");return;}
 if(main.kind==="weapon"||main.kind==="plus"){let used=[...(main.kind==="weapon"?[main]:[]),...chosen.filter(c=>c.kind==="plus")],a=buildAttack(used);consume(game.player,used);selected.clear();render();log(main.name+"で攻撃。攻"+a.power);attack(a,"player");}
 else if(main.kind==="miracle"){if(game.player.mp<main.mpCost){log("MPが足りません。");return;}game.player.mp-=main.mpCost;learnMiracle(game.player,main.name);let plus=chosen.filter(c=>c.kind==="plus");consume(game.player,plus);draw(game.player);selected.clear();render();log(main.name+"を発動。");if(main.heal){game.player.hp+=main.heal;endPlayer();}else attack(buildAttack([main,...plus]),"player");}
 else{consume(game.player,[main]);if(main.heal)game.player.hp=Math.min(MAX_STAT,game.player.hp+main.heal);if(main.mp)game.player.mp=Math.min(MAX_STAT,game.player.mp+main.mp);if(main.money)game.player.money=Math.min(MAX_STAT,game.player.money+main.money);selected.clear();itemMode=false;log(main.name+"を使用。");endPlayer();}}
function attack(a,attacker){let target=attacker==="player"?"enemy":"player";incoming={a,attacker,target};phase="defense";game.turn=target;selected.clear();render();log((attacker==="player"?"あなた":"ユニレ")+"の攻撃。"+(target==="player"?"防具を選択してください。":"相手が防御中…"));if(target==="enemy")timer=setTimeout(cpuDefend,700);}
function matches(a,c){return canBlock(a.element,c.element||"none");}
function canBlock(attackElement,armorElement){
 const chart={
  none:["none","dark"],
  fire:["none","water","dark"],
  water:["none","fire","dark"],
  wood:["none","earth","dark"],
  earth:["none","wood","dark"],
  light:["none","fire","water","wood","earth","dark"],
  dark:["none","dark"]
 };
 return (chart[armorElement]||[]).includes(attackElement);
}
function damage(a,armors){
 if(a.element==="light")return a.power;
 const defense=armors.filter(c=>canBlock(a.element,c.element||"none")).reduce((n,c)=>n+(c.defense||0),0);
 const remaining=Math.max(0,a.power-defense);
 if(a.element==="dark"&&remaining>0)return "instant";
 return remaining;
}
function apply(target,a,armors){let d=damage(a,armors);if(d==="instant")target.hp=0;else target.hp=Math.max(0,target.hp-d);return d==="instant"?"即死":d;}
function defend(armors){if(!incoming||incoming.target!=="player")return;consume(game.player,armors);let d=apply(game.player,incoming.a,armors);log(armors.length?"防具を使用。ダメージ："+d:"許すを選択。ダメージ："+d);let attacker=incoming.attacker;incoming=null;phase="action";selected.clear();render();if(!ended()){if(attacker==="enemy")endEnemy();else endPlayer();}}
function cpuDefend(){
 if(!game||!incoming||incoming.target!=="enemy")return;
 const e=game.enemy,a=incoming.a,armor=e.hand.filter(c=>c.kind==="armor"),chosen=[];
 if(a.element!=="light"){
  const usable=armor.filter(c=>canBlock(a.element,c.element||"none")).sort((x,y)=>(y.defense||0)-(x.defense||0));
  let total=0;
  for(const c of usable){chosen.push(c);total+=c.defense||0;if(total>=a.power)break;}
 }
 consume(e,chosen);const d=apply(e,a,chosen);
 log("ユニレは"+(chosen.length?"防具で防御。":"攻撃を許した。")+" ダメージ："+d);
 incoming=null;phase="action";game.turn="enemy";render();if(!ended())endPlayer();
}
function learnMiracle(p,name){if(!p.miracles.includes(name)){if(p.miracles.length>=6)p.miracles.shift();p.miracles.push(name);}}
function endPlayer(){if(ended())return;game.turn="enemy";phase="action";selected.clear();itemMode=false;draw(game.enemy,1);render();timer=setTimeout(cpuAction,700);}
function endEnemy(){if(ended())return;game.turn="player";phase="action";selected.clear();itemMode=false;draw(game.player,1);render();}
function cpuAction(){if(!game||game.over||game.turn!=="enemy")return;let e=game.enemy,heal=e.hand.find(c=>c.kind==="misc"&&c.heal&&e.hp<=28),mir=e.hand.find(c=>c.kind==="miracle"&&e.mp>=c.mpCost),weapon=e.hand.find(c=>c.kind==="weapon"),misc=e.hand.find(c=>c.kind==="misc"&&((c.mp&&e.mp<=4)||(c.money&&e.money<5)));
 if(heal||misc){let c=heal||misc;consume(e,[c]);if(c.heal)e.hp=Math.min(MAX_STAT,e.hp+c.heal);if(c.mp)e.mp=Math.min(MAX_STAT,e.mp+c.mp);if(c.money)e.money=Math.min(MAX_STAT,e.money+c.money);log("ユニレは"+c.name+"を使用。");endEnemy();return;}
 if(mir){e.mp-=mir.mpCost;learnMiracle(e,mir.name);draw(e);log("ユニレが"+mir.name+"を発動。");if(mir.heal){e.hp+=mir.heal;endEnemy();}else attack(buildAttack([mir]),"enemy");return;}
 if(weapon||e.hand.some(c=>c.kind==="plus")){let plus=e.hand.filter(c=>c.kind==="plus").slice(0,1),used=[...(weapon?[weapon]:[]),...plus],a=buildAttack(used);consume(e,used);log("ユニレが"+(weapon?weapon.name:"追加武器")+"で攻撃。");attack(a,"enemy");return;}
 if(e.hand.length>=MAX_HAND)e.hand.splice(Math.floor(Math.random()*e.hand.length),1);draw(e);log("ユニレは祈った。");endEnemy();}
function pray(){if($("prayBtn").disabled)return;if(game.player.hand.length>=MAX_HAND)game.player.hand.splice(Math.floor(Math.random()*game.player.hand.length),1);draw(game.player);log("祈りを捧げ、神器を1枚授かりました。");endPlayer();}
function toggleItemMode(){if(!game||$("useItemBtn").disabled)return;itemMode=!itemMode;selected.clear();log(itemMode?"使用する道具を選んでください。":"道具の選択を解除しました。");render();}
function ended(){if(game.player.hp<=0||game.enemy.hp<=0){game.over=true;show("result");$("resultTitle").textContent=game.enemy.hp<=0?"勝利":"敗北";$("resultText").textContent=game.enemy.hp<=0?"ユニレを昇天させました。":"あなたは昇天しました。";return true;}return false;}
function miracles(){let a=game?.player.miracles||[];log(a.length?"起こした奇跡："+a.join("・"):"まだ奇跡を起こしていません。");}
function rules(){$("modalTitle").textContent="教典 — 基本ルール";$("modalBody").innerHTML="<p><b>初期状態</b>：HP40・MP10・￥20・手札9枚。手札上限18枚。</p><ul><li>自分の番に武器攻撃・奇跡・雑貨・祈るのいずれかを行います。</li><li>通常武器は1枚。追加武器（＋攻）は何枚でも組み合わせられ、追加武器だけでも攻撃できます。</li><li>奇跡はMPを消費して使用し、習得後は手札に残って何度でも使えます。使用時に神器を1枚補充し、習得枠は最大6個です。</li><li>攻撃を受けたら防具を複数枚使用できます。防具を使わない場合は許す。</li><li>祈るは武器・追加武器を持っていない時だけ使用でき、神器を1枚引いてターン終了。手札18枚の時はランダムに1枚失います。</li><li>属性攻撃の防御可否は属性ごとの相性表で決まります。光属性は防具で防げず、闇属性は防御できなければ1ダメージでも昇天します。</li><li>使用した武器・防具・雑貨は使用枚数分の神器を補充。手札上限は18枚です。</li></ul><p>※1対1 CPU戦の基本部分を実装した版です。全神器・取引・複数人戦などは未実装です。</p>";$("modal").classList.remove("hidden");}
$("startBtn").addEventListener("click",startGame);$("homeBtn").addEventListener("click",home);$("againBtn").addEventListener("click",startGame);$("resultHomeBtn").addEventListener("click",home);
$("brandHome").addEventListener("click",e=>{e.preventDefault();home();});$("rulesBtn").addEventListener("click",rules);$("battleRulesBtn").addEventListener("click",rules);$("rulesHomeBtn").addEventListener("click",rules);
$("closeModal").addEventListener("click",()=>$("modal").classList.add("hidden"));$("modal").addEventListener("click",e=>{if(e.target===$("modal"))$("modal").classList.add("hidden");});
$("clearSelectionBtn").addEventListener("click",()=>{selected.clear();render();});$("confirmActionBtn").addEventListener("click",act);$("prayBtn").addEventListener("click",pray);$("useItemBtn").addEventListener("click",toggleItemMode);$("miraclesBtn").addEventListener("click",miracles);
$("prophetName").addEventListener("keydown",e=>{if(e.key==="Enter")startGame();});
