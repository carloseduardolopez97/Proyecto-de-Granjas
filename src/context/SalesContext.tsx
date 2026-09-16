import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  cepaAvailableForSale,
  cepaGroupLabel,
  oldestCepaIdForSale,
  normalizeSaleAnimalType,
  parseSaleAgeWeeks,
  saleAgeWeeksFromCepa,
  saleAvgWeightKg,
  saleCepaChoices,
  saleInventoryStage,
  saleTotal,
  uid,
} from '../lib/calc'
import { loadSales, saveSales } from '../lib/storage'
import type { Cepa, CepaDeath, EngordeLot, Sale, SaleAnimalType, SalePriceMode, SalesState } from '../lib/types'
import { useCepa } from './CepaContext'

export type SaleInput = {
  date: string
  invoiceNumber: string
  animalType: SaleAnimalType
  count: number
  totalWeightKg: number
  priceMode?: SalePriceMode
  unitPrice: number
  cepaId?: string
  ageWeeks?: number
}

type SalesContextValue = {
  state: SalesState
  addSale: (input: SaleInput) => string | null
  updateSale: (id: string, input: SaleInput) => string | null
  deleteSale: (id: string) => void
}

const SalesContext = createContext<SalesContextValue | null>(null)

function parseSale(
  input: SaleInput,
  cepas: Cepa[],
  deaths: CepaDeath[],
  lots: EngordeLot[],
  sales: Sale[],
  previous?: Sale,
): Sale | string {
  if (!input.date) return 'Indica la fecha de la venta.'
  const invoiceNumber = input.invoiceNumber.trim()
  if (!invoiceNumber) return 'Indica el número de factura.'
  const animalType = normalizeSaleAnimalType(input.animalType)
  if (!animalType) return 'Elige el tipo de animal.'
  if (!Number.isInteger(input.count) || input.count <= 0) {
    return 'La cantidad de animales debe ser un número entero mayor a 0.'
  }
  if (!(input.totalWeightKg > 0)) return 'Indica el total de kilos vendidos.'
  if (!(input.unitPrice >= 0)) return 'El precio no puede ser negativo.'
  const priceMode: SalePriceMode = animalType === 'lechon' && input.priceMode === 'animal' ? 'animal' : 'kg'
  const choices = saleCepaChoices({
    animalType,
    date: input.date,
    cepas,
    deaths,
    lots,
    sales,
    exceptSaleId: previous?.id,
  })
  const requested = input.cepaId?.trim()
  const cepaId = requested || oldestCepaIdForSale(choices, input.count)
  if (!cepaId) {
    return saleInventoryStage(animalType) === 'destete'
      ? 'No hay cepas de destete con lechones vivos para esa venta.'
      : 'No hay cepas en engorde con cerdos vivos para esa venta.'
  }
  const cepa = cepas.find((item) => item.id === cepaId)
  if (!cepa) return 'Elige la cepa de la que se saca la venta.'
  if (input.date < cepa.date) return 'La fecha no puede ser anterior a la compra de esa cepa.'
  const live = cepaAvailableForSale(cepa, animalType, deaths, lots, sales, input.date, previous?.id)
  if (input.count > live) {
    return `En esa cepa solo quedan ${live} ${live === 1 ? 'animal vivo' : 'animales vivos'} ese día.`
  }
  const avgWeightKg = saleAvgWeightKg(input.totalWeightKg, input.count)
  const total = saleTotal({
    priceMode,
    unitPrice: input.unitPrice,
    count: input.count,
    totalWeightKg: input.totalWeightKg,
  })
  const cepaName = previous && previous.cepaId === cepa.id ? previous.cepaName : cepaGroupLabel(cepa)
  let ageWeeks: number | undefined
  if (requested) {
    ageWeeks = saleAgeWeeksFromCepa(cepa, input.date)
  } else {
    const parsed = parseSaleAgeWeeks(input.ageWeeks)
    if (typeof parsed === 'string') return parsed
    ageWeeks = parsed
  }
  return {
    id: previous?.id ?? uid(),
    date: input.date,
    invoiceNumber,
    animalType,
    count: input.count,
    totalWeightKg: input.totalWeightKg,
    avgWeightKg,
    priceMode,
    unitPrice: input.unitPrice,
    total,
    cepaId: cepa.id,
    cepaName,
    cepaChosen: Boolean(requested),
    ageWeeks,
  }
}

export function SalesProvider({ children }: { children: ReactNode }) {
  const cepa = useCepa()
  const [state, setState] = useState<SalesState>(loadSales)
  const stateRef = useRef(state)
  stateRef.current = state

  useEffect(() => {
    saveSales(state)
  }, [state])

  const addSale = useCallback((input: SaleInput): string | null => {
    const farm = cepa.state
    const parsed = parseSale(
      input,
      farm.cepas,
      farm.deaths ?? [],
      farm.engordeLots ?? [],
      stateRef.current.sales,
    )
    if (typeof parsed === 'string') return parsed
    const next = {
      sales: stateRef.current.sales.some((item) => item.id === parsed.id)
        ? stateRef.current.sales
        : [parsed, ...stateRef.current.sales],
    }
    saveSales(next)
    setState(next)
    return null
  }, [cepa.state])

  const updateSale = useCallback((id: string, input: SaleInput): string | null => {
    const current = stateRef.current.sales.find((item) => item.id === id)
    if (!current) return 'No se encontró la venta.'
    const farm = cepa.state
    const parsed = parseSale(
      input,
      farm.cepas,
      farm.deaths ?? [],
      farm.engordeLots ?? [],
      stateRef.current.sales,
      current,
    )
    if (typeof parsed === 'string') return parsed
    const next = { sales: stateRef.current.sales.map((item) => (item.id === id ? parsed : item)) }
    saveSales(next)
    setState(next)
    return null
  }, [cepa.state])

  const deleteSale = useCallback((id: string) => {
    const next = { sales: stateRef.current.sales.filter((item) => item.id !== id) }
    saveSales(next)
    setState(next)
  }, [])

  return (
    <SalesContext.Provider value={{ state, addSale, updateSale, deleteSale }}>{children}</SalesContext.Provider>
  )
}

export function useSales(): SalesContextValue {
  const ctx = useContext(SalesContext)
  if (!ctx) throw new Error('useSales debe usarse dentro de SalesProvider')
  return ctx
}
