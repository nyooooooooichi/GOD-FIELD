const $ = (id) => document.getElementById(id);
const CARD_LIBRARY = [
  { id:"strike", name:"剣撃", type:"attack", label:"ATTACK", icon:"⚔", desc:"相手に6ダメージ。", power:6 },
  { id:"heavy", name:"重撃", type:"attack", label:"ATTACK", icon:"🗡", desc:"相手に9ダメージ。", power:9 },
  { id:"guard", name:"守護", type:"defense", label:"DEFENSE", icon:"🛡", desc:"次に受けるダメージを5軽減。", power:5 },
  { id:"heal", name:"生命の雫", type:"heal", label:"RECOVERY", icon:"✚", desc:"自分のHPを7回復。", power:7 },
  { id:"flare", name:"神火", type:"special", label:"DIVINE", icon:"✧", desc:"相手に12ダメージ。", power:12 },
  { id:"drain", name:"魂吸収", type:"special", label:"DIVINE", icon:"☼", desc:"相手に5ダメージ、自分を5回復。", power:5 }
];
let state;

function drawCard() { return { ...CARD_LIBRARY[Math.floor(Math.random() * CARD_LIBRARY.length)], uid: crypto.randomUUID() }; }
function newGame() {
  state = { playerHp:30, enemyHp:30, hand:Array.from({length:5},drawCard), shield:0, enemyShield:0, turn:"player", over:false, selected:null };
  $("intro").classList.add("hidden");
  $("battle").classList.remove("hidden");
  log("冥界の使徒が立ちはだかった。あなたのターンです。");
  render();
}
function log(message) { $("battleLog").querySelector("p").textContent = message; }
function render() {
  $("playerHpText").textContent = state.playerHp;
  $("enemyHpText").textContent = state.enemyHp;
  $("playerHpBar").style.width = Math.max(0,state.playerHp/30*100)+"%";
  $("enemyHpBar").style.width = Math.max(0,state.enemyHp/30*100)+"%";
  $("playerStatus").textContent = state.shield ? "守護の力が "+state.shield+" 残っている。" : "戦況を見極めよう。";
  $("enemyStatus").textContent = state.enemyShield ? "防御力 "+state.enemyShield+"。" : "次の一手をうかがっている。";
  $("turnLabel").textContent = state.over ? "BATTLE END" : state.turn === "player" ? "YOUR TURN" : "CPU TURN";
  $("handCount").textContent = state.hand.length+" CARDS";
  $("endTurnBtn").disabled = state.turn !== "player" || state.over;
  $("actionHint").textContent = state.over ? (state.playerHp > 0 ? "勝利！" : "敗北……") : state.turn === "player" ? "カードを1枚選んでください。" : "相手の行動を待っています。";
  $("hand").innerHTML = "";
  state.hand.forEach(card => {
    const button = document.createElement("button");
    button.className = "card "+card.type;
    button.disabled = state.turn !== "player" || state.over;
    button.innerHTML = '<span class="card-type"></span><span class="card-icon"></span><strong></strong><small></small>';
    button.querySelector(".card-type").textContent = card.label;
    button.querySelector(".card-icon").textContent = card.icon;
    button.querySelector("strong").textContent = card.name;
    button.querySelector("small").textContent = card.desc;
    button.addEventListener("click", () => playCard(card.uid));
    $("hand").appendChild(button);
  });
}
function takeDamage(target, amount) {
  const shieldKey = target === "player" ? "shield" : "enemyShield";
  const hpKey = target === "player" ? "playerHp" : "enemyHp";
  const blocked = Math.min(state[shieldKey], amount);
  state[shieldKey] -= blocked;
  state[hpKey] = Math.max(0, state[hpKey] - (amount - blocked));
  return amount - blocked;
}
function playCard(uid) {
  if (state.turn !== "player" || state.over) return;
  const index = state.hand.findIndex(card => card.uid === uid);
  if (index < 0) return;
  const card = state.hand.splice(index,1)[0];
  let message = "あなたは「"+card.name+"」を使った。";
  if (card.type === "attack") message += " "+takeDamage("enemy",card.power)+"ダメージ！";
  if (card.type === "defense") { state.shield += card.power; message += " 守護を得た。"; }
  if (card.type === "heal") { const before=state.playerHp; state.playerHp=Math.min(30,state.playerHp+card.power); message += " HPが"+(state.playerHp-before)+"回復。"; }
  if (card.id === "flare") message += " "+takeDamage("enemy",card.power)+"ダメージ！";
  if (card.id === "drain") { message += " "+takeDamage("enemy",card.power)+"ダメージ！"; const before=state.playerHp; state.playerHp=Math.min(30,state.playerHp+5); message += " HPが"+(state.playerHp-before)+"回復。"; }
  log(message);
  checkEnd();
  if (!state.over) { state.hand.push(drawCard()); render(); }
}
function checkEnd() {
  if (state.playerHp <= 0 || state.enemyHp <= 0) {
    state.over = true;
    log(state.enemyHp <= 0 ? "勝利！冥界の使徒を打ち破った。" : "敗北……あなたは力尽きた。");
    render();
    const button=document.createElement("button"); button.className="primary-btn"; button.textContent="もう一度戦う"; button.style.marginTop="16px"; button.onclick=newGame; $("battle").appendChild(button);
    return true;
  }
  return false;
}
function endTurn() {
  if (state.turn !== "player" || state.over) return;
  state.turn="enemy"; render();
  setTimeout(() => {
    if (state.over) return;
    const choices = [
      { kind:"attack", power:Math.random()<.35?9:6 },
      { kind:"defense", power:5 },
      { kind:"heal", power:7 }
    ];
    let action=choices[Math.floor(Math.random()*choices.length)];
    let message="冥界の使徒は";
    if(action.kind==="attack") message+="攻撃した。 "+takeDamage("player",action.power)+"ダメージを受けた。";
    if(action.kind==="defense"){state.enemyShield+=action.power;message+="守りを固めた。";}
    if(action.kind==="heal"){const before=state.enemyHp;state.enemyHp=Math.min(30,state.enemyHp+action.power);message+="HPを"+(state.enemyHp-before)+"回復した。";}
    log(message);
    if(checkEnd()) return;
    state.hand.push(drawCard());
    if(state.hand.length>7) state.hand.shift();
    state.turn="player"; render();
  },850);
}
$("startBtn").addEventListener("click",newGame);
$("endTurnBtn").addEventListener("click",endTurn);
$("rulesBtn").addEventListener("click",()=>{$("modalTitle").textContent="基本ルール";$("modalBody").innerHTML="<p>手札からカードを1枚使用して行動します。攻撃カードは相手のHPを減らし、防御カードは次に受けるダメージを軽減。回復カードでHPを戻せます。</p><ul><li>HPが0になると敗北。</li><li>カードを使ったらターン終了を押します。</li><li>ターン終了後、相手が行動します。</li></ul><p>※これは開発初期のテストルールです。原作の全カード・効果・進行ルールは今後段階的に実装します。</p>";$("modal").classList.remove("hidden");});
$("closeModal").addEventListener("click",()=>$("modal").classList.add("hidden"));
$("modal").addEventListener("click",e=>{if(e.target===$("modal"))$("modal").classList.add("hidden");});
