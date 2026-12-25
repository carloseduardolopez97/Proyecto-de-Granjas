// Logica de costos y beneficios (sin DOM, usable en el navegador y en Node).
// Todos los precios se manejan en cobre (1 plata = 100 cobre, 1 oro = 10000 cobre).

export const COBRE_POR_PLATA = 100;
export const COBRE_POR_ORO = 10000;

export function parsePrecio(texto) {
  if (texto == null) return null;
  const s = String(texto).trim().toLowerCase().replace(/,/g, ".");
  if (s === "") return null;
  if (/^\d+(\.\d+)?$/.test(s)) return Math.round(parseFloat(s) * COBRE_POR_ORO);
  const re = /(\d+(?:\.\d+)?)\s*([gopsc])/g;
  let total = 0;
  let consumido = "";
  let m;
  while ((m = re.exec(s)) !== null) {
    const n = parseFloat(m[1]);
    const u = m[2];
    if (u === "g" || u === "o") total += n * COBRE_POR_ORO;
    else if (u === "s" || u === "p") total += n * COBRE_POR_PLATA;
    else total += n;
    consumido += m[0];
  }
  if (consumido.replace(/\s/g, "") !== s.replace(/\s/g, "")) return NaN;
  return Math.round(total);
}

export function formatPrecio(cobre, opciones = {}) {
  if (cobre == null || Number.isNaN(cobre)) return "—";
  const signo = cobre < 0 ? "-" : "";
  let v = Math.round(Math.abs(cobre));
  const oro = Math.floor(v / COBRE_POR_ORO);
  v -= oro * COBRE_POR_ORO;
  const plata = Math.floor(v / COBRE_POR_PLATA);
  const cu = v - plata * COBRE_POR_PLATA;
  const partes = [];
  if (oro) partes.push(`${opciones.plano ? oro : oro.toLocaleString("es-VE")}g`);
  if (plata || (oro && cu)) partes.push(`${plata}s`);
  if (cu || partes.length === 0) partes.push(`${cu}c`);
  if (opciones.sinCobre && oro) return signo + partes.filter((p) => !p.endsWith("c")).join(" ");
  return signo + partes.join(" ");
}

export function formatPorcentaje(x) {
  if (x == null || !Number.isFinite(x)) return "—";
  return `${(x * 100).toLocaleString("es-VE", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%`;
}

export function crearIndice(datos) {
  const items = new Map(Object.values(datos.items).map((i) => [i.id, i]));
  const recetas = new Map(datos.recipes.map((r) => [r.id, r]));
  const productores = new Map();
  for (const r of datos.recipes) {
    if (r.output) {
      if (!productores.has(r.output.item_id)) productores.set(r.output.item_id, []);
      productores.get(r.output.item_id).push(r);
    }
  }
  return { items, recetas, productores, lista: datos.recipes };
}

export function estadoInicial() {
  return { precios: {}, preciosReceta: {}, modos: {}, comisionSubasta: 5 };
}

// Calculadora con memoizacion. `estado` se lee en cada llamada a crearCalculadora.
export function crearCalculadora(indice, estado) {
  const memoItem = new Map();
  const memoReceta = new Map();

  function costoItem(itemId, pila = []) {
    if (pila.includes(itemId)) return { costo: null, como: "ciclo", faltan: new Set([itemId]) };
    const usaMemo = pila.length === 0;
    if (usaMemo && memoItem.has(itemId)) return memoItem.get(itemId);
    const res = calcularCostoItem(itemId, pila);
    if (usaMemo) memoItem.set(itemId, res);
    return res;
  }

  function calcularCostoItem(itemId, pila) {
    const compra = estado.precios[itemId];
    const hayCompra = compra != null && Number.isFinite(compra);
    const prods = indice.productores.get(itemId) || [];
    if (prods.length === 0) {
      if (hayCompra) return { costo: compra, como: "comprar", faltan: new Set() };
      return { costo: null, como: "sin-precio", faltan: new Set([itemId]) };
    }
    const modo = estado.modos[itemId] || "auto";
    let mejorCrear = null;
    if (modo !== "comprar") {
      for (const r of prods) {
        const c = costoReceta(r.id, [...pila, itemId]);
        if (c.costo == null) {
          if (!mejorCrear) mejorCrear = { costo: null, como: "crear", receta: r.id, faltan: c.faltan };
          continue;
        }
        const porUnidad = c.costo / r.output.qty;
        if (!mejorCrear || mejorCrear.costo == null || porUnidad < mejorCrear.costo) {
          mejorCrear = { costo: porUnidad, como: "crear", receta: r.id, faltan: c.faltan };
        }
      }
    }
    const compraRes = hayCompra ? { costo: compra, como: "comprar", faltan: new Set() } : null;
    if (modo === "comprar") return compraRes || { costo: null, como: "sin-precio", faltan: new Set([itemId]) };
    if (modo === "crear") return mejorCrear || { costo: null, como: "sin-precio", faltan: new Set([itemId]) };
    if (compraRes && mejorCrear && mejorCrear.costo != null) {
      return compraRes.costo <= mejorCrear.costo ? compraRes : mejorCrear;
    }
    if (compraRes) return compraRes;
    if (mejorCrear) return mejorCrear;
    return { costo: null, como: "sin-precio", faltan: new Set([itemId]) };
  }

  // Costo de materiales de UNA ejecucion de la receta.
  function costoReceta(recetaId, pila = []) {
    const usaMemo = pila.length === 0;
    if (usaMemo && memoReceta.has(recetaId)) return memoReceta.get(recetaId);
    const r = indice.recetas.get(recetaId);
    let total = 0;
    let completo = true;
    const faltan = new Set();
    for (const g of r.reagents) {
      const c = costoItem(g.item_id, pila);
      if (c.costo == null) {
        completo = false;
        c.faltan.forEach((f) => faltan.add(f));
      } else total += c.costo * g.qty;
    }
    const res = { costo: completo ? total : null, faltan };
    if (usaMemo) memoReceta.set(recetaId, res);
    return res;
  }

  function precioVentaUnitario(r) {
    if (r.output) {
      const p = estado.precios[r.output.item_id];
      return p != null && Number.isFinite(p) ? p : null;
    }
    const p = estado.preciosReceta[r.id];
    return p != null && Number.isFinite(p) ? p : null;
  }

  function analizar(recetaId) {
    const r = indice.recetas.get(recetaId);
    const c = costoReceta(recetaId);
    const unidades = r.output ? r.output.qty : 1;
    const unit = precioVentaUnitario(r);
    const bruto = unit == null ? null : unit * unidades;
    const comision = r.output ? (estado.comisionSubasta || 0) / 100 : 0;
    const neto = bruto == null ? null : bruto * (1 - comision);
    const falta = [...c.faltan];
    const ganancia = c.costo != null && neto != null ? neto - c.costo : null;
    return {
      recetaId,
      costo: c.costo,
      faltanPrecios: falta,
      precioVenta: bruto,
      ventaNeta: neto,
      ganancia,
      margen: ganancia != null && neto > 0 ? ganancia / neto : null,
      roi: ganancia != null && c.costo > 0 ? ganancia / c.costo : null,
      sinPrecioVenta: unit == null,
    };
  }

  // Arbol de ingredientes para mostrar el detalle de una receta.
  function arbol(recetaId, veces = 1, pila = []) {
    const r = indice.recetas.get(recetaId);
    return r.reagents.map((g) => {
      const item = indice.items.get(g.item_id);
      const c = costoItem(g.item_id, pila);
      const nodo = {
        itemId: g.item_id,
        nombre: item,
        cantidad: g.qty * veces,
        costoUnitario: c.costo,
        subtotal: c.costo == null ? null : c.costo * g.qty * veces,
        como: c.como,
        esCrafteable: (indice.productores.get(g.item_id) || []).length > 0,
        externo: !!item?.crafted_by_other_profession,
        hijos: [],
      };
      if (c.como === "crear" && c.receta && !pila.includes(g.item_id)) {
        const rr = indice.recetas.get(c.receta);
        const crafteos = (g.qty * veces) / rr.output.qty;
        nodo.recetaId = c.receta;
        nodo.crafteos = crafteos;
        nodo.hijos = arbol(c.receta, crafteos, [...pila, g.item_id]);
      }
      return nodo;
    });
  }

  // Lista de materias primas a comprar para N ejecuciones de una receta.
  function listaCompras(recetaId, veces = 1) {
    const acum = new Map();
    const recorrer = (nodos) => {
      for (const n of nodos) {
        if (n.hijos.length) recorrer(n.hijos);
        else acum.set(n.itemId, (acum.get(n.itemId) || 0) + n.cantidad);
      }
    };
    recorrer(arbol(recetaId, veces));
    return [...acum.entries()].map(([itemId, cantidad]) => ({
      itemId,
      cantidad,
      costoUnitario: costoItem(itemId).costo,
    }));
  }

  // Costo de crear una unidad del item ignorando su propio precio de compra.
  function costoCrearItem(itemId) {
    const prods = indice.productores.get(itemId) || [];
    let mejor = null;
    for (const r of prods) {
      const c = costoReceta(r.id, [itemId]);
      if (c.costo == null) continue;
      const u = c.costo / r.output.qty;
      if (mejor == null || u < mejor) mejor = u;
    }
    return mejor;
  }

  return { costoItem, costoReceta, costoCrearItem, analizar, arbol, listaCompras, precioVentaUnitario };
}

export function esCrafteable(indice, itemId) {
  return (indice.productores.get(itemId) || []).length > 0;
}

export const CABECERA_CSV = [
  "Profesión",
  "Receta",
  "Receta (EN)",
  "Habilidad",
  "Costo de crear (oro)",
  "Precio de venta (oro)",
  "Venta neta tras comisión (oro)",
  "Ganancia (oro)",
  "Margen %",
  "ROI %",
  "Verificación",
  "Faltan precios",
];

const oro = (c) => (c == null ? "" : (c / COBRE_POR_ORO).toFixed(4));
const pct = (x) => (x == null || !Number.isFinite(x) ? "" : (x * 100).toFixed(1));

export function generarCSV(indice, calc, recetas, nombresProf) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const filas = [CABECERA_CSV.map(esc).join(",")];
  for (const r of recetas) {
    const a = calc.analizar(r.id);
    filas.push(
      [
        nombresProf[r.profession],
        r.name_es,
        r.name_en,
        r.skill.orange ?? r.skill.yellow ?? "",
        oro(a.costo),
        oro(a.precioVenta),
        oro(a.ventaNeta),
        oro(a.ganancia),
        pct(a.margen),
        pct(a.roi),
        r.verification.status,
        a.faltanPrecios.length,
      ]
        .map(esc)
        .join(","),
    );
  }
  return filas.join("\n");
}
