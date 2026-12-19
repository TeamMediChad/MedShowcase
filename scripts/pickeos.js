// ============================================================
//  Supremacy Pickeos
//  Para cambiar líderes o equipos, edita solo TEAMS.
// ============================================================

const TEAMS = {
  White: { nombre: "Team White", leader: "Cece",       btn: "white", img: "fire" },
  Black: { nombre: "Team Black", leader: "KnowJiYong", btn: "black", img: "ice"  },
};
const TEAM_KEYS = Object.keys(TEAMS);
const STORAGE_KEY = "supremacy-pick-v1";
const SPRITE = name => `../Members_sprites/${name}.png`;
const PLACEHOLDER = "../Members_sprites/Placeholder.png";

const other = team => (team === "White" ? "Black" : "White");
const leaders = new Set(TEAM_KEYS.map(k => TEAMS[k].leader));

// Participantes (de participantes.js / supremacy.js), sin huecos ni líderes
const pool = participantesArray
  .filter(p => p.participante !== "nan" && !leaders.has(p.participante))
  .sort((a, b) => a.n - b.n)
  .map(p => p.participante);
const poolSet = new Set(pool);

// ---------- Estado ----------
let state = {
  picks: { White: [], Black: [] },
  first: "White",      // quién pickea primero
};
let history = [];
let search = "";
let lastAdded = null;

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved) return;
    const seen = new Set();
    for (const t of TEAM_KEYS) {
      state.picks[t] = (saved.picks?.[t] || []).filter(n => poolSet.has(n) && !seen.has(n) && seen.add(n));
    }
    if (TEAMS[saved.first]) state.first = saved.first;
  } catch (e) { /* estado corrupto: se ignora */ }
}
function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
}
function snapshot() {
  history.push(JSON.stringify(state));
  if (history.length > 100) history.shift();
}

const totalPicks = () => state.picks.White.length + state.picks.Black.length;
const teamOf = name => TEAM_KEYS.find(t => state.picks[t].includes(name)) || null;

// Siempre alterno: pickea el equipo con menos jugadores; si empatan, el que empieza.
// Así el orden se mantiene aunque se quite a alguien de un equipo.
function currentTurn() {
  const w = state.picks.White.length;
  const b = state.picks.Black.length;
  if (w === b) return state.first;
  return w < b ? "White" : "Black";
}

// ---------- Acciones ----------
function pick(name) {
  if (!poolSet.has(name) || teamOf(name)) return;
  const team = currentTurn();
  snapshot();
  state.picks[team].push(name);
  lastAdded = name;
  commit();
  toast(`${name} → ${TEAMS[team].nombre}`);
}

function unpick(name) {
  const t = teamOf(name);
  if (!t) return;
  snapshot();
  state.picks[t] = state.picks[t].filter(n => n !== name);
  commit();
  toast(`${name} vuelve a la lista`);
}

function undo() {
  if (!history.length) return;
  state = JSON.parse(history.pop());
  commit();
  toast("Deshecho");
}

function reset() {
  if (!totalPicks()) return;
  if (!confirm("¿Reiniciar el draft? Se quitarán todos los pickeos.")) return;
  snapshot();
  state.picks = { White: [], Black: [] };
  commit();
  toast("Draft reiniciado");
}

function commit() {
  saveState();
  render();
}

// ---------- Elementos ----------
const $ = id => document.getElementById(id);
const poolEl = $("pool");
const searchEl = $("search");

function img(src, cls) {
  const el = document.createElement("img");
  el.src = src;
  el.className = cls;
  el.draggable = false;
  el.onerror = function () { this.onerror = null; this.src = PLACEHOLDER; };
  return el;
}

// Tarjetas del pool: se crean una vez y luego solo se muestran/ocultan
const cardEls = new Map();
pool.forEach(name => {
  const card = document.createElement("div");
  card.className = "card-normal";
  card.draggable = true;
  card.dataset.name = name;
  card.title = `Pickear a ${name}`;

  const inner = document.createElement("div");
  inner.className = "card-inner";
  const wrap = document.createElement("div");
  wrap.className = "supremacy-img-wrapper";
  wrap.appendChild(img(SPRITE(name), "supremacy-img"));
  const title = document.createElement("h2");
  title.className = "supremacy-title";
  title.textContent = name;
  inner.append(wrap, title);

  card.append(inner);
  cardEls.set(name, card);
  poolEl.appendChild(card);
});

// Paneles de equipo
TEAM_KEYS.forEach(t => {
  const cfg = TEAMS[t];
  const panel = $(`panel-${t}`);
  panel.classList.add(`t-${t}`);
  panel.innerHTML = `
    <div class="team-panel-inner">
      <div class="team-head" title="">
        <div class="leader-img">
          <img class="leader-bg" src="../img/Shiny war/lider-${cfg.img}.png" alt="">
        </div>
        <div class="team-meta">
          <span class="team-name">${cfg.nombre}</span>
          <span class="team-leader">Líder: ${cfg.leader}</span>
          <span class="team-count" id="count-${t}"></span>
        </div>
      </div>
      <span class="team-turn-badge">¡Su turno!</span>
      <ol class="team-list" id="list-${t}"></ol>
      <button type="button" class="team-copy ${cfg.btn}-btn" data-copy="${t}">Copiar Lista</button>
    </div>`;
  panel.querySelector(".leader-img").appendChild(img(SPRITE(cfg.leader), "leader-avatar"));
});

// ---------- Render ----------
function memberEl(name, team, i, isLeader) {
  const li = document.createElement("li");
  li.className = `member t-${team}` + (isLeader ? " is-leader" : "");
  li.dataset.name = name;
  if (!isLeader) li.draggable = true;

  const n = document.createElement("span");
  n.className = "member-n";
  n.textContent = i + 1;
  const name_ = document.createElement("span");
  name_.className = "member-name";
  name_.textContent = name;
  li.append(n, img(SPRITE(name), "member-img"), name_);

  if (isLeader) {
    const tag = document.createElement("span");
    tag.className = "member-tag";
    tag.textContent = "L";
    tag.title = "Líder";
    li.appendChild(tag);
  } else {
    const x = document.createElement("button");
    x.type = "button";
    x.className = "member-remove";
    x.title = `Quitar a ${name}`;
    x.addEventListener("click", () => unpick(name));
    li.appendChild(x);
  }
  if (name === lastAdded) li.classList.add("pop");
  return li;
}

function render() {
  const turn = currentTurn();
  const n = totalPicks();
  const remaining = pool.length - n;

  // Controles
  const firstBtn = $("btn-first");
  firstBtn.textContent = `Empieza: ${state.first}`;
  firstBtn.disabled = n > 0;
  firstBtn.title = n > 0 ? "Solo se puede cambiar antes del primer pick" : "Cambiar qué equipo pickea primero";
  $("btn-undo").disabled = history.length === 0;
  $("btn-reset").disabled = n === 0;

  // Paneles
  TEAM_KEYS.forEach(t => {
    const panel = $(`panel-${t}`);
    panel.classList.toggle("active", t === turn && remaining > 0);

    const list = $(`list-${t}`);
    list.replaceChildren(memberEl(TEAMS[t].leader, t, 0, true));
    state.picks[t].forEach((name, i) => list.appendChild(memberEl(name, t, i + 1, false)));
    const total = state.picks[t].length + 1;
    $(`count-${t}`).textContent = `${total} jugador${total === 1 ? "" : "es"}`;
    if (lastAdded && state.picks[t].includes(lastAdded)) {
      list.querySelector(".pop")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  });
  lastAdded = null;

  // Pool
  TEAM_KEYS.forEach(t => poolEl.classList.toggle(`t-${t}`, t === turn));
  const q = search.trim().toLowerCase();
  let visible = 0;
  let first = null;
  pool.forEach(name => {
    const card = cardEls.get(name);
    const show = !teamOf(name) && (!q || name.toLowerCase().includes(q));
    card.classList.toggle("hidden", !show);
    card.classList.remove("first-match");
    if (show) { visible++; if (!first) first = card; }
  });
  if (q && first) first.classList.add("first-match");

  $("pool-count").textContent = `Disponibles: ${remaining} de ${pool.length}`;
  const empty = $("pool-empty");
  empty.classList.toggle("hidden", visible > 0);
  empty.textContent = remaining === 0
    ? "¡Todos los participantes tienen equipo!"
    : `Nadie coincide con "${search.trim()}"`;
}

// ---------- Eventos ----------
poolEl.addEventListener("click", e => {
  const card = e.target.closest(".card-normal");
  if (!card) return;
  pick(card.dataset.name);
});

$("btn-first").addEventListener("click", () => {
  if (totalPicks()) return;
  state.first = other(state.first);
  commit();
});
$("btn-undo").addEventListener("click", undo);
$("btn-reset").addEventListener("click", reset);

searchEl.addEventListener("input", () => { search = searchEl.value; render(); });
searchEl.addEventListener("keydown", e => {
  if (e.key === "Enter") {
    const first = poolEl.querySelector(".card-normal.first-match");
    if (first) {
      pick(first.dataset.name);
      searchEl.value = search = "";
      render();
    }
  } else if (e.key === "Escape") {
    searchEl.value = search = "";
    render();
    searchEl.blur();
  }
});

document.addEventListener("keydown", e => {
  const typing = ["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName);
  if (e.key === "/" && !typing) {
    e.preventDefault();
    searchEl.focus();
  } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && (!typing || !searchEl.value)) {
    e.preventDefault();
    undo();
  }
});

// Copiar lista
document.querySelectorAll("[data-copy]").forEach(btn => btn.addEventListener("click", () => {
  const t = btn.dataset.copy;
  const names = [TEAMS[t].leader, ...state.picks[t]];
  const texto = names.map((n, i) => `${i + 1}.- ${n}${i === 0 ? " (L)" : ""}`).join("\n") + "\n";
  navigator.clipboard.writeText(texto).then(() => {
    btn.textContent = "¡Copiado!";
    setTimeout(() => (btn.textContent = "Copiar Lista"), 1200);
  });
}));

// Arrastrar y soltar
let dragName = null;
document.addEventListener("dragstart", e => {
  const el = e.target.closest?.(".card-normal, .member:not(.is-leader)");
  if (!el) return;
  dragName = el.dataset.name;
  e.dataTransfer.setData("text/plain", dragName);
  e.dataTransfer.effectAllowed = "move";
  el.classList.add("dragging");
});
document.addEventListener("dragend", e => {
  e.target.classList?.remove("dragging");
  dragName = null;
  document.querySelectorAll(".drag-over").forEach(el => el.classList.remove("drag-over"));
});

function dropZone(el, onDrop, accepts = () => true) {
  let depth = 0;
  el.addEventListener("dragenter", e => {
    if (!dragName || !accepts()) return;
    e.preventDefault();
    depth++;
    el.classList.add("drag-over");
  });
  el.addEventListener("dragover", e => {
    if (!dragName || !accepts()) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  });
  el.addEventListener("dragleave", () => {
    if (--depth <= 0) { depth = 0; el.classList.remove("drag-over"); }
  });
  el.addEventListener("drop", e => {
    e.preventDefault();
    depth = 0;
    el.classList.remove("drag-over");
    const name = e.dataTransfer.getData("text/plain") || dragName;
    if (name) onDrop(name);
  });
}
// Solo se puede soltar en el equipo que tiene el turno
TEAM_KEYS.forEach(t => dropZone($(`panel-${t}`), pick, () => !teamOf(dragName) && currentTurn() === t));
dropZone(document.querySelector(".pool-wrap"), unpick, () => !!teamOf(dragName));

// Toast
let toastTimer = null;
function toast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 1600);
}

// Altura de la barra para que los paneles fijos queden debajo
const bar = $("draft-bar");
const syncBar = () => document.documentElement.style.setProperty("--bar-h", `${bar.offsetHeight}px`);
new ResizeObserver(syncBar).observe(bar);

// El fondo empieza debajo de la barra de navegación y sube con ella al hacer scroll
const nav = document.querySelector(".topnav");
const fixedBg = document.querySelector(".fixed-background");
const syncBg = () => {
  const navBottom = Math.max(0, nav.getBoundingClientRect().bottom);
  fixedBg.style.top = `${navBottom}px`;
};
window.addEventListener("scroll", syncBg, { passive: true });
window.addEventListener("resize", syncBg);
syncBg();

loadState();
render();
