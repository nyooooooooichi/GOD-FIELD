const $ = (id) => document.getElementById(id);
const CARD_LIBRARY = [
  { id:"strike", name:"剣撃", type:"attack", label:"ATTACK", icon:"⚔", desc:"相手に6ダメージ。", power:6 },
  { id:"heavy", name:"重撃", type:"attack", label:"ATTACK", icon:"🗡", desc:"相手に9ダメージ。", power:9 },
  { id:"guard", name:"守護", type:"defense", label:"DEFENSE", icon:"🛡", desc:"次に受けるダメージを5軽減。", power:5 },
  { id:"heal", name:"生命の雫", type:"heal", label:"RECOVERY", icon:"✚", desc:"自分のHPを7回復。", power:7 },
  { id:"flare", name:"神火", type:"special", label:"DIVINE", icon:"✧", desc:"相手に12ダメージ。", power:12 },
  { id:"drain", name:"魂吸収", type:"special", label:"DIVINE", icon:"☼", desc:"相手に5ダメージ、自分を5回復。", power:5 }
];
let state = null;
let cpuTimer = null;

function drawCard() {
  const card = CARD_LIBRARY[Math.floor(Math.random() * CARD_LIBRARY.length)];
  return { ...card, uid: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()) };
}
function showScreen(screen) {
  ["home","battle","result"].forEach(id => $(id).classList.toggle("hidden", id !== screen));
}
function openHome() {
  clearTimeout(cpuTimer);
  showScreen("home");
  document.body.classList.remove("battle-mode");
}
function newGame() {
  const enteredName = $("prophetName")?.value.trim();
  const playerName = enteredName || "預言者";
  if ($("playerNameDisplay")) $("playerNameDisplay").textContent = playerName;
  clearTimeout(cpuTimer);
  state = { playerHp:30, enemyHp:30, hand:Array.from({length:5},drawCard), shield:0, enemyShield:0, turn:"player", over:false, selected:null };
  showScreen("battle");
  document.body.classList.add("battle-mode");
  $("result").classList.add("hidden");
  $("battleLog").textContent = "冥界の使徒が立ちはだかった。";
  render();
  animateBanner("BATTLE START");
}
function animateBanner(message) {
  const banner = $("battleBanner");
  banner.textContent = message;
  banner.classList.remove("show");
  void banner.offsetWidth;
  banner.classList.add("show");
  setTimeout(() => banner.classList.remove("show"), 1000);
}
function render() {
  if (!state) return;
  $("playerHpText").textContent = state.playerHp;
  $("enemyHpText").textContent = state.enemyHp;
  $("playerHpBar").style.width = Math.max(0,state.playerHp/30*100)+"%";
  $("enemyHpBar").style.width = Math.max(0,state.enemyHp/30*100)+"%";
  $("playerStatus").textContent = state.shield ? "守護 "+state.shield : "挑戦者";
  $("enemyStatus").textContent = state.enemyShield ? "防御 "+state.enemyShield : "冥界の使徒";
  $("turnLabel").textContent = state.over ? "BATTLE END" : state.turn === "player" ? "あなたのターン" : "相手のターン";
  $("handCount").textContent = state.hand.length+"枚";
  $("endTurnBtn").disabled = state.turn !== "player" || state.over;
  $("actionHint").textContent = state.over ? "対戦終了" : state.turn === "player" ? "カードを選択してください" : "相手の行動中…";
  $("hand").replaceChildren();
  state.hand.forEach(card => {
    const button = document.createElement("button");
    button.className = "card "+card.type;
    button.disabled = state.turn !== "player" || state.over;
    const type = document.createElement("span"); type.className="card-type"; type.textContent=card.label;
    const icon = document.createElement("span"); icon.className="card-icon"; icon.textContent=card.icon;
    const name = document.createElement("strong"); name.textContent=card.name;
    const desc = document.createElement("small"); desc.textContent=card.desc;
    button.append(type,icon,name,desc);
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
  if (!state || state.turn !== "player" || state.over) return;
  const index = state.hand.findIndex(card => card.uid === uid);
  if (index < 0) return;
  const card = state.hand.splice(index,1)[0];
  $("battle").classList.remove("hit-flash");
  void $("battle").offsetWidth;
  $("battle").classList.add("hit-flash");
  let message = "あなたは「"+card.name+"」を使用。";
  if (card.type === "attack" || card.id === "flare") message += " "+takeDamage("enemy",card.power)+"ダメージ！";
  if (card.type === "defense") { state.shield += card.power; message += " 防御力が上昇。"; }
  if (card.type === "heal") { const before=state.playerHp; state.playerHp=Math.min(30,state.playerHp+card.power); message += " HP "+(state.playerHp-before)+"回復。"; }
  if (card.id === "drain") { message += " "+takeDamage("enemy",card.power)+"ダメージ！"; const before=state.playerHp; state.playerHp=Math.min(30,state.playerHp+5); message += " HP "+(state.playerHp-before)+"回復。"; }
  $("battleLog").textContent = message;
  if (checkEnd()) return;
  state.hand.push(drawCard());
  render();
}
function finishGame(won) {
  state.over = true;
  render();
  $("resultTitle").textContent = won ? "勝利" : "敗北";
  $("resultText").textContent = won ? "冥界の使徒を打ち破った。" : "あなたは力尽きた。";
  $("result").classList.remove("hidden");
  animateBanner(won ? "VICTORY" : "DEFEAT");
}
function checkEnd() {
  if (state.playerHp <= 0 || state.enemyHp <= 0) {
    finishGame(state.enemyHp <= 0);
    return true;
  }
  return false;
}
function endTurn() {
  if (!state || state.turn !== "player" || state.over) return;
  state.turn="enemy"; render();
  cpuTimer = setTimeout(() => {
    if (!state || state.over) return;
    const choices = [
      { kind:"attack", power:Math.random()<.35?9:6 },
      { kind:"defense", power:5 },
      { kind:"heal", power:7 }
    ];
    const action=choices[Math.floor(Math.random()*choices.length)];
    let message="冥界の使徒は";
    if(action.kind==="attack") message+="攻撃。 "+takeDamage("player",action.power)+"ダメージ！";
    if(action.kind==="defense"){state.enemyShield+=action.power;message+="守りを固めた。";}
    if(action.kind==="heal"){const before=state.enemyHp;state.enemyHp=Math.min(30,state.enemyHp+action.power);message+="HPを"+(state.enemyHp-before)+"回復。";}
    $("battleLog").textContent=message;
    if(checkEnd()) return;
    state.hand.push(drawCard());
    if(state.hand.length>7) state.hand.shift();
    state.turn="player"; render();
  },700);
}
$("startBtn").addEventListener("click",newGame);
$("homeBtn").addEventListener("click",openHome);
$("endTurnBtn").addEventListener("click",endTurn);
$("againBtn").addEventListener("click",newGame);
$("resultHomeBtn").addEventListener("click",openHome);
$("rulesHomeBtn").addEventListener("click",()=>$("rulesBtn").click());
$("prophetName")?.addEventListener("keydown",e=>{if(e.key==="Enter")newGame();});
$("brandHome").addEventListener("click",e=>{e.preventDefault();openHome();});
$("rulesBtn").addEventListener("click",()=>{
  $("modalTitle").textContent="基本ルール";
  $("modalBody").innerHTML="<p>このバージョンは操作・画面演出を整えた開発版です。カードを使用し、ターン終了で相手の行動に移ります。</p><ul><li>HPが0になると勝敗が決まります。</li><li>防御カードは次に受けるダメージを軽減します。</li><li>回復カードでHPを回復できます。</li></ul><p>※原作の全カード・数値・イベントはまだ再現されていません。</p>";
  $("modal").classList.remove("hidden");
});
$("closeModal").addEventListener("click",()=>$("modal").classList.add("hidden"));
$("modal").addEventListener("click",e=>{if(e.target===$("modal"))$("modal").classList.add("hidden");});
document.addEventListener("keydown",e=>{if(e.key==="Escape")$("modal").classList.add("hidden");});
