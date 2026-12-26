// Prueba de extremo a extremo (opcional): requiere el servidor en marcha (npm start) y
//   npm i --no-save playwright   (y CHROME_PATH apuntando a Chrome/Chromium, o un navegador de Playwright).
// Uso: node test/e2e.mjs
import { chromium } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";

const W = 1366, H = 820;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, headless: true, args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, acceptDownloads: true });
const page = await ctx.newPage();
const errores = [];
page.on("pageerror", (e) => errores.push(String(e)));
page.on("console", (m) => m.type() === "error" && errores.push(m.text()));
const pausa = (ms = 500) => page.waitForTimeout(ms);
async function mover(sel) { const el = page.locator(sel).first(); await el.scrollIntoViewIfNeeded(); const b = await el.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 }); return el; }
async function clic(sel) { const el = await mover(sel); await pausa(200); await el.click(); await pausa(300); }
const texto = async (sel) => (await page.locator(sel).first().innerText()).replace(/\s+/g, " ").trim();

// Establece precio en g/s/c sin disparar change entre campos.
// Usa evaluate() para poner s y c silenciosamente; sólo g dispara el change final.
async function setPrecioGSC(rowLocator, g = 0, s = 0, c = 0) {
  const cont = rowLocator.locator(".precio-gsc").first();
  const gLoc = cont.locator("input[data-coin='g']");
  const sLoc = cont.locator("input[data-coin='s']");
  const cLoc = cont.locator("input[data-coin='c']");
  // Poner s y c en el DOM sin disparar change para evitar re-renders prematuros
  await sLoc.evaluate((el, v) => { el.value = v; }, String(s));
  await cLoc.evaluate((el, v) => { el.value = v; }, String(c));
  // fill(g) dispara change → aplicarCambio lee g,s,c ya correctos → guarda precio definitivo
  await gLoc.fill(String(g));
  await gLoc.press("Enter");
  await pausa(400);
}

await page.goto(`http://localhost:${process.env.PORT || 5180}/`);
// La pestaña por defecto es Sastrería
await page.waitForSelector("#tab-tailoring .tabla-recetas tbody tr.fila-receta");
await pausa(800);
console.log("subtitulo:", await texto("#sub-datos"));
const filasTailoring = await page.locator("#tab-tailoring tr.fila-receta").count();
console.log("filas Sastrería iniciales:", filasTailoring);
assert.equal(filasTailoring, 415);

// Encantamiento: 226 recetas
await clic("button[data-tab='enchanting']"); await pausa(400);
const filasEnch = await page.locator("#tab-enchanting tr.fila-receta").count();
console.log("filas Encantamiento:", filasEnch);
assert.equal(filasEnch, 226);

// Cocina: 126 recetas
await clic("button[data-tab='cooking']"); await pausa(400);
const filasCook = await page.locator("#tab-cooking tr.fila-receta").count();
console.log("filas Cocina:", filasCook);
assert.equal(filasCook, 126);
// Sidebar de ingredientes de cocina
const matCook = await page.locator("#mat-body-cooking .mat-item").count();
console.log("items sidebar Cocina:", matCook);
assert.ok(matCook >= 5, `sidebar cooking tiene ${matCook} items (esperado >=5)`);

// --- Sastrería: Jubón de Tela Lunar (Mooncloth Vest)
await clic("button[data-tab='tailoring']"); await pausa(400);
await page.fill("#q-tailoring", "jubón de tela lunar"); await pausa(400);
let n = await page.locator("#tab-tailoring tr.fila-receta").count();
console.log("filas tras buscar:", n);
assert.ok(n >= 1);
const fila = page.locator("#tab-tailoring tr.fila-receta", { hasText: "Mooncloth Vest" }).first();
await fila.locator("td").first().click(); await pausa(600);

// Precios con inputs g/s/c: Rune Thread 1g, Runecloth 0g50s, Felcloth 3g
const detalle = page.locator("#tab-tailoring tr.tr-detalle").first();
for (const [nom, g, s] of [["Rune Thread", 1, 0], ["Runecloth", 0, 50], ["Felcloth", 3, 0]]) {
  const r = detalle.locator("tr").filter({ has: page.locator(`.item-en2:text-is("${nom}")`) }).first();
  await r.locator(".precio-gsc").first().scrollIntoViewIfNeeded();
  await setPrecioGSC(r, g, s, 0);
}
// El detalle sigue abierto tras recalcular
assert.equal(await page.locator("tr.tr-detalle").count(), 1);
// Precio de venta del jubón: 200g
await setPrecioGSC(page.locator("#tab-tailoring tr.fila-receta", { hasText: "Mooncloth Vest" }).first(), 200);
const filaVest = page.locator("#tab-tailoring tr.fila-receta", { hasText: "Mooncloth Vest" }).first();
const celdas = (await filaVest.locator("td").allInnerTexts()).map((s) => s.replace(/\s+/g, " ").trim());
console.log("fila Mooncloth Vest celdas[2,4,5,6]:", celdas[2], "|", celdas[4], "|", celdas[5], "|", celdas[6]);
// Costo: Runecloth x6 bolts (5*0.5g)=15g, Mooncloth x4 (3g*2)=24g, Rune Thread 1g → 40g
assert.match(celdas[2], /^40g$/);
// Venta neta 200g*0.95 = 190g ; ganancia 150g ; margen 78,9% ; ROI 375%
assert.match(celdas[4], /^150g$/);
assert.match(celdas[5], /78,9%/);
assert.match(celdas[6], /375,0%/);
await pausa(800);

// Mooncloth a 4g de mercado (más barato que crearlo a 6g): el programa decide comprar
const detalle2 = page.locator("#tab-tailoring tr.tr-detalle").first();
const filaMoon = detalle2.locator("tr").filter({ has: page.locator('.item-en2:text-is("Mooncloth")') }).first();
await setPrecioGSC(filaMoon, 4);
const filaVest2 = page.locator("#tab-tailoring tr.fila-receta", { hasText: "Mooncloth Vest" }).first();
let c2 = (await filaVest2.locator("td").allInnerTexts()).map((s) => s.replace(/\s+/g, " ").trim());
console.log("Mooncloth a 4g, decidir:", c2[2], c2[4]);
assert.match(c2[2], /^32g$/);
// Forzar "Siempre crear"
await page.locator("#tab-tailoring tr.tr-detalle select[data-key^='modo:']").nth(1).selectOption("crear"); await pausa(600);
c2 = (await page.locator("#tab-tailoring tr.fila-receta", { hasText: "Mooncloth Vest" }).first().locator("td").allInnerTexts()).map((s) => s.replace(/\s+/g, " ").trim());
console.log("Mooncloth siempre crear:", c2[2]);
assert.match(c2[2], /^40g$/);
await page.locator("#tab-tailoring tr.tr-detalle select[data-key^='modo:']").nth(1).selectOption("auto"); await pausa(400);

// Plan de producción x10
const inpVeces = page.locator("#tab-tailoring tr.tr-detalle input[data-key='veces']").first();
await inpVeces.fill("10"); await page.keyboard.press("Enter"); await pausa(500);
const plan = await texto("tr.tr-detalle .plan-row");
console.log("plan:", plan);
assert.match(plan, /Total: 320g/);
assert.match(plan, /Ganancia: 1\.?580g/);

// --- Encantamiento: servicio
await clic("button[data-tab='enchanting']"); await pausa(600);
await page.fill("#q-enchanting", "fuerza excelente"); await pausa(600);
const filaEnc = page.locator("#tab-enchanting tr.fila-receta", { hasText: "Enchant Bracer - Superior Strength" }).first();
await filaEnc.locator("td").first().click(); await pausa(800);
await page.waitForSelector("#tab-enchanting tr.tr-detalle");
const det2 = page.locator("#tab-enchanting tr.tr-detalle").first();
// Illusion Dust: 2g, Greater Eternal Essence: 3g 50s
for (const [nom, g, s] of [["Illusion Dust", 2, 0], ["Greater Eternal Essence", 3, 50]]) {
  const r = det2.locator("tr").filter({ has: page.locator(`.item-en2:text-is("${nom}")`) }).first();
  await r.locator(".precio-gsc").first().scrollIntoViewIfNeeded();
  await setPrecioGSC(r, g, s, 0);
}
// Precio servicio: 80g
await setPrecioGSC(page.locator("#tab-enchanting tr.fila-receta", { hasText: "Enchant Bracer - Superior Strength" }).first(), 80);
const ce = (await page.locator("#tab-enchanting tr.fila-receta", { hasText: "Enchant Bracer - Superior Strength" }).first().locator("td").allInnerTexts()).map((s) => s.replace(/\s+/g, " ").trim());
console.log("fila encantamiento:", ce[2], ce[4], ce[5]);
// costo 6*2 + 6*3.5 = 33g ; venta 80g sin comisión ; ganancia 47g ; margen 58,8%
assert.match(ce[2], /^33g$/); assert.match(ce[4], /^47g$/); assert.match(ce[5], /58,8%/);

// --- Sidebar de ingredientes (enchanting tab)
await page.fill("#q-enchanting", "");
const matItems = await page.locator("#mat-body-enchanting .mat-item").count();
console.log("items en sidebar encantamiento:", matItems);
assert.ok(matItems >= 5, `sidebar enchanting tiene ${matItems} items (esperado >=5)`);
await page.fill("#mat-q-enchanting", "dust"); await pausa(300);
const matFiltrado = await page.locator("#mat-body-enchanting .mat-item").count();
console.log("items filtrados con 'dust':", matFiltrado);
assert.ok(matFiltrado >= 1);
await page.fill("#mat-q-enchanting", ""); await pausa(200);

// --- Reporte / persistencia
await clic("button[data-tab='tailoring']"); await pausa(300);
await page.fill("#q-tailoring", ""); await pausa(200);
await page.check("#ok-tailoring"); await pausa(400);
console.log("recetas completas (sastrería):", await page.locator("#tab-tailoring tr.fila-receta").count());
assert.ok((await page.locator("#tab-tailoring tr.fila-receta").count()) >= 2);
await clic("#tab-tailoring th[data-sort='ganancia']"); await pausa(400);
const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#btn-csv")]);
const ruta = "/tmp/wowforever-reporte.csv"; await dl.saveAs(ruta);
const csv = fs.readFileSync(ruta, "utf8");
console.log("CSV:\n" + csv.split("\n").slice(0, 4).join("\n"));
assert.match(csv, /Costo de crear/);
await page.uncheck("#ok-tailoring");
await page.reload(); await page.waitForSelector("#tab-tailoring tr.fila-receta"); await pausa(500);
const guardado = await page.evaluate(() => Object.keys(window.__app.estado.precios).length);
console.log("precios persistidos tras recargar:", guardado);
assert.ok(guardado >= 5);
await clic("button[data-tab='fuentes']"); await pausa(600);
console.log("errores de consola:", errores);
assert.equal(errores.length, 0);
await ctx.close(); await browser.close();
