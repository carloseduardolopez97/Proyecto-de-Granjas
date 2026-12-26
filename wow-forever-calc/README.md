# Calculadora de recetas · WoW: Forever

Calculadora de costos y beneficios para **Encantamiento** y **Sastrería** de *World of Warcraft: Forever*
(Blizzard, cliente Classic 1.60.1). Tú escribes los precios de las materias primas y de los
ingredientes intermedios; el programa calcula por receta el **costo de crear**, el **precio de venta**,
la **ganancia**, el **margen** y el **ROI**, incluyendo recetas que usan ingredientes crafteados
(por ejemplo, Jubón de tela lunar → Tela lunar → Tela de inferi).

No tiene dependencias: solo necesita **Node.js 18 o superior**.

## Cómo correrla

```bash
cd wow-forever-calc
npm start            # abre http://localhost:5180  (otro puerto: PORT=8080 npm start)
npm test             # pruebas de la lógica de cálculo y de integridad de los datos
```

## Cómo se usa

1. **Recetas**: filtra por profesión, categoría, texto o habilidad. Haz clic en una receta para ver el
   desglose de ingredientes, ponerles precio ahí mismo y ver el plan de producción (N crafteos y lista de
   materias primas a conseguir).
2. **Precios de ingredientes**: lista de ingredientes (por defecto, los que te faltan para las recetas
   filtradas). Para los ingredientes crafteados elige **Decidir** (el más barato entre comprar y crear),
   **Siempre crear** o **Siempre comprar**.
3. Precios en oro (`12.5`) o con unidades (`1g 50s 3c`; también `o`/`p`/`c`). El precio de un ingrediente
   sirve para comprarlo y para venderlo.
4. **Encantamientos**: no crean un objeto, son un servicio; el precio de venta se escribe en la fila de la
   receta. Para los objetos (sastrería, varas, aceites, etc.) el precio de venta es el precio del objeto.
5. La **comisión de subasta** (5% casa de facción, 15% neutral) se descuenta solo de objetos, no de servicios.
6. Los precios se guardan en tu navegador. Puedes **exportar/importar** precios (JSON) y bajar un **reporte CSV**
   de las recetas filtradas.

Los ingredientes crafteados por **otras profesiones** (tintes y esencias de Alquimia, barras de Minería,
cueros de Peletería, varas de Herrería) no tienen receta en los datos: aparecen marcados y su precio de
mercado lo escribes tú. Los crafteados dentro de Encantamiento/Sastrería (paños, Tela lunar, Cuero encantado,
Mota de magia) se calculan solos.

Definiciones: `ganancia = venta neta − costo`, `margen = ganancia / venta neta`, `ROI = ganancia / costo`.
Una receta sin todos los precios muestra “Faltan N precios” y no calcula ganancia.

## Datos

`public/data/recetas.json` contiene 641 recetas (226 de Encantamiento, 415 de Sastrería), el catálogo de objetos
(nombres en español e inglés), y para cada receta su estado de verificación. La pestaña
**Fuentes y verificación** resume qué está verificado y qué no.

- Fuentes cruzadas: cliente del juego build **1.60.1.71542** vía [The Forever Era](https://theforeverera.com/en/recipes/)
  y la base de datos [Wowhead WoW Forever](https://www.wowhead.com/forever/spells/professions). Una receta es
  `verificado` cuando ambas coinciden en ingredientes y cantidades.
- Regenerar (requiere Python 3 e internet): `npm run datos`. Los datos descargados se cachean en `.cache/`
  (ignorado por git); usa `python3 scripts/build-data.py --refresh` para forzar una nueva descarga.
- Cambios del PTR 1.60.2 aún no aplicados: ver `meta.cambios_pendientes_ptr_1_60_2` en el JSON.

## Prueba de extremo a extremo (opcional)

```bash
npm start &
npm i --no-save playwright-core
CHROME_PATH=/ruta/a/chrome node test/e2e.mjs
```

## Estructura

```
public/            interfaz (index.html, app.js, styles.css) y lógica pura (calc.js)
public/data/      datos verificados (recetas.json)
scripts/           build-data.py (genera el JSON)
test/              pruebas con node:test (+ e2e.mjs opcional)
server.mjs         servidor estático sin dependencias
```
