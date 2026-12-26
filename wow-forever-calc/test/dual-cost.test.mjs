/**
 * Tests para la funcionalidad de doble costo: "todo comprado" vs "todo crafteado".
 * Reproduce la lógica de estadoForzado() de app.js en el contexto de Node.js.
 *
 * Ejemplo central: Woolen Bag
 *   - requiere x3 Bolt of Woolen Cloth (crafteable: 3× Wool Cloth cada uno)
 *   - requiere x1 Fine Thread (materia prima, no crafteable)
 *
 * Comprando todo (Bolt se compra en Subasta):
 *   costo = 3×precio(Bolt) + 1×precio(Fine Thread)
 *
 * Crafteando intermedios (Bolt se fabrica de Wool Cloth):
 *   costo = 3×(3×precio(Wool Cloth)) + 1×precio(Fine Thread)
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  crearIndice,
  crearCalculadora,
  estadoInicial,
} from "../public/calc.js";

const G = 10000; // 1 oro en cobre
const S = 100;   // 1 plata en cobre

const datos = JSON.parse(
  readFileSync(new URL("../public/data/recetas.json", import.meta.url), "utf8")
);

function recetaPorNombre(nombre, prof) {
  const r = datos.recipes.find((x) => x.name_en === nombre && (!prof || x.profession === prof));
  assert.ok(r, `receta "${nombre}" no existe en los datos`);
  return r;
}
function itemPorNombre(nombre) {
  const it = Object.values(datos.items).find((i) => i.name_en === nombre);
  assert.ok(it, `item "${nombre}" no existe en los datos`);
  return it.id;
}

/**
 * Reproduce app.js estadoForzado(): solo fuerza el modo en items que tienen receta.
 * Items sin receta (materias primas) no están en indice.productores y conservan
 * su modo natural (auto → comprar si tienen precio).
 */
function estadoForzado(indice, base, modo) {
  const modos = {};
  for (const [id] of indice.productores) modos[id] = modo;
  return { ...base, modos };
}

// ── Tests de Woolen Bag ───────────────────────────────────────────────────────

test("dual-cost: Woolen Bag · todo comprado vs todo crafteado", () => {
  const indice = crearIndice(datos);
  const base   = estadoInicial();

  const woolCloth     = itemPorNombre("Wool Cloth");
  const bolt          = itemPorNombre("Bolt of Woolen Cloth");
  const fineThread    = itemPorNombre("Fine Thread");
  const woolenBagRec  = recetaPorNombre("Woolen Bag", "tailoring");

  // Precios de mercado hipotéticos
  const precioWoolCloth  = 50;       // 50 cobre
  const precioBolt       = 5 * S;    // 5 plata  (más caro que craftear: 3×50c = 150c)
  const precioFineThread = 20 * S;   // 20 plata

  base.precios[woolCloth]  = precioWoolCloth;
  base.precios[bolt]       = precioBolt;
  base.precios[fineThread] = precioFineThread;

  // ── Modo auto (mínimo por ingrediente) ────────────────────────────────────
  const calcAuto = crearCalculadora(indice, base);
  const aAuto    = calcAuto.analizar(woolenBagRec.id);

  // El Bolt cuesta 150c crear vs 500c comprar → auto elige crear
  assert.equal(calcAuto.costoItem(bolt).como, "crear",
    "auto debe preferir crear el Bolt cuando es más barato");

  // Costo auto = 3 bolts×(3×50c) + 1×(20s) = 450 + 2000 = 2450c
  const costoEsperadoAuto = 3 * (3 * precioWoolCloth) + precioFineThread;
  assert.equal(aAuto.costo, costoEsperadoAuto,
    "auto: costo total incorrecto");

  // ── Todo comprado ─────────────────────────────────────────────────────────
  const calcCompra = crearCalculadora(indice, estadoForzado(indice, base, "comprar"));
  const aCompra    = calcCompra.analizar(woolenBagRec.id);

  // Costo comprado = 3×(5s) + 1×(20s) = 1500 + 2000 = 3500c
  const costoEsperadoCompra = 3 * precioBolt + precioFineThread;
  assert.equal(aCompra.costo, costoEsperadoCompra,
    "comprar: costo total incorrecto");

  // ── Todo crafteado ────────────────────────────────────────────────────────
  const calcCraft = crearCalculadora(indice, estadoForzado(indice, base, "crear"));
  const aCraft    = calcCraft.analizar(woolenBagRec.id);

  // Fine Thread no es crafteable → su modo permanece "auto" → usa precio de compra
  // Costo craftear = 3×(3×50c) + 1×(20s) = 450 + 2000 = 2450c
  const costoEsperadoCraft = 3 * (3 * precioWoolCloth) + precioFineThread;
  assert.equal(aCraft.costo, costoEsperadoCraft,
    "craftear: costo total incorrecto");

  // ── Comparativa ──────────────────────────────────────────────────────────
  assert.ok(aCraft.costo < aCompra.costo,
    "craftear intermedios debe ser más barato cuando el bolt es más barato de hacer");
  assert.equal(aAuto.costo, aCraft.costo,
    "auto debe coincidir con craftear cuando craftear es el mínimo");
});

test("dual-cost: Woolen Bag · cuando comprar el bolt es más barato que craftearlo", () => {
  const indice = crearIndice(datos);
  const base   = estadoInicial();

  const woolCloth     = itemPorNombre("Wool Cloth");
  const bolt          = itemPorNombre("Bolt of Woolen Cloth");
  const fineThread    = itemPorNombre("Fine Thread");
  const woolenBagRec  = recetaPorNombre("Woolen Bag", "tailoring");

  // Bolt es más barato comprado que crafteado
  const precioWoolCloth  = 50 * S;   // 50 plata (caro)
  const precioBolt       = 1 * S;    // 1 plata   (más barato que craftearlo: 3×50s = 150s)
  const precioFineThread = 20 * S;

  base.precios[woolCloth]  = precioWoolCloth;
  base.precios[bolt]       = precioBolt;
  base.precios[fineThread] = precioFineThread;

  const calcAuto = crearCalculadora(indice, base);
  const aAuto    = calcAuto.analizar(woolenBagRec.id);

  // Auto debe preferir comprar el Bolt
  assert.equal(calcAuto.costoItem(bolt).como, "comprar",
    "auto debe preferir comprar el Bolt cuando es más barato");

  const calcCompra = crearCalculadora(indice, estadoForzado(indice, base, "comprar"));
  const aCompra    = calcCompra.analizar(woolenBagRec.id);

  const calcCraft = crearCalculadora(indice, estadoForzado(indice, base, "crear"));
  const aCraft    = calcCraft.analizar(woolenBagRec.id);

  assert.ok(aCompra.costo < aCraft.costo,
    "comprar debe ser más barato cuando el bolt de mercado es más económico");
  assert.equal(aAuto.costo, aCompra.costo,
    "auto debe coincidir con comprar cuando comprar es el mínimo");
});

test("dual-cost: estadoForzado no afecta items sin receta", () => {
  const indice = crearIndice(datos);
  const base   = estadoInicial();

  // Wool Cloth y Fine Thread no tienen receta en ninguna profesión
  const woolCloth  = itemPorNombre("Wool Cloth");
  const fineThread = itemPorNombre("Fine Thread");
  base.precios[woolCloth]  = 100;
  base.precios[fineThread] = 200;

  const calcCraft = crearCalculadora(indice, estadoForzado(indice, base, "crear"));

  // Items sin receta siguen siendo "comprar" aunque el modo forzado sea "crear"
  const resWool = calcCraft.costoItem(woolCloth);
  const resFine = calcCraft.costoItem(fineThread);
  assert.equal(resWool.como, "comprar",
    "Wool Cloth (sin receta) debe seguir siendo comprado en modo todo-craftear");
  assert.equal(resFine.como, "comprar",
    "Fine Thread (sin receta) debe seguir siendo comprado en modo todo-craftear");
  assert.equal(resWool.costo, 100);
  assert.equal(resFine.costo, 200);
});

test("dual-cost: Woolen Reagent Bag con 3 intermedios crafteables + materia prima", () => {
  const indice = crearIndice(datos);
  const base   = estadoInicial();

  // Woolen Reagent Bag = 3×Bolt of Woolen Cloth + 1×Fine Thread + 1×Cerulean Dye
  const woolCloth    = itemPorNombre("Wool Cloth");
  const bolt         = itemPorNombre("Bolt of Woolen Cloth");
  const fineThread   = itemPorNombre("Fine Thread");
  const ceruleanDye  = itemPorNombre("Cerulean Dye");
  const reagentBag   = recetaPorNombre("Woolen Reagent Bag", "tailoring");

  base.precios[woolCloth]   = 60;        // 60c
  base.precios[bolt]        = 10 * S;    // 10s (caro vs craftear: 3×60c = 180c)
  base.precios[fineThread]  = 20 * S;    // 20s
  base.precios[ceruleanDye] = 5 * G;     // 5g (Cerulean Dye puede craftearse; ponemos precio alto)

  const calcAuto  = crearCalculadora(indice, base);
  const calcComp  = crearCalculadora(indice, estadoForzado(indice, base, "comprar"));
  const calcCraft = crearCalculadora(indice, estadoForzado(indice, base, "crear"));

  const aAuto  = calcAuto.analizar(reagentBag.id);
  const aComp  = calcComp.analizar(reagentBag.id);
  const aCraft = calcCraft.analizar(reagentBag.id);

  // Con Cerulean Dye a 5g, si se puede craftear más barato, auto lo hará
  // Para el Bolt: auto elige craftear (180c < 10s=1000c)
  assert.equal(calcAuto.costoItem(bolt).como, "crear");

  // El costo de comprar > costo de craftear intermedios (al menos para el bolt)
  if (aComp.costo != null && aCraft.costo != null) {
    // No necesariamente el craftear es más barato (depende del Cerulean Dye),
    // pero el auto siempre debe ser ≤ min(compra, craftear)
    assert.ok(aAuto.costo <= Math.min(aComp.costo, aCraft.costo),
      "auto siempre debe dar el costo mínimo o igual");
  }
});
