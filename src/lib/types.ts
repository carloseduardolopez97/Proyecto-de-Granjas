export type StockUnit = 'ml' | 'cc' | 'sobre' | 'litro' | 'pastilla' | 'kg'

export type FarmStage = 'destete' | 'engorde'

export const STOCK_UNITS: Array<{ value: StockUnit; label: string; hint: string }> = [
  { value: 'ml', label: 'Inyectable (ml)', hint: 'Frascos o envases medidos en mililitros' },
  { value: 'cc', label: 'Inyectable (cc)', hint: 'Frascos o envases medidos en centímetros cúbicos' },
  { value: 'sobre', label: 'Sobres', hint: 'Polvo o soluble, típico para el agua' },
  { value: 'litro', label: 'Litros', hint: 'Líquido a granel o para el agua' },
  { value: 'pastilla', label: 'Pastillas', hint: 'Tabletas o comprimidos' },
  { value: 'kg', label: 'Kilogramos', hint: 'Polvo o premix a granel' },
]

export type CostCurrency = 'COP' | 'USD'

export type MedicationEntry = {
  id: string
  name: string
  date: string
  quantity: number
  size: number
  unit: StockUnit
  cost: number
  remaining: number
  costCurrency: CostCurrency
  usdAmount?: number
  usdRate?: number
}

export type InjectionLine = {
  medicationName: string
  amount: number
  unit: StockUnit
}

export type Injection = {
  id: string
  name: string
  description?: string
  lines: InjectionLine[]
}

export type InjectionUseAllocation = {
  cepaId: string
  cepaName: string
  doses: number
  locationId?: string
  location?: string
}

export type InjectionUse = {
  id: string
  injectionId: string
  date: string
  doses: number
  cost: number
  stage?: FarmStage
  injectionName?: string
  allocations?: InjectionUseAllocation[]
  locationId?: string
  location?: string
}

export type MedicationProfile = {
  name: string
  unit: StockUnit
  size: number
  lastQuantity: number
  lastCost: number
}

export type MedicationPurchase = {
  id: string
  entryId?: string
  name: string
  date: string
  quantity: number
  size: number
  unit: StockUnit
  cost: number
  costCurrency: CostCurrency
  usdAmount?: number
  usdRate?: number
}

export type DismissedAlert = {
  key: string
  level: 'empty' | 'low'
  purchaseGen: string
}

export type PharmacyState = {
  entries: MedicationEntry[]
  injections: Injection[]
  uses: InjectionUse[]
  catalog: MedicationProfile[]
  dismissedAlerts: DismissedAlert[]
  purchases: MedicationPurchase[]
  lastUsdRate?: number
}

export const STORAGE_KEY = 'porcigranja.farmacia.v1'
export const FEED_STORAGE_KEY = 'porcigranja.alimento.v1'
export const CEPA_STORAGE_KEY = 'porcigranja.cepa.v1'
export const SALES_STORAGE_KEY = 'porcigranja.ventas.v1'
export const SETTINGS_PURCHASES_STORAGE_KEY = 'porcigranja.compras.v1'
export const THEME_KEY = 'porcigranja.theme'

export type SettingsPurchaseKind = 'alimento' | 'farmacia'

export type SettingsPurchaseLine = {
  id: string
  name: string
  quantity: number
  size: number
  unit?: StockUnit
  storage?: FeedStorage
  cost: number
  usdAmount?: number
  linkedId?: string
}

export type SettingsPurchase = {
  id: string
  date: string
  invoiceNumber: string
  kind: SettingsPurchaseKind
  currency: FeedCurrency
  usdRate?: number
  usdTotal?: number
  total: number
  lines: SettingsPurchaseLine[]
}

export type SettingsPurchasesState = {
  purchases: SettingsPurchase[]
  lastUsdRate?: number
}

export type SaleAnimalType = 'lechon' | 'engorde' | 'marrana' | 'cerda' | 'verraco' | 'rechazo'

export type SalePriceMode = 'kg' | 'animal'

export type Sale = {
  id: string
  date: string
  invoiceNumber: string
  animalType: SaleAnimalType
  count: number
  totalWeightKg: number
  avgWeightKg: number
  priceMode: SalePriceMode
  unitPrice: number
  total: number
  cepaId?: string
  cepaName?: string
  cepaChosen?: boolean
  ageWeeks?: number
}

export type SalesState = {
  sales: Sale[]
}

export type FeedCurrency = 'DOP' | 'USD'

export type FeedStorage = 'silo' | 'saco'

export const FEED_STORAGES: Array<{ value: FeedStorage; label: string; hint: string }> = [
  { value: 'silo', label: 'Silo', hint: 'Alimento a granel en silo' },
  { value: 'saco', label: 'Sacos', hint: 'Alimento en sacos' },
]

export type FeedMassUnit = 'kg'

export type FeedQtyMode = 'kg' | 'saco'

export type FeedProduct = {
  id: string
  name: string
  pricePerKg: number
  priceCurrency: FeedCurrency
  usdAmount?: number
  usdRate?: number
  /** If set, this feed is typically bought in sacks of this weight. */
  sackWeightKg?: number
}

export type FeedPurchase = {
  id: string
  feedId: string
  feedName: string
  date: string
  invoiceNumber: string
  quantityKg: number
  storage: FeedStorage
  pricePerKg: number
  priceCurrency: FeedCurrency
  usdAmount?: number
  usdRate?: number
  sackCount?: number
  sackWeightKg?: number
}

export type FeedState = {
  products: FeedProduct[]
  purchases: FeedPurchase[]
  uses: FeedUse[]
  lastUsdRate?: number
  /** Marks stored feed mass and unit prices as kilograms (legacy data used QQ). */
  feedUnit?: FeedMassUnit
}

export type FeedUseAllocation = {
  cepaId: string
  cepaName: string
  quantityKg: number
  locationId?: string
  location?: string
}

export type FeedUse = {
  id: string
  date: string
  stage: FarmStage
  feedId: string
  feedName: string
  quantityKg: number
  storage: FeedStorage
  pricePerKg: number
  cost: number
  allocations?: FeedUseAllocation[]
}

export type CepaCostBasis = 'piglet' | 'kg'

export type CepaWeighMode = 'census' | 'sample'

export type CepaLocation = {
  id: string
  name: string
  capacity: number
}

export type CepaSupplier = {
  id: string
  name: string
  saleAgeDays?: number
}

export type CepaWeighing = {
  id: string
  cepaId: string
  date: string
  pigletCount: number
  weighMode: CepaWeighMode
  weighedCount: number
  scaleWeightKg: number
  totalWeightKg: number
  avgWeightKg: number
}

export type Cepa = {
  id: string
  date: string
  supplierId: string
  supplierName: string
  locationId: string
  location: string
  pigletCount: number
  arrivalAgeDays: number
  totalWeightKg: number
  avgWeightKg: number
  costBasis: CepaCostBasis
  unitCost: number
  priceCurrency: FeedCurrency
  usdAmount?: number
  usdRate?: number
}

export type CepaDeath = {
  id: string
  cepaId: string
  date: string
  count: number
  daysOnFarm: number
  arrivalAgeDays: number
  ageDays: number
  note?: string
  stage?: FarmStage
  lotId?: string
}

export type EngordeLot = {
  id: string
  date: string
  sourceCepaId: string
  sourceLocation: string
  sourceSupplierName: string
  locationId: string
  location: string
  pigCount: number
  totalWeightKg: number
  avgWeightKg: number
  arrivalAgeDays: number
  daysOnFarm: number
}

export type CepaState = {
  suppliers: CepaSupplier[]
  locations: CepaLocation[]
  engordeLocations: CepaLocation[]
  cepas: Cepa[]
  weighings: CepaWeighing[]
  deaths: CepaDeath[]
  engordeLots: EngordeLot[]
  lastUsdRate?: number
}
