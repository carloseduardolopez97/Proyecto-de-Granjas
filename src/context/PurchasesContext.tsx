import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { uid, usdToPesos } from '../lib/calc'
import { loadSettingsPurchases, saveSettingsPurchases } from '../lib/storage'
import type {
  FeedCurrency,
  FeedStorage,
  SettingsPurchase,
  SettingsPurchaseKind,
  SettingsPurchaseLine,
  SettingsPurchasesState,
  StockUnit,
} from '../lib/types'
import { useFeed } from './FeedContext'
import { usePharmacy } from './PharmacyContext'

export type SettingsPurchaseLineInput = {
  id?: string
  linkedId?: string
  name: string
  quantity: number
  size?: number
  unit?: StockUnit
  storage?: FeedStorage
  cost: number
  usdAmount?: number
}

export type SettingsPurchaseInput = {
  date: string
  invoiceNumber: string
  kind: SettingsPurchaseKind
  currency: FeedCurrency
  usdRate?: number
  usdTotal?: number
  total: number
  lines: SettingsPurchaseLineInput[]
}

type PurchasesContextValue = {
  state: SettingsPurchasesState
  addPurchase: (input: SettingsPurchaseInput) => string | null
  updatePurchase: (id: string, input: SettingsPurchaseInput) => string | null
  deletePurchase: (id: string) => void
}

const PurchasesContext = createContext<PurchasesContextValue | null>(null)

function parseInvoice(input: SettingsPurchaseInput): Omit<SettingsPurchase, 'id' | 'lines'> | string {
  if (!input.date) return 'Indica la fecha de la compra.'
  const invoiceNumber = input.invoiceNumber.trim()
  if (!invoiceNumber) return 'Indica el número de factura.'
  const kind = input.kind === 'farmacia' ? 'farmacia' : 'alimento'
  const currency = input.currency === 'USD' ? 'USD' : 'DOP'
  if (currency === 'USD') {
    if ((input.usdTotal ?? 0) < 0) return 'El monto en dólares no puede ser negativo.'
    if (!input.usdRate || input.usdRate <= 0) return 'Indica la tasa del dólar.'
    const usdTotal = input.usdTotal ?? 0
    const usdRate = input.usdRate
    if (!(usdTotal > 0)) return 'Indica el monto total de la compra.'
    return {
      date: input.date,
      invoiceNumber,
      kind,
      currency,
      usdTotal,
      usdRate,
      total: usdToPesos(usdTotal, usdRate),
    }
  }
  if (!(input.total >= 0)) return 'El monto total no puede ser negativo.'
  if (!(input.total > 0)) return 'Indica el monto total de la compra.'
  return {
    date: input.date,
    invoiceNumber,
    kind,
    currency: 'DOP',
    total: input.total,
  }
}

function filledLines(kind: SettingsPurchaseKind, lines: SettingsPurchaseLineInput[]): SettingsPurchaseLineInput[] | string {
  const filled = lines.filter((line) => line.name.trim() && line.quantity > 0)
  for (const line of filled) {
    if (kind === 'farmacia' && !(line.cost >= 0) && !(line.usdAmount != null && line.usdAmount >= 0)) {
      return 'Indica el precio de cada medicamento.'
    }
    if (kind === 'alimento' && !(line.cost >= 0) && !(line.usdAmount != null && line.usdAmount >= 0)) {
      return 'Indica el precio de cada alimento.'
    }
  }
  return filled
}

export function PurchasesProvider({ children }: { children: ReactNode }) {
  const pharmacy = usePharmacy()
  const feed = useFeed()
  const [state, setState] = useState<SettingsPurchasesState>(loadSettingsPurchases)
  const stateRef = useRef(state)
  stateRef.current = state

  useEffect(() => {
    saveSettingsPurchases(state)
  }, [state])

  const persist = useCallback((next: SettingsPurchasesState) => {
    saveSettingsPurchases(next)
    setState(next)
  }, [])

  const applyLinks = useCallback(
    (invoice: Omit<SettingsPurchase, 'id' | 'lines'>, lines: SettingsPurchaseLineInput[], previous?: SettingsPurchase) => {
      const previousIds = (previous?.lines ?? []).map((item) => item.linkedId).filter(Boolean) as string[]
      if (previous && previous.kind !== invoice.kind) {
        if (previous.kind === 'farmacia') pharmacy.clearSettingsMedications(previousIds)
        else feed.clearSettingsFeeds(previousIds)
      }
      const keepPrevious = previous && previous.kind === invoice.kind ? previousIds : []
      if (invoice.kind === 'farmacia') {
        const result = pharmacy.recordSettingsMedications(
          invoice.date,
          lines.map((line) => ({
            name: line.name,
            date: invoice.date,
            quantity: line.quantity,
            size: line.size ?? 1,
            unit: line.unit ?? 'ml',
            cost: line.cost,
            costCurrency: invoice.currency === 'USD' ? 'USD' : 'COP',
            usdAmount: invoice.currency === 'USD' ? line.usdAmount : undefined,
            usdRate: invoice.currency === 'USD' ? invoice.usdRate : undefined,
            linkedId: line.linkedId,
          })),
          keepPrevious,
        )
        if (typeof result === 'string') return result
        return result.linkedIds
      }
      const result = feed.recordSettingsFeeds(
        invoice.date,
        invoice.invoiceNumber,
        lines.map((line) => ({
          name: line.name,
          quantityKg: line.quantity,
          storage: line.storage ?? 'saco',
          priceCurrency: invoice.currency,
          pricePerKg: line.cost,
          usdAmount: invoice.currency === 'USD' ? line.usdAmount : undefined,
          usdRate: invoice.currency === 'USD' ? invoice.usdRate : undefined,
          linkedId: line.linkedId,
        })),
        keepPrevious,
      )
      if (typeof result === 'string') return result
      return result.linkedIds
    },
    [feed, pharmacy],
  )

  const addPurchase = useCallback(
    (input: SettingsPurchaseInput): string | null => {
      const invoice = parseInvoice(input)
      if (typeof invoice === 'string') return invoice
      const lines = filledLines(invoice.kind, input.lines)
      if (typeof lines === 'string') return lines
      const linkedIds = applyLinks(invoice, lines)
      if (typeof linkedIds === 'string') return linkedIds
      const purchase: SettingsPurchase = {
        id: uid(),
        ...invoice,
        lines: lines.map((line, index) => ({
          id: line.id ?? uid(),
          name: line.name.trim(),
          quantity: line.quantity,
          size: line.size ?? 1,
          unit: line.unit,
          storage: line.storage,
          cost: line.cost,
          usdAmount: line.usdAmount,
          linkedId: linkedIds[index],
        })),
      }
      persist({
        purchases: [purchase, ...stateRef.current.purchases],
        lastUsdRate: invoice.currency === 'USD' ? invoice.usdRate : stateRef.current.lastUsdRate,
      })
      return null
    },
    [applyLinks, persist],
  )

  const updatePurchase = useCallback(
    (id: string, input: SettingsPurchaseInput): string | null => {
      const current = stateRef.current.purchases.find((item) => item.id === id)
      if (!current) return 'No se encontró la compra.'
      const invoice = parseInvoice(input)
      if (typeof invoice === 'string') return invoice
      const lines = filledLines(invoice.kind, input.lines)
      if (typeof lines === 'string') return lines
      const linkedIds = applyLinks(invoice, lines, current)
      if (typeof linkedIds === 'string') return linkedIds
      const purchase: SettingsPurchase = {
        id,
        ...invoice,
        lines: lines.map((line, index) => ({
          id: line.id ?? uid(),
          name: line.name.trim(),
          quantity: line.quantity,
          size: line.size ?? 1,
          unit: line.unit,
          storage: line.storage,
          cost: line.cost,
          usdAmount: line.usdAmount,
          linkedId: linkedIds[index],
        })),
      }
      persist({
        purchases: stateRef.current.purchases.map((item) => (item.id === id ? purchase : item)),
        lastUsdRate: invoice.currency === 'USD' ? invoice.usdRate : stateRef.current.lastUsdRate,
      })
      return null
    },
    [applyLinks, persist],
  )

  const deletePurchase = useCallback(
    (id: string) => {
      const current = stateRef.current.purchases.find((item) => item.id === id)
      if (!current) return
      const linkedIds = current.lines.map((item) => item.linkedId).filter(Boolean) as string[]
      if (current.kind === 'farmacia') pharmacy.clearSettingsMedications(linkedIds)
      else feed.clearSettingsFeeds(linkedIds)
      persist({
        ...stateRef.current,
        purchases: stateRef.current.purchases.filter((item) => item.id !== id),
      })
    },
    [feed, persist, pharmacy],
  )

  return (
    <PurchasesContext.Provider value={{ state, addPurchase, updatePurchase, deletePurchase }}>
      {children}
    </PurchasesContext.Provider>
  )
}

export function usePurchases(): PurchasesContextValue {
  const ctx = useContext(PurchasesContext)
  if (!ctx) throw new Error('usePurchases debe usarse dentro de PurchasesProvider')
  return ctx
}
