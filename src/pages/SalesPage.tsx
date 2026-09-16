import { useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ClearFiltersButton, FilterField, HistoryFilterBar, inDateRange } from '../components/HistoryFilters'
import Modal, { afterSaveReadyForNext, SavedNotice } from '../components/Modal'
import { useCepa } from '../context/CepaContext'
import { useFeed } from '../context/FeedContext'
import { usePharmacy } from '../context/PharmacyContext'
import { useSales, type SaleInput } from '../context/SalesContext'
import {
  formatDop,
  formatDopUnit,
  formatKg,
  formatSaleAgeWeeks,
  oldestCepaIdForSale,
  SALE_ANIMAL_TYPES,
  saleAgeWeeksFromCepa,
  saleAnimalTypeLabel,
  saleAvgWeightKg,
  saleCepaChoices,
  saleImpliedPricePerKg,
  saleMargin,
  saleTotal,
  todayIso,
} from '../lib/calc'
import { useQuickAdd } from '../lib/quickAdd'
import type { Sale, SaleAnimalType, SalePriceMode } from '../lib/types'

export default function SalesPage() {
  const { state, addSale, updateSale, deleteSale } = useSales()
  const farm = useCepa().state
  const feedUses = useFeed().state.uses
  const injectionUses = usePharmacy().state.uses
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Sale | null>(null)
  const [removing, setRemoving] = useState<Sale | null>(null)
  const [typeFilter, setTypeFilter] = useState<SaleAnimalType | ''>('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const historyRef = useRef<HTMLDivElement>(null)

  useQuickAdd({
    venta: () => {
      setEditing(null)
      setFormOpen(true)
    },
  })

  const rows = useMemo(
    () => [...state.sales].sort((a, b) => b.date.localeCompare(a.date) || b.invoiceNumber.localeCompare(a.invoiceNumber)),
    [state.sales],
  )
  const visibleRows = useMemo(
    () =>
      rows.filter(
        (row) => (!typeFilter || row.animalType === typeFilter) && inDateRange(row.date, fromDate, toDate),
      ),
    [rows, typeFilter, fromDate, toDate],
  )
  const margins = useMemo(
    () =>
      new Map(
        rows.map((row) => [
          row.id,
          saleMargin({
            income: row.total,
            count: row.count,
            animalType: row.animalType,
            date: row.date,
            cepaId: row.cepaId,
            exceptSaleId: row.id,
            cepas: farm.cepas,
            deaths: farm.deaths ?? [],
            lots: farm.engordeLots ?? [],
            sales: state.sales,
            feedUses,
            injectionUses,
          }),
        ]),
      ),
    [farm.cepas, farm.deaths, farm.engordeLots, feedUses, injectionUses, rows, state.sales],
  )
  const totals = useMemo(
    () =>
      rows.reduce(
        (acc, row) => {
          acc.count += row.count
          acc.kg += row.totalWeightKg
          acc.income += row.total
          acc.profit += margins.get(row.id)?.profit ?? 0
          return acc
        },
        { count: 0, kg: 0, income: 0, profit: 0 },
      ),
    [margins, rows],
  )
  const filtered = useMemo(
    () =>
      visibleRows.reduce(
        (acc, row) => {
          acc.count += row.count
          acc.kg += row.totalWeightKg
          acc.income += row.total
          acc.profit += margins.get(row.id)?.profit ?? 0
          return acc
        },
        { count: 0, kg: 0, income: 0, profit: 0 },
      ),
    [margins, visibleRows],
  )
  const byType = useMemo(() => {
    const map = new Map<
      SaleAnimalType,
      { type: SaleAnimalType; count: number; kg: number; income: number; profit: number }
    >()
    for (const row of rows) {
      const current = map.get(row.animalType) ?? { type: row.animalType, count: 0, kg: 0, income: 0, profit: 0 }
      current.count += row.count
      current.kg += row.totalWeightKg
      current.income += row.total
      current.profit += margins.get(row.id)?.profit ?? 0
      map.set(row.animalType, current)
    }
    return SALE_ANIMAL_TYPES.map((item) => map.get(item.value)).filter(
      (
        row,
      ): row is { type: SaleAnimalType; count: number; kg: number; income: number; profit: number } => Boolean(row),
    )
  }, [margins, rows])

  return (
    <section>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="chip mb-3">Salidas</p>
          <h2 className="font-display text-4xl">Ventas</h2>
          <p className="mt-2 max-w-2xl text-[var(--muted)]">
            Solo lechones de destete y cerdos de engorde. Cada factura descuenta de la cepa que elijas, o de
            la más antigua si no eliges. El ingreso es lo cobrado; la ganancia resta el costo de esos
            animales (compra + alimento y farmacia de esa etapa).
          </p>
        </div>
        <button
          className="btn btn-primary"
          type="button"
          onClick={() => {
            setEditing(null)
            setFormOpen(true)
          }}
        >
          Registrar venta
        </button>
      </div>

      <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <HoverStat
          label="Animales vendidos"
          value={String(totals.count)}
          empty="Aún no hay ventas."
          breakdown={byType.map((row) => ({
            key: row.type,
            name: saleAnimalTypeLabel(row.type),
            value: String(row.count),
          }))}
        />
        <HoverStat
          label="Kilos vendidos"
          value={`${formatKg(totals.kg)} kg`}
          empty="Aún no hay kilos registrados."
          breakdown={byType.map((row) => ({
            key: `${row.type}-kg`,
            name: saleAnimalTypeLabel(row.type),
            value: `${formatKg(row.kg)} kg`,
          }))}
        />
        <Stat
          label="Promedio / animal"
          value={`${formatKg(saleAvgWeightKg(totals.kg, totals.count))} kg`}
        />
        <HoverStat
          label="Ingreso"
          value={formatDop(totals.income)}
          empty="Aún no hay ventas."
          breakdown={byType.map((row) => ({
            key: `${row.type}-income`,
            name: saleAnimalTypeLabel(row.type),
            value: formatDop(row.income),
          }))}
        />
        <HoverStat
          label="Ganancia"
          value={formatDop(totals.profit)}
          empty="Aún no hay ventas."
          valueClass={totals.profit < 0 ? 'text-[var(--danger)]' : ''}
          breakdown={byType.map((row) => ({
            key: `${row.type}-profit`,
            name: saleAnimalTypeLabel(row.type),
            value: formatDop(row.profit),
          }))}
        />
      </div>

      <div ref={historyRef} className="surface overflow-x-auto rounded-3xl p-5">
        <h3 className="font-display text-2xl">Historial de ventas</h3>
        {rows.length === 0 ? (
          <p className="mt-3 text-[var(--muted)]">Aún no hay ventas. Registra la primera factura.</p>
        ) : (
          <>
            <HistoryFilterBar>
              <FilterField label="Tipo">
                <select
                  className="field"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter((e.target.value || '') as SaleAnimalType | '')}
                >
                  <option value="">Todos</option>
                  {SALE_ANIMAL_TYPES.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </FilterField>
              <FilterField label="Desde">
                <input className="field" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
              </FilterField>
              <FilterField label="Hasta">
                <input className="field" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
              </FilterField>
              <ClearFiltersButton
                disabled={!typeFilter && !fromDate && !toDate}
                onClick={() => {
                  setTypeFilter('')
                  setFromDate('')
                  setToDate('')
                }}
              />
            </HistoryFilterBar>
            {visibleRows.length === 0 ? (
              <p className="mt-3 text-[var(--muted)]">Ninguna venta coincide con esos filtros.</p>
            ) : (
              <table className="mt-4 w-full min-w-[1100px] text-left text-sm">
                <thead className="text-xs tracking-wide text-[var(--muted)] uppercase">
                  <tr>
                    <th className="pb-2 font-semibold">Fecha</th>
                    <th className="pb-2 font-semibold">Factura</th>
                    <th className="pb-2 font-semibold">Cepa</th>
                    <th className="pb-2 font-semibold">Edad</th>
                    <th className="pb-2 font-semibold">Tipo</th>
                    <th className="pb-2 font-semibold">Cantidad</th>
                    <th className="pb-2 font-semibold">Kilos</th>
                    <th className="pb-2 font-semibold">Prom. / animal</th>
                    <th className="pb-2 font-semibold">Precio</th>
                    <th className="pb-2 font-semibold">Ingreso</th>
                    <th className="pb-2 font-semibold">Ganancia</th>
                    <th className="pb-2 font-semibold" />
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((row) => {
                    const margin = margins.get(row.id)
                    return (
                    <tr key={row.id} className="border-t border-[var(--line)]">
                      <td className="py-3">{row.date}</td>
                      <td className="py-3">{row.invoiceNumber}</td>
                      <td className="py-3">{row.cepaName || '—'}</td>
                      <td className="py-3">{formatSaleAgeWeeks(row.ageWeeks)}</td>
                      <td className="py-3">{saleAnimalTypeLabel(row.animalType)}</td>
                      <td className="py-3">{row.count}</td>
                      <td className="py-3">{formatKg(row.totalWeightKg)} kg</td>
                      <td className="py-3">{formatKg(row.avgWeightKg)} kg</td>
                      <td className="py-3">
                        {row.priceMode === 'animal' ? (
                          <>
                            <div>{formatDopUnit(row.unitPrice)} / lechón</div>
                            <div className="text-xs text-[var(--muted)]">
                              {formatDopUnit(saleImpliedPricePerKg(row))} / kg
                            </div>
                          </>
                        ) : (
                          <div>{formatDopUnit(row.unitPrice)} / kg</div>
                        )}
                      </td>
                      <td className="py-3">{formatDop(row.total)}</td>
                      <td className={`py-3 ${margin && margin.profit < 0 ? 'text-[var(--danger)]' : ''}`}>
                        {formatDop(margin?.profit ?? 0)}
                        {margin?.note && (
                          <div className="mt-0.5 text-xs font-normal text-[var(--muted)]">Estimado parcial</div>
                        )}
                      </td>
                      <td className="py-3">
                        <div className="flex justify-end gap-1">
                          <IconButton
                            label="Editar"
                            onClick={() => {
                              setEditing(row)
                              setFormOpen(true)
                            }}
                          >
                            <PencilIcon />
                          </IconButton>
                          <IconButton label="Eliminar" onClick={() => setRemoving(row)}>
                            <TrashIcon />
                          </IconButton>
                        </div>
                      </td>
                    </tr>
                    )
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[var(--line)]">
                    <td className="py-3 font-semibold" colSpan={5}>
                      Total
                    </td>
                    <td className="py-3 font-semibold">{filtered.count}</td>
                    <td className="py-3 font-semibold">{formatKg(filtered.kg)} kg</td>
                    <td className="py-3" />
                    <td className="py-3" />
                    <td className="py-3 font-semibold">{formatDop(filtered.income)}</td>
                    <td className="py-3 font-semibold">{formatDop(filtered.profit)}</td>
                    <td className="py-3" />
                  </tr>
                </tfoot>
              </table>
            )}
          </>
        )}
      </div>

      {formOpen && (
        <SaleForm
          key={editing?.id ?? 'new'}
          initial={editing}
          farm={farm}
          sales={state.sales}
          feedUses={feedUses}
          injectionUses={injectionUses}
          onClose={() => {
            setFormOpen(false)
            setEditing(null)
          }}
          onSave={(input) => (editing ? updateSale(editing.id, input) : addSale(input))}
        />
      )}

      {removing && (
        <Modal title="Eliminar venta" onClose={() => setRemoving(null)}>
          <p className="text-[var(--muted)]">
            ¿Quitar la factura {removing.invoiceNumber} del {removing.date}?
          </p>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button className="btn btn-ghost" type="button" onClick={() => setRemoving(null)}>
              Cancelar
            </button>
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => {
                deleteSale(removing.id)
                setRemoving(null)
              }}
            >
              Eliminar
            </button>
          </div>
        </Modal>
      )}
    </section>
  )
}

function SaleForm({
  initial,
  farm,
  sales,
  feedUses,
  injectionUses,
  onClose,
  onSave,
}: {
  initial: Sale | null
  farm: ReturnType<typeof useCepa>['state']
  sales: Sale[]
  feedUses: ReturnType<typeof useFeed>['state']['uses']
  injectionUses: ReturnType<typeof usePharmacy>['state']['uses']
  onClose: () => void
  onSave: (input: SaleInput) => string | null
}) {
  const [date, setDate] = useState(initial?.date ?? todayIso())
  const [invoiceNumber, setInvoiceNumber] = useState(initial?.invoiceNumber ?? '')
  const [animalType, setAnimalType] = useState<SaleAnimalType>(initial?.animalType ?? 'engorde')
  const [cepaId, setCepaId] = useState(initial?.cepaChosen ? initial.cepaId ?? '' : '')
  const [ageWeeks, setAgeWeeks] = useState(initial?.ageWeeks ? String(initial.ageWeeks) : '')
  const [priceMode, setPriceMode] = useState<SalePriceMode>(initial?.priceMode ?? 'kg')
  const [count, setCount] = useState(initial ? String(initial.count) : '')
  const [totalWeight, setTotalWeight] = useState(initial ? String(initial.totalWeightKg) : '')
  const [unitPrice, setUnitPrice] = useState(initial ? String(initial.unitPrice) : '')
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const heads = Number.parseInt(count, 10) || 0
  const kg = Number(totalWeight) || 0
  const price = Number(unitPrice) || 0
  const mode: SalePriceMode = animalType === 'lechon' ? priceMode : 'kg'
  const choices = saleCepaChoices({
    animalType,
    date,
    cepas: farm.cepas,
    deaths: farm.deaths ?? [],
    lots: farm.engordeLots ?? [],
    sales,
    exceptSaleId: initial?.id,
  })
  const autoCepaId = oldestCepaIdForSale(choices, heads)
  const autoChoice = choices.find((item) => item.id === autoCepaId) ?? choices[0]
  const selectedLive = (cepaId ? choices.find((item) => item.id === cepaId) : autoChoice)?.live ?? 0
  const selectedCepa = cepaId ? farm.cepas.find((item) => item.id === cepaId) : undefined
  const computedAgeWeeks = selectedCepa ? saleAgeWeeksFromCepa(selectedCepa, date) : undefined
  const avg = saleAvgWeightKg(kg, heads)
  const total = saleTotal({ priceMode: mode, unitPrice: price, count: heads, totalWeightKg: kg })
  const margin = saleMargin({
    income: total,
    count: heads,
    animalType,
    date,
    cepaId: cepaId || undefined,
    exceptSaleId: initial?.id,
    cepas: farm.cepas,
    deaths: farm.deaths ?? [],
    lots: farm.engordeLots ?? [],
    sales,
    feedUses,
    injectionUses,
  })

  function submit(e: FormEvent) {
    e.preventDefault()
    const message = onSave({
      date,
      invoiceNumber,
      animalType,
      count: heads,
      totalWeightKg: kg,
      priceMode: mode,
      unitPrice: price,
      cepaId: cepaId || undefined,
      ageWeeks: cepaId ? computedAgeWeeks : Number(ageWeeks) || undefined,
    })
    if (message) {
      setSaved(false)
      setError(message)
      return
    }
    if (initial) {
      onClose()
      return
    }
    setInvoiceNumber('')
    setCount('')
    setTotalWeight('')
    setUnitPrice('')
    setCepaId('')
    setAgeWeeks('')
    setDate(todayIso())
    setError(null)
    setSaved(true)
    afterSaveReadyForNext(e)
  }

  return (
    <Modal title={initial ? 'Editar venta' : 'Registrar venta'} onClose={onClose}>
      <form className="grid gap-3" onSubmit={submit}>
        <label>
          <span className="label">Fecha</span>
          <input className="field" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <label>
          <span className="label">No. Factura</span>
          <input
            className="field"
            value={invoiceNumber}
            onChange={(e) => setInvoiceNumber(e.target.value)}
            placeholder="Número de factura"
            required
          />
        </label>
        <label>
          <span className="label">Tipo de animal</span>
          <select
            className="field"
            value={animalType}
            onChange={(e) => {
              const next = e.target.value as SaleAnimalType
              setAnimalType(next)
              if (next !== 'lechon') setPriceMode('kg')
            }}
            required
          >
            {SALE_ANIMAL_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">Cepa</span>
          <select className="field" value={cepaId} onChange={(e) => setCepaId(e.target.value)}>
            <option value="">Automático (cepa más antigua)</option>
            {choices.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label} · {item.live} vivos
              </option>
            ))}
          </select>
          <span className="mt-1 block text-xs text-[var(--muted)]">
            {choices.length === 0
              ? 'No hay cepas con animales vivos para este tipo.'
              : cepaId
                ? `Quedan ${selectedLive} vivos en esa cepa ese día.`
                : autoChoice
                  ? `Si no eliges, se saca de ${autoChoice.label} (${autoChoice.live} vivos).`
                  : ''}
          </span>
        </label>
        {cepaId ? (
          <p className="rounded-2xl border border-[var(--line)] px-3 py-2 text-sm">
            Edad:{' '}
            <strong>
              {computedAgeWeeks
                ? `${computedAgeWeeks} ${computedAgeWeeks === 1 ? 'semana' : 'semanas'}`
                : 'no se puede calcular'}
            </strong>
            {selectedCepa && !(selectedCepa.arrivalAgeDays > 0) ? (
              <span className="mt-1 block text-xs text-[var(--muted)]">
                Falta la edad de compra en esa cepa; se cuenta desde el día de llegada.
              </span>
            ) : (
              <span className="mt-1 block text-xs text-[var(--muted)]">
                Calculada a la fecha de la venta con la edad de llegada de la cepa.
              </span>
            )}
          </p>
        ) : (
          <label>
            <span className="label">Edad en semanas (opcional)</span>
            <input
              className="field"
              type="number"
              min={0.1}
              max={80}
              step="0.1"
              value={ageWeeks}
              onChange={(e) => setAgeWeeks(e.target.value)}
              placeholder="Si no eliges cepa, puedes anotarla"
            />
          </label>
        )}
        {animalType === 'lechon' && (
          <fieldset>
            <legend className="label">Cobrar</legend>
            <div className="mt-1 flex flex-wrap gap-2">
              <label className="btn btn-ghost">
                <input
                  className="mr-2"
                  type="radio"
                  checked={priceMode === 'kg'}
                  onChange={() => setPriceMode('kg')}
                />
                Por kilo
              </label>
              <label className="btn btn-ghost">
                <input
                  className="mr-2"
                  type="radio"
                  checked={priceMode === 'animal'}
                  onChange={() => setPriceMode('animal')}
                />
                Por lechón
              </label>
            </div>
          </fieldset>
        )}
        <label>
          <span className="label">Cantidad de animales</span>
          <input
            className="field"
            type="number"
            min={1}
            step={1}
            value={count}
            onChange={(e) => setCount(e.target.value)}
            required
          />
        </label>
        <label>
          <span className="label">Total de kilos vendidos</span>
          <input
            className="field"
            type="number"
            min={0.01}
            step="0.01"
            value={totalWeight}
            onChange={(e) => setTotalWeight(e.target.value)}
            required
          />
        </label>
        <label>
          <span className="label">{mode === 'animal' ? 'Precio por lechón' : 'Precio del kilo'}</span>
          <input
            className="field"
            type="number"
            min={0}
            step="0.01"
            value={unitPrice}
            onChange={(e) => setUnitPrice(e.target.value)}
            required
          />
        </label>
        {(heads > 0 || kg > 0 || price > 0) && (
          <div className="rounded-2xl border border-[var(--line)] px-3 py-2 text-sm">
            <p>
              Promedio por animal:{' '}
              <strong>{avg > 0 ? `${formatKg(avg)} kg` : '—'}</strong>
            </p>
            <p className="mt-1">
              Ingreso: <strong>{formatDop(total)}</strong>
            </p>
            <p className="mt-1">
              Costo estimado: <strong>{formatDop(margin.cost)}</strong>
            </p>
            <p className={`mt-1 ${margin.profit < 0 ? 'text-[var(--danger)]' : ''}`}>
              Ganancia: <strong>{formatDop(margin.profit)}</strong>
              {heads > 0 && (
                <span className="ml-1 text-xs text-[var(--muted)]">
                  ({formatDopUnit(margin.profit / heads)} / animal
                  {kg > 0 ? ` · ${formatDopUnit(margin.profit / kg)} / kg` : ''})
                </span>
              )}
            </p>
            {margin.note && (
              <p className="mt-1 text-xs text-[var(--muted)]">{margin.note}</p>
            )}
            {mode === 'animal' && kg > 0 && total > 0 && (
              <p className="mt-1 text-xs text-[var(--muted)]">
                Equivale a {formatDopUnit(saleImpliedPricePerKg({ total, totalWeightKg: kg }))} / kg
              </p>
            )}
          </div>
        )}
        {saved && <SavedNotice />}
        {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
        <button className="btn btn-primary" type="submit">
          {initial ? 'Guardar cambios' : 'Registrar venta'}
        </button>
      </form>
    </Modal>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="surface rounded-3xl p-4">
      <p className="text-xs font-semibold tracking-wide text-[var(--muted)] uppercase">{label}</p>
      <p className="mt-1 font-display text-2xl">{value}</p>
    </div>
  )
}

function HoverStat({
  label,
  value,
  breakdown,
  empty,
  valueClass = '',
}: {
  label: string
  value: string
  breakdown: Array<{ key: string; name: string; value: string }>
  empty: string
  valueClass?: string
}) {
  return (
    <div className="group relative">
      <div className="surface cursor-default rounded-3xl p-4">
        <p className="text-xs font-semibold tracking-wide text-[var(--muted)] uppercase">{label}</p>
        <p className={`mt-1 font-display text-2xl ${valueClass}`}>{value}</p>
      </div>
      <div className="pointer-events-none invisible absolute top-full left-0 z-20 mt-2 w-72 rounded-2xl border border-[var(--line)] bg-[var(--bg-elev)] p-3 text-sm shadow-lg group-hover:visible">
        {breakdown.length === 0 ? (
          <p className="text-[var(--muted)]">{empty}</p>
        ) : (
          <ul className="grid gap-1">
            {breakdown.map((row) => (
              <li key={row.key} className="flex justify-between gap-2">
                <span>{row.name}</span>
                <strong>{row.value}</strong>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button className="btn btn-ghost btn-icon" type="button" aria-label={label} title={label} onClick={onClick}>
      {children}
    </button>
  )
}

function PencilIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </svg>
  )
}
