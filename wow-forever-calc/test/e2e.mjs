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
async function escribir(sel, txt) { const el = await mover(sel); await el.click(); await el.fill(txt); await page.keyboard.press("Enter"); await pausa(400); }
const texto = async (sel) => (await page.locator(sel).first().innerText()).replace(/\s+/g, " ").trim();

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

// --- Sastrería: Jubón de Tela Lunar (Mooncloth Vest)
await clic("button[data-tab='tailoring']"); await pausa(400);
await escribir("#q-tailoring", "jubón de tela lunar");
let n = await page.locator("#tab-tailoring tr.fila-receta").count();
console.log("filas tras buscar:", n);
assert.ok(n >= 1);
const fila = page.locator("#tab-tailoring tr.fila-receta", { hasText: "Mooncloth Vest" }).first();
await fila.locator("td").first().click(); await pausa(600);

// Precios: Rune Thread 1g, Runecloth 50s, Felcloth 3g
const detalle = page.locator("tr.tr-detalle").first();
for (const [nom, precio] of [["Rune Thread", "1"], ["Runecloth", "50s"], ["Felcloth", "3"]]) {
  const r = detalle.locator("tr", { has: page.locator(`.en:text-is("${nom}")`) }).first();
  const inp = r.locator("input.precio");
  await inp.scrollIntoViewIfNeeded();
  const b = await inp.boundingBox(); await page.mouse.move(b.x + 20, b.y + 10, { steps: 10 });
  await inp.click(); await inp.fill(precio); await page.keyboard.press("Enter"); await pausa(500);
}
// El detalle sigue abierto tras recalcular
assert.equal(await page.locator("tr.tr-detalle").count(), 1);
// Precio de venta del jubón: 200g
await escribir(`#tab-tailoring tr.fila-receta:has-text("Mooncloth Vest") input.precio`, "200");
const filaVest = page.locator("#tab-tailoring tr.fila-receta", { hasText: "Mooncloth Vest" }).first();
const celdas = (await filaVest.locator("td").allInnerTexts()).map((s) => s.replace(/\s+/g, " ").trim());
console.log("fila Mooncloth Vest:", celdas);
// Esperado: Bolt of Runecloth = 5*0.5g = 2.5g ; x6 = 15g. Mooncloth = 2*3g = 6g ; x4 = 24g. Rune Thread 1g. Costo = 40g
assert.match(celdas[2], /^40g$/);
// Venta neta 200g*0.95 = 190g ; ganancia 150g ; margen 150/190=78.9% ; ROI 375%
assert.match(celdas[4], /^150g$/);
assert.match(celdas[5], /78,9%/);
assert.match(celdas[6], /375,0%/);
await pausa(800);

// Mooncloth a 4g de mercado (más barato que crearlo a 6g): el programa decide comprar
const detalle2 = page.locator("tr.tr-detalle").first();
const filaMoon = detalle2.locator("tr", { has: page.locator('.en:text-is("Mooncloth")') }).first();
await filaMoon.locator("input.precio").fill("4"); await page.keyboard.press("Enter"); await pausa(600);
const filaVest2 = page.locator("#tab-tailoring tr.fila-receta", { hasText: "Mooncloth Vest" }).first();
let c2 = (await filaVest2.locator("td").allInnerTexts()).map((s) => s.replace(/\s+/g, " ").trim());
console.log("Mooncloth a 4g, decidir:", c2[2], c2[4]);
assert.match(c2[2], /^32g$/);
// Forzar "Siempre crear"
await page.locator("tr.tr-detalle select[data-key^='modo:']").nth(1).selectOption("crear"); await pausa(600);
c2 = (await page.locator("#tab-tailoring tr.fila-receta", { hasText: "Mooncloth Vest" }).first().locator("td").allInnerTexts()).map((s) => s.replace(/\s+/g, " ").trim());
console.log("Mooncloth siempre crear:", c2[2]);
assert.match(c2[2], /^40g$/);
await page.locator("tr.tr-detalle select[data-key^='modo:']").nth(1).selectOption("auto"); await pausa(400);

// Plan de producción x10
await escribir("tr.tr-detalle input[data-key='veces']", "10");
const plan = await texto("tr.tr-detalle .plan-row");
console.log("plan:", plan);
assert.match(plan, /Costo total: 320g/);
assert.match(plan, /Ganancia total: 1\.?580g/);

// --- Encantamiento: servicio
await clic("button[data-tab='enchanting']"); await pausa(300);
await page.fill("#q-enchanting", "fuerza excelente"); await pausa(400);
const filaEnc = page.locator("#tab-enchanting tr.fila-receta", { hasText: "Enchant Bracer - Superior Strength" }).first();
await filaEnc.locator("td").first().click(); await pausa(500);
const det2 = page.locator("tr.tr-detalle").first();
for (const [nom, precio] of [["Illusion Dust", "2"], ["Greater Eternal Essence", "3,5"]]) {
  const r = det2.locator("tr", { has: page.locator(`.en:text-is("${nom}")`) }).first();
  await r.locator("input.precio").scrollIntoViewIfNeeded();
  await r.locator("input.precio").click(); await r.locator("input.precio").fill(precio); await page.keyboard.press("Enter"); await pausa(400);
}
await escribir(`#tab-enchanting tr.fila-receta:has-text("Enchant Bracer - Superior Strength") input.precio`, "80");
const ce = (await page.locator("#tab-enchanting tr.fila-receta", { hasText: "Enchant Bracer - Superior Strength" }).first().locator("td").allInnerTexts()).map((s) => s.replace(/\s+/g, " ").trim());
console.log("fila encantamiento:", ce);
// costo 6*2 + 6*3.5 = 33g ; venta 80g sin comisión ; ganancia 47g ; margen 58,8%
assert.match(ce[2], /^33g$/); assert.match(ce[4], /^47g$/); assert.match(ce[5], /58,8%/);

// Formato inválido
const inpVenta = page.locator(`#tab-enchanting tr.fila-receta:has-text("Enchant Bracer - Superior Strength") input.precio`);
await inpVenta.fill("abc"); await page.keyboard.press("Enter"); await pausa(300);
assert.ok(await inpVenta.evaluate((el) => el.classList.contains("invalido")));
await inpVenta.fill("80"); await page.keyboard.press("Enter"); await pausa(300);

// --- Sidebar de ingredientes (enchanting tab)
await page.fill("#q-enchanting", "");
// El sidebar debe mostrar materias primas de encantamiento
const matItems = await page.locator("#mat-body-enchanting .mat-item").count();
console.log("items en sidebar encantamiento:", matItems);
assert.ok(matItems >= 5, `sidebar enchanting tiene ${matItems} items (esperado >=5)`);
// Buscar en el sidebar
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
