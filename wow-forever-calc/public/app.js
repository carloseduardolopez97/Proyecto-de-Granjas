import {
  crearIndice,
  crearCalculadora,
  estadoInicial,
  esCrafteable,
  formatPrecio,
  formatPorcentaje,
  generarCSV,
} from "./calc.js";

const CLAVE = "wowforever-calc-v1";

const CATEGORIAS = {
  Reagents: "Reactivos",
  Bags: "Bolsas",
  "Specialty Bags": "Bolsas especiales",
  Belts: "Cinturones",
  Bracers: "Brazales",
  Camping: "Campamento",
  Cloaks: "Capas",
  "Dressed for the Occasion": "Ropa de ocasión",
  Gloves: "Guantes",
  Hoods: "Capuchas",
  Leggings: "Pantalones",
  Shoes: "Calzado",
  Spaulders: "Hombreras",
  "Robes and Vests": "Túnicas y jubones",
  Shirts: "Camisas",
  Miscellaneous: "Varios",
  "Off-Hands": "Manos izquierdas",
  "Runed Enchanting Rods": "Varas rúnicas",
  "Wizard Oils": "Aceites de mago",
  "Chest Enchants":  "Enc. de pecho",
  "Bracer Enchants": "Enc. de brazales",
  "Glove Enchants":  "Enc. de guantes",
  "Boots Enchants":  "Enc. de botas",
  "Two-Handed Weapon Enchants": "Enc. arma 2 manos",
  "Weapon Enchants": "Enc. de arma",
  "Shield Enchants": "Enc. de escudo",
  "Off-Hand Enchants": "Enc. mano izq.",
  "Amulet Enchants": "Enc. de amuleto",
  "Cloak Enchants":  "Enc. de capa",
  Relics:    "Reliquias",
  Curios:    "Curiosidades",
  Staves:    "Bastones",
  Wands:     "Varitas",
  // Cocina
  "Everyday Meals": "Comidas del día",
  "Agility Food": "Comida de Agilidad",
  "Strength Food": "Comida de Fuerza",
  "Stamina Food": "Comida de Aguante",
  "Intellect Food": "Comida de Intelecto",
  "Armor Food": "Comida de Armadura",
  "Attack Power Food": "Comida de Poder de Ataque",
  "Combat Prowess Food": "Comida de Destreza en combate",
  "Spell Damage Food": "Comida de Daño de Hechizo",
  "Delightful Drinks": "Bebidas deliciosas",
  "Soothing Drinks": "Bebidas calmantes",
  "Fisherman's Delights": "Delicias del pescador",
  "Miscellaneous Cuisines": "Cocina variada",
  "Winter Veil Treats": "Golosinas del Día del Velo de Invierno",
  Other: "Otros",
  // Herrería — armaduras
  "Mail Chestguards": "Petos de mallas", "Mail Gauntlets": "Guanteletes de mallas",
  "Mail Legguards": "Grebas de mallas",  "Mail Boots": "Botas de mallas",
  "Mail Helmets": "Yelmos de mallas",    "Mail Belts": "Cinturones de mallas",
  "Mail Pauldrons": "Hombreras de mallas","Mail Bracers": "Brazales de mallas",
  "Plate Boots": "Botas de placas",      "Plate Gauntlets": "Guanteletes de placas",
  "Plate Legguards": "Grebas de placas", "Plate Pauldrons": "Hombreras de placas",
  "Plate Chestguards": "Petos de placas","Plate Helmets": "Yelmos de placas",
  "Plate Belts": "Cinturones de placas", "Plate Bracers": "Brazales de placas",
  // Herrería — armas
  "One-Handed Maces": "Mazas a 1 mano",  "Two-Handed Maces": "Mazas a 2 manos",
  "One-Handed Swords": "Espadas a 1 mano","Two-Handed Swords": "Espadas a 2 manos",
  "One-Handed Axes": "Hachas a 1 mano",  "Two-Handed Axes": "Hachas a 2 manos",
  Daggers: "Dagas",  Polearms: "Armas de asta",
  "Fist Weapons": "Armas de puño",        Thrown: "Proyectiles",
  Shields: "Escudos",
  // Herrería — consumibles y materiales
  "Weapon Stones": "Piedras de arma",
  "Inert Enchanting Rods": "Varas de enc. inertes",
  Miscellaneous: "Varios",
  Reagents: "Reactivos",
  Camping: "Campamento",
  // Minería
  "Smelted Bars": "Barras fundidas",
  "Mining Nodes": "Nodos de minería",
  Special: "Especiales",
};

const CAT_EMOJI = {
  Reagents: "🧪",    Bags: "👜",          "Specialty Bags": "🎒",
  Belts: "🪢",       Bracers: "💪",        Camping: "⛺",
  Cloaks: "🧥",      "Dressed for the Occasion": "🎀",
  Gloves: "🧤",      Hoods: "🎩",          Leggings: "👖",
  Shoes: "👟",       Spaulders: "🦾",      "Robes and Vests": "👘",
  Shirts: "👔",      Miscellaneous: "📦",  "Off-Hands": "🗒️",
  "Runed Enchanting Rods": "🪄",
  "Wizard Oils": "🧴",
  "Chest Enchants": "🛡️",  "Bracer Enchants": "💪",
  "Glove Enchants": "🧤",   "Boots Enchants": "👢",
  "Two-Handed Weapon Enchants": "⚔️", "Weapon Enchants": "🗡️",
  "Shield Enchants": "🔰",   "Off-Hand Enchants": "🗒️",
  "Amulet Enchants": "📿",   "Cloak Enchants": "🧥",
  Relics: "🏺",  Curios: "🔮",  Staves: "🪄",  Wands: "✨",
  "Everyday Meals": "🍽️",
  "Agility Food": "🏃",          "Strength Food": "💪",
  "Stamina Food": "❤️",          "Intellect Food": "🧠",
  "Armor Food": "🛡️",            "Attack Power Food": "⚔️",
  "Combat Prowess Food": "🗡️",   "Spell Damage Food": "🔮",
  "Delightful Drinks": "🥂",     "Soothing Drinks": "🍵",
  "Fisherman's Delights": "🐟",  "Miscellaneous Cuisines": "🧑‍🍳",
  "Winter Veil Treats": "🎄",    Other: "📦",
  // Herrería — armaduras mallas
  "Mail Chestguards": "⛓️","Mail Gauntlets": "⛓️","Mail Legguards": "⛓️","Mail Boots": "⛓️",
  "Mail Helmets": "⛓️","Mail Belts": "⛓️","Mail Pauldrons": "⛓️","Mail Bracers": "⛓️",
  // Herrería — armaduras placa
  "Plate Boots": "🛡️","Plate Gauntlets": "🛡️","Plate Legguards": "🛡️","Plate Pauldrons": "🛡️",
  "Plate Chestguards": "🛡️","Plate Helmets": "🛡️","Plate Belts": "🛡️","Plate Bracers": "🛡️",
  // Herrería — armas
  "One-Handed Maces": "🔨","Two-Handed Maces": "🪓","One-Handed Swords": "🗡️","Two-Handed Swords": "⚔️",
  "One-Handed Axes": "🪓","Two-Handed Axes": "🪓",
  Daggers: "🗡️", Polearms: "🏹", "Fist Weapons": "👊", Thrown: "🎯",
  Shields: "🛡️",
  // Herrería — consumibles
  "Weapon Stones": "🪨", "Inert Enchanting Rods": "🪄",
  Miscellaneous: "📦", Reagents: "🧪", Camping: "⛺",
  // Minería
  "Smelted Bars": "🔩", "Mining Nodes": "⛏️", Special: "✨",
};

const ORIGEN     = { "Recipe (item)": "Receta (objeto)", Trainer: "Entrenador", "With the profession": "Con la profesión" };
const CAMBIO     = { "New in Forever": "Nuevo", "Changed from Classic": "Cambiado" };
const OTRAS_PROF = { alchemy: "Alquimia", leatherworking: "Peletería", mining: "Minería", blacksmithing: "Herrería", engineering: "Ingeniería" };
const ALL_PROFS  = ["enchanting", "tailoring", "cooking", "blacksmithing", "mining"];
const VERIF      = { verificado: "Verificado (2 fuentes)", parcial: "Parcial", revisar: "Revisar" };

const $   = (sel, raiz = document) => raiz.querySelector(sel);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );
const normalizar = (s) =>
  String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Búsqueda multi-token (AND): cada palabra del query debe aparecer en alguno de los textos. */
const matchTokens = (query, ...textos) => {
  const tokens = normalizar(query).split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const norms = textos.map((t) => normalizar(t || ""));
  return tokens.every((tok) => norms.some((n) => n.includes(tok)));
};
const fmtNum = (x) =>
  Number.isInteger(x) ? String(x) : x.toLocaleString("es-VE", { maximumFractionDigits: 2 });

let datos, indice, calc, calcCompra, calcCraftear;
let estado = estadoInicial();

const ui = {
  tab: "tailoring",
  cats:    Object.fromEntries(ALL_PROFS.map((p) => [p, ""])),
  qs:      Object.fromEntries(ALL_PROFS.map((p) => [p, ""])),
  matQs:   Object.fromEntries(ALL_PROFS.map((p) => [p, ""])),
  skills:  Object.fromEntries(ALL_PROFS.map((p) => [p, null])),
  ok:      Object.fromEntries(ALL_PROFS.map((p) => [p, false])),
  gana:    Object.fromEntries(ALL_PROFS.map((p) => [p, false])),
  ordenes: Object.fromEntries(ALL_PROFS.map((p) => [p, { clave: "skill", dir: 1 }])),
  abiertas: new Set(),
  veces: 1,
  matAbiertos: new Set(),   // item IDs con panel de uso expandido en sidebar
  resaltada:   { prof: null, id: null }, // receta resaltada desde sidebar
};

// ── persistencia ──────────────────────────────────────────────────────────────
function cargarEstado() {
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE) || "null");
    if (g) estado = { ...estadoInicial(), ...g };
  } catch { /* estado corrupto: ignorar */ }
}
function guardarEstado() {
  localStorage.setItem(CLAVE, JSON.stringify(estado));
}

// ── helpers ───────────────────────────────────────────────────────────────────
const nombreItem   = (id) => indice.items.get(id)?.name_es || indice.items.get(id)?.name_en || `#${id}`;
const nombreItemEn = (id) => indice.items.get(id)?.name_en || "";
const habilidadBase = (r) => r.skill.orange ?? r.skill.yellow ?? 0;
function inputPrecio(clave, cobre) {
  const g = cobre == null ? "" : Math.floor(cobre / 10000);
  const s = cobre == null ? "" : Math.floor((cobre % 10000) / 100);
  const c = cobre == null ? "" : cobre % 100;
  return `<span class="precio-gsc">
    <label class="coin-label">
      <span class="coin coin-g" title="Oro">g</span>
      <input type="number" min="0" step="1" class="precio-g"
        data-key="${clave}" data-coin="g"
        value="${cobre == null ? "" : g}" placeholder="0" />
    </label>
    <label class="coin-label">
      <span class="coin coin-s" title="Plata">s</span>
      <input type="number" min="0" max="99" step="1" class="precio-s"
        data-key="${clave}" data-coin="s"
        value="${cobre == null ? "" : s}" placeholder="0" />
    </label>
    <label class="coin-label">
      <span class="coin coin-c" title="Cobre">c</span>
      <input type="number" min="0" max="99" step="1" class="precio-c"
        data-key="${clave}" data-coin="c"
        value="${cobre == null ? "" : c}" placeholder="0" />
    </label>
  </span>`;
}

// Crea un estado donde todos los items crafteables tienen el modo forzado.
// Items sin receta (materias primas) no están en indice.productores y conservan
// su modo natural (auto → comprar si tienen precio).
function estadoForzado(modo) {
  const modos = {};
  for (const [id] of indice.productores) modos[id] = modo;
  return { ...estado, modos };
}

// ── sidebar: materias primas ──────────────────────────────────────────────────
function materiasDeProfesion(prof) {
  const usados = new Set();
  for (const r of indice.lista) {
    if (r.profession !== prof) continue;
    for (const g of r.reagents) usados.add(g.item_id);
  }

  const materias   = []; // sin receta propia
  const crafteados = []; // se pueden craftear dentro de Enc/Sas
  const externos   = []; // crafteados por otra profesión

  for (const id of usados) {
    const it = indice.items.get(id);
    if (!it) continue;
    if (it.crafted_by_other_profession) externos.push(id);
    else if (esCrafteable(indice, id))  crafteados.push(id);
    else                                 materias.push(id);
  }

  const sortNom = (a, b) => normalizar(nombreItem(a)).localeCompare(normalizar(nombreItem(b)), "es");
  materias.sort(sortNom);
  externos.sort(sortNom);
  crafteados.sort(sortNom);
  return { materias, externos, crafteados };
}

function renderMateriales(prof, listaRecetas) {
  const q    = normalizar(ui.matQs[prof] || "");
  const body = $(`#mat-body-${prof}`);
  if (!body) return;

  const prog = $(`#mat-prog-${prof}`);

  if (q) {
    // ── Búsqueda global: todos los oficios ──────────────────────────────────
    const filtrados = getAllMatItemIds().filter(
      (id) => matchTokens(q, nombreItem(id), nombreItemEn(id))
    );
    if (prog) prog.textContent = `${filtrados.length} resultado${filtrados.length !== 1 ? "s" : ""}`;
    body.innerHTML = filtrados.length
      ? filtrados.map((id) => htmlItemMat(id, prof, true)).join("")
      : `<p class="mat-vacio">Sin resultados para "${esc(q)}".</p>`;
    return;
  }

  // ── Vista normal: solo materiales usados en recetas visibles ─────────────
  const usadosEnVista = new Set();
  if (listaRecetas && listaRecetas.length) {
    for (const { r } of listaRecetas)
      for (const g of r.reagents) usadosEnVista.add(g.item_id);
  } else {
    // Si no hay lista (p.ej. al iniciar), mostrar todos los materiales de la profesión
    for (const r of indice.lista) {
      if (r.profession !== prof) continue;
      for (const g of r.reagents) usadosEnVista.add(g.item_id);
    }
  }

  const sortNom = (a, b) => normalizar(nombreItem(a)).localeCompare(normalizar(nombreItem(b)), "es");
  const materias   = [...usadosEnVista].filter(id => {
    const it = indice.items.get(id);
    return it && !it.crafted_by_other_profession && !esCrafteable(indice, id);
  }).sort(sortNom);
  const crafteados = [...usadosEnVista].filter(id => {
    const it = indice.items.get(id);
    return it && !it.crafted_by_other_profession && esCrafteable(indice, id);
  }).sort(sortNom);
  const externos   = [...usadosEnVista].filter(id => {
    const it = indice.items.get(id);
    return it && it.crafted_by_other_profession;
  }).sort(sortNom);

  const todos = [...materias, ...externos, ...crafteados];
  const conPrecio = todos.filter(id => estado.precios[id] != null).length;
  if (prog) prog.textContent = todos.length ? `${conPrecio}/${todos.length} con precio` : "";

  const grupo = (titulo, ids) => {
    if (!ids.length) return "";
    return `<div class="mat-seccion">${titulo}</div>` + ids.map((id) => htmlItemMat(id, prof, false)).join("");
  };

  const html = [
    grupo("Materias primas", materias),
    grupo("Crafteables aquí", crafteados),
    grupo("Otras profesiones", externos),
  ].join("");
  body.innerHTML = html || `<p class="mat-vacio">No hay ingredientes para las recetas visibles.</p>`;
}

const PROFS_CFG = [
  { prof: "tailoring",     emoji: "🧵", label: "Sastrería"    },
  { prof: "enchanting",    emoji: "✨", label: "Encantamiento" },
  { prof: "cooking",       emoji: "🍖", label: "Cocina"        },
  { prof: "blacksmithing", emoji: "⚒️", label: "Herrería"     },
  { prof: "mining",        emoji: "⛏️", label: "Minería"      },
];

/** Panel de uso del ingrediente — muestra recetas de TODOS los oficios, agrupadas */
function htmlUsoPanel(id) {
  let total = 0;
  const grupos = PROFS_CFG.map(({ prof, emoji, label }) => {
    const recetas = indice.lista.filter(
      (r) => r.profession === prof && r.reagents.some((g) => g.item_id === id)
    );
    if (!recetas.length) return "";
    total += recetas.length;
    const filas = recetas.map((r) => {
      const qty = r.reagents.find((g) => g.item_id === id)?.qty ?? 1;
      const a   = calc.analizar(r.id);
      const costoStr = a.costo    != null ? formatPrecio(a.costo)    : "—";
      const ganStr   = a.ganancia != null
        ? `<span class="${a.ganancia > 0 ? "ok" : a.ganancia < 0 ? "mal" : "suave"}">${formatPrecio(a.ganancia)}</span>`
        : "—";
      const activa = ui.resaltada.prof === prof && ui.resaltada.id === r.id;
      return `<div class="mat-uso-receta${activa ? " activa" : ""}"
        data-uso-receta-id="${r.id}" data-uso-prof="${prof}">
        <span class="mat-uso-nom">${esc(r.name_es)}</span>
        <span class="mat-uso-det">×${qty} · costo ${costoStr} · gan. ${ganStr}</span>
      </div>`;
    });
    return `<div class="mat-uso-grupo">
      <div class="mat-uso-prof-hdr">${emoji} ${label} (${recetas.length})</div>
      ${filas.join("")}
    </div>`;
  }).filter(Boolean);
  if (!total) return "";
  return `<div class="mat-uso-panel">
    <div class="mat-uso-hdr">Usada en ${total} receta${total > 1 ? "s" : ""} · todos los oficios:</div>
    ${grupos.join("")}
  </div>`;
}

/** IDs de todos los ingredientes usados en cualquier receta, orden alfabético */
function getAllMatItemIds() {
  const all = new Set();
  for (const r of indice.lista) {
    for (const g of r.reagents) all.add(g.item_id);
  }
  const sortNom = (a, b) => normalizar(nombreItem(a)).localeCompare(normalizar(nombreItem(b)), "es");
  return [...all].sort(sortNom);
}

function htmlItemMat(id, prof, showChips = false) {
  const it          = indice.items.get(id);
  const crafteable  = esCrafteable(indice, id);
  const externo     = !!it?.crafted_by_other_profession;
  const modo        = estado.modos[id] || "auto";
  const costoCrear  = crafteable ? calc.costoCrearItem(id) : null;
  const costoUsado  = calc.costoItem(id);
  const tienePrecio = estado.precios[id] != null;
  const abierto     = ui.matAbiertos.has(id);

  const nomEs = esc(it?.name_es || it?.name_en || `#${id}`);
  const nomEn = esc(it?.name_en || "");

  const chips = showChips ? PROFS_CFG.map(({ prof: p, emoji }) => {
    const n = indice.lista.filter(
      (r) => r.profession === p && r.reagents.some((g) => g.item_id === id)
    ).length;
    return n ? `<span class="mat-prof-chip">${emoji}<span class="mat-prof-n">${n}</span></span>` : "";
  }).join("") : "";

  let html = `<div class="mat-item${tienePrecio ? " tiene-precio" : ""}${crafteable ? " mat-crafteable" : ""}${abierto ? " mat-abierta" : ""}"
    data-mat-id="${id}" data-mat-prof="${prof || ""}">`;

  if (externo) {
    html += `<span class="mat-ext-tag">⚗️ ${esc(OTRAS_PROF[it.crafted_by_other_profession] || it.crafted_by_other_profession)}</span>`;
  }

  html += `<div class="mat-cabecera">
    <div class="mat-nombres">
      <div class="mat-nombre">${nomEs} <span class="mat-toggle">${abierto ? "▾" : "▸"}</span></div>
      ${nomEn && nomEn !== nomEs ? `<div class="mat-nombre-en">${nomEn}</div>` : ""}
    </div>
    ${chips ? `<div class="mat-profs-chips">${chips}</div>` : ""}
  </div>`;

  if (crafteable) {
    html += `<div class="mat-modo-row">
      <select class="modo-sel" data-key="modo:${id}">
        <option value="auto"${modo === "auto" ? " selected" : ""}>🤖 Automático</option>
        <option value="crear"${modo === "crear" ? " selected" : ""}>⚒️ Siempre crear</option>
        <option value="comprar"${modo === "comprar" ? " selected" : ""}>🛒 Siempre comprar</option>
      </select>
    </div>`;
  }

  html += `<div class="mat-precio-fila">
    ${inputPrecio(`item:${id}`, estado.precios[id])}
    ${crafteable && costoCrear != null ? `<span class="mat-crear-costo">crear: ${formatPrecio(costoCrear)}</span>` : ""}
  </div>`;

  if (crafteable) {
    const { costo, como } = costoUsado;
    html += `<div class="mat-usado-row">`;
    if (costo != null) {
      html += `se usa: <span class="${costo > 0 ? "ok" : "suave"}">${formatPrecio(costo)}</span> <span class="suave">(${como === "crear" ? "⚒️ crear" : "🛒 comprar"})</span>`;
    } else {
      html += `<span class="suave">— sin precio aún</span>`;
    }
    html += `</div>`;
  }

  if (abierto) html += htmlUsoPanel(id);

  html += `</div>`;
  return html;
}

// ── select de categoría (dentro del panel de filtros) ─────────────────────────
function renderChips(prof) {
  const counts = {};
  for (const r of datos.recipes) {
    if (r.profession !== prof) continue;
    counts[r.category] = (counts[r.category] || 0) + 1;
  }
  const orden = Object.keys(counts).sort((a, b) => (CATEGORIAS[a] || a).localeCompare(CATEGORIAS[b] || b, "es"));
  const sel   = $(`#cat-sel-${prof}`);
  if (!sel) return;
  sel.innerHTML =
    `<option value="">Todas las categorías</option>` +
    orden.map((c) =>
      `<option value="${esc(c)}"${ui.cats[prof] === c ? " selected" : ""}>${esc(CATEGORIAS[c] || c)} (${counts[c]})</option>`
    ).join("");
}

// ── barra de resumen compacta ─────────────────────────────────────────────────
function renderResumen(prof, lista) {
  const el = $(`#resumen-${prof}`);
  if (!el) return;
  const completas = lista.filter(({ a }) => a.ganancia != null);
  const rentables = completas.filter(({ a }) => a.ganancia > 0);
  const mejorGan  = completas.reduce((m, x) => (!m || x.a.ganancia > m.a.ganancia ? x : m), null);

  if (!lista.length) { el.textContent = ""; return; }

  const partes = [`<span class="res-total">${lista.length} recetas</span>`];
  if (completas.length) partes.push(`<span class="res-sep">·</span><span>${completas.length} con precios</span>`);
  if (rentables.length) partes.push(`<span class="res-sep">·</span><span class="res-ok">${rentables.length} rentables</span>`);
  if (mejorGan) partes.push(`<span class="res-sep">·</span><span class="res-ok">mejor ganancia: <b>${formatPrecio(mejorGan.a.ganancia)}</b> — ${esc(mejorGan.r.name_es)}</span>`);
  el.innerHTML = partes.join("");
}

// ── filtrado ──────────────────────────────────────────────────────────────────
function recetasFiltradas(prof) {
  const q        = normalizar(ui.qs[prof] || "");
  const cat      = ui.cats[prof] || "";
  const skillMax = ui.skills[prof];
  const soloOk   = ui.ok[prof];
  const soloGana = ui.gana[prof];
  const lista    = [];

  for (const r of indice.lista) {
    if (r.profession !== prof) continue;
    if (cat && r.category !== cat) continue;
    if (q && !matchTokens(q, r.name_es, r.name_en)) continue;
    if (skillMax && habilidadBase(r) > skillMax) continue;
    const a      = calc.analizar(r.id);
    const aCompra = calcCompra.analizar(r.id);
    const aCraft  = calcCraftear.analizar(r.id);
    if (soloOk   && (a.costo == null || a.sinPrecioVenta)) continue;
    if (soloGana && !(a.ganancia > 0)) continue;
    lista.push({ r, a, aCompra, aCraft });
  }

  const { clave, dir } = ui.ordenes[prof];
  const valor = ({ r, a }) => {
    switch (clave) {
      case "nombre":   return normalizar(r.name_es);
      case "skill":    return habilidadBase(r);
      case "costo":    return a.costo;
      case "venta":    return a.precioVenta;
      case "ganancia": return a.ganancia;
      case "margen":   return a.margen;
      case "roi":      return a.roi;
      default: return 0;
    }
  };
  lista.sort((x, y) => {
    const vx = valor(x), vy = valor(y);
    if (vx == null && vy == null) return x.r.name_en.localeCompare(y.r.name_en);
    if (vx == null) return 1;
    if (vy == null) return -1;
    if (vx < vy) return -dir;
    if (vx > vy) return  dir;
    return x.r.name_en.localeCompare(y.r.name_en);
  });
  return lista;
}

// ── estado de fila ────────────────────────────────────────────────────────────
function estadoTexto(r, a) {
  let s;
  if (a.faltanPrecios.length) {
    const n = a.faltanPrecios.length;
    s = `<span class="estado-falta">Sin precio (${n})</span>`;
  } else if (a.sinPrecioVenta) {
    s = `<span class="estado-venta">Sin precio de venta</span>`;
  } else {
    s = `<span class="estado-ok">Lista</span>`;
  }
  if (r.verification.status !== "verificado")
    s += `<span class="estado-rev" title="${esc(r.verification.notes.join(" "))}"> · ${VERIF[r.verification.status]}</span>`;
  return s;
}

const claseGan = (x) => x == null ? "" : x > 0 ? "ok" : x < 0 ? "mal" : "";

// ── celda de costo dual ────────────────────────────────────────────────────────
function htmlCostoDual(aCompra, aCraft) {
  const cC = aCompra.costo;
  const cF = aCraft.costo;
  if (cC == null && cF == null) return `<span class="suave">—</span>`;

  // Determinar cuál es más barato cuando los dos están disponibles
  const mejorCompra = cC != null && (cF == null || cC <= cF);
  const mejorCraft  = cF != null && (cC == null || cF < cC);

  const linCompra = `<div class="costo-modo${mejorCompra ? " costo-mejor" : ""}">
    <span class="costo-icono">🛒</span>${cC == null ? '<span class="suave">—</span>' : formatPrecio(cC)}${mejorCompra ? '<span class="costo-tick">✓</span>' : ""}
  </div>`;
  const linCraft = `<div class="costo-modo${mejorCraft ? " costo-mejor" : ""}">
    <span class="costo-icono">⚒️</span>${cF == null ? '<span class="suave">—</span>' : formatPrecio(cF)}${mejorCraft ? '<span class="costo-tick">✓</span>' : ""}
  </div>`;
  return linCompra + linCraft;
}

// ── fila de receta ────────────────────────────────────────────────────────────
function filaReceta({ r, a, aCompra, aCraft }, prof) {
  const abierta    = ui.abiertas.has(r.id);
  const claveVenta = r.output ? `item:${r.output.item_id}` : `receta:${r.id}`;
  const valorVenta = r.output ? estado.precios[r.output.item_id] : estado.preciosReceta[r.id];
  const unidades   = r.output && r.output.qty > 1
    ? `<span class="nombre-en">crea ${r.output.qty} unidades · precio por unidad</span>` : "";
  const cambio  = r.change_vs_classic;
  const flecha  = `<span class="flecha${abierta ? " open" : ""}">▶</span>`;
  const badges  =
    (cambio === "New in Forever"       ? `<span class="badge-cambio badge-nuevo">Nuevo</span>` : "") +
    (cambio === "Changed from Classic" ? `<span class="badge-cambio badge-cambiado">Cambiado</span>` : "");

  const esResaltada = ui.resaltada.prof === prof && ui.resaltada.id === r.id;
  const catLabel = esc(CATEGORIAS[r.category] || r.category || "");
  const filas = [
    `<tr class="fila-receta${abierta ? " abierta" : ""}${a.ganancia > 0 ? " rentable" : a.ganancia < 0 ? " perdida" : ""}${esResaltada ? " resaltada" : ""}"
        data-id="${r.id}" data-prof="${prof}">
      <td>${flecha}<span class="nombre-es">${esc(r.name_es)}${badges}</span>
          <span class="fila-meta">${esc(r.name_en)} · ${catLabel}</span></td>
      <td class="num">${habilidadBase(r) || "—"}</td>
      <td class="num costo-dual-cell">${htmlCostoDual(aCompra, aCraft)}</td>
      <td class="num">${inputPrecio(claveVenta, valorVenta)}${unidades}</td>
      <td class="num ${claseGan(a.ganancia)}">${a.ganancia == null ? "—" : formatPrecio(a.ganancia)}</td>
      <td class="num ${claseGan(a.margen)}">${formatPorcentaje(a.margen)}</td>
      <td>${estadoTexto(r, a)}</td>
    </tr>`,
  ];
  if (abierta)
    filas.push(`<tr class="tr-detalle"><td colspan="7">${detalleReceta(r, a, aCompra, aCraft)}</td></tr>`);
  return filas.join("");
}

// ── árbol de ingredientes ─────────────────────────────────────────────────────
function nodosArbol(nodos, nivel = 0) {
  return nodos.map((n) => {
    const sangria  = `<span class="tree-ind" style="display:inline-block;width:${nivel * 14}px"></span>`;
    const modo     = estado.modos[n.itemId] || "auto";
    const selector = n.esCrafteable
      ? `<select class="modo-sel" data-key="modo:${n.itemId}">
           <option value="auto"${modo === "auto" ? " selected" : ""}>🤖 Automático</option>
           <option value="crear"${modo === "crear" ? " selected" : ""}>⚒️ Crear</option>
           <option value="comprar"${modo === "comprar" ? " selected" : ""}>🛒 Comprar</option>
         </select>`
      : `<span class="suave">${n.externo ? '<span class="tag-ext">⚗️ otra profesión</span>' : "materia prima"}</span>`;
    const como =
      n.como === "crear"   ? `<span class="uso-crear">⚒️ crear${n.crafteos ? ` (${fmtNum(n.crafteos)}×)` : ""}</span>` :
      n.como === "comprar" ? `<span class="uso-compra">🛒 comprar</span>` :
      `<span class="uso-nada">❓ sin precio</span>`;
    return `<tr>
      <td>${sangria}${nivel > 0 ? '<span class="tree-arr">↳ </span>' : ""}
          <span class="item-es">${esc(nombreItem(n.itemId))}</span>
          <span class="en item-en2">${esc(nombreItemEn(n.itemId))}</span></td>
      <td class="num">${fmtNum(n.cantidad)}</td>
      <td class="num">${inputPrecio(`item:${n.itemId}`, estado.precios[n.itemId])}</td>
      <td>${selector}</td>
      <td>${como}</td>
      <td class="num">${n.costoUnitario == null ? "—" : formatPrecio(n.costoUnitario)}</td>
      <td class="num">${n.subtotal      == null ? "—" : formatPrecio(n.subtotal)}</td>
    </tr>` + nodosArbol(n.hijos, nivel + 1);
  }).join("");
}

// ── tabla de comparativa de costos ────────────────────────────────────────────
function htmlTablaComparativa(a, aCompra, aCraft, veces) {
  const v = Math.max(1, veces);
  const sinVenta = a.sinPrecioVenta;

  const fila = (icono, label, anal, esMejorCosto) => {
    const costo   = anal.costo   != null ? formatPrecio(anal.costo * v)   : "—";
    const gan     = anal.ganancia != null ? formatPrecio(anal.ganancia * v) : (sinVenta ? "sin venta" : "—");
    const margen  = formatPorcentaje(anal.margen);
    const roi     = formatPorcentaje(anal.roi);
    const clsRow  = esMejorCosto ? " comp-mejor" : "";
    const clsGan  = claseGan(anal.ganancia);
    const tick    = esMejorCosto ? ' <span class="costo-tick">✓</span>' : "";
    return `<tr class="${clsRow}">
      <td class="comp-label">${icono} ${label}${tick}</td>
      <td class="num">${costo}</td>
      <td class="num ${clsGan}">${gan}</td>
      <td class="num ${clsGan}">${margen}</td>
      <td class="num ${clsGan}">${roi}</td>
    </tr>`;
  };

  // Determinar qué modo da el costo mínimo
  const costos = [
    { k: "comprar", c: aCompra.costo },
    { k: "craftear", c: aCraft.costo },
    { k: "auto",    c: a.costo },
  ].filter(({ c }) => c != null);
  const minC = costos.length ? Math.min(...costos.map(({ c }) => c)) : null;

  return `<div class="detalle-sec">
    <h4>💡 Comparativa de costos${v > 1 ? ` (×${v})` : ""}</h4>
    <div class="tabla-det tabla-det-compact">
      <table class="tabla-comparativa">
        <thead><tr>
          <th>Modo</th>
          <th class="num">Costo total</th>
          <th class="num">Ganancia</th>
          <th class="num">Margen</th>
          <th class="num">ROI</th>
        </tr></thead>
        <tbody>
          ${fila("🛒", "Todo comprado", aCompra, aCompra.costo != null && aCompra.costo === minC)}
          ${fila("⚒️", "Todo crafteado", aCraft, aCraft.costo != null && aCraft.costo === minC && aCraft.costo < (aCompra.costo ?? Infinity))}
          ${fila("🤖", "Auto (mínimo)", a, false)}
        </tbody>
      </table>
    </div>
    <p class="comp-nota">🤖 Auto elige el modo más barato por ingrediente. ⚒️ Craftear solo aplica a intermedios con receta disponible.</p>
  </div>`;
}

// ── panel de detalle ──────────────────────────────────────────────────────────
function detalleReceta(r, a, aCompra, aCraft) {
  const veces   = Math.max(1, ui.veces);
  const arbol   = calc.arbol(r.id, 1);
  const compras = calc.listaCompras(r.id, veces);
  const sk = r.skill;
  const skillTxt = `🟠 ${sk.orange ?? "?"} &nbsp;🟡 ${sk.yellow ?? "?"} &nbsp;🟢 ${sk.green ?? "?"} &nbsp;⚫ ${sk.grey ?? "?"}`;

  const metaItems = [
    `<span>🎯 Habilidad: <b>${skillTxt}</b></span>`,
    `<span>📖 Aprendizaje: <b>${esc(ORIGEN[r.learned_from] || r.learned_from || "?")}${r.recipe_item ? ` (${esc(r.recipe_item)})` : ""}</b></span>`,
    r.requires ? `<span>⛺ Requiere: <b>${esc(r.requires)}</b></span>` : "",
    r.tools.length ? `<span>🔧 Herramienta: <b>${esc(r.tools.join(", "))}</b></span>` : "",
    r.output
      ? `<span>📦 Crea: <b>${r.output.qty}× ${esc(nombreItem(r.output.item_id))}</b></span>`
      : `<span>✨ Tipo: <b>servicio — no crea objeto de subasta</b></span>`,
    `<span>🔍 Verificación: <b>${VERIF[r.verification.status]}</b> · ${esc(r.verification.verified_on)}</span>`,
  ].filter(Boolean).join("&ensp;·&ensp;");

  const notas = r.verification.notes.length
    ? `<p class="detalle-nota">⚠️ ${esc(r.verification.notes.join(" "))}</p>` : "";

  const resumenPlan =
    a.costo != null
      ? `💰 Total: <b>${formatPrecio(a.costo * veces)}</b>` +
        (a.ganancia != null
          ? `&emsp;📈 Ganancia: <b class="${claseGan(a.ganancia)}">${formatPrecio(a.ganancia * veces)}</b>`
          : "")
      : `<span class="aviso">Completa los precios en el panel izquierdo para ver el total.</span>`;

  return `<div class="detalle-panel">
    <div class="detalle-meta">${metaItems}</div>
    ${notas}
    ${htmlTablaComparativa(a, aCompra, aCraft, veces)}
    <div class="detalle-sec">
      <h4>Desglose de ingredientes <span class="suave">(modo 🤖 auto — ajusta cada ingrediente arriba)</span></h4>
      <div class="tabla-det">
        <table>
          <thead><tr>
            <th>Ingrediente</th><th class="num">Cant.</th>
            <th class="num">Precio de mercado</th><th>¿Crafteable?</th>
            <th>Se usa como</th><th class="num">Costo unit.</th><th class="num">Subtotal</th>
          </tr></thead>
          <tbody>${nodosArbol(arbol)}</tbody>
        </table>
      </div>
    </div>
    <div class="detalle-sec">
      <h4>Plan de producción</h4>
      <div class="plan-row">
        <label>Nº de crafteos
          <input type="number" min="1" step="1" value="${veces}" data-key="veces" />
        </label>
        <span>${resumenPlan}</span>
      </div>
      <details>
        <summary>Lista de materias a conseguir (${veces} crafteo${veces > 1 ? "s" : ""})</summary>
        <div class="tabla-wrap" style="max-height:200px">
          <table class="tabla-compras">
            <thead><tr>
              <th>Materia prima</th><th class="num">Cantidad</th>
              <th class="num">Costo unit.</th><th class="num">Costo total</th>
            </tr></thead>
            <tbody>${compras.map((c) =>
              `<tr>
                <td>${esc(nombreItem(c.itemId))}</td>
                <td class="num">${fmtNum(c.cantidad)}</td>
                <td class="num">${c.costoUnitario == null ? "—" : formatPrecio(c.costoUnitario)}</td>
                <td class="num">${c.costoUnitario == null ? "—" : formatPrecio(c.costoUnitario * c.cantidad)}</td>
              </tr>`
            ).join("")}</tbody>
          </table>
        </div>
      </details>
    </div>
  </div>`;
}

// ── render de pestaña de profesión ────────────────────────────────────────────
function renderProfTab(prof) {
  renderChips(prof);
  const lista = recetasFiltradas(prof);
  renderMateriales(prof, lista);
  renderResumen(prof, lista);

  const tbody = $(`.tabla-recetas[data-prof="${prof}"] tbody`);
  if (lista.length) {
    tbody.innerHTML = lista.map((x) => filaReceta(x, prof)).join("");
  } else {
    const q = ui.qs[prof] || "";
    const hayFiltros = q || ui.cats[prof] || ui.skills[prof] || ui.ok[prof] || ui.gana[prof];
    tbody.innerHTML = `<tr><td colspan="7" class="vacio-estado">${
      hayFiltros
        ? `<span>Sin recetas que coincidan con los filtros actuales.</span>`
        : `<div class="guia-inicio">
            <h3>Cómo usar la calculadora</h3>
            <ol>
              <li><strong>Paso 1 — Precios de materiales:</strong> En el panel izquierdo, escribe cuánto cuesta cada ingrediente en la Casa de Subastas.</li>
              <li><strong>Paso 2 — Precio de venta:</strong> En la columna "Precio de venta" de cada receta, escribe por cuánto vendes el producto.</li>
              <li><strong>Paso 3 — Analiza:</strong> La tabla muestra automáticamente el costo (comprando vs. crafteando intermedios), la ganancia y el margen. Haz clic en una receta para ver el desglose completo.</li>
            </ol>
          </div>`
    }</td></tr>`;
  }

  // ordenación visual en cabeceras
  const thead = $(`.tabla-recetas[data-prof="${prof}"] thead`);
  thead.querySelectorAll("th[data-sort]").forEach((th) => {
    th.classList.remove("ord-asc", "ord-desc");
    if (th.dataset.sort === ui.ordenes[prof].clave)
      th.classList.add(ui.ordenes[prof].dir === 1 ? "ord-asc" : "ord-desc");
  });

  // badge de cantidad
  const badge = $(`#badge-${prof}`);
  if (badge) badge.textContent = lista.length;
}

// ── pestaña fuentes ───────────────────────────────────────────────────────────
function renderFuentes() {
  const m = datos.meta;
  const parciales = datos.recipes.filter((r) => r.verification.status !== "verificado");
  const sinNivel  = datos.recipes.filter((r) => r.skill.orange == null).length;
  $(`#tab-fuentes`).innerHTML = `<div class="fuentes-panel">
    <h2>🕹️ Versión del juego</h2>
    <p><b>${esc(m.juego)}</b> — datos del cliente <b>${esc(m.build_datos)}</b>, verificados el <b>${esc(m.verificado_el)}</b>.</p>
    <p>${esc(m.nota_version)}</p>
    <h2>✅ Resultado de la verificación</h2>
    <ul>
      <li><b>${m.total_recetas}</b> recetas totales
        (${PROFS_CFG.map(({ prof, emoji, label }) => {
          const n = datos.recipes.filter((r) => r.profession === prof).length;
          return n ? `${emoji} ${label}: ${n}` : "";
        }).filter(Boolean).join(", ")}).</li>
      <li><b class="ok">${m.recetas_verificadas}</b> verificadas con 2 fuentes independientes.</li>
      <li><b class="aviso">${m.recetas_parciales}</b> parciales:
        ${parciales.map((r) => esc(r.name_es)).join(", ") || "ninguna"}.</li>
      <li><b>${sinNivel}</b> recetas de entrenador sin nivel inicial (solo amarillo/verde/gris).</li>
      <li>Discrepancias entre fuentes: <b>${m.discrepancias.length}</b>.</li>
    </ul>
    <h2>📚 Fuentes</h2>
    <ul>${m.fuentes.map((f) =>
      `<li><a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.nombre)}</a> — ${esc(f.uso)}</li>`
    ).join("")}</ul>
    <h2>⏳ Cambios PTR 1.60.2 (aún no publicados)</h2>
    <ul>${m.cambios_pendientes_ptr_1_60_2.map((c) =>
      `<li>${esc(c.receta)}: ${esc(c.cambio)}</li>`
    ).join("")}</ul>
    <p>No están aplicados en los datos hasta que salga el parche oficial.</p>
    <h2>🔄 Regenerar los datos</h2>
    <p>Ejecuta <code>npm run datos</code> dentro de <code>wow-forever-calc/</code> (requiere Python 3 e internet).</p>
    <h2>⚠️ Lo que NO está verificado</h2>
    <ul>
      <li>Comisión de la casa de subastas: 5% (facción) o 15% (neutral) según tablas del cliente de terceros.</li>
      <li>Precios de venta a NPC y de la subasta: no hay fuente fiable gratuita; los pones tú.</li>
      <li>Servidores privados de "Forever" (OpenForever, EverDawn…): sus recetas pueden diferir de las oficiales.</li>
    </ul>
  </div>`;
  $(`#sub-datos`).textContent =
    `Build ${m.build_datos} · verificadas el ${m.verificado_el} · ${m.recetas_verificadas}/${m.total_recetas} recetas con 2 fuentes`;
}

// ── orquestación ──────────────────────────────────────────────────────────────
function recalcular() {
  calc        = crearCalculadora(indice, estado);
  calcCompra  = crearCalculadora(indice, estadoForzado("comprar"));
  calcCraftear = crearCalculadora(indice, estadoForzado("crear"));
}

function render(preservarFoco = true) {
  const activoKey  = document.activeElement?.dataset?.key;
  const activoCoin = document.activeElement?.dataset?.coin || "";
  recalcular();
  for (const p of ALL_PROFS) if (ui.tab === p) renderProfTab(p);
  if (ui.tab === "fuentes")     renderFuentes();
  if (preservarFoco && activoKey) {
    const sel = activoCoin
      ? `[data-key="${CSS.escape(activoKey)}"][data-coin="${activoCoin}"]`
      : `[data-key="${CSS.escape(activoKey)}"]`;
    const el = document.querySelector(sel);
    if (el && el !== document.activeElement) el.focus();
  }
  // Scroll a receta resaltada desde sidebar
  if (ui.resaltada.id != null) {
    requestAnimationFrame(() => {
      const tr = document.querySelector(`tr.fila-receta.resaltada[data-id="${ui.resaltada.id}"]`);
      tr?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }
}

function aplicarCambio(el) {
  const clave = el.dataset.key;
  if (!clave) return false;
  const coin  = el.dataset.coin;

  if (coin) {
    // ── Input de moneda (g / s / c) ──
    const cont = el.closest(".precio-gsc");
    if (!cont) return false;
    const [tipo, id] = clave.split(":");
    const gEl = cont.querySelector("[data-coin='g']");
    const sEl = cont.querySelector("[data-coin='s']");
    const cEl = cont.querySelector("[data-coin='c']");
    const g = Math.max(0, parseInt(gEl?.value || "0", 10) || 0);
    const s = Math.min(99, Math.max(0, parseInt(sEl?.value || "0", 10) || 0));
    const c = Math.min(99, Math.max(0, parseInt(cEl?.value || "0", 10) || 0));
    const total = g * 10000 + s * 100 + c;
    const destino = tipo === "item" ? estado.precios : estado.preciosReceta;
    if (total === 0) delete destino[id];
    else destino[id] = total;
    guardarEstado();
    return true;
  }

  const [tipo, id] = clave.split(":");
  if (tipo === "modo") {
    if (el.value === "auto") delete estado.modos[id];
    else estado.modos[id] = el.value;
  } else if (tipo === "veces") {
    ui.veces = Math.max(1, Math.floor(Number(el.value) || 1));
  } else return false;
  guardarEstado();
  return true;
}

function descargar(nombre, contenido, tipo) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a   = document.createElement("a");
  a.href = url; a.download = nombre; a.click();
  URL.revokeObjectURL(url);
}

function activarTab(tab) {
  ui.tab = tab;
  document.querySelectorAll(".tab-btn").forEach((b) => {
    b.setAttribute("aria-selected", String(b.dataset.tab === tab));
  });
  document.querySelectorAll(".tab-content").forEach((s) => {
    s.hidden = s.id !== `tab-${tab}`;
  });
  render(false);
}

function sincronizarComision() {
  $(`#f-comision`).value = estado.comisionSubasta;
}

// ── eventos ───────────────────────────────────────────────────────────────────
function iniciarEventos() {
  // Cambios en inputs y selects
  document.addEventListener("change", (e) => {
    const el = e.target;
    if (el.id === "f-comision") {
      estado.comisionSubasta = Math.min(100, Math.max(0, Number(el.value) || 0));
      guardarEstado(); setTimeout(render, 0); return;
    }
    if (el.dataset?.key) {
      if (aplicarCambio(el)) setTimeout(render, 0); return;
    }
    for (const p of ALL_PROFS) {
      if (el.id === `skill-${p}`)  { ui.skills[p] = Number(el.value) || null; setTimeout(render, 0); return; }
      if (el.id === `ok-${p}`)     { ui.ok[p]    = el.checked; setTimeout(render, 0); return; }
      if (el.id === `gana-${p}`)   { ui.gana[p]  = el.checked; setTimeout(render, 0); return; }
    }
  });

  // Búsqueda en tiempo real
  document.addEventListener("input", (e) => {
    const el = e.target;
    for (const p of ALL_PROFS) {
      if (el.id === `q-${p}`)     { ui.qs[p]    = el.value; setTimeout(render, 0); return; }
      if (el.id === `mat-q-${p}`) { ui.matQs[p] = el.value; setTimeout(render, 0); return; }
    }
  });

  // Enter en inputs de precio
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.matches?.("input[data-key]")) e.target.blur();
  });

  // Cambio en select de categoría
  document.addEventListener("change", (e) => {
    for (const p of ALL_PROFS) {
      if (e.target.id === `cat-sel-${p}`) {
        ui.cats[p] = e.target.value;
        setTimeout(render, 0);
        return;
      }
    }
  });

  // Toggle panel de filtros avanzados
  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".btn-filtros[id^='btn-filtros-']");
    if (!btn) return;
    const panelId = btn.getAttribute("aria-controls");
    const panel   = document.getElementById(panelId);
    if (!panel) return;
    const abierto = !panel.hidden;
    panel.hidden  = abierto;
    btn.setAttribute("aria-expanded", String(!abierto));
    btn.textContent = !abierto ? "Filtros ▴" : "Filtros ▾";
  });

  // Click en receta del panel de uso → resaltar en tabla, cambiar pestaña si hace falta
  document.addEventListener("click", (e) => {
    const link = e.target.closest(".mat-uso-receta[data-uso-receta-id]");
    if (!link) return;
    e.stopPropagation();
    const id   = Number(link.dataset.usoRecetaId);
    const prof = link.dataset.usoProf;
    if (ui.resaltada.prof === prof && ui.resaltada.id === id) {
      ui.resaltada = { prof: null, id: null };
      setTimeout(render, 0);
    } else {
      ui.resaltada = { prof, id };
      const r = indice.lista.find((x) => x.id === id);
      if (r && ui.cats[prof] && ui.cats[prof] !== r.category) ui.cats[prof] = "";
      if (ui.qs[prof]) ui.qs[prof] = "";
      if (ui.tab !== prof) {
        activarTab(prof); // ya llama render()
      } else {
        setTimeout(render, 0);
      }
    }
  });

  // Click en mat-item (cabecera) → expandir/colapsar panel de uso
  document.addEventListener("click", (e) => {
    if (e.target.closest("input, select, label, .mat-uso-panel")) return;
    const item = e.target.closest(".mat-item[data-mat-id]");
    if (!item) return;
    const id = Number(item.dataset.matId);
    if (ui.matAbiertos.has(id)) ui.matAbiertos.delete(id);
    else ui.matAbiertos.add(id);
    const prof = item.dataset.matProf;
    if (prof) renderMateriales(prof);
  });

  // Expandir/colapsar detalle de receta
  document.addEventListener("click", (e) => {
    if (e.target.closest("input, select, label, .detalle-panel, details")) return;
    const fila = e.target.closest("tr.fila-receta");
    if (!fila) return;
    const id = Number(fila.dataset.id);
    if (ui.abiertas.has(id)) ui.abiertas.delete(id);
    else ui.abiertas.add(id);
    render();
  });

  // Ordenar columnas
  document.addEventListener("click", (e) => {
    const th   = e.target.closest("th[data-sort]");
    if (!th) return;
    const prof = th.closest("table.tabla-recetas")?.dataset?.prof;
    if (!prof) return;
    const clave = th.dataset.sort;
    const o = ui.ordenes[prof];
    ui.ordenes[prof] = o.clave === clave
      ? { clave, dir: -o.dir }
      : { clave, dir: ["ganancia", "margen", "roi", "venta"].includes(clave) ? -1 : 1 };
    render();
  });

  // Tabs de navegación
  document.querySelectorAll(".tab-btn").forEach((b) =>
    b.addEventListener("click", () => activarTab(b.dataset.tab))
  );

  // CSV
  $(`#btn-csv`).addEventListener("click", () => {
    const prof     = ALL_PROFS.includes(ui.tab) ? ui.tab : null;
    const profList = prof ? [prof] : ALL_PROFS;
    const filas    = profList.flatMap((p) => recetasFiltradas(p).map((x) => x.r));
    descargar(
      `recetas-wow-forever-${new Date().toISOString().slice(0, 10)}.csv`,
      "\ufeff" + generarCSV(indice, calc, filas, datos.meta.profesiones),
      "text/csv;charset=utf-8",
    );
  });

  // Guardar precios
  $(`#btn-exportar`).addEventListener("click", () =>
    descargar("precios-wow-forever.json", JSON.stringify({ version: 1, ...estado }, null, 1), "application/json")
  );

  // Cargar precios
  $(`#inp-importar`).addEventListener("change", async (e) => {
    const archivo = e.target.files[0];
    if (!archivo) return;
    try {
      const nuevo = JSON.parse(await archivo.text());
      if (typeof nuevo.precios !== "object") throw new Error("formato");
      estado = { ...estadoInicial(), ...nuevo };
      delete estado.version;
      guardarEstado();
      sincronizarComision();
      render();
    } catch {
      alert("El archivo no tiene el formato de precios esperado.");
    }
    e.target.value = "";
  });

  // Borrar precios
  $(`#btn-reset`).addEventListener("click", () => {
    if (!confirm("¿Borrar todos los precios que has escrito?")) return;
    estado = estadoInicial();
    guardarEstado();
    sincronizarComision();
    render();
  });
}

// ── arranque ──────────────────────────────────────────────────────────────────
async function iniciar() {
  const resp = await fetch("data/recetas.json");
  datos      = await resp.json();
  indice     = crearIndice(datos);
  cargarEstado();
  sincronizarComision();
  renderFuentes();
  iniciarEventos();
  activarTab(ui.tab);
  window.__app = { get estado() { return estado; }, render };
}

iniciar();
