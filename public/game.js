const $ = id => document.getElementById(id);
const presenceSocket = typeof io === "function" ? io() : null;
const modeCountLabels = {training:"trainingMode",hidden:"hiddenMode",duel:"duelMode"};
function setModePresence(mode){if(presenceSocket)presenceSocket.emit("mode:set",mode);}
if(presenceSocket){presenceSocket.on("mode:counts",counts=>{for(const [mode,id] of Object.entries(modeCountLabels)){const label=$(id)?.querySelector(".mode-count");if(label)label.textContent="預言者 "+(counts?.[mode]||0)+" 人";}});}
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
{id:"md",name:"＜闇＞",kind:"miracle",mpCost:5,attack:5,element:"dark",art:"☾"},
{id:"tradeExchange",name:"両替",kind:"trade",art:"⚖"},
{id:"tradeSell",name:"売る",kind:"trade",art:"↗"},
{id:"tradeBuy",name:"買う",kind:"trade",art:"↙"}
];
const CARD_PRICES={w1:2,w2:4,wf:5,ww:4,wt:15,we:25,wl:15,wd:20,p5:5,p8:8,a4:4,a7:7,af:10,aw:10,at:10,ae:10,al:15,heal:1,mp:1,cash:5,mp10:3,tradeExchange:5,tradeSell:5,tradeBuy:5};
let game=null,timer=null,startSequenceTimers=[],selected=new Set(),phase="action",incoming=null,playedCards={player:[],enemy:[]},displayActor="player",handDealing=false;

function cardInfoText(c){
 const elements={none:"無属性",fire:"火属性",water:"水属性",wood:"木属性",earth:"土属性",light:"光属性",dark:"闇属性"};
 const kinds={weapon:"武器",plus:"追加攻撃",armor:"防具",miracle:"奇跡",misc:"その他",trade:"取引"};
 const lines=[];
 if(c.attack!==undefined)lines.push((c.kind==="plus"?"追加攻撃力":"攻撃力")+"："+c.attack);
 if(c.defense!==undefined)lines.push("防御力："+c.defense);
 if(c.mpCost!==undefined)lines.push("発動コスト：MP "+c.mpCost+"（発動時に消費）");
 if(c.heal)lines.push("効果：HPを"+c.heal+"回復");
 if(c.mp)lines.push("効果：MPを"+c.mp+"回復");
 if(c.money)lines.push("効果：所持金を"+c.money+"増加");
 if(c.kind==="trade")lines.push("効果：ゴッドフィールドの取引神器。価格：￥"+(c.price??5));
 if(c.kind==="weapon")lines.push("効果：攻撃時に使用する。追加攻撃と組み合わせ可能。");
 if(c.kind==="plus")lines.push("効果：武器と同時に使うと攻撃力を加算。複数枚使用可能。");
 if(c.kind==="armor")lines.push("効果：攻撃を受けた時に使用し、防御力分のダメージを軽減。");
 if(c.kind==="miracle")lines.push("効果：必要なMPを消費して発動。発動後は習得し、MPがあれば再使用可能。");
 if(c.kind==="misc"&&!c.heal&&!c.mp&&!c.money)lines.push("効果：特殊な効果を持つ神器。");
 if(c.element)lines.push("属性："+(elements[c.element]||c.element));
 return {kind:kinds[c.kind]||"神器",detail:lines.join("\n")};
}
function alignCardInfoToNameplate(){
 const box=$("cardInfo"),field=document.querySelector(".gf-field"),label=document.querySelector(".gf-action-column .gf-action-label");
 if(!box||!field||!label)return;
 if(box.parentElement!==field)field.append(box);
 const fr=field.getBoundingClientRect(),lr=label.getBoundingClientRect();
 const mobile=window.innerWidth<=700;
 const labelCenter=lr.left-fr.left+lr.width/2;
 const desiredWidth=mobile?270:380;
 // Keep the panel centered on the nameplate and size it to the space actually available on both sides.
 const availableWidth=Math.max(0,2*Math.min(labelCenter,fr.width-labelCenter)-12);
 const width=Math.min(desiredWidth,fr.width*(mobile?.64:.58),availableWidth);
 const left=labelCenter-width/2;
 box.style.position="absolute";
 box.style.setProperty("left",left+"px","important");
 box.style.setProperty("right","auto","important");
 box.style.setProperty("top","auto","important");
 box.style.setProperty("bottom","27%","important");
 box.style.setProperty("width",width+"px","important");
 box.style.maxWidth="none";
}
function showCardInfo(c){
 const box=$("cardInfo");if(!box)return;
 const meta=cardInfoText(c);box.replaceChildren();
 const art=document.createElement("span");art.className="gf-card-info-art";art.textContent=c.art||"✦";
 const textWrap=document.createElement("div");textWrap.className="gf-card-info-copy";
 const title=document.createElement("b");title.className="gf-card-info-title";title.textContent=c.name;
 const type=document.createElement("span");type.className="gf-card-info-type";type.textContent=meta.kind;
 const detail=document.createElement("p");detail.className="gf-card-info-detail";detail.textContent=meta.detail;
 textWrap.append(title,type,detail);box.append(art,textWrap);
 alignCardInfoToNameplate();box.classList.add("visible");
}
function hideCardInfo(){$("cardInfo")?.classList.remove("visible");}
function makeCard(t){return {...t,price:CARD_PRICES[t.id]??(t.kind==="miracle"?0:5),uid:String(Date.now())+Math.random()};}
function cardPrice(c){return Number(c?.price??CARD_PRICES[c?.id]??(c?.kind==="miracle"?0:5));}
function tradeModal(title,description){$("modalTitle").textContent=title;$("modalBody").replaceChildren();const p=document.createElement("p");p.textContent=description;$("modalBody").append(p);$("modal").classList.remove("hidden");return $("modalBody");}
function tradeButton(parent,label,action){const b=document.createElement("button");b.type="button";b.className="end-btn";b.textContent=label;b.addEventListener("click",action);parent.append(b);return b;}
function playTradeFx(card,fromEl,toEl,caption="取引成立"){
 return new Promise(resolve=>{
  const layer=document.createElement("div");layer.className="gf-trade-fx-layer";
  const note=document.createElement("div");note.className="gf-trade-fx-note";note.textContent=caption;
  const token=document.createElement("div");token.className="gf-trade-fx-card";
  const art=document.createElement("span");art.textContent=card?.art||"⚖";
  const name=document.createElement("b");name.textContent=card?.name||"神器";
  token.append(art,name);layer.append(note,token);document.body.append(layer);
  const a=fromEl?.getBoundingClientRect(),b=toEl?.getBoundingClientRect();
  const sx=a?a.left+a.width/2:innerWidth*.35,sy=a?a.top+a.height/2:innerHeight*.55;
  const ex=b?b.left+b.width/2:innerWidth*.65,ey=b?b.top+b.height/2:innerHeight*.55;
  token.style.left=sx+"px";token.style.top=sy+"px";void token.offsetWidth;
  requestAnimationFrame(()=>{token.style.left=ex+"px";token.style.top=ey+"px";token.classList.add("arrived");});
  [fromEl,toEl].filter(Boolean).forEach(el=>el.classList.add("gf-trade-stat-pulse"));
  setTimeout(()=>{[fromEl,toEl].filter(Boolean).forEach(el=>el.classList.remove("gf-trade-stat-pulse"));layer.classList.add("fade");setTimeout(()=>{layer.remove();resolve();},220);},850);
 });
}
function playExchangeFx(el,caption="HP・MP・お金を両替"){
 const layer=document.createElement("div");layer.className="gf-trade-fx-layer gf-trade-exchange-layer";
 const note=document.createElement("div");note.className="gf-trade-fx-note";note.textContent=caption;layer.append(note);document.body.append(layer);
 el?.classList.add("gf-trade-stat-pulse");
 setTimeout(()=>{el?.classList.remove("gf-trade-stat-pulse");layer.classList.add("fade");setTimeout(()=>layer.remove(),220);},850);
}
function finishSoloTrade(card){consume(game.player,[card]);selected.clear();$("modal").classList.add("hidden");render();if(game.player.hp<=0){ended();return;}endPlayer();}
function tradeCharge(payer,receiver,amount){let left=Math.max(0,amount);const yen=Math.min(payer.money,left);payer.money-=yen;left-=yen;const mp=Math.min(payer.mp,left);payer.mp-=mp;left-=mp;if(left>0)payer.hp=Math.max(0,payer.hp-left);receiver.money=Math.min(MAX_STAT,receiver.money+amount);}
function startSoloTrade(card){
 const p=game.player,e=game.enemy;
 if(card.id==="tradeExchange"){
  const body=tradeModal("両替","HP・MP・お金を1対1で自由に振り分けます。合計値は変わりません。"),total=p.hp+p.mp+p.money;
  const fields=document.createElement("div");fields.className="gf-trade-fields";const inputs={};
  for(const [key,label,value] of [["hp","HP",p.hp],["mp","MP",p.mp],["money","お金",p.money]]){const wrap=document.createElement("label");wrap.textContent=label+"（現在 "+value+"）";const input=document.createElement("input");input.type="number";input.min="0";input.max="99";input.value=value;wrap.append(input);fields.append(wrap);inputs[key]=input;}
  const note=document.createElement("p");note.textContent="振り分け合計："+total;fields.append(note);body.append(fields);
  tradeButton(body,"両替する",()=>{const hp=Number(inputs.hp.value),mp=Number(inputs.mp.value),money=Number(inputs.money.value);if([hp,mp,money].some(v=>!Number.isInteger(v)||v<0||v>99)||hp+mp+money!==total){note.textContent="合計を"+total+"に合わせてください（各値0〜99）。";return;}playExchangeFx($("playerPanel"),"両替　HP / MP / ￥");p.hp=hp;p.mp=mp;p.money=money;setTimeout(()=>finishSoloTrade(card),850);});
  tradeButton(body,"キャンセル",()=>$("modal").classList.add("hidden"));return;
 }
 if(card.id==="tradeSell"){
  const body=tradeModal("売る","売りつける神器を1枚選択してください。相手は代金を支払います。");
  p.hand.filter(c=>c.uid!==card.uid).forEach(item=>tradeButton(body,item.name+"　￥"+cardPrice(item),()=>{const i=p.hand.findIndex(c=>c.uid===item.uid);if(i<0)return;const cost=cardPrice(item);playTradeFx(item,$("playerPanel"),$("enemyPanel"),item.name+"を売却　代金 ￥"+cost);p.hand.splice(i,1);e.hand.push(item);tradeCharge(e,p,cost);setTimeout(()=>{finishSoloTrade(card);log(item.name+"を相手に売りつけました。");},850);}));
  tradeButton(body,"キャンセル",()=>$("modal").classList.add("hidden"));return;
 }
 if(card.id==="tradeBuy"){
  if(!e.hand.length){log("相手の手札に神器がありません。");return;}
  const item=e.hand[Math.floor(Math.random()*e.hand.length)],price=cardPrice(item),body=tradeModal("買う","相手の手札から選ばれた神器："+item.name+"（￥"+price+"）");
  if(p.money<price){const msg=document.createElement("p");msg.textContent="貧乏：お金が足りないため購入できません。";body.append(msg);tradeButton(body,"閉じる",()=>finishSoloTrade(card));return;}
  tradeButton(body,"購入する",()=>{playTradeFx(item,$("enemyPanel"),$("playerPanel"),item.name+"を購入　￥"+price);p.money-=price;e.money=Math.min(MAX_STAT,e.money+price);const i=e.hand.findIndex(c=>c.uid===item.uid);if(i>=0){e.hand.splice(i,1);p.hand.push(item);}setTimeout(()=>{finishSoloTrade(card);log(item.name+"を￥"+price+"で購入しました。");},850);});
  tradeButton(body,"買わない",()=>{finishSoloTrade(card);log("購入を見送りました。");});return;
 }
}
function draw(p,n=1){
 const handEl=p===game?.player&&!handDealing?$("hand"):null;
 const before=handEl?new Map([...handEl.querySelectorAll(".gf-card")].map(el=>[el.dataset.cardUid,el.getBoundingClientRect()])):null;
 const added=[];
 for(let i=0;i<n;i++)if(p.hand.length<MAX_HAND){const card=makeCard(TYPES[Math.floor(Math.random()*TYPES.length)]);p.hand.push(card);added.push(card);}
 if(handEl&&added.length){
  render();
  const handRect=handEl.getBoundingClientRect(),els=[...handEl.querySelectorAll(".gf-card")];
  els.forEach(el=>{
   const now=el.getBoundingClientRect(),old=before.get(el.dataset.cardUid);
   const dx=old?old.left-now.left:Math.max(handRect.left,handRect.right-now.width)-now.left;
   const dy=old?old.top-now.top:handRect.bottom-now.height-now.top;
   if(Math.abs(dx)<1&&Math.abs(dy)<1)return;
   el.style.transition="none";el.style.transform=`translate(${dx}px,${dy}px)`;
  });
  void handEl.offsetWidth;
  els.forEach(el=>{
   if(!el.style.transform)return;
   el.style.transition="transform 520ms cubic-bezier(.2,.8,.2,1)";
   el.style.transform="translate(0,0)";
   el.addEventListener("transitionend",()=>{el.style.transition="";el.style.transform="";},{once:true});
  });
 }
 return added;
}
function initialHand(){const weapons=TYPES.filter(c=>c.kind==="weapon"),armors=TYPES.filter(c=>c.kind==="armor");let h=[makeCard(weapons[Math.floor(Math.random()*weapons.length)]),makeCard(armors[Math.floor(Math.random()*armors.length)])];while(h.length<9)h.push(makeCard(TYPES[Math.floor(Math.random()*TYPES.length)]));for(let i=h.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[h[i],h[j]]=[h[j],h[i]];}return h;}
function randomCpuName(){
 const hiragana="あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん";
 const katakana="アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン";
 const chars=Array.from({length:3},()=>{const pool=Math.random()<0.5?hiragana:katakana;return pool[Math.floor(Math.random()*pool.length)];});
 return chars.join("");
}
function makePlayer(name){return {name,hp:40,mp:10,money:20,hand:initialHand(),miracles:[]};}
function show(which){["home","modeScreen","roomEntryScreen","roomScreen","multiScreen","battle","result"].forEach(id=>$(id).classList.toggle("hidden",id!==which));$("homeTopbar").classList.toggle("hidden",which!=="home");}
function birth(){let name=$("prophetName").value.trim()||"預言者";$("prophetName").value=name;setModePresence(null);show("modeScreen");}
let introRunning=false;
function startGame(){
 if(introRunning)return;
 introRunning=true;
 setModePresence("training");clearTimeout(timer);startSequenceTimers.forEach(clearTimeout);startSequenceTimers=[];
 const oldBanner=$("battleBanner");
 oldBanner.classList.remove("gf-start-show","gf-start-hide");
 oldBanner.classList.add("hidden");
 let name=$("prophetName").value.trim()||"預言者";
 game={player:{name,hp:40,mp:10,money:20,hand:[],miracles:[]},enemy:makePlayer(randomCpuName()),turn:"player",turnNumber:1,over:false};
 phase="action";incoming=null;displayActor="player";playedCards={player:[],enemy:[]};selected.clear();
 show("battle");$("battleLog").textContent="";render();
 const battle=$("battle"),banner=$("battleBanner"),pray=$("prayBtn");
 battle.classList.add("gf-starting");pray.classList.add("gf-intro-hidden");
 banner.textContent="預言者たちの戦いが\n　　　今始まる";
 banner.classList.remove("hidden","gf-start-show","gf-start-hide");void banner.offsetWidth;banner.classList.add("gf-start-show");
 const cards=initialHand();
 handDealing=true;
 cards.forEach((card,index)=>{
  startSequenceTimers.push(setTimeout(()=>{
   if(!game||game.over)return;
   if(game.player.hand.length<MAX_HAND){game.player.hand.push(card);render();}
  },400*(index+1)));
 });
 startSequenceTimers.push(setTimeout(()=>{
  banner.classList.remove("gf-start-show");banner.classList.add("gf-start-hide");
 },3600));
 startSequenceTimers.push(setTimeout(()=>{
  banner.classList.add("hidden");banner.classList.remove("gf-start-hide");
  battle.classList.remove("gf-starting");pray.classList.remove("gf-intro-hidden");
  handDealing=false;
  introRunning=false;
  $("battleLog").textContent="神器を9枚授かりました。手札を整理しました。あなたの番です。";
  animateHandSort();
 },4000));
}
function home(){
 if(presenceSocket)presenceSocket.emit("room:leave");
 setModePresence(null);clearTimeout(timer);startSequenceTimers.forEach(clearTimeout);startSequenceTimers=[];
 introRunning=false;handDealing=false;
 $("battle")?.classList.remove("gf-starting");
 $("prayBtn")?.classList.remove("gf-intro-hidden");
 const banner=$("battleBanner");
 banner?.classList.remove("gf-start-show","gf-start-hide");
 banner?.classList.add("hidden");
 show("home");
}
function log(s){$("battleLog").textContent=String(s??"");}
function cardStatText(c){
 const stats=[];
 if(c.attack!==undefined)stats.push((c.kind==="plus"?"＋攻":"攻")+c.attack);
 if(c.defense!==undefined)stats.push("守"+c.defense);
 if(stats.length)return stats.join("　");
 return c.kind==="trade"?"￥"+cardPrice(c):c.kind!=="miracle"&&c.mpCost!==undefined?"MP"+c.mpCost:c.heal?"HP+"+c.heal:c.mp?"MP+"+c.mp:c.money?"￥+"+c.money:"神器";
}
function cardElementClass(c){return "gf-element-"+(c.element&&c.element!=="none"?c.element:"none");}
function paintCardStack(host,cards,selectedCards=false){
 if(!host)return;host.replaceChildren();
 const list=cards||[],mobile=window.matchMedia("(max-width:700px)").matches;
 const cardHeight=mobile?57:76,defaultStep=mobile?22:29;
 const hostRect=host.getBoundingClientRect();
 const actionButton=host.closest("#multiField")?$("multiPrayBtn"):$("prayBtn");
 const actionRow=actionButton?.closest(".gf-action-row");
 const actionRowRect=actionRow?.getBoundingClientRect();
 const topGap=mobile?10:14;
 // Keep the normal downward step until the stack actually reaches the action row.
 // Only compress the step when the final card would otherwise overlap that row.
 const available=actionRowRect?Math.max(cardHeight,actionRowRect.top-hostRect.top-6-topGap):(mobile?140:200);
 const step=list.length>1?Math.min(defaultStep,(available-cardHeight)/(list.length-1)):defaultStep;
 host.style.setProperty("--stack-step",Math.max(2,step)+"px");
 list.forEach((c,i)=>{
  const card=document.createElement("div"),kind=c.kind==="weapon"||c.kind==="plus"?"weapon":c.kind==="armor"?"armor":c.kind==="miracle"?"miracle":"misc";
  card.className="gf-played-card "+kind+(selectedCards?" gf-card-selected":"");
  card.style.setProperty("--stack-index",String(i));
  card.style.animationDelay=(i*115)+"ms";
  const art=document.createElement("span");art.className="gf-played-art";art.textContent=c.art||"✦";
  const name=document.createElement("span");name.className="gf-played-name";name.textContent=c.name;
  const value=document.createElement("span");value.className="gf-played-stats "+cardElementClass(c);value.textContent=cardStatText(c);
  card.append(art,name,value);host.append(card);
 });
 host.classList.toggle("has-cards",list.length>0);
}
function renderActionSides(){
 // Keep each side fixed: player on the left, opponent on the right.
 // The columns must not swap when the CPU starts its turn.
 $("playedPlayerLabel").textContent=game.player.name;
 $("playedEnemyLabel").textContent=game.enemy.name;
 paintCardStack($("playedPlayer"),playedCards.player);
 paintCardStack($("playedEnemy"),playedCards.enemy);
 renderCombatTotals();
}
function combatValue(cards,field){
 return (cards||[]).reduce((sum,c)=>sum+(Number(c[field])||0),0);
}
function combatElement(cards,field){
 const relevant=(cards||[]).filter(c=>c[field]!==undefined&&Number(c[field])!==0);
 if(!relevant.length)return "none";
 const elements=relevant.map(c=>c.element&&c.element!=="none"?c.element:"none");
 // Normal mixed with any element makes the combined value normal.
 // Different non-normal attributes also have no single attribute color.
 if(elements.includes("none")||new Set(elements).size!==1)return "none";
 return elements[0];
}
function renderCombatTotals(){
 if(!game)return;
 const chosen=[...selected].map(id=>game.player.hand.find(c=>c.uid===id)).filter(Boolean);
 const ownCards=game.turn==="player"&&chosen.length?chosen:playedCards.player;
 const enemyCards=playedCards.enemy;
 const ownAttack=combatValue(ownCards,"attack"),ownDefense=combatValue(ownCards,"defense");
 const enemyAttack=combatValue(enemyCards,"attack"),enemyDefense=combatValue(enemyCards,"defense");
 const own=$("playerCombatTotal"),enemy=$("enemyCombatTotal");
 const render=(node,attack,defense,cards)=>{
  if(!node)return;
  node.replaceChildren();
  if(attack){
   const part=document.createElement("span");
   part.className="gf-total-stat gf-element-"+combatElement(cards,"attack");
   part.textContent="攻"+attack;
   node.append(part);
  }
  if(attack&&defense)node.append(document.createTextNode("　"));
  if(defense){
   const part=document.createElement("span");
   part.className="gf-total-stat gf-element-"+combatElement(cards,"defense");
   part.textContent="守"+defense;
   node.append(part);
  }
  node.classList.toggle("visible",!!(attack||defense));
 };
 render(own,ownAttack,ownDefense,ownCards);
 render(enemy,enemyAttack,enemyDefense,enemyCards);
 // Preserve both total panels' dimensions and horizontal positions;
 // move only the opponent total vertically to match the player's total.
 if(own&&enemy){
  requestAnimationFrame(()=>{
   if(!own.classList.contains("visible")||!enemy.classList.contains("visible"))return;
   const ownRect=own.getBoundingClientRect(),enemyRect=enemy.getBoundingClientRect();
   enemy.style.transform="translateY("+(ownRect.top-enemyRect.top)+"px)";
  });
 }
}
function showPlayedCards(side,cards){
 const copy=(cards||[]).map(c=>({...c}));
 if(side===displayActor)playedCards[side]=copy;
 else playedCards[side]=copy;
 renderActionSides();
}
function renderSelectedCards(){
 if(!game)return;
 const cards=[...selected].map(id=>game.player.hand.find(c=>c.uid===id)).filter(Boolean);
 const leftSide=displayActor,rightSide=displayActor==="player"?"enemy":"player";
 if(phase==="defense"&&game.turn==="player"){
  playedCards.player=cards.map(c=>({...c}));
  renderActionSides();
 }else if(phase==="action"&&game.turn==="player"){
  if(cards.length)paintCardStack($("playedPlayer"),cards,true);
  else renderActionSides();
 }else renderActionSides();
}
function layoutPlayerPanels(field){
 if(!field)return;
 const mobile=window.matchMedia("(max-width:700px)").matches;
 const enemy=field.querySelector(":scope > .enemy-player");
 const self=field.querySelector(":scope > .self-player");
 // CPU戦と隠れ乱闘で、上下のネームプレートを同じ位置に配置する。
 if(self)self.style.setProperty("top",mobile?"42%":"39%","important");
 if(enemy)enemy.style.setProperty("top",mobile?"calc(42% - 34px)":"calc(39% - 44px)","important");
}
window.addEventListener("resize",()=>{
 layoutPlayerPanels($("battle")?.querySelector(".gf-field"));
 layoutPlayerPanels($("multiField"));
});
function animateHandSort(){
 if(!game)return;
 const hand=$("hand");if(!hand)return;
 const before=new Map([...hand.querySelectorAll(".gf-card")].map(el=>[el.dataset.cardUid,el.getBoundingClientRect()]));
 render();
 const cards=[...hand.querySelectorAll(".gf-card")];
 cards.forEach(el=>{
  const old=before.get(el.dataset.cardUid);if(!old)return;
  const now=el.getBoundingClientRect(),dx=old.left-now.left,dy=old.top-now.top;
  if(Math.abs(dx)<1&&Math.abs(dy)<1)return;
  el.style.transition="none";
  el.style.transform=`translate(${dx}px,${dy}px)`;
 });
 void hand.offsetWidth;
 cards.forEach(el=>{
  if(!el.style.transform)return;
  el.style.transition="transform 520ms cubic-bezier(.2,.8,.2,1)";
  el.style.transform="translate(0,0)";
  el.addEventListener("transitionend",()=>{el.style.transition="";el.style.transform="";},{once:true});
 });
}
function render(){
 if(!game)return;let p=game.player,e=game.enemy;
 [["playerHpText",p.hp],["playerMpText",p.mp],["playerMoneyText",p.money],["enemyHpText",e.hp],["enemyMpText",e.mp],["enemyMoneyText",e.money]].forEach(x=>$(x[0]).textContent=x[1]);
 $("playerNameDisplay").textContent=p.name;$("enemyName").textContent=e.name;$("turnNumber").textContent="G.F."+game.turnNumber;
 layoutPlayerPanels($("battle")?.querySelector(".gf-field"));
 $("hand").replaceChildren();
 const handOrder=c=>{
  const id=String(c.id||"").toLowerCase(),name=String(c.name||"");
  if(c.kind==="trade"||["sell","buy","exchange","money"].includes(id)||/売る|買う|両替/.test(name))return ({tradeExchange:0,tradeSell:1,tradeBuy:2}[c.id]??0);
  if(c.kind==="weapon"||c.kind==="plus")return 1;
  if(c.kind==="armor")return 2;
  return 3;
 };
 (handDealing?[...p.hand]:[...p.hand].sort((a,b)=>Number(!!a.usedMiracle)-Number(!!b.usedMiracle)||handOrder(a)-handOrder(b))).forEach(c=>{let b=document.createElement("button");let k=c.kind==="weapon"||c.kind==="plus"?"weapon":c.kind==="armor"?"armor":c.kind==="miracle"?"miracle":"misc";const unusableDuringDefense=phase==="defense"&&(c.kind!=="armor"||(incoming&&!canBlock(incoming.a.element,c.element||"none")));
 b.dataset.cardUid=c.uid;b.className="gf-card "+k+(selected.has(c.uid)?" selected":"")+(unusableDuringDefense?" gf-unusable":"");b.dataset.art=c.art;
 b.disabled=game.turn!=="player"||game.over||unusableDuringDefense||(phase==="action"&&c.kind==="armor");
 let t=document.createElement("strong");t.textContent=c.name;let v=document.createElement("small");v.className="gf-card-stat "+cardElementClass(c);
 v.textContent=cardStatText(c);
 b.append(t,v);
 if(c.kind==="miracle"&&c.mpCost!==undefined){let mp=document.createElement("small");mp.className="gf-mp-cost";mp.textContent="MP"+c.mpCost;b.append(mp);}
 b.addEventListener("mouseenter",()=>showCardInfo(c));b.addEventListener("mouseleave",hideCardInfo);b.addEventListener("focus",()=>showCardInfo(c));b.addEventListener("blur",hideCardInfo);b.addEventListener("click",()=>toggle(c.uid));$("hand").append(b);});
 renderSelectedCards();
 $("prayBtn").hidden=game.turn!=="player"||phase!=="action"||selected.size>0;
 $("prayBtn").disabled=p.hand.some(c=>c.kind==="weapon")||p.hand.length>=MAX_HAND;
 renderCombatTotals();
 const allowButton=$("useItemBtn");
 const defending=phase==="defense"&&game.turn==="player"&&incoming?.target==="player";
 allowButton.classList.toggle("gf-allow-action",defending);
 allowButton.textContent=defending?(selected.size?"防御する":"許す"):"";
 allowButton.setAttribute("aria-label",defending?(selected.size?"選択した防具で防御する":"攻撃を許す"):"選択した神器を使用");
 allowButton.disabled=game.turn!=="player"||(phase!=="action"&&phase!=="defense");
 $("miraclesBtn").disabled=game.turn!=="player";
}
function toggle(id){if(!game||game.turn!=="player"||game.over)return;let c=game.player.hand.find(x=>x.uid===id);if(!c)return;
 if(phase==="defense"&&(c.kind!=="armor"||(incoming&&!canBlock(incoming.a.element,c.element||"none"))))return;if(phase==="action"&&c.kind==="armor")return;
 if(c.kind==="miracle"&&game.player.mp<c.mpCost){log("MPが足りません。");return;}
 if(selected.has(id))selected.delete(id);else if(phase==="action"&&c.kind==="weapon"){const plus=[...selected].filter(uid=>game.player.hand.some(x=>x.uid===uid&&x.kind==="plus"));selected.clear();plus.forEach(uid=>selected.add(uid));selected.add(id);}else if(phase==="action"&&["miracle","misc","trade"].includes(c.kind)){selected.clear();selected.add(id);}else selected.add(id);render();}
function consume(p,cards,refill=true){let removed=0;cards.forEach(c=>{let i=p.hand.findIndex(x=>x.uid===c.uid);if(i>=0){p.hand.splice(i,1);removed++;}});if(refill)draw(p,removed);return removed;}
function buildAttack(cards){let power=cards.reduce((n,c)=>n+(c.attack||0),0),els=[...new Set(cards.map(c=>c.element||"none"))],element=els.length===1?els[0]:"none";
 if(els.includes("light")&&els.every(x=>["light","fire","water","wood","earth"].includes(x)))element=els.find(x=>x!=="light")||"light";
 return {power,element,source:cards.map(c=>c.name).join("＋")};}
function act(){if(!game)return;if(phase==="defense"){defend([...selected].map(id=>game.player.hand.find(c=>c.uid===id)).filter(Boolean));return;}
 let chosen=[...selected].map(id=>game.player.hand.find(c=>c.uid===id)).filter(Boolean),main=chosen.find(c=>["weapon","miracle","misc","trade"].includes(c.kind));
 if(!main){log("使用する神器を選択してください。");return;}
 if(main.kind==="trade"){startSoloTrade(main);return;}
 if(main.kind==="weapon"){let weapon=main,used=[weapon,...chosen.filter(c=>c.kind==="plus")],a=buildAttack(used);consume(game.player,used);selected.clear();render();log(main.name+"で攻撃。攻"+a.power);attack(a,"player",used);}
 else if(main.kind==="miracle"){if(game.player.mp<main.mpCost){log("MPが足りません。");return;}game.player.mp-=main.mpCost;main.usedMiracle=true;learnMiracle(game.player,main.name);let plus=chosen.filter(c=>c.kind==="plus");consume(game.player,plus);draw(game.player,1);selected.clear();render();log(main.name+"を発動。");if(main.heal){recoverStats(game.player,"playerPanel",main.heal,0);endPlayer();}else attack(buildAttack([main,...plus]),"player",[main,...plus]);}
 else{showPlayedCards("player",[main]);consume(game.player,[main]);if(main.heal||main.mp)recoverStats(game.player,"playerPanel",main.heal||0,main.mp||0);if(main.money)game.player.money=Math.min(MAX_STAT,game.player.money+main.money);selected.clear();log(main.name+"を使用。");endPlayer();}}
function showRecoveryEffect(targetId,hp=0,mp=0){
 const parts=[];
 if(hp>0)parts.push("HP ＋"+hp+" 回復");
 if(mp>0)parts.push("MP ＋"+mp+" 回復");
 if(!parts.length)return;
 showBattleCue(parts.join("　"),"heal");
 const panel=$(targetId);if(!panel)return;
 panel.classList.remove("gf-healing");void panel.offsetWidth;panel.classList.add("gf-healing");
 const number=document.createElement("div");number.className="gf-impact-number gf-recovery-number";
 if(hp>0){const value=document.createElement("span");value.className="gf-recovery-hp";value.textContent="HP ＋"+hp;number.append(value);}
 if(mp>0){const value=document.createElement("span");value.className="gf-recovery-mp";value.textContent="MP ＋"+mp;number.append(value);}
 panel.append(number);
 setTimeout(()=>{number.remove();panel.classList.remove("gf-healing");},1250);
}
function recoverStats(target,targetId,hp=0,mp=0){
 const oldHp=target.hp,oldMp=target.mp;
 target.hp=Math.min(MAX_STAT,target.hp+hp);
 target.mp=Math.min(MAX_STAT,target.mp+mp);
 showRecoveryEffect(targetId,target.hp-oldHp,target.mp-oldMp);
}
function attack(a,attacker,cards=[]){displayActor=attacker;playedCards={player:[],enemy:[]};playedCards[attacker]=(cards||[]).map(c=>({...c}));let target=attacker==="player"?"enemy":"player";incoming={a,attacker,target};phase="defense";game.turn=target;renderActionSides();selected.clear();render();showBattleCue(attacker==="player"?"攻撃！":"相手の攻撃！","attack");log((attacker==="player"?"あなた":"相手")+"の攻撃。"+(target==="player"?"防具を選択してください。":"相手が防御中…"));if(target==="enemy")timer=setTimeout(cpuDefend,2400);}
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
function showBattleCue(message,type="attack"){const field=document.querySelector(".gf-field");if(!field)return;field.querySelector(".gf-battle-cue")?.remove();const cue=document.createElement("div");cue.className="gf-battle-cue gf-cue-"+type;cue.textContent=message;field.append(cue);requestAnimationFrame(()=>cue.classList.add("show"));setTimeout(()=>{cue.classList.remove("show");setTimeout(()=>cue.remove(),260);},1100);}
function showDamageEffect(targetId,amount){
 const field=document.querySelector(".gf-field"),panel=$(targetId);if(!field||!panel)return;
 const cueText=amount==="即死"?"即死！ HP 0":amount===0?"防御成功！ ダメージ 0":"HP −"+amount+" ダメージ";
 showBattleCue(cueText,amount===0?"defense":"impact");
 field.classList.remove("gf-screen-hit");panel.classList.remove("gf-hit");
 void panel.offsetWidth;field.classList.add("gf-screen-hit");panel.classList.add("gf-hit");
 const number=document.createElement("div");number.className="gf-impact-number"+(amount==="即死"?" gf-fatal":amount===0?" gf-safe":"");
 number.textContent=amount==="即死"?"昇天":amount===0?"完全防御！":"HP −"+amount;
 panel.append(number);
 setTimeout(()=>{number.remove();panel.classList.remove("gf-hit");field.classList.remove("gf-screen-hit");},1150);
}
function damage(a,armors){
 if(a.element==="light")return a.power;
 const defense=armors.filter(c=>canBlock(a.element,c.element||"none")).reduce((n,c)=>n+(c.defense||0),0);
 const remaining=Math.max(0,a.power-defense);
 if(a.element==="dark"&&remaining>0)return "instant";
 return remaining;
}
function apply(target,a,armors){let d=damage(a,armors);if(d==="instant")target.hp=0;else target.hp=Math.max(0,target.hp-d);return d==="instant"?"即死":d;}
function defend(armors){
 if(!incoming||incoming.target!=="player"||game.turn!=="player")return;
 const attackInfo=incoming,used=(armors||[]).map(c=>({...c}));
 playedCards.player=used;renderActionSides();game.turn="resolving";selected.clear();render();
 showBattleCue(used.length?"防御！":"許す",used.length?"defense":"impact");
 setTimeout(()=>{
  if(!game||game.over||incoming!==attackInfo)return;
  consume(game.player,used);
  const d=apply(game.player,attackInfo.a,used);
  log(used.length?"防御カードを公開。ダメージ："+d:"防御せず。ダメージ："+d);
  showDamageEffect("playerPanel",d);incoming=null;phase="action";render();
  setTimeout(()=>{if(!game||game.over)return;if(!ended()){if(attackInfo.attacker==="enemy")endEnemy();else endPlayer();}},1250);
 },1650);
}
function cpuDefend(){
 if(!game||!incoming||incoming.target!=="enemy")return;
 const e=game.enemy,a=incoming.a,attackInfo=incoming,armor=e.hand.filter(c=>c.kind==="armor"),chosen=[];
 if(a.element!=="light"){
  const usable=armor.filter(c=>canBlock(a.element,c.element||"none")).sort((x,y)=>(y.defense||0)-(x.defense||0));
  let total=0;
  for(const c of usable){chosen.push(c);total+=c.defense||0;if(total>=a.power)break;}
 }
 playedCards.enemy=chosen.map(c=>({...c}));renderActionSides();
 showBattleCue(chosen.length?"相手が防御！":"相手は防御できない！",chosen.length?"defense":"impact");
 setTimeout(()=>{
  if(!game||game.over||incoming!==attackInfo)return;
  consume(e,chosen);const d=apply(e,a,chosen);showDamageEffect("enemyPanel",d);
  log("相手は"+(chosen.length?"防具カードで防御。":"攻撃を許した。")+" ダメージ："+d);
  incoming=null;phase="action";game.turn="enemy";render();
  setTimeout(()=>{if(game&&!game.over&&!ended())endPlayer();},1250);
 },1100);
}
function learnMiracle(p,name){if(!p.miracles.includes(name)){if(p.miracles.length>=6)p.miracles.shift();p.miracles.push(name);}}
function endPlayer(){if(ended())return;playedCards={player:[],enemy:[]};selected.clear();paintCardStack($("playedPlayer"),[]);paintCardStack($("playedEnemy"),[]);game.turn="enemy";phase="action";render();timer=setTimeout(cpuAction,700);}
function endEnemy(){if(ended())return;game.turn="player";game.turnNumber++;phase="action";displayActor="player";selected.clear();playedCards={player:[],enemy:[]};paintCardStack($("playedPlayer"),[]);paintCardStack($("playedEnemy"),[]);render();}
function cpuAction(){if(!game||game.over||game.turn!=="enemy")return;displayActor="enemy";playedCards={player:[],enemy:[]};renderActionSides();let e=game.enemy,trade=e.hand.find(c=>c.kind==="trade"),heal=e.hand.find(c=>c.kind==="misc"&&c.heal&&e.hp<=28),mir=e.hand.find(c=>c.kind==="miracle"&&e.mp>=c.mpCost),weapon=e.hand.find(c=>c.kind==="weapon"),misc=e.hand.find(c=>c.kind==="misc"&&((c.mp&&e.mp<=4)||(c.money&&e.money<5)));
 if(trade&&Math.random()<.45){
  consume(e,[trade]);
  if(trade.id==="tradeExchange"){const total=e.hp+e.mp+e.money,need=Math.min(8,Math.max(0,99-e.mp));const move=Math.min(need,Math.max(0,e.hp-1));playExchangeFx($("enemyPanel"),"相手が両替");e.hp-=move;e.mp+=move;e.money=Math.min(99,Math.max(0,total-e.hp-e.mp));}
  else if(trade.id==="tradeSell"){const item=e.hand.slice().sort((a,b)=>cardPrice(b)-cardPrice(a))[0];if(item){playTradeFx(item,$("enemyPanel"),$("playerPanel"),item.name+"を売りつけられた！");e.hand=e.hand.filter(c=>c.uid!==item.uid);game.player.hand.push(item);tradeCharge(game.player,e,cardPrice(item));log("相手が"+item.name+"を売りつけた！");}}
  else if(trade.id==="tradeBuy"&&game.player.hand.length){const item=game.player.hand[Math.floor(Math.random()*game.player.hand.length)];if(e.money>=cardPrice(item)){playTradeFx(item,$("playerPanel"),$("enemyPanel"),"相手が"+item.name+"を購入");e.money-=cardPrice(item);game.player.money=Math.min(99,game.player.money+cardPrice(item));game.player.hand=game.player.hand.filter(c=>c.uid!==item.uid);e.hand.push(item);log("相手が"+item.name+"を購入した！");}}
  endEnemy();return;
 }
 if(heal||misc){let c=heal||misc;showPlayedCards("enemy",[c]);consume(e,[c]);if(c.heal||c.mp)recoverStats(e,"enemyPanel",c.heal||0,c.mp||0);if(c.money)e.money=Math.min(MAX_STAT,e.money+c.money);log("ユニレは"+c.name+"を使用。");endEnemy();return;}
 if(mir){e.mp-=mir.mpCost;learnMiracle(e,mir.name);draw(e,1);log("ユニレが"+mir.name+"を発動。");if(mir.heal){recoverStats(e,"enemyPanel",mir.heal,0);endEnemy();}else attack(buildAttack([mir]),"enemy",[mir]);return;}
 if(weapon){let plus=e.hand.filter(c=>c.kind==="plus"),used=[weapon,...plus],a=buildAttack(used);consume(e,used);log("ユニレが"+(weapon?weapon.name:"追加武器")+"で攻撃。");attack(a,"enemy",used);return;}
 if(e.hand.length>=MAX_HAND)e.hand.splice(Math.floor(Math.random()*e.hand.length),1);draw(e);log("ユニレは祈った。");endEnemy();}
function pray(){
 if($("prayBtn").disabled||!game||game.turn!=="player"||phase!=="action")return;
 if(game.player.hand.some(c=>c.kind==="weapon")||game.player.hand.length>=MAX_HAND)return;
 const received=draw(game.player,1);
 if(!received.length)return;
 selected.clear();game.turn="resolving";render();
 log("祈りを捧げ、神器を1枚授かりました。");
 setTimeout(()=>{if(game&&!game.over&&game.turn==="resolving")endPlayer();},560);
}

function ended(){if(game.player.hp<=0||game.enemy.hp<=0){game.over=true;const won=game.enemy.hp<=0;show("result");$("result").classList.toggle("gf-result-win",won);$("result").classList.toggle("gf-result-lose",!won);$("resultTitle").textContent=won?"勝利！":"敗北…";$("resultText").textContent=won?"相手を昇天させた！":"あなたは昇天した…";$("resultSymbol").textContent=won?"✦":"…";return true;}return false;}
function miracles(){let a=game?.player.miracles||[];$("modalTitle").textContent="起こした奇跡";$("modalBody").innerHTML=a.length?"<ul>"+a.map(x=>"<li>"+x+"</li>").join("")+"</ul>":"<p>まだ奇跡を起こしていません。</p>";$("modal").classList.remove("hidden");}
function rules(){$("modalTitle").textContent="教典 — 基本ルール";$("modalBody").innerHTML="<p><b>初期状態</b>：HP40・MP10・￥20・手札9枚。手札上限18枚。</p><ul><li>自分の番の開始時に神器を1枚授かります。</li><li>武器は1枚、追加攻撃（＋攻）は複数枚を組み合わせられます。追加攻撃だけでも攻撃できます。</li><li>奇跡はMPを消費しますが、使用しても手札からなくならず、MPがあれば繰り返し使えます。</li><li>攻撃を受けたら防具を複数枚使用できます。防具を使わない場合は許します。</li><li>武器を持っていないときに「祈る」を押すと、神器を1枚授かってターン終了します。</li><li>属性攻撃の防御可否は属性相性で決まります。光属性は通常の防具では防げず、闇属性はダメージが残ると昇天します。</li><li>手札上限は18枚です。</li></ul><p>※隠れ乱闘では、ルームコードを決めて最大9人で対戦できます。修行はCPUとの1対1戦です。</p>";$("modal").classList.remove("hidden");}

/* Nine-player hidden brawl: custom room code, lobby, and turn-based battle. */
let roomIsHost=false, roomData=null, multiGame=null, multiSelected=new Set(), multiTargetIndex=-1, multiIntroRunning=false, multiIntroDealt=0;
function enterRoomScreen(){
 const name=$("prophetName").value.trim()||"預言者";
 if(presenceSocket)presenceSocket.emit("player:name",name);
 $("roomError").textContent="";show("roomEntryScreen");
}
function roomError(message){$("roomError").textContent=message||"通信エラーが発生しました。";}
function renderRoom(room){
 roomData=room;if(room.hostSocketId)roomIsHost=room.hostSocketId===presenceSocket?.id;else if(typeof room.isHost==="boolean")roomIsHost=room.isHost;
 $("roomCodeDisplay").textContent=room.roomId;
 $("roomCount").textContent="参加者 "+room.count+" / "+room.max;
 const list=$("roomPlayerList");list.replaceChildren();
 (room.players||[]).forEach(p=>{
  const row=document.createElement("div");row.className="room-player";
  const name=document.createElement("span");name.textContent=(p.index+1)+". "+p.name;
  const tag=document.createElement("small");tag.textContent=p.host?"部屋主":"参加中";
  row.append(name,tag);list.append(row);
 });
 show("roomScreen");
 $("roomStartBtn").classList.toggle("hidden",!roomIsHost);
 $("roomStartBtn").disabled=room.count<2;
}
function roomCreateOrJoin(){
 if(!presenceSocket){roomError("サーバーに接続できません。ページを再読み込みしてください。");return;}
 const code=$("roomCode").value.trim();
 if(!code.length||Array.from(code).length>64){roomError("ルームコードを1〜64文字で入力してください。");return;}
 const name=$("prophetName").value.trim()||"預言者";
 const submit=()=>{
  if(!presenceSocket.connected){roomError("サーバーに接続できません。接続状態を確認してください。");return;}
  presenceSocket.emit("player:name",name);
  $("roomError").textContent="ルームを確認しています…";
  presenceSocket.emit("room:enter",{roomId:code,name});
 };
 $("roomError").textContent="";
 if(presenceSocket.connected)submit();
 else{
  roomError("サーバーに再接続しています…");
  presenceSocket.once("connect",submit);
  presenceSocket.connect();
 }
}
function multiNewState(room){
 return {turnIndex:0,turnNumber:1,pending:null,over:false,winner:null,
  players:room.players.map(p=>({name:p.name,hp:40,mp:10,money:20,hand:initialHand(),miracles:[],alive:true}))};
}
function multiStart(){
 if(!roomIsHost||!roomData||roomData.count<2||!presenceSocket)return;
 presenceSocket.emit("room:start",multiNewState(roomData));
}
function multiAlive(){return (multiGame?.players||[]).filter(p=>p.alive&&p.hp>0);}
function multiNext(from){
 if(!multiGame)return from;
 for(let n=1;n<=multiGame.players.length;n++){
  const i=(from+n)%multiGame.players.length;
  if(multiGame.players[i]?.alive&&multiGame.players[i].hp>0)return i;
 }
 return from;
}
function multiDraw(player,n=1){
 for(let i=0;i<n&&player.hand.length<MAX_HAND;i++)player.hand.push(makeCard(TYPES[Math.floor(Math.random()*TYPES.length)]));
}
function multiSend(){
 if(presenceSocket&&multiGame)presenceSocket.emit("game:update",multiGame);
}
function multiSetStatus(s){$("multiStatus").textContent=s;}
function multiRender(){
 if(!multiGame)return;
 const mine=multiGame.players.findIndex(p=>p.socketId===presenceSocket?.id);
 const myIndex=mine>=0?mine:0;
 const current=multiGame.players[multiGame.turnIndex];
 const pending=multiGame.pending;
 const isMyTurn=!!current&&current.socketId===presenceSocket?.id&&!multiGame.over;
 const resolving=!!pending?.resolving;
 const defending=!!pending&&pending.targetIndex===myIndex&&isMyTurn&&!resolving;
 const own=multiGame.players[myIndex];
 layoutPlayerPanels($("multiField"));
 $("multiTurn").textContent="G.F."+multiGame.turnNumber;
 $("multiSelfName").textContent=(own?.name||"あなた")+"（あなた）";
 $("multiSelfHp").textContent=own?.hp??0;$("multiSelfMp").textContent=own?.mp??0;$("multiSelfMoney").textContent=own?.money??0;
 let opponentIndex=pending?(pending.attackerIndex===myIndex?pending.targetIndex:pending.attackerIndex):multiTargetIndex;
 if(opponentIndex<0||opponentIndex===myIndex||!multiGame.players[opponentIndex]?.alive||multiGame.players[opponentIndex]?.hp<=0){
  if(!pending)multiTargetIndex=-1;
  opponentIndex=multiGame.players.findIndex((p,i)=>i!==myIndex&&p.alive&&p.hp>0);
 }
 if(opponentIndex<0)opponentIndex=myIndex;
 const opponent=multiGame.players[opponentIndex];
 $("multiEnemyPanel").dataset.targetIndex=String(opponentIndex);
 $("multiEnemyName").textContent=opponent?.name||"相手";
 $("multiEnemyHp").textContent=opponent?.hp??0;$("multiEnemyMp").textContent=opponent?.mp??0;$("multiEnemyMoney").textContent=opponent?.money??0;
 const roster=$("multiPlayers");roster.replaceChildren();
 multiGame.players.forEach((p,i)=>{
  const button=document.createElement("button");button.type="button";
  button.className="multi-player"+(i===multiTargetIndex?" target":"")+(i===multiGame.turnIndex?" active":"")+(i===myIndex?" mine":"")+(!p.alive||p.hp<=0?" defeated":"");
  button.disabled=!p.alive||p.hp<=0||i===myIndex||!!pending||!isMyTurn;
  const name=document.createElement("b");name.textContent=p.name+(i===myIndex?"（あなた）":"");
  const stats=document.createElement("span");stats.textContent="HP "+p.hp+" / MP "+p.mp+" / ￥ "+p.money;
  button.append(name,stats);
  button.addEventListener("click",()=>{multiTargetIndex=i;multiRender();});
  roster.append(button);
 });
 const mineCards=pending?(pending.attackerIndex===myIndex?pending.cards||[]:pending.targetIndex===myIndex?pending.defenseCards||[]:[]):[];
 const opponentCards=pending?(pending.attackerIndex===myIndex?pending.defenseCards||[]:pending.cards||[]):[];
 $("multiMineLabel").textContent="あなたの神器";
 $("multiOpponentLabel").textContent=(opponent?.name||"相手")+"の神器";
 paintCardStack($("multiPlayedMine"),mineCards);
 paintCardStack($("multiPlayedOpponent"),opponentCards);
 const hand=$("multiHand");hand.replaceChildren();
 const cardOrder=c=>{
  const id=String(c.id||"").toLowerCase(),name=String(c.name||"");
  if(c.kind==="trade"||["sell","buy","exchange","money"].includes(id)||/売る|買う|両替/.test(name))return ({tradeExchange:0,tradeSell:1,tradeBuy:2}[c.id]??0);
  if(c.kind==="weapon"||c.kind==="plus")return 1;
  if(c.kind==="armor")return 2;
  return 3;
 };
 const visibleCards=(own?.hand||[]).slice(0,multiIntroRunning?multiIntroDealt:undefined);if(!multiIntroRunning)visibleCards.sort((x,y)=>Number(!!x.usedMiracle)-Number(!!y.usedMiracle)||cardOrder(x)-cardOrder(y));visibleCards.forEach(card=>{
  const button=document.createElement("button"),kind=card.kind==="weapon"||card.kind==="plus"?"weapon":card.kind==="armor"?"armor":card.kind==="miracle"?"miracle":"misc";
  const unusable=defending?(card.kind!=="armor"||(pending&&!canBlock(pending.attack.element,card.element||"none"))):card.kind==="armor";
  button.type="button";button.dataset.cardUid=card.uid;
  button.className="gf-card "+kind+(multiSelected.has(card.uid)?" selected":"")+(unusable?" gf-unusable":"");
  button.dataset.art=card.art||"";
  button.disabled=!isMyTurn||unusable||multiGame.over||resolving;
  const title=document.createElement("strong");title.textContent=card.name;
  const stat=document.createElement("small");stat.className="gf-card-stat "+cardElementClass(card);stat.textContent=cardStatText(card);
  button.append(title,stat);
  if(card.kind==="miracle"&&card.mpCost!==undefined){const mp=document.createElement("small");mp.className="gf-mp-cost";mp.textContent="MP"+card.mpCost;button.append(mp);}
  button.addEventListener("click",()=>multiToggleCard(card));
  hand.append(button);
 });
 $("multiUseBtn").classList.toggle("hidden",!isMyTurn||resolving||multiIntroRunning);
 $("multiPrayBtn").classList.toggle("hidden",!isMyTurn||defending||resolving||multiIntroRunning);
 $("multiDefendBtn").classList.add("hidden");
 const chosen=own?.hand.filter(c=>multiSelected.has(c.uid))||[];
 const needsTarget=chosen.some(c=>!(c.kind==="trade"&&c.id==="tradeExchange"));
 $("multiUseBtn").textContent=defending?(multiSelected.size?"防御する":"許す"):"神器を使う";
 $("multiUseBtn").setAttribute("aria-label",defending?(multiSelected.size?"選択した防具で防御する":"攻撃を許す"):"選択した神器を使用");
 const targetValid=Number.isInteger(multiTargetIndex)&&multiTargetIndex!==myIndex&&!!multiGame.players[multiTargetIndex]?.alive&&multiGame.players[multiTargetIndex]?.hp>0;
 $("multiUseBtn").disabled=multiIntroRunning||(defending?false:(!multiSelected.size||(needsTarget&&!targetValid)));
 $("multiPrayBtn").disabled=!!own?.hand.some(c=>c.kind==="weapon")||!!own&&own.hand.length>=MAX_HAND;
 $("multiDefendBtn").disabled=true;
 $("multiMiraclesBtn").disabled=!isMyTurn;
 if(multiGame.over){
  multiSetStatus(multiGame.winner===myIndex?"勝利！":"対戦終了 — "+(multiGame.winner>=0?multiGame.players[multiGame.winner].name+" の勝利":"引き分け"));
 }else if(multiIntroRunning)multiSetStatus("神器を配っています…");
  else if(isMyTurn)multiSetStatus(defending?"攻撃を受けています。防具を選択してください。":"あなたの番です。神器を選び、右側の相手を選択してください。");
 else multiSetStatus(current?current.name+" の番です。":"対戦中");
}
function multiToggleCard(card){
 if(!multiGame||multiGame.over)return;
 const mine=multiGame.players.findIndex(p=>p.socketId===presenceSocket?.id);
 const player=multiGame.players[mine];
 if(!player||multiGame.turnIndex!==mine)return;
 const pending=multiGame.pending;
 const defending=!!pending&&pending.targetIndex===mine&&!pending.resolving;
 if(pending&&!defending)return;
 const current=player.hand.find(c=>c.uid===card.uid);
 if(!current)return;
 if(defending&&(current.kind!=="armor"||!canBlock(pending.attack.element,current.element||"none")))return;
 if(!defending&&current.kind==="armor")return;
 if(current.kind==="miracle"&&player.mp<current.mpCost){multiSetStatus("MPが足りません。");return;}
 if(multiSelected.has(current.uid))multiSelected.delete(current.uid);
 else if(!defending&&current.kind==="weapon"){
  const plus=[...multiSelected].filter(uid=>player.hand.some(c=>c.uid===uid&&c.kind==="plus"));
  multiSelected.clear();plus.forEach(uid=>multiSelected.add(uid));multiSelected.add(current.uid);
 }else if(!defending&&["miracle","misc","trade"].includes(current.kind)){
  multiSelected.clear();multiSelected.add(current.uid);
 }else multiSelected.add(current.uid);
 multiRender();
}
function multiAdvance(from){
 const alive=multiAlive();
 if(alive.length<=1){multiGame.over=true;multiGame.winner=alive.length?multiGame.players.indexOf(alive[0]):-1;return;}
 multiGame.turnIndex=multiNext(from);multiGame.turnNumber++;
}
function multiRemoveCards(player,cards,refill=true){
 const ids=new Set(cards.map(c=>c.uid));const before=player.hand.length;
 player.hand=player.hand.filter(c=>!ids.has(c.uid));
 if(refill)multiDraw(player,before-player.hand.length);
}

function multiStartTrade(card,actor){
 const p=multiGame.players[actor],others=multiGame.players.map((x,i)=>({x,i})).filter(v=>v.i!==actor&&v.x.alive&&v.x.hp>0);
 if(card.id==="tradeExchange"){
  const total=p.hp+p.mp+p.money,body=tradeModal("両替","HP・MP・お金を1対1で自由に振り分けます。合計："+total);
  const fields=document.createElement("div");fields.className="gf-trade-fields";const inputs={};
  for(const [key,label,value] of [["hp","HP",p.hp],["mp","MP",p.mp],["money","お金",p.money]]){const wrap=document.createElement("label");wrap.textContent=label+"（現在 "+value+"）";const input=document.createElement("input");input.type="number";input.min="0";input.max="99";input.value=value;wrap.append(input);fields.append(wrap);inputs[key]=input;}
  const note=document.createElement("p");note.textContent="合計値は変わりません。";fields.append(note);body.append(fields);
  tradeButton(body,"両替する",()=>{const hp=Number(inputs.hp.value),mp=Number(inputs.mp.value),money=Number(inputs.money.value);if([hp,mp,money].some(v=>!Number.isInteger(v)||v<0||v>99)||hp+mp+money!==total){note.textContent="合計を"+total+"に合わせてください。";return;}playExchangeFx($("multiSelfPanel"),"両替　HP / MP / ￥");p.hp=hp;p.mp=mp;p.money=money;$("modal").classList.add("hidden");multiRemoveCards(p,[card]);setTimeout(()=>{multiAdvance(actor);multiSelected.clear();multiSend();},850);});
  tradeButton(body,"キャンセル",()=>$("modal").classList.add("hidden"));return;
 }
 const body=tradeModal(card.id==="tradeBuy"?"買う":"売る","取引する相手を選択してください。");
 others.forEach(({x,i})=>tradeButton(body,(i+1)+". "+x.name,()=>{
  if(card.id==="tradeBuy"){presenceSocket.emit("game:trade:buy",{targetIndex:i,tradeUid:card.uid});$("modal").classList.add("hidden");return;}
  const sellBody=tradeModal("売る神器を選択",x.name+"に売る神器を1枚選んでください。");
  p.hand.filter(c=>c.uid!==card.uid).forEach(item=>tradeButton(sellBody,item.name+"　￥"+cardPrice(item),()=>{playTradeFx(item,$("multiSelfPanel"),$("multiEnemyPanel"),item.name+"を売却　￥"+cardPrice(item)).then(()=>presenceSocket.emit("game:trade:sell",{targetIndex:i,tradeUid:card.uid,itemUid:item.uid,replacementCard:makeCard(TYPES[Math.floor(Math.random()*TYPES.length)])}));$("modal").classList.add("hidden");}));
 }));
 tradeButton(body,"キャンセル",()=>$("modal").classList.add("hidden"));
}
function showMultiTradeOffer(offer){
 const my=multiGame?.players?.findIndex(p=>p.socketId===presenceSocket?.id)??offer.buyerIndex;
 playTradeFx(offer.card,$("multiEnemyPanel"),$("multiSelfPanel"),"相手の神器を公開");
 const body=tradeModal("買う","相手の神器："+offer.card.name+"（￥"+offer.price+"）"),p=multiGame?.players?.[offer.buyerIndex];
 const replacement=()=>makeCard(TYPES[Math.floor(Math.random()*TYPES.length)]);
 if(!p||p.money<offer.price){const note=document.createElement("p");note.textContent="貧乏：お金が足りないため購入できません。";body.append(note);tradeButton(body,"閉じる",()=>{$("modal").classList.add("hidden");presenceSocket.emit("game:trade:accept",{accept:false,replacementCard:replacement()});});return;}
 tradeButton(body,"購入する",()=>{$("modal").classList.add("hidden");playTradeFx(offer.card,$("multiEnemyPanel"),$("multiSelfPanel"),offer.card.name+"を購入　￥"+offer.price).then(()=>presenceSocket.emit("game:trade:accept",{accept:true,replacementCard:replacement()}));});
 tradeButton(body,"買わない",()=>{$("modal").classList.add("hidden");presenceSocket.emit("game:trade:accept",{accept:false,replacementCard:replacement()});});
}

function multiUse(){
 if(multiGame?.pending){
  const targetIndex=multiGame.turnIndex,defender=multiGame.players[targetIndex];
  if(defender?.socketId===presenceSocket?.id&&multiGame.pending.targetIndex===targetIndex)multiDefend();
  return;
 }
 if(!multiGame||multiGame.over)return;
 const actor=multiGame.turnIndex,p=multiGame.players[actor];
 if(p.socketId!==presenceSocket?.id)return;
 const chosen=p.hand.filter(c=>multiSelected.has(c.uid));
 const main=chosen.find(c=>["weapon","miracle","misc","trade"].includes(c.kind));
 if(!main){multiSetStatus("使用する神器を選択してください。");return;}
 if(main.kind==="trade"){multiStartTrade(main,actor);return;}
 if(main.kind==="weapon"){
  if(multiTargetIndex<0||multiTargetIndex===actor||!multiGame.players[multiTargetIndex]?.alive||multiGame.players[multiTargetIndex]?.hp<=0)return;
  const used=[main,...chosen.filter(c=>c.kind==="plus")],attackInfo=buildAttack(used);
  multiRemoveCards(p,used);
  multiGame.pending={attackerIndex:actor,targetIndex:multiTargetIndex,attack:attackInfo,cards:used.map(c=>({name:c.name,kind:c.kind,attack:c.attack,element:c.element,art:c.art}))};
  multiGame.turnIndex=multiTargetIndex;multiSelected.clear();multiSetStatus("攻撃！ 相手が防御中…");showBattleCue("攻撃！","attack");multiSend();return;
 }
 if(main.kind==="miracle"){
  if(p.mp<main.mpCost){multiSetStatus("MPが足りません。");return;}
  if(!main.heal&&(multiTargetIndex<0||multiTargetIndex===actor||!multiGame.players[multiTargetIndex]?.alive||multiGame.players[multiTargetIndex]?.hp<=0)){multiSetStatus("攻撃対象を選択してください。");return;}
  p.mp-=main.mpCost;main.usedMiracle=true;learnMiracle(p,main.name);
  const plus=chosen.filter(c=>c.kind==="plus");multiRemoveCards(p,plus);multiDraw(p,1);
  if(main.heal){recoverStats(p,"multiSelfPanel",main.heal,0);multiAdvance(actor);}
  else{
   const attackInfo=buildAttack([main,...plus]);
   multiGame.pending={attackerIndex:actor,targetIndex:multiTargetIndex,attack:attackInfo,cards:[main,...plus].map(c=>({name:c.name,kind:c.kind,attack:c.attack,element:c.element,art:c.art}))};
   multiGame.turnIndex=multiTargetIndex;multiSetStatus("奇跡を発動！ 相手が防御中…");showBattleCue("奇跡！","attack");
  }
 }else{
  multiRemoveCards(p,[main]);
  if(main.heal||main.mp)recoverStats(p,"multiSelfPanel",main.heal||0,main.mp||0);
  if(main.money)p.money=Math.min(MAX_STAT,p.money+main.money);
  multiAdvance(actor);
 }
 multiSelected.clear();multiSend();
}
function multiMiracles(){
 const mine=multiGame?.players?.findIndex(p=>p.socketId===presenceSocket?.id)??-1;
 const learned=multiGame?.players?.[mine]?.miracles||[];
 $("modalTitle").textContent="起こした奇跡";$("modalBody").replaceChildren();
 if(!learned.length){const p=document.createElement("p");p.textContent="まだ奇跡を起こしていません。";$("modalBody").append(p);}
 else{const list=document.createElement("ul");learned.forEach(name=>{const item=document.createElement("li");item.textContent=name;list.append(item);});$("modalBody").append(list);}
 $("modal").classList.remove("hidden");
}
function multiPray(){
 if(!multiGame||multiGame.over)return;
 const actor=multiGame.turnIndex,p=multiGame.players[actor];
 if(p.socketId!==presenceSocket?.id||p.hand.some(c=>c.kind==="weapon")||p.hand.length>=MAX_HAND)return;
 multiDraw(p,1);multiAdvance(actor);multiSelected.clear();multiSend();
}
function showMultiDamageEffect(amount){
 const field=$("multiField"),panel=$("multiSelfPanel");if(!field||!panel)return;
 const cueText=amount==="即死"?"即死！ HP 0":amount===0?"防御成功！ ダメージ 0":"HP −"+amount+" ダメージ";
 const cue=document.createElement("div");cue.className="gf-battle-cue "+(amount===0?"gf-cue-defense":"gf-cue-impact");cue.textContent=cueText;field.append(cue);
 requestAnimationFrame(()=>cue.classList.add("show"));
 setTimeout(()=>{cue.classList.remove("show");setTimeout(()=>cue.remove(),260);},1100);
 field.classList.remove("gf-screen-hit");panel.classList.remove("gf-hit");void panel.offsetWidth;field.classList.add("gf-screen-hit");panel.classList.add("gf-hit");
 const number=document.createElement("div");number.className="gf-impact-number"+(amount==="即死"?" gf-fatal":amount===0?" gf-safe":"");number.textContent=amount==="即死"?"昇天":amount===0?"完全防御！":"HP −"+amount;panel.append(number);
 setTimeout(()=>{number.remove();panel.classList.remove("gf-hit");field.classList.remove("gf-screen-hit");},1150);
}
function multiDefend(){
 if(!multiGame?.pending)return;
 const targetIndex=multiGame.turnIndex,p=multiGame.players[targetIndex],pending=multiGame.pending;
 if(p.socketId!==presenceSocket?.id||pending.targetIndex!==targetIndex)return;
 const armors=p.hand.filter(c=>multiSelected.has(c.uid)&&c.kind==="armor");
 const valid=armors.filter(c=>canBlock(pending.attack.element,c.element||"none"));
 multiGame.pending.defenseCards=valid.map(c=>({...c}));
 multiGame.pending.resolving=true;
 multiSelected.clear();multiRender();multiSend();
 showBattleCue(valid.length?"防御！":"許す",valid.length?"defense":"impact");
 setTimeout(()=>{
  if(!multiGame||!multiGame.pending||!multiGame.pending.resolving||multiGame.pending.attackerIndex!==pending.attackerIndex||multiGame.pending.targetIndex!==targetIndex)return;
  const livePending=multiGame.pending,livePlayer=multiGame.players[targetIndex];
  const d=damage(livePending.attack,valid);
  if(d==="instant")livePlayer.hp=0;else livePlayer.hp=Math.max(0,livePlayer.hp-d);
  multiRemoveCards(livePlayer,valid);livePlayer.alive=livePlayer.hp>0;
  showMultiDamageEffect(d);
  multiGame.pending=null;
  multiAdvance(livePending.attackerIndex);
  multiSelected.clear();multiRender();multiSend();
 },1550);
}
function exitHiddenRoom(){
 if(presenceSocket)presenceSocket.emit("room:leave");
 multiGame=null;multiSelected.clear();multiTargetIndex=-1;multiIntroRunning=false;multiIntroDealt=0;clearTimeout(timer);startSequenceTimers.forEach(clearTimeout);startSequenceTimers=[];
  $("multiField")?.classList.remove("gf-starting");$("multiPrayBtn")?.classList.remove("gf-intro-hidden");const banner=$("battleBanner");banner?.classList.remove("gf-start-show","gf-start-hide");banner?.classList.add("hidden");roomData=null;roomIsHost=false;
 $("roomError").textContent="";show("roomEntryScreen");setModePresence("hidden");
}
function confirmRoomExit(){if(window.confirm("退出しますか？"))exitHiddenRoom();}
function multiBack(){confirmRoomExit();}
if(presenceSocket){
 presenceSocket.on("connect_error",()=>{if(!$("roomEntryScreen").classList.contains("hidden"))roomError("サーバーに接続できません。時間をおいて再度お試しください。");});
 presenceSocket.on("disconnect",()=>{if(!$("roomEntryScreen").classList.contains("hidden"))roomError("サーバーとの接続が切れました。再接続しています…");});
 presenceSocket.on("room:error",d=>roomError(d?.message));
 presenceSocket.on("room:created",d=>renderRoom(d));
 presenceSocket.on("room:joined",d=>renderRoom(d));
 presenceSocket.on("room:lobby",d=>renderRoom(d));
 presenceSocket.on("room:started",()=>{
  multiTargetIndex=-1;multiSelected.clear();multiIntroRunning=true;multiIntroDealt=0;
  clearTimeout(timer);startSequenceTimers.forEach(clearTimeout);startSequenceTimers=[];
  show("multiScreen");
  const field=$("multiField"),banner=$("battleBanner"),pray=$("multiPrayBtn");
  field.classList.add("gf-starting");pray.classList.add("gf-intro-hidden");
  banner.textContent="預言者たちの戦いが\n　　　今始まる";
  banner.classList.remove("hidden","gf-start-show","gf-start-hide");void banner.offsetWidth;banner.classList.add("gf-start-show");
  multiSetStatus("対戦開始！");
  for(let index=0;index<9;index++)startSequenceTimers.push(setTimeout(()=>{if(!multiIntroRunning||!multiGame)return;multiIntroDealt=index+1;multiRender();},400*(index+1)));
  startSequenceTimers.push(setTimeout(()=>{banner.classList.remove("gf-start-show");banner.classList.add("gf-start-hide");},3600));
  startSequenceTimers.push(setTimeout(()=>{
    banner.classList.add("hidden");banner.classList.remove("gf-start-hide");
    field.classList.remove("gf-starting");pray.classList.remove("gf-intro-hidden");
    const hand=$("multiHand"),before=new Map([...hand.querySelectorAll(".gf-card")].map(el=>[el.dataset.cardUid,el.getBoundingClientRect()]));
    multiIntroRunning=false;multiIntroDealt=9;multiRender();
    const cards=[...hand.querySelectorAll(".gf-card")];
    cards.forEach(el=>{const old=before.get(el.dataset.cardUid);if(!old)return;const now=el.getBoundingClientRect(),dx=old.left-now.left,dy=old.top-now.top;if(Math.abs(dx)<1&&Math.abs(dy)<1)return;el.style.transition="none";el.style.transform=`translate(${dx}px,${dy}px)`;});
    void hand.offsetWidth;
    cards.forEach(el=>{if(!el.style.transform)return;el.style.transition="transform 520ms cubic-bezier(.2,.8,.2,1)";el.style.transform="translate(0,0)";el.addEventListener("transitionend",()=>{el.style.transition="";el.style.transform="";},{once:true});});
  },4000));
});
 presenceSocket.on("room:ended",d=>{multiGame=null;multiSetStatus(d?.message||"対戦は終了しました。");show("roomScreen");});
 presenceSocket.on("game:state",state=>{const previousPending=multiGame?.pending||null;const myIndex=state.players.findIndex(p=>p.socketId===presenceSocket?.id);if(state.pending&&!previousPending&&state.pending.attackerIndex!==myIndex)showBattleCue((state.players[state.pending.attackerIndex]?.name||"相手")+"の攻撃！","attack");if(state.pending?.resolving&&!previousPending?.resolving&&state.pending.targetIndex!==myIndex)showBattleCue((state.players[state.pending.targetIndex]?.name||"相手")+"が防御！","defense");multiGame=state;multiSelected.clear();multiRender();show("multiScreen");});
 presenceSocket.on("game:trade:offer",offer=>showMultiTradeOffer(offer));
}
$("enterRoomBtn").addEventListener("click",roomCreateOrJoin);
$("roomEntryBack").addEventListener("click",()=>{show("modeScreen");setModePresence("hidden");});
$("roomLobbyBack").addEventListener("click",confirmRoomExit);
$("roomStartBtn").addEventListener("click",multiStart);
$("multiUseBtn").addEventListener("click",multiUse);
$("multiPrayBtn").addEventListener("click",multiPray);
$("multiDefendBtn").addEventListener("click",multiDefend);
$("multiMiraclesBtn").addEventListener("click",multiMiracles);
$("multiHomeBtn").addEventListener("click",multiBack);
$("multiPlayedMine").addEventListener("click",()=>{if(!multiGame||multiGame.over||multiIntroRunning)return;const mine=multiGame.players.findIndex(p=>p.socketId===presenceSocket?.id);if(multiGame.turnIndex!==mine)return;if(multiGame.pending){if(multiGame.pending.targetIndex===mine)multiUse();return;}if(multiSelected.size)multiUse();});
$("multiEnemyPanel").addEventListener("click",()=>{
 const displayed=Number($("multiEnemyPanel").dataset.targetIndex);
 const mine=multiGame?.players?.findIndex(p=>p.socketId===presenceSocket?.id)??-1;
 if(!multiGame||multiGame.over||multiGame.pending||multiGame.turnIndex!==mine)return;
 const aliveTargets=multiGame.players.map((p,i)=>({p,i})).filter(v=>v.i!==mine&&v.p.alive&&v.p.hp>0).map(v=>v.i);
 if(!aliveTargets.length)return;
 // 1回目は表示中の相手を選択し、以降は右側ネームプレートを押すたび次の相手へ切り替える。
 const current=aliveTargets.includes(multiTargetIndex)?multiTargetIndex:displayed;
 const at=aliveTargets.indexOf(current);
 multiTargetIndex=multiTargetIndex===current?aliveTargets[(at+1)%aliveTargets.length]:current;
 multiRender();
});

$("startBtn").addEventListener("click",birth);$("modeBack").addEventListener("click",()=>{setModePresence(null);show("home");});$("modeRulesBtn").addEventListener("click",rules);$("trainingMode").addEventListener("click",startGame);$("hiddenMode").addEventListener("click",()=>{setModePresence("hidden");enterRoomScreen();});$("duelMode").addEventListener("click",()=>{setModePresence("duel"); $("modalTitle").textContent="真剣タイマン";$("modalBody").textContent="2人個人戦は現在準備中です。";$("modal").classList.remove("hidden");});$("homeBtn").addEventListener("click",home);$("againBtn").addEventListener("click",startGame);$("resultHomeBtn").addEventListener("click",home);
$("brandHome").addEventListener("click",e=>{e.preventDefault();home();});$("rulesBtn").addEventListener("click",rules);$("battleRulesBtn").addEventListener("click",rules);$("rulesHomeBtn").addEventListener("click",rules);
$("closeModal").addEventListener("click",()=>$("modal").classList.add("hidden"));$("modal").addEventListener("click",e=>{if(e.target===$("modal"))$("modal").classList.add("hidden");});
$("prayBtn").addEventListener("click",pray);$("useItemBtn").addEventListener("click",act);$("playedPlayer").addEventListener("click",()=>{if(game&&game.turn==="player"&&selected.size)act();});$("playedEnemy").addEventListener("click",()=>{if(game&&game.turn==="player"&&phase==="defense"&&selected.size)act();});$("miraclesBtn").addEventListener("click",miracles);
$("prophetName").addEventListener("keydown",e=>{if(e.key==="Enter")birth();});
