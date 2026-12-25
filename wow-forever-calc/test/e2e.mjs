// Prueba de extremo a extremo (opcional): requiere el servidor en marcha (npm start) y
//   npm i --no-save playwright-core   (y CHROME_PATH apuntando a Chrome/Chromium, o un navegador de Playwright).
// Uso: node test/e2e.mjs
import { chromium } from "playwright-core";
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
async function escribir(sel, txt) { const el = await mover(sel); await el.click(); await el.fill(txt); await page.keyboard.press("Enter"); await pausa(400); }
const texto = async (sel) => (await page.locator(sel).first().innerText()).replace(/\s+/g, " ").trim();

await page.goto(`http://localhost:${process.env.PORT || 5180}/`);
await page.waitForSelector("#tabla-recetas tbody tr.fila-receta");
await pausa(800);
console.log("subtitulo:", await texto("#sub-datos"));
console.log("filas iniciales:", await page.locator("tr.fila-receta").count());
assert.equal(await page.locator("tr.fila-receta").count(), 641);

// --- Sastreria: Mooncloth Vest
await page.selectOption("#f-prof", "tailoring"); await pausa(400);
await escribir("#f-buscar", "jubón de tela lunar");
await page.keyboard.press("Tab");
let n = await page.locator("tr.fila-receta").count();
console.log("filas tras buscar:", n);
assert.ok(n >= 1);
const fila = page.locator("tr.fila-receta", { hasText: "Mooncloth Vest" }).first();
await fila.locator("td").first().click(); await pausa(600);

// Precios: Rune Thread 1g (ES: Hilo rúnico), Runecloth 0.5g, Felcloth 3g
const detalle = page.locator("tr.detalle").first();
const filaIng = (nombre) => detalle.locator("tr", { hasText: nombre }).first().locator("input.precio");
for (const [nom, precio] of [["Rune Thread", "1"], ["Runecloth", "50s"], ["Felcloth", "3"]]) {
  const idEn = await detalle.locator("tr", { has: page.locator(`.en:text-is("${nom}")`) }).first();
  const inp = idEn.locator("input.precio");
  await inp.scrollIntoViewIfNeeded();
  const b = await inp.boundingBox(); await page.mouse.move(b.x + 20, b.y + 10, { steps: 10 });
  await inp.click(); await inp.fill(precio); await page.keyboard.press("Enter"); await pausa(500);
}
// El detalle sigue abierto tras recalcular
assert.equal(await page.locator("tr.detalle").count(), 1);
// Precio de venta del jubon: 200g
const filaVest = page.locator("tr.fila-receta", { hasText: "Mooncloth Vest" }).first();
await escribir(`tr.fila-receta:has-text("Mooncloth Vest") input.precio`, "200");
const celdas = (await filaVest.locator("td").allInnerTexts()).map((s) => s.replace(/\s+/g, " ").trim());
console.log("fila Mooncloth Vest:", celdas);
// Esperado: Bolt of Runecloth = 5 Runecloth*0.5g = 2.5g ; x6 = 15g. Mooncloth = 2 Felcloth*3g = 6g ; x4 = 24g. Rune Thread 1g. Costo = 40g
assert.match(celdas[3], /^40g$/);
// Venta neta 200g*0.95 = 190g ; ganancia 150g ; margen 150/190=78.9% ; ROI 375%
assert.match(celdas[5], /^150g$/);
assert.match(celdas[6], /78,9%/);
assert.match(celdas[7], /375,0%/);
await pausa(800);

// Mooncloth a 4g de mercado (mas barato que crearlo a 6g): el programa decide comprar
const filaMoon = detalle.locator("tr", { has: page.locator('.en:text-is("Mooncloth")') }).first();
await filaMoon.locator("input.precio").fill("4"); await page.keyboard.press("Enter"); await pausa(600);
const filaVest2 = page.locator("tr.fila-receta", { hasText: "Mooncloth Vest" }).first();
let c2 = (await filaVest2.locator("td").allInnerTexts()).map((s) => s.replace(/\s+/g, " ").trim());
console.log("Mooncloth a 4g, decidir:", c2[3], c2[5]);
assert.match(c2[3], /^32g$/);
// Forzar "Siempre crear"
await page.locator("tr.detalle select[data-key^='modo:']").nth(1).selectOption("crear"); await pausa(600);
c2 = (await page.locator("tr.fila-receta", { hasText: "Mooncloth Vest" }).first().locator("td").allInnerTexts()).map((s) => s.replace(/\s+/g, " ").trim());
console.log("Mooncloth siempre crear:", c2[3]);
assert.match(c2[3], /^40g$/);
await page.locator("tr.detalle select[data-key^='modo:']").nth(1).selectOption("auto"); await pausa(400);

// Plan de produccion x10
await escribir("tr.detalle input[data-key='veces']", "10");
const plan = await texto("tr.detalle .plan");
console.log("plan:", plan);
assert.match(plan, /Costo total: 320g/);
assert.match(plan, /Ganancia total: 1\.?580g/);

// --- Encantamiento: servicio
await page.selectOption("#f-prof", "enchanting"); await pausa(300);
await page.fill("#f-buscar", "fuerza excelente"); await pausa(400);
const filaEnc = page.locator("tr.fila-receta", { hasText: "Enchant Bracer - Superior Strength" }).first();
await filaEnc.locator("td").first().click(); await pausa(500);
const det2 = page.locator("tr.detalle").first();
for (const [nom, precio] of [["Illusion Dust", "2"], ["Greater Eternal Essence", "3,5"]]) {
  const r = det2.locator("tr", { has: page.locator(`.en:text-is("${nom}")`) }).first();
  await r.locator("input.precio").scrollIntoViewIfNeeded();
  await r.locator("input.precio").click(); await r.locator("input.precio").fill(precio); await page.keyboard.press("Enter"); await pausa(400);
}
await escribir(`tr.fila-receta:has-text("Enchant Bracer - Superior Strength") input.precio`, "80");
const ce = (await page.locator("tr.fila-receta", { hasText: "Enchant Bracer - Superior Strength" }).first().locator("td").allInnerTexts()).map((s) => s.replace(/\s+/g, " ").trim());
console.log("fila encantamiento:", ce);
// costo 6*2 + 6*3.5 = 33g ; venta 80g sin comision ; ganancia 47g ; margen 58,8%
assert.match(ce[3], /^33g$/); assert.match(ce[5], /^47g$/); assert.match(ce[6], /58,8%/);

// Formato invalido
const inpVenta = page.locator(`tr.fila-receta:has-text("Enchant Bracer - Superior Strength") input.precio`);
await inpVenta.fill("abc"); await page.keyboard.press("Enter"); await pausa(300);
assert.ok(await inpVenta.evaluate((el) => el.classList.contains("invalido")));
await inpVenta.fill("80"); await page.keyboard.press("Enter"); await pausa(300);

// --- Pestana Precios
await page.fill("#f-buscar", ""); await page.selectOption("#f-prof", ""); await pausa(300);
await clic("button[data-tab='precios']");
await pausa(500);
const filasP = await page.locator("#tabla-precios tbody tr").count();
console.log("filas en 'me faltan':", filasP);
await page.selectOption("#p-tipo", "intermedios"); await pausa(400);
console.log("intermedios:", await page.locator("#tabla-precios tbody tr").count());
await page.fill("#p-buscar", "motas"); await pausa(400);
await page.fill("#p-buscar", "");

// --- Reporte / persistencia
await clic("button[data-tab='recetas']");
await page.check("#f-solo-completas"); await pausa(400);
console.log("recetas con todos los precios:", await page.locator("tr.fila-receta").count());
assert.ok((await page.locator("tr.fila-receta").count()) >= 2);
await clic("th[data-sort='ganancia']"); await pausa(400);
const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#btn-csv")]);
const ruta = "/tmp/wowforever-reporte.csv"; await dl.saveAs(ruta);
const csv = fs.readFileSync(ruta, "utf8");
console.log("CSV:\n" + csv.split("\n").slice(0, 4).join("\n"));
assert.match(csv, /Costo de crear/);
await page.uncheck("#f-solo-completas");
await page.reload(); await page.waitForSelector("tr.fila-receta"); await pausa(500);
const guardado = await page.evaluate(() => Object.keys(window.__app.estado.precios).length);
console.log("precios persistidos tras recargar:", guardado);
assert.ok(guardado >= 5);
await clic("button[data-tab='fuentes']"); await pausa(600);
console.log("errores de consola:", errores);
assert.equal(errores.length, 0);
await ctx.close(); await browser.close();
