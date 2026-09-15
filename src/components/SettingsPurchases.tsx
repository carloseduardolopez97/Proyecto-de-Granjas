import { useMemo, useState, type FormEvent } from 'react'
import Modal, { afterSaveReadyForNext, SavedNotice } from './Modal'
import { useFeed } from '../context/FeedContext'
import { usePharmacy } from '../context/PharmacyContext'
import { usePurchases, type SettingsPurchaseInput } from '../context/PurchasesContext'
import {
  FEED_STORAGES,
  STOCK_UNITS,
  type FeedCurrency,
  type FeedStorage,
  type SettingsPurchase,
  type SettingsPurchaseKind,
  type StockUnit,
} from '../lib/types'
import {
  formatDop,
  formatUsd,
  SETTINGS_PURCHASE_KINDS,
  settingsPurchaseKindLabel,
  settingsPurchaseLinesTotal,
  todayIso,
  uid,
  usdToPesos,
  usesPackageSize,
} from '../lib/calc'
import { useQuickAdd } from '../lib/quickAdd'

export default function SettingsPurchases() {
  const { state, addPurchase, updatePurchase, deletePurchase } = usePurchases()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<SettingsPurchase | null>(null)
  const [removing, setRemoving] = useState<SettingsPurchase | null>(null)
  const rows = useMemo(
    () =>
      [...state.purchases].sort(
        (a, b) => b.date.localeCompare(a.date) || b.invoiceNumber.localeCompare(a.invoiceNumber),
      ),
    [state.purchases],
  )

  useQuickAdd({
    'compra-ajustes': () => {
      setEditing(null)
      setFormOpen(true)
    },
  })

  return (
    <div className="surface rounded-3xl p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-display text-2xl">Compras</h3>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Factura, tipo (alimento o farmacia) y monto total. Si añades medicamentos o alimentos, se
            guardan en Ajustes para usarlos después. El total de la factura no tiene que coincidir con
            la suma de esos ítems: esa suma solo sirve para el costo al registrar.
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
          Registrar compra
        </button>
      </div>
      {rows.length === 0 ? (
        <p className="mt-3 text-[var(--muted)]">Todavía no hay compras registradas aquí.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="text-xs tracking-wide text-[var(--muted)] uppercase">
              <tr>
                <th className="pb-2 font-semibold">Fecha</th>
                <th className="pb-2 font-semibold">Factura</th>
                <th className="pb-2 font-semibold">Tipo</th>
                <th className="pb-2 font-semibold">Ítems</th>
                <th className="pb-2 font-semibold">Total</th>
                <th className="pb-2 font-semibold" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-[var(--line)]">
                  <td className="py-3">{row.date}</td>
                  <td className="py-3">{row.invoiceNumber}</td>
                  <td className="py-3">{settingsPurchaseKindLabel(row.kind)}</td>
                  <td className="py-3">{row.lines.length === 0 ? '—' : row.lines.map((item) => item.name).join(', ')}</td>
                  <td className="py-3">
                    <div>{formatDop(row.total)}</div>
                    {row.currency === 'USD' && row.usdTotal != null && row.usdRate ? (
                      <div className="text-xs text-[var(--muted)]">
                        {formatUsd(row.usdTotal)} · tasa {row.usdRate}
                      </div>
                    ) : null}
                  </td>
                  <td className="py-3">
                    <div className="flex justify-end gap-1">
                      <button
                        className="btn btn-ghost"
                        type="button"
                        onClick={() => {
                          setEditing(row)
                          setFormOpen(true)
                        }}
                      >
                        Editar
                      </button>
                      <button className="btn btn-ghost" type="button" onClick={() => setRemoving(row)}>
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {formOpen && (
        <PurchaseForm
          key={editing?.id ?? 'new'}
          initial={editing}
          lastUsdRate={state.lastUsdRate}
          onClose={() => {
            setFormOpen(false)
            setEditing(null)
          }}
          onSave={(input) => (editing ? updatePurchase(editing.id, input) : addPurchase(input))}
        />
      )}

      {removing && (
        <Modal title="Eliminar compra" onClose={() => setRemoving(null)}>
          <p className="text-[var(--muted)]">
            ¿Quitar la factura {removing.invoiceNumber} del {removing.date}? Los ítems que se
            agregaron a farmacia o alimento también se quitan de esa entrada.
          </p>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button className="btn btn-ghost" type="button" onClick={() => setRemoving(null)}>
              Cancelar
            </button>
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => {
                deletePurchase(removing.id)
                setRemoving(null)
              }}
            >
              Eliminar
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

type DraftLine = {
  key: string
  id?: string
  linkedId?: string
  name: string
  quantity: string
  size: string
  unit: StockUnit
  storage: FeedStorage
  price: string
}

function emptyLine(): DraftLine {
  return {
    key: uid(),
    name: '',
    quantity: '',
    size: '',
    unit: 'ml',
    storage: 'saco',
    price: '',
  }
}

function PurchaseForm({
  initial,
  lastUsdRate,
  onClose,
  onSave,
}: {
  initial: SettingsPurchase | null
  lastUsdRate?: number
  onClose: () => void
  onSave: (input: SettingsPurchaseInput) => string | null
}) {
  const pharmacy = usePharmacy().state
  const feed = useFeed().state
  const [date, setDate] = useState(initial?.date ?? todayIso())
  const [invoiceNumber, setInvoiceNumber] = useState(initial?.invoiceNumber ?? '')
  const [kind, setKind] = useState<SettingsPurchaseKind>(initial?.kind ?? 'alimento')
  const [currency, setCurrency] = useState<FeedCurrency>(initial?.currency ?? 'DOP')
  const [total, setTotal] = useState(initial && initial.currency !== 'USD' ? String(initial.total) : '')
  const [usdTotal, setUsdTotal] = useState(
    initial?.currency === 'USD' && initial.usdTotal != null ? String(initial.usdTotal) : '',
  )
  const [usdRate, setUsdRate] = useState(
    initial?.currency === 'USD' && initial.usdRate
      ? String(initial.usdRate)
      : lastUsdRate
        ? String(lastUsdRate)
        : feed.lastUsdRate
          ? String(feed.lastUsdRate)
          : pharmacy.lastUsdRate
            ? String(pharmacy.lastUsdRate)
            : '',
  )
  const [lines, setLines] = useState<DraftLine[]>(
    initial?.lines.length
      ? initial.lines.map((line) => ({
          key: line.id,
          id: line.id,
          linkedId: line.linkedId,
          name: line.name,
          quantity: String(line.quantity),
          size: line.size ? String(line.size) : '',
          unit: line.unit ?? 'ml',
          storage: line.storage ?? 'saco',
          price:
            initial.currency === 'USD' && line.usdAmount != null
              ? String(line.usdAmount)
              : String(line.cost),
        }))
      : [],
  )
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const rate = Number(usdRate) || 0
  const invoicePesos =
    currency === 'USD' ? usdToPesos(Number(usdTotal) || 0, rate) : Number(total) || 0
  const parsedLines = lines.map((line) => {
    const quantity = Number(line.quantity) || 0
    const price = Number(line.price) || 0
    const cost = currency === 'USD' ? usdToPesos(price, rate) : price
    return {
      quantity,
      cost,
      usdAmount: currency === 'USD' ? price : undefined,
      name: line.name,
    }
  })
  const itemsTotal = settingsPurchaseLinesTotal(
    kind,
    parsedLines.filter((line) => line.name.trim() && line.quantity > 0),
  )

  function submit(e: FormEvent) {
    e.preventDefault()
    const message = onSave({
      date,
      invoiceNumber,
      kind,
      currency,
      usdRate: currency === 'USD' ? rate : undefined,
      usdTotal: currency === 'USD' ? Number(usdTotal) || 0 : undefined,
      total: invoicePesos,
      lines: lines
        .filter((line) => line.name.trim() && (Number(line.quantity) || 0) > 0)
        .map((line) => {
          const price = Number(line.price) || 0
          return {
            id: line.id,
            linkedId: line.linkedId,
            name: line.name,
            quantity: Number(line.quantity) || 0,
            size: Number(line.size) || 1,
            unit: line.unit,
            storage: line.storage,
            cost: currency === 'USD' ? usdToPesos(price, rate) : price,
            usdAmount: currency === 'USD' ? price : undefined,
          }
        }),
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
    setTotal('')
    setUsdTotal('')
    setLines([])
    setError(null)
    setSaved(true)
    afterSaveReadyForNext(e)
  }

  function applyCatalogName(line: DraftLine, name: string): DraftLine {
    if (kind === 'farmacia') {
      const profile = (pharmacy.catalog ?? []).find(
        (item) => item.name.toLowerCase() === name.trim().toLowerCase(),
      )
      if (!profile) return { ...line, name }
      const last = profile.lastCost
      return {
        ...line,
        name: profile.name,
        unit: profile.unit,
        size: profile.size ? String(profile.size) : '',
        price:
          currency === 'USD' && rate > 0
            ? String(Number((last / rate).toFixed(4)))
            : last
              ? String(last)
              : line.price,
      }
    }
    const product = feed.products.find((item) => item.name.toLowerCase() === name.trim().toLowerCase())
    if (!product) return { ...line, name }
    const last = product.pricePerKg
    return {
      ...line,
      name: product.name,
      price:
        currency === 'USD' && product.priceCurrency === 'USD' && product.usdAmount != null
          ? String(product.usdAmount)
          : currency === 'USD' && rate > 0
            ? String(Number((last / rate).toFixed(4)))
            : String(last),
    }
  }

  const catalogNames =
    kind === 'farmacia'
      ? (pharmacy.catalog ?? []).map((item) => item.name)
      : feed.products.map((item) => item.name)

  return (
    <Modal title={initial ? 'Editar compra' : 'Registrar compra'} onClose={onClose}>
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
          <span className="label">Tipo</span>
          <select
            className="field"
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as SettingsPurchaseKind)
              setLines([])
            }}
            required
          >
            {SETTINGS_PURCHASE_KINDS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">Moneda</span>
          <select
            className="field"
            value={currency}
            onChange={(e) => {
              const next = e.target.value as FeedCurrency
              setCurrency(next)
              if (next === 'USD' && !usdRate) {
                setUsdRate(
                  lastUsdRate
                    ? String(lastUsdRate)
                    : feed.lastUsdRate
                      ? String(feed.lastUsdRate)
                      : pharmacy.lastUsdRate
                        ? String(pharmacy.lastUsdRate)
                        : '',
                )
              }
            }}
          >
            <option value="DOP">Pesos (DOP)</option>
            <option value="USD">Dólares (USD)</option>
          </select>
        </label>
        {currency === 'USD' ? (
          <>
            <label>
              <span className="label">Monto total (USD)</span>
              <input
                className="field"
                type="number"
                min={0.01}
                step="0.01"
                value={usdTotal}
                onChange={(e) => setUsdTotal(e.target.value)}
                required
              />
            </label>
            <label>
              <span className="label">Tasa del dólar (pesos por 1 USD)</span>
              <input
                className="field"
                type="number"
                min={0.01}
                step="any"
                value={usdRate}
                onChange={(e) => setUsdRate(e.target.value)}
                placeholder="Ej. 60"
                required
              />
            </label>
          </>
        ) : (
          <label>
            <span className="label">Monto total de la compra</span>
            <input
              className="field"
              type="number"
              min={0.01}
              step="0.01"
              value={total}
              onChange={(e) => setTotal(e.target.value)}
              required
            />
          </label>
        )}
        {invoicePesos > 0 && (
          <p className="text-sm text-[var(--muted)]">Total de la factura en pesos: {formatDop(invoicePesos)}</p>
        )}

        <div className="rounded-2xl border border-[var(--line)] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">{kind === 'farmacia' ? 'Medicamentos' : 'Alimentos'}</p>
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => setLines((rows) => [...rows, emptyLine()])}
            >
              Añadir
            </button>
          </div>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Lo que añadas se guarda en Ajustes para reutilizarlo. El precio de cada ítem es para el
            registro; no tiene que sumar el total de la factura.
          </p>
          {lines.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--muted)]">Sin ítems. La compra puede ir solo con el total.</p>
          ) : (
            <ul className="mt-3 grid gap-3">
              {lines.map((line) => (
                <li key={line.key} className="grid gap-2 rounded-xl bg-[var(--bg)] p-3">
                  <label>
                    <span className="label">Nombre</span>
                    <input
                      className="field"
                      list={`purchase-catalog-${kind}`}
                      value={line.name}
                      onChange={(e) =>
                        setLines((rows) =>
                          rows.map((item) =>
                            item.key === line.key ? applyCatalogName(item, e.target.value) : item,
                          ),
                        )
                      }
                      placeholder={kind === 'farmacia' ? 'Medicamento' : 'Alimento'}
                    />
                  </label>
                  {kind === 'farmacia' && (
                    <>
                      <label>
                        <span className="label">Unidad</span>
                        <select
                          className="field"
                          value={line.unit}
                          onChange={(e) =>
                            setLines((rows) =>
                              rows.map((item) =>
                                item.key === line.key
                                  ? { ...item, unit: e.target.value as StockUnit }
                                  : item,
                              ),
                            )
                          }
                        >
                          {STOCK_UNITS.map((item) => (
                            <option key={item.value} value={item.value}>
                              {item.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      {usesPackageSize(line.unit) && (
                        <label>
                          <span className="label">Tamaño del envase</span>
                          <input
                            className="field"
                            type="number"
                            min={0.01}
                            step="any"
                            value={line.size}
                            onChange={(e) =>
                              setLines((rows) =>
                                rows.map((item) =>
                                  item.key === line.key ? { ...item, size: e.target.value } : item,
                                ),
                              )
                            }
                          />
                        </label>
                      )}
                    </>
                  )}
                  {kind === 'alimento' && (
                    <label>
                      <span className="label">Almacenado en</span>
                      <select
                        className="field"
                        value={line.storage}
                        onChange={(e) =>
                          setLines((rows) =>
                            rows.map((item) =>
                              item.key === line.key
                                ? { ...item, storage: e.target.value as FeedStorage }
                                : item,
                            ),
                          )
                        }
                      >
                        {FEED_STORAGES.map((item) => (
                          <option key={item.value} value={item.value}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    <span className="label">{kind === 'farmacia' ? 'Cantidad' : 'Cantidad (kg)'}</span>
                    <input
                      className="field"
                      type="number"
                      min={0.01}
                      step="any"
                      value={line.quantity}
                      onChange={(e) =>
                        setLines((rows) =>
                          rows.map((item) =>
                            item.key === line.key ? { ...item, quantity: e.target.value } : item,
                          ),
                        )
                      }
                    />
                  </label>
                  <label>
                    <span className="label">
                      {kind === 'farmacia'
                        ? currency === 'USD'
                          ? 'Precio del medicamento (USD)'
                          : 'Precio del medicamento'
                        : currency === 'USD'
                          ? 'Precio por kg (USD)'
                          : 'Precio por kg'}
                    </span>
                    <input
                      className="field"
                      type="number"
                      min={0}
                      step="any"
                      value={line.price}
                      onChange={(e) =>
                        setLines((rows) =>
                          rows.map((item) =>
                            item.key === line.key ? { ...item, price: e.target.value } : item,
                          ),
                        )
                      }
                    />
                  </label>
                  <button
                    className="btn btn-ghost justify-self-start"
                    type="button"
                    onClick={() => setLines((rows) => rows.filter((item) => item.key !== line.key))}
                  >
                    Quitar
                  </button>
                </li>
              ))}
            </ul>
          )}
          <datalist id={`purchase-catalog-${kind}`}>
            {catalogNames.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          {itemsTotal > 0 && (
            <p className="mt-3 text-sm text-[var(--muted)]">
              Suma de {kind === 'farmacia' ? 'medicamentos' : 'alimentos'} (costo de registro):{' '}
              {formatDop(itemsTotal)}
              {invoicePesos > 0 ? ` · Factura: ${formatDop(invoicePesos)}` : ''}
              . No tienen que ser iguales.
            </p>
          )}
        </div>

        {saved && <SavedNotice />}
        {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
        <button className="btn btn-primary" type="submit">
          {initial ? 'Guardar cambios' : 'Registrar compra'}
        </button>
      </form>
    </Modal>
  )
}
