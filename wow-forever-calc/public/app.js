import {
  crearIndice,
  crearCalculadora,
  estadoInicial,
  esCrafteable,
  parsePrecio,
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
  "Runed Enchanting Rods": "Varas rúnicas",
  "Wizard Oils": "Aceites de mago",
  "Chest Enchants": "Encantamientos de pecho",
  "Bracer Enchants": "Encantamientos de brazales",
  "Glove Enchants": "Encantamientos de guantes",
  "Boots Enchants": "Encantamientos de botas",
  "Two-Handed Weapon Enchants": "Encantamientos de arma a dos manos",
  "Weapon Enchants": "Encantamientos de arma",
  "Shield Enchants": "Encantamientos de escudo",
  "Off-Hand Enchants": "Encantamientos de mano izquierda",
  "Amulet Enchants": "Encantamientos de amuleto",
  "Cloak Enchants": "Encantamientos de capa",
  Relics: "Reliquias",
  Curios: "Curiosidades",
  Staves: "Bastones",
  Wands: "Varitas",
  "Off-Hands": "Manos izquierdas",
};
const ORIGEN = { "Recipe (item)": "Receta (objeto)", Trainer: "Entrenador", "With the profession": "Con la profesión" };
const CAMBIO = { "New in Forever": "Nuevo", "Changed from Classic": "Cambiado", "Classic recipe": "Igual que Classic" };
const OTRAS_PROF = { alchemy: "Alquimia", leatherworking: "Peletería", mining: "Minería", blacksmithing: "Herrería", engineering: "Ingeniería" };
const VERIF = { verificado: "Verificado (2 fuentes)", parcial: "Parcial", revisar: "Revisar" };

const $ = (sel, raiz = document) => raiz.querySelector(sel);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const normalizar = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

let datos;
let indice;
let estado = estadoInicial();
let calc;
const ui = {
  tab: "recetas",
  orden: { clave: "skill", dir: 1 },
  abiertas: new Set(),
  veces: 1,
};

function cargarEstado() {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE) || "null");
    if (guardado) estado = { ...estadoInicial(), ...guardado };
  } catch {
    /* estado corrupto: se ignora */
  }
}
function guardarEstado() {
  localStorage.setItem(CLAVE, JSON.stringify(estado));
}

const nombreItem = (id) => indice.items.get(id)?.name_es || indice.items.get(id)?.name_en || `#${id}`;
const nombreItemEn = (id) => indice.items.get(id)?.name_en || "";
const habilidadBase = (r) => r.skill.orange ?? r.skill.yellow ?? 0;
const nombreProf = (p) => datos.meta.profesiones[p];

function valorInput(cobre) {
  return cobre == null ? "" : formatPrecio(cobre, { plano: true });
}

function inputPrecio(clave, cobre, extra = "") {
  return `<input class="precio" type="text" inputmode="decimal" data-key="${clave}" value="${esc(valorInput(cobre))}" placeholder="oro o 1g 5s" ${extra} />`;
}

// ---------------------------------------------------------------- filtros
function recetasFiltradas() {
  const prof = $("#f-prof").value;
  const q = normalizar($("#f-buscar").value.trim());
  const cat = $("#f-cat").value;
  const skillMax = Number($("#f-skill").value) || null;
  const completas = $("#f-solo-completas").checked;
  const rentables = $("#f-solo-rentables").checked;
  const lista = [];
  for (const r of indice.lista) {
    if (prof && r.profession !== prof) continue;
    if (cat && r.category !== cat) continue;
    if (q && !normalizar(r.name_es).includes(q) && !normalizar(r.name_en).includes(q)) continue;
    if (skillMax && habilidadBase(r) > skillMax) continue;
    const a = calc.analizar(r.id);
    if (completas && (a.costo == null || a.sinPrecioVenta)) continue;
    if (rentables && !(a.ganancia > 0)) continue;
    lista.push({ r, a });
  }
  const { clave, dir } = ui.orden;
  const valor = ({ r, a }) => {
    switch (clave) {
      case "nombre": return normalizar(r.name_es);
      case "prof": return r.profession + String(habilidadBase(r)).padStart(4, "0");
      case "skill": return habilidadBase(r);
      case "costo": return a.costo;
      case "venta": return a.precioVenta;
      case "ganancia": return a.ganancia;
      case "margen": return a.margen;
      case "roi": return a.roi;
      default: return 0;
    }
  };
  lista.sort((x, y) => {
    const vx = valor(x);
    const vy = valor(y);
    if (vx == null && vy == null) return x.r.name_en.localeCompare(y.r.name_en);
    if (vx == null) return 1;
    if (vy == null) return -1;
    if (vx < vy) return -dir;
    if (vx > vy) return dir;
    return x.r.name_en.localeCompare(y.r.name_en);
  });
  return lista;
}

// ---------------------------------------------------------------- tabla de recetas
function claseGanancia(x) {
  if (x == null) return "";
  return x > 0 ? "ok" : x < 0 ? "mal" : "";
}

function filaReceta({ r, a }) {
  const abierta = ui.abiertas.has(r.id);
  const claveVenta = r.output ? `item:${r.output.item_id}` : `receta:${r.id}`;
  const valorVenta = r.output ? estado.precios[r.output.item_id] : estado.preciosReceta[r.id];
  const unidades = r.output && r.output.qty > 1 ? `<span class="en">precio por unidad · crea ${r.output.qty}</span>` : "";
  const insCambio = r.change_vs_classic === "New in Forever" ? "nuevo" : r.change_vs_classic === "Changed from Classic" ? "cambiado" : "";
  let estadoTxt;
  if (a.faltanPrecios.length) {
    estadoTxt = `<span class="aviso">Faltan ${a.faltanPrecios.length} precio${a.faltanPrecios.length > 1 ? "s" : ""} de ingredientes</span>`;
  } else if (a.sinPrecioVenta) {
    estadoTxt = `<span class="aviso">Falta el precio de venta</span>`;
  } else {
    estadoTxt = `<span class="ok">Completa</span>`;
  }
  if (r.verification.status !== "verificado") estadoTxt += ` <span class="insignia" title="${esc(r.verification.notes.join(" "))}">datos ${VERIF[r.verification.status].toLowerCase()}</span>`;
  const costoTxt = a.costo == null ? "—" : formatPrecio(a.costo);
  const filas = [
    `<tr class="fila-receta" data-id="${r.id}">
      <td>${abierta ? "▾" : "▸"} ${esc(r.name_es)}${insCambio ? `<span class="insignia ${insCambio}">${CAMBIO[r.change_vs_classic]}</span>` : ""}
        <span class="en">${esc(r.name_en)} · ${esc(CATEGORIAS[r.category] || r.category)}</span></td>
      <td>${esc(nombreProf(r.profession))}</td>
      <td class="num">${habilidadBase(r) || "?"}</td>
      <td class="num">${costoTxt}</td>
      <td class="num">${inputPrecio(claveVenta, valorVenta)}${unidades}</td>
      <td class="num ${claseGanancia(a.ganancia)}">${a.ganancia == null ? "—" : formatPrecio(a.ganancia)}</td>
      <td class="num ${claseGanancia(a.margen)}">${formatPorcentaje(a.margen)}</td>
      <td class="num ${claseGanancia(a.roi)}">${formatPorcentaje(a.roi)}</td>
      <td>${estadoTxt}</td>
    </tr>`,
  ];
  if (abierta) filas.push(`<tr class="detalle"><td colspan="9">${detalleReceta(r, a)}</td></tr>`);
  return filas.join("");
}

function nodosArbol(nodos, nivel = 0) {
  return nodos
    .map((n) => {
      const sangria = `<span class="indent" style="width:${nivel * 18}px"></span>`;
      const modo = estado.modos[n.itemId] || "auto";
      const selector = n.esCrafteable
        ? `<select data-key="modo:${n.itemId}" title="Qué hacer con este ingrediente">
             <option value="auto"${modo === "auto" ? " selected" : ""}>Decidir (más barato)</option>
             <option value="crear"${modo === "crear" ? " selected" : ""}>Siempre crear</option>
             <option value="comprar"${modo === "comprar" ? " selected" : ""}>Siempre comprar</option>
           </select>`
        : `<span class="suave">${n.externo ? "crafteado por otra profesión: pon su precio" : "materia prima"}</span>`;
      const como =
        n.como === "crear" ? `<span class="aviso">crear${n.crafteos ? ` (${fmtNum(n.crafteos)} crafteos)` : ""}</span>` :
        n.como === "comprar" ? "comprar" : `<span class="mal">sin precio</span>`;
      const fila = `<tr>
        <td>${sangria}${n.hijos.length ? "↳ " : ""}${esc(nombreItem(n.itemId))}<span class="en">${sangria}${esc(nombreItemEn(n.itemId))}</span></td>
        <td class="num">${fmtNum(n.cantidad)}</td>
        <td class="num">${inputPrecio(`item:${n.itemId}`, estado.precios[n.itemId])}</td>
        <td>${selector}</td>
        <td>${como}</td>
        <td class="num">${n.costoUnitario == null ? "—" : formatPrecio(n.costoUnitario)}</td>
        <td class="num">${n.subtotal == null ? "—" : formatPrecio(n.subtotal)}</td>
      </tr>`;
      return fila + nodosArbol(n.hijos, nivel + 1);
    })
    .join("");
}

const fmtNum = (x) => (Number.isInteger(x) ? String(x) : x.toLocaleString("es-VE", { maximumFractionDigits: 2 }));

function detalleReceta(r, a) {
  const veces = Math.max(1, ui.veces);
  const arbol = calc.arbol(r.id, 1);
  const compras = calc.listaCompras(r.id, veces);
  const sk = r.skill;
  const skillTxt = `Naranja ${sk.orange ?? "?"} · Amarillo ${sk.yellow ?? "?"} · Verde ${sk.green ?? "?"} · Gris ${sk.grey ?? "?"}`;
  const meta = [
    `<span>Habilidad: <b>${skillTxt}</b></span>`,
    `<span>Se aprende: <b>${esc(ORIGEN[r.learned_from] || r.learned_from || "?")}${r.recipe_item ? ` (${esc(r.recipe_item)})` : ""}</b></span>`,
    r.requires ? `<span>Estación de campamento: <b>${esc(r.requires)}</b></span>` : "",
    r.tools.length ? `<span>Herramienta (no se gasta): <b>${esc(r.tools.join(", "))}</b></span>` : "",
    r.output ? `<span>Crea: <b>${r.output.qty}× ${esc(nombreItem(r.output.item_id))}</b></span>` : `<span>Encantamiento: <b>no crea objeto (servicio)</b></span>`,
    `<span>Verificación: <b>${VERIF[r.verification.status]}</b> · ${esc(r.verification.verified_on)}</span>`,
  ].join("");
  const notas = r.verification.notes.length ? `<p class="aviso">${esc(r.verification.notes.join(" "))}</p>` : "";
  const resumenPlan =
    a.costo != null
      ? `Costo total: <b>${formatPrecio(a.costo * veces)}</b>${a.ganancia != null ? ` · Ganancia total: <b class="${claseGanancia(a.ganancia)}">${formatPrecio(a.ganancia * veces)}</b>` : ""}`
      : `<span class="aviso">Completa los precios para ver el total.</span>`;
  return `
    <div class="meta">${meta}</div>${notas}
    <h3>Ingredientes por crafteo</h3>
    <table>
      <thead><tr><th>Ingrediente</th><th class="num">Cant.</th><th class="num">Precio de mercado</th><th>Si es crafteable</th><th>Se usa</th><th class="num">Costo unit.</th><th class="num">Subtotal</th></tr></thead>
      <tbody>${nodosArbol(arbol)}</tbody>
    </table>
    <h3>Plan de producción</h3>
    <div class="plan">
      <label>Cantidad de crafteos <input type="number" min="1" step="1" value="${veces}" data-key="veces" /></label>
      <span>${resumenPlan}</span>
    </div>
    <table>
      <thead><tr><th>Materia prima a conseguir</th><th class="num">Cantidad</th><th class="num">Costo unit.</th><th class="num">Costo total</th></tr></thead>
      <tbody>${compras
        .map(
          (c) => `<tr><td>${esc(nombreItem(c.itemId))}</td><td class="num">${fmtNum(c.cantidad)}</td>
          <td class="num">${c.costoUnitario == null ? "—" : formatPrecio(c.costoUnitario)}</td>
          <td class="num">${c.costoUnitario == null ? "—" : formatPrecio(c.costoUnitario * c.cantidad)}</td></tr>`,
        )
        .join("")}</tbody>
    </table>`;
}

function renderRecetas() {
  const lista = recetasFiltradas();
  const cuerpo = $("#tabla-recetas tbody");
  cuerpo.innerHTML = lista.length
    ? lista.map(filaReceta).join("")
    : `<tr><td colspan="9" class="vacio">No hay recetas con esos filtros.</td></tr>`;
  document.querySelectorAll("#tabla-recetas th[data-sort]").forEach((th) => {
    th.classList.remove("orden-asc", "orden-desc");
    if (th.dataset.sort === ui.orden.clave) th.classList.add(ui.orden.dir === 1 ? "orden-asc" : "orden-desc");
  });
  const completas = lista.filter(({ a }) => a.ganancia != null);
  const rentables = completas.filter(({ a }) => a.ganancia > 0);
  const mejorGan = completas.reduce((m, x) => (!m || x.a.ganancia > m.a.ganancia ? x : m), null);
  const mejorMar = completas.reduce((m, x) => (x.a.margen != null && (!m || x.a.margen > m.a.margen) ? x : m), null);
  $("#resumen").innerHTML = [
    tarjeta(lista.length, "recetas mostradas"),
    tarjeta(completas.length, "con todos los precios"),
    tarjeta(rentables.length, "con ganancia"),
    tarjeta(mejorGan ? formatPrecio(mejorGan.a.ganancia) : "—", mejorGan ? `mayor ganancia: ${mejorGan.r.name_es}` : "mayor ganancia"),
    tarjeta(mejorMar ? formatPorcentaje(mejorMar.a.margen) : "—", mejorMar ? `mejor margen: ${mejorMar.r.name_es}` : "mejor margen"),
  ].join("");
}
const tarjeta = (v, t) => `<div class="tarjeta"><b>${esc(v)}</b><span>${esc(t)}</span></div>`;

// ---------------------------------------------------------------- tabla de precios
function usoDeItems() {
  const usadoComoIngrediente = new Map();
  for (const r of indice.lista) for (const g of r.reagents) {
    if (!usadoComoIngrediente.has(g.item_id)) usadoComoIngrediente.set(g.item_id, new Set());
    usadoComoIngrediente.get(g.item_id).add(r.profession);
  }
  return usadoComoIngrediente;
}

function renderPrecios() {
  const q = normalizar($("#p-buscar").value.trim());
  const tipo = $("#p-tipo").value;
  const prof = $("#p-prof").value;
  const uso = usoDeItems();
  let necesarios = null;
  if (tipo === "faltan") {
    necesarios = new Set();
    for (const { r, a } of recetasFiltradas()) {
      a.faltanPrecios.forEach((id) => necesarios.add(id));
      if (a.sinPrecioVenta && r.output) necesarios.add(r.output.item_id);
    }
  }
  const filas = [];
  for (const it of indice.items.values()) {
    const crafteable = esCrafteable(indice, it.id);
    const esIngr = uso.has(it.id);
    const t = !crafteable ? (it.crafted_by_other_profession ? "externo" : "materia") : esIngr ? "intermedio" : "producto";
    if (necesarios && !necesarios.has(it.id)) continue;
    if (tipo === "materias" && t !== "materia" && t !== "externo") continue;
    if (tipo === "intermedios" && t !== "intermedio") continue;
    if (tipo === "productos" && t !== "producto") continue;
    if (prof && !(uso.get(it.id)?.has(prof) || indice.productores.get(it.id)?.some((r) => r.profession === prof))) continue;
    if (q && !normalizar(it.name_es).includes(q) && !normalizar(it.name_en).includes(q)) continue;
    filas.push({ it, t, crafteable });
  }
  filas.sort((a, b) => normalizar(a.it.name_es).localeCompare(normalizar(b.it.name_es), "es"));
  const etiquetas = { materia: "Materia prima", intermedio: "Intermedio crafteado", producto: "Objeto final" };
  const etiquetaDe = (it, t) => (t === "externo" ? `Crafteado por ${OTRAS_PROF[it.crafted_by_other_profession] || it.crafted_by_other_profession} (receta no incluida)` : etiquetas[t]);
  $("#tabla-precios tbody").innerHTML = filas.length
    ? filas
        .map(({ it, t, crafteable }) => {
          const modo = estado.modos[it.id] || "auto";
          const selector = crafteable
            ? `<select data-key="modo:${it.id}">
                 <option value="auto"${modo === "auto" ? " selected" : ""}>Decidir (más barato)</option>
                 <option value="crear"${modo === "crear" ? " selected" : ""}>Siempre crear</option>
                 <option value="comprar"${modo === "comprar" ? " selected" : ""}>Siempre comprar</option>
               </select>`
            : `<span class="suave">—</span>`;
          const crear = crafteable ? calc.costoCrearItem(it.id) : null;
          const usado = calc.costoItem(it.id);
          return `<tr>
            <td>${esc(it.name_es)}<span class="en">${esc(it.name_en)}</span></td>
            <td>${esc(etiquetaDe(it, t))}</td>
            <td class="num">${inputPrecio(`item:${it.id}`, estado.precios[it.id])}</td>
            <td>${selector}</td>
            <td class="num">${crear == null ? "—" : formatPrecio(crear)}</td>
            <td class="num">${usado.costo == null ? '<span class="aviso">sin precio</span>' : `${formatPrecio(usado.costo)} <span class="suave">(${usado.como})</span>`}</td>
          </tr>`;
        })
        .join("")
    : `<tr><td colspan="6" class="vacio">No hay ingredientes con esos filtros. Prueba “Todos”.</td></tr>`;
}

// ---------------------------------------------------------------- fuentes
function renderFuentes() {
  const m = datos.meta;
  const parciales = datos.recipes.filter((r) => r.verification.status !== "verificado");
  const sinNivel = datos.recipes.filter((r) => r.skill.orange == null).length;
  $("#tab-fuentes").innerHTML = `
  <div class="fuentes">
    <h2>Versión del juego</h2>
    <p><b>${esc(m.juego)}</b> — datos del cliente <b>${esc(m.build_datos)}</b>, verificados el <b>${esc(m.verificado_el)}</b>.</p>
    <p class="suave">${esc(m.nota_version)}</p>
    <h2>Resultado de la verificación</h2>
    <ul>
      <li><b>${m.total_recetas}</b> recetas (Encantamiento: ${datos.recipes.filter((r) => r.profession === "enchanting").length}, Sastrería: ${datos.recipes.filter((r) => r.profession === "tailoring").length}).</li>
      <li><b class="ok">${m.recetas_verificadas}</b> verificadas: ingredientes y cantidades coinciden en dos fuentes independientes.</li>
      <li><b class="aviso">${m.recetas_parciales}</b> parciales: ingredientes coinciden, pero el objeto creado sale de una sola fuente: ${parciales.map((r) => esc(r.name_es)).join(", ") || "ninguna"}.</li>
      <li><b>${sinNivel}</b> recetas de entrenador sin nivel de habilidad inicial en el cliente (solo se conocen los umbrales amarillo/verde/gris).</li>
      <li>Discrepancias entre fuentes: <b>${m.discrepancias.length}</b>.</li>
    </ul>
    <h2>Fuentes</h2>
    <ul>${m.fuentes.map((f) => `<li><a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.nombre)}</a> — ${esc(f.uso)}</li>`).join("")}</ul>
    <h2>Cambios anunciados que aún no están en el juego (PTR 1.60.2, datos extraídos de los archivos)</h2>
    <ul>${m.cambios_pendientes_ptr_1_60_2.map((c) => `<li>${esc(c.receta)}: ${esc(c.cambio)}</li>`).join("")}</ul>
    <p class="suave">Estos cambios no están aplicados en los datos; Blizzard no los ha publicado oficialmente. Vuelve a generar los datos cuando salga el parche.</p>
    <h2>Alcance</h2>
    <p>Solo se incluyen recetas de Encantamiento y Sastrería. Algunos ingredientes se craftean con otras profesiones
    (tintes y esencias de Alquimia, barras de Minería, cueros de Peletería, varas de Herrería): su receta no está en
    los datos, así que se tratan como ingredientes con precio de mercado que escribes tú (aparecen marcados como
    “Crafteado por … receta no incluida”). Los ingredientes crafteados dentro de las dos profesiones (paños, Tela lunar,
    Cuero encantado, Mota de magia) sí se calculan solos.</p>
    <h2>Lo que NO está verificado</h2>
    <ul>
      <li>Comisión de la casa de subastas: 5% (casa de facción) o 15% (neutral) según guías de terceros que citan las tablas del cliente. El depósito de subasta no se modela.</li>
      <li>Precios de venta a NPC y de la casa de subastas: no hay fuente gratuita fiable; los pones tú.</li>
      <li>Servidores privados de “Forever” (OpenForever, EverDawn, WoW Forever Plus…): sus recetas pueden diferir de las oficiales y no se verificaron.</li>
      <li>El origen exacto de cada receta (qué NPC la vende, en qué jefe cae) no se verificó: solo se indica si la enseña el entrenador o si requiere una receta/objeto.</li>
    </ul>
    <h2>Regenerar los datos</h2>
    <p>Ejecuta <code>npm run datos</code> dentro de <code>wow-forever-calc/</code> (requiere Python 3 e internet). El script vuelve a consultar las fuentes, cruza los datos y deja las diferencias que encuentre en <code>meta.discrepancias</code> del JSON.</p>
  </div>`;
  $("#sub-datos").textContent = `Datos de la build ${m.build_datos} · verificados el ${m.verificado_el} · ${m.recetas_verificadas}/${m.total_recetas} recetas verificadas con 2 fuentes`;
}

// ---------------------------------------------------------------- orquestacion
function recalcular() {
  calc = crearCalculadora(indice, estado);
}

function render() {
  const enfocado = document.activeElement?.dataset?.key;
  const posicion = document.activeElement?.selectionStart;
  recalcular();
  if (ui.tab === "recetas") renderRecetas();
  if (ui.tab === "precios") renderPrecios();
  if (enfocado) {
    const el = document.querySelector(`[data-key="${CSS.escape(enfocado)}"]`);
    if (el && el !== document.activeElement) {
      el.focus();
      if (posicion != null && el.setSelectionRange && el.type === "text") el.setSelectionRange(posicion, posicion);
    }
  }
}

function aplicarCambio(el) {
  const clave = el.dataset.key;
  if (!clave) return false;
  const [tipo, id] = clave.split(":");
  if (tipo === "item" || tipo === "receta") {
    const val = parsePrecio(el.value);
    if (Number.isNaN(val)) {
      el.classList.add("invalido");
      el.title = "Formato no válido. Usa por ejemplo 12.5 o 1g 50s 3c";
      return false;
    }
    el.classList.remove("invalido");
    const destino = tipo === "item" ? estado.precios : estado.preciosReceta;
    if (val == null) delete destino[id];
    else destino[id] = val;
  } else if (tipo === "modo") {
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
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.click();
  URL.revokeObjectURL(url);
}

function iniciarEventos() {
  document.addEventListener("change", (e) => {
    const el = e.target;
    if (el.id === "f-comision") {
      estado.comisionSubasta = Math.min(100, Math.max(0, Number(el.value) || 0));
      guardarEstado();
      setTimeout(render, 0);
      return;
    }
    if (el.dataset?.key) {
      if (aplicarCambio(el)) setTimeout(render, 0);
      return;
    }
    if (el.closest(".filtros")) setTimeout(render, 0);
  });
  $("#f-buscar").addEventListener("input", render);
  $("#p-buscar").addEventListener("input", render);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.matches?.("input[data-key]")) e.target.blur();
  });
  $("#tabla-recetas tbody").addEventListener("click", (e) => {
    if (e.target.closest("input, select, label, .detalle")) return;
    const fila = e.target.closest("tr.fila-receta");
    if (!fila) return;
    const id = Number(fila.dataset.id);
    if (ui.abiertas.has(id)) ui.abiertas.delete(id);
    else ui.abiertas.add(id);
    render();
  });
  $("#tabla-recetas thead").addEventListener("click", (e) => {
    const th = e.target.closest("th[data-sort]");
    if (!th) return;
    const clave = th.dataset.sort;
    ui.orden = ui.orden.clave === clave ? { clave, dir: -ui.orden.dir } : { clave, dir: ["ganancia", "margen", "roi", "venta"].includes(clave) ? -1 : 1 };
    render();
  });
  document.querySelectorAll(".tabs button").forEach((b) =>
    b.addEventListener("click", () => {
      ui.tab = b.dataset.tab;
      document.querySelectorAll(".tabs button").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
      for (const t of ["recetas", "precios", "fuentes"]) $(`#tab-${t}`).hidden = t !== ui.tab;
      render();
    }),
  );
  $("#btn-csv").addEventListener("click", () => {
    const filas = recetasFiltradas().map((x) => x.r);
    descargar(`reporte-recetas-${new Date().toISOString().slice(0, 10)}.csv`, "\ufeff" + generarCSV(indice, calc, filas, datos.meta.profesiones), "text/csv;charset=utf-8");
  });
  $("#btn-exportar").addEventListener("click", () => {
    descargar("precios-wow-forever.json", JSON.stringify({ version: 1, ...estado }, null, 1), "application/json");
  });
  $("#inp-importar").addEventListener("change", async (e) => {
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
  $("#btn-reset").addEventListener("click", () => {
    if (!confirm("¿Borrar todos los precios que has escrito?")) return;
    estado = estadoInicial();
    guardarEstado();
    sincronizarComision();
    render();
  });
}

function sincronizarComision() {
  $("#f-comision").value = estado.comisionSubasta;
}

async function iniciar() {
  const resp = await fetch("/data/recetas.json");
  datos = await resp.json();
  indice = crearIndice(datos);
  cargarEstado();
  const cats = [...new Set(datos.recipes.map((r) => r.category))].sort((a, b) => (CATEGORIAS[a] || a).localeCompare(CATEGORIAS[b] || b, "es"));
  $("#f-cat").innerHTML += cats.map((c) => `<option value="${esc(c)}">${esc(CATEGORIAS[c] || c)}</option>`).join("");
  sincronizarComision();
  renderFuentes();
  iniciarEventos();
  render();
  window.__app = { get estado() { return estado; }, render };
}

iniciar();
