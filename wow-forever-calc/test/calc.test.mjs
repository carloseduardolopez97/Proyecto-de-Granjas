import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  crearIndice,
  crearCalculadora,
  estadoInicial,
  parsePrecio,
  formatPrecio,
  generarCSV,
} from "../public/calc.js";

const G = 10000;
const S = 100;

const datos = JSON.parse(readFileSync(new URL("../public/data/recetas.json", import.meta.url), "utf8"));

function itemPorNombre(nombre) {
  const it = Object.values(datos.items).find((i) => i.name_en === nombre);
  assert.ok(it, `item ${nombre} no existe en los datos`);
  return it.id;
}
function recetaPorNombre(nombre, prof) {
  const r = datos.recipes.find((x) => x.name_en === nombre && (!prof || x.profession === prof));
  assert.ok(r, `receta ${nombre} no existe en los datos`);
  return r;
}

test("parsePrecio acepta oro decimal y notacion g/s/c", () => {
  assert.equal(parsePrecio("12"), 12 * G);
  assert.equal(parsePrecio("12,5"), 12.5 * G);
  assert.equal(parsePrecio("1g 50s 3c"), G + 50 * S + 3);
  assert.equal(parsePrecio("5s"), 500);
  assert.equal(parsePrecio("2o 3p"), 2 * G + 3 * S);
  assert.equal(parsePrecio(""), null);
  assert.ok(Number.isNaN(parsePrecio("abc")));
});

test("formatPrecio", () => {
  assert.equal(formatPrecio(G + 50 * S + 3), "1g 50s 3c");
  assert.equal(formatPrecio(0), "0c");
  assert.equal(formatPrecio(-250), "-2s 50c");
  assert.equal(formatPrecio(null), "—");
});

test("datos: toda receta tiene ingredientes que existen en el catalogo de items", () => {
  const ids = new Set(Object.values(datos.items).map((i) => i.id));
  for (const r of datos.recipes) {
    assert.ok(r.reagents.length > 0, r.name_en);
    for (const g of r.reagents) assert.ok(ids.has(g.item_id), `${r.name_en}: item ${g.item_id}`);
    if (r.output) assert.ok(ids.has(r.output.item_id), `${r.name_en}: salida`);
  }
  assert.ok(datos.recipes.some((r) => r.profession === "enchanting"));
  assert.ok(datos.recipes.some((r) => r.profession === "tailoring"));
});

test("receta simple: costo, venta, comision, ganancia y margen", () => {
  const indice = crearIndice(datos);
  const estado = estadoInicial();
  const bolt = recetaPorNombre("Bolt of Silk Cloth", "tailoring");
  assert.equal(bolt.reagents.length, 1);
  assert.equal(bolt.reagents[0].qty, 4);
  estado.precios[bolt.reagents[0].item_id] = 2 * S; // 2 plata cada Silk Cloth
  estado.precios[bolt.output.item_id] = 15 * S; // la madeja se vende a 15 plata
  estado.comisionSubasta = 5;
  const a = crearCalculadora(indice, estado).analizar(bolt.id);
  assert.equal(a.costo, 8 * S);
  assert.equal(a.precioVenta, 15 * S);
  assert.equal(a.ventaNeta, 15 * S * 0.95);
  assert.ok(Math.abs(a.ganancia - (15 * S * 0.95 - 8 * S)) < 1e-9);
  assert.ok(Math.abs(a.margen - a.ganancia / a.ventaNeta) < 1e-12);
  assert.ok(Math.abs(a.roi - a.ganancia / a.costo) < 1e-12);
  assert.deepEqual(a.faltanPrecios, []);
});

test("receta con ingrediente crafteado: crea el intermedio si es mas barato", () => {
  const indice = crearIndice(datos);
  const estado = estadoInicial();
  const vest = recetaPorNombre("Mooncloth Vest", "tailoring"); // 6 Bolt of Runecloth, 4 Mooncloth, 1 Rune Thread
  const runeThread = itemPorNombre("Rune Thread");
  const runecloth = itemPorNombre("Runecloth");
  const felcloth = itemPorNombre("Felcloth");
  const bolt = itemPorNombre("Bolt of Runecloth");
  const mooncloth = itemPorNombre("Mooncloth");
  estado.precios[runeThread] = 1 * G;
  estado.precios[runecloth] = 1 * G; // Bolt of Runecloth = 5 Runecloth -> 5g al crear
  estado.precios[felcloth] = 10 * G; // Mooncloth = 2 Felcloth -> 20g al crear
  estado.precios[bolt] = 8 * G; // comprar el bolt (8g) es mas caro que crearlo (5g)
  estado.precios[mooncloth] = 18 * G; // comprar mooncloth (18g) es mas barato que crearlo (20g)
  const calc = crearCalculadora(indice, estado);
  const esperado = 6 * 5 * G + 4 * 18 * G + 1 * G;
  assert.equal(calc.costoReceta(vest.id).costo, esperado);
  assert.equal(calc.costoItem(bolt).como, "crear");
  assert.equal(calc.costoItem(mooncloth).como, "comprar");

  estado.modos[mooncloth] = "crear";
  const calc2 = crearCalculadora(indice, estado);
  assert.equal(calc2.costoReceta(vest.id).costo, 6 * 5 * G + 4 * 20 * G + G);
  estado.modos[bolt] = "comprar";
  const calc3 = crearCalculadora(indice, estado);
  assert.equal(calc3.costoReceta(vest.id).costo, 6 * 8 * G + 4 * 20 * G + G);
});

test("intermedio que produce varias unidades divide el costo (Dust to Motes: 1 polvo -> 3 motas)", () => {
  const indice = crearIndice(datos);
  const estado = estadoInicial();
  const strange = itemPorNombre("Strange Dust");
  const mote = itemPorNombre("Mote of Magic");
  estado.precios[strange] = 3 * G;
  const calc = crearCalculadora(indice, estado);
  assert.equal(calc.costoItem(mote).costo, 1 * G);
  assert.equal(calc.costoItem(mote).como, "crear");
});

test("faltan precios: no se calcula ganancia y se listan los items faltantes", () => {
  const indice = crearIndice(datos);
  const estado = estadoInicial();
  const vest = recetaPorNombre("Mooncloth Vest", "tailoring");
  const a = crearCalculadora(indice, estado).analizar(vest.id);
  assert.equal(a.costo, null);
  assert.equal(a.ganancia, null);
  const nombres = a.faltanPrecios.map((id) => indice.items.get(id).name_en).sort();
  assert.deepEqual(nombres, ["Felcloth", "Rune Thread", "Runecloth"]);
});

test("encantamiento (solo efecto): el precio de venta es por receta y no paga comision de subasta", () => {
  const indice = crearIndice(datos);
  const estado = estadoInicial();
  const r = recetaPorNombre("Enchant Bracer - Superior Strength", "enchanting"); // 6 Illusion Dust + 6 Greater Eternal Essence
  assert.equal(r.output, null);
  const [a, b] = r.reagents;
  estado.precios[a.item_id] = 2 * G;
  estado.precios[b.item_id] = 3 * G;
  estado.preciosReceta[r.id] = 50 * G;
  const res = crearCalculadora(indice, estado).analizar(r.id);
  assert.equal(res.costo, 6 * 2 * G + 6 * 3 * G);
  assert.equal(res.ventaNeta, 50 * G);
  assert.equal(res.ganancia, 20 * G);
  assert.ok(Math.abs(res.margen - 0.4) < 1e-12);
});

test("arbol y lista de compras expanden intermedios crafteados", () => {
  const indice = crearIndice(datos);
  const estado = estadoInicial();
  const vest = recetaPorNombre("Mooncloth Vest", "tailoring");
  estado.precios[itemPorNombre("Rune Thread")] = G;
  estado.precios[itemPorNombre("Runecloth")] = G;
  estado.precios[itemPorNombre("Felcloth")] = G;
  const calc = crearCalculadora(indice, estado);
  const compras = calc.listaCompras(vest.id, 2);
  const porNombre = Object.fromEntries(compras.map((c) => [indice.items.get(c.itemId).name_en, c.cantidad]));
  assert.equal(porNombre["Runecloth"], 2 * 6 * 5);
  assert.equal(porNombre["Felcloth"], 2 * 4 * 2);
  assert.equal(porNombre["Rune Thread"], 2);
});

test("no hay ciclos de crafteo en los datos reales: todo item crafteable se resuelve con precios de materias primas", () => {
  const indice = crearIndice(datos);
  const estado = estadoInicial();
  for (const it of indice.items.values()) {
    if (!indice.productores.has(it.id)) estado.precios[it.id] = 1 * S;
  }
  const calc = crearCalculadora(indice, estado);
  let completas = 0;
  for (const r of datos.recipes) {
    const c = calc.costoReceta(r.id);
    if (c.costo != null) completas++;
    assert.notEqual(calc.costoItem(r.output?.item_id ?? r.reagents[0].item_id).como, "ciclo");
  }
  assert.equal(completas, datos.recipes.length);
});

test("CSV incluye cabecera en espanol y una fila por receta", () => {
  const indice = crearIndice(datos);
  const calc = crearCalculadora(indice, estadoInicial());
  const csv = generarCSV(indice, calc, datos.recipes.slice(0, 3), datos.meta.profesiones);
  const lineas = csv.split("\n");
  assert.equal(lineas.length, 4);
  assert.match(lineas[0], /Costo de crear/);
});

test("costoCrearItem ignora el precio de compra del propio item", () => {
  const indice = crearIndice(datos);
  const estado = estadoInicial();
  const bolt = itemPorNombre("Bolt of Runecloth");
  estado.precios[itemPorNombre("Runecloth")] = 1 * G;
  estado.precios[bolt] = 1 * S;
  const calc = crearCalculadora(indice, estado);
  assert.equal(calc.costoCrearItem(bolt), 5 * G);
  assert.equal(calc.costoItem(bolt).costo, 1 * S);
});
