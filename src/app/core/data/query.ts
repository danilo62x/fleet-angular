import type {
  ConsumptionRow,
  CostBreakdown,
  CostPoint,
  Driver,
  DueReason,
  Fine,
  Fuel,
  KindStat,
  Maintenance,
  Pending,
  Severity,
  Trip,
  Vehicle,
  VehicleKind,
  VehicleState,
} from './types'

/** Todo o conjunto de dados da operação, como as telas recebem da store. */
export interface Dataset {
  vehicles: Vehicle[]
  drivers: Driver[]
  trips: Trip[]
  maintenances: Maintenance[]
  fuels: Fuel[]
  fines: Fine[]
}

/** Acima disto o motorista aparece marcado na listagem. */
export const POINTS_LIMIT = 20

// ---- Lookups -------------------------------------------------------------

export function vehicleById(list: Vehicle[], id: number | null): Vehicle | undefined {
  if (id === null) return undefined
  return list.find((v) => v.id === id)
}

export function vehicleBySlug(list: Vehicle[], slug: string): Vehicle | undefined {
  return list.find((v) => v.slug === slug || String(v.id) === slug)
}

export function driverById(list: Driver[], id: number | null): Driver | undefined {
  if (id === null) return undefined
  return list.find((d) => d.id === id)
}

export function tripById(list: Trip[], id: number): Trip | undefined {
  return list.find((t) => t.id === id)
}

export function maintenanceById(list: Maintenance[], id: number): Maintenance | undefined {
  return list.find((m) => m.id === id)
}

export function vehicleLabel(v: Vehicle): string {
  return `${v.plate} — ${v.brand} ${v.model}`
}

// ---- Datas ---------------------------------------------------------------

const DAY = 86_400_000

/** Dias inteiros até a data (negativo = já passou). */
export function daysUntil(iso: string, now = new Date()): number {
  const target = new Date(iso)
  target.setHours(0, 0, 0, 0)
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - today.getTime()) / DAY)
}

export interface Range {
  from: string
  to: string
}

export type PeriodKey = 'mes' | '30d' | '90d' | 'ano'

export const PERIOD_KEYS: PeriodKey[] = ['mes', '30d', '90d', 'ano']

/** Intervalo de um período nomeado, sempre terminando agora. */
export function periodRange(key: PeriodKey, now = new Date()): Range {
  const to = new Date(now)
  const from = new Date(now)
  if (key === 'mes') {
    from.setDate(1)
    from.setHours(0, 0, 0, 0)
  } else if (key === '30d') {
    from.setDate(from.getDate() - 30)
  } else if (key === '90d') {
    from.setDate(from.getDate() - 90)
  } else {
    from.setMonth(0, 1)
    from.setHours(0, 0, 0, 0)
  }
  return { from: from.toISOString(), to: to.toISOString() }
}

function inRange(iso: string | null, range: Range): boolean {
  if (!iso) return false
  return iso >= range.from && iso <= range.to
}

// ---- Consumo (km/l) ------------------------------------------------------
// Regra: o consumo só fecha entre dois abastecimentos com tanque cheio. Um
// abastecimento parcial não fecha nada — os litros dele ficam acumulados e
// entram na conta do próximo cheio. O número nunca é gravado.

/**
 * Extrato de abastecimento de UM veículo, em ordem cronológica, com o consumo
 * calculado onde ele existe.
 */
export function consumptionRows(fuels: Fuel[], vehicleId: number): ConsumptionRow[] {
  const list = fuels
    .filter((f) => f.vehicleId === vehicleId)
    .slice()
    .sort((a, b) => a.odometer - b.odometer || (a.at < b.at ? -1 : 1))

  const rows: ConsumptionRow[] = []
  let lastFullOdometer: number | null = null
  let pendingLiters = 0

  for (const fuel of list) {
    pendingLiters += fuel.liters

    if (!fuel.full) {
      // Parcial: acumula e segue — nada a calcular ainda.
      rows.push({ fuel, km: null, liters: pendingLiters, kmL: null, partial: true })
      continue
    }

    const km = lastFullOdometer !== null ? fuel.odometer - lastFullOdometer : null
    const kmL = km !== null && km > 0 && pendingLiters > 0 ? km / pendingLiters : null
    rows.push({ fuel, km, liters: pendingLiters, kmL, partial: false })

    lastFullOdometer = fuel.odometer
    pendingLiters = 0
  }

  return rows
}

/** Consumo médio do veículo: km fechados dividido pelos litros dessas janelas. */
export function averageConsumption(fuels: Fuel[], vehicleId: number): number | null {
  let km = 0
  let liters = 0
  for (const row of consumptionRows(fuels, vehicleId)) {
    if (row.kmL === null || row.km === null) continue
    km += row.km
    liters += row.liters
  }
  return liters > 0 ? km / liters : null
}

/** Consumo médio da frota inteira — mesma conta, somando todos os veículos. */
export function fleetConsumption(fuels: Fuel[], vehicles: Vehicle[]): number | null {
  let km = 0
  let liters = 0
  for (const v of vehicles) {
    for (const row of consumptionRows(fuels, v.id)) {
      if (row.kmL === null || row.km === null) continue
      km += row.km
      liters += row.liters
    }
  }
  return liters > 0 ? km / liters : null
}

/** Consumo médio por tipo de veículo — comparar caminhão com carro não ajuda. */
export function consumptionByKind(fuels: Fuel[], vehicles: Vehicle[]): { kind: VehicleKind; kmL: number | null }[] {
  const kinds: VehicleKind[] = ['leve', 'utilitario', 'caminhao', 'onibus']
  return kinds.map((kind) => ({
    kind,
    kmL: fleetConsumption(
      fuels,
      vehicles.filter((v) => v.kind === kind)
    ),
  }))
}

export function fuelCost(f: Fuel): number {
  return f.liters * f.pricePerLiter
}

// ---- Km rodado -----------------------------------------------------------
// O hodômetro é a fonte: cada viagem e cada abastecimento é uma leitura. O km
// do período é a leitura do fim menos a leitura do começo.

interface Reading {
  at: string
  km: number
}

function readingsOf(vehicle: Vehicle, trips: Trip[], fuels: Fuel[], now = new Date()): Reading[] {
  const rows: Reading[] = [{ at: now.toISOString(), km: vehicle.odometer }]
  for (const t of trips) {
    if (t.vehicleId !== vehicle.id) continue
    rows.push({ at: t.startAt, km: t.kmStart })
    if (t.endAt && t.kmEnd !== null) rows.push({ at: t.endAt, km: t.kmEnd })
  }
  for (const f of fuels) {
    if (f.vehicleId !== vehicle.id) continue
    rows.push({ at: f.at, km: f.odometer })
  }
  return rows.sort((a, b) => (a.at < b.at ? -1 : 1))
}

/**
 * Km rodados no período: hodômetro no fim menos hodômetro no começo. Sem
 * leitura anterior ao começo, o ponto de partida é a primeira leitura dentro
 * do período — nunca se inventa quilometragem.
 */
export function kmDriven(data: Dataset, range: Range, vehicleId?: number | null): number {
  const vehicles = vehicleId ? data.vehicles.filter((v) => v.id === vehicleId) : data.vehicles
  let total = 0

  // A leitura sintética "hodômetro agora" precisa entrar ou ficar de fora por
  // inteiro. O `to` do período nasce alguns milissegundos antes desta conta,
  // então comparar com um `new Date()` por veículo faria o total oscilar de
  // recarga para recarga. Numa janela que termina agora as duas pontas empatam;
  // numa janela já encerrada a leitura continua de fora.
  const now = Date.now()
  const toMs = Date.parse(range.to)
  const at = new Date(toMs >= now - 1000 ? toMs : now)

  for (const v of vehicles) {
    const readings = readingsOf(v, data.trips, data.fuels, at)
    let start: number | null = null
    let end: number | null = null
    let firstInside: number | null = null

    for (const r of readings) {
      if (r.at < range.from) {
        start = start === null ? r.km : Math.max(start, r.km)
        continue
      }
      if (r.at > range.to) break
      if (firstInside === null) firstInside = r.km
      end = end === null ? r.km : Math.max(end, r.km)
    }

    // Nada dentro do período: o veículo não gerou leitura, então não rodou.
    if (end === null) continue
    const from = start ?? firstInside
    if (from !== null && end > from) total += end - from
  }

  return total
}

// ---- Custo por km --------------------------------------------------------
// (manutenção + combustível + multas) / km rodado no período. O KPI, a tabela
// e o gráfico chamam esta mesma função.

export function costBreakdown(data: Dataset, range: Range, vehicleId?: number | null): CostBreakdown {
  const sameVehicle = (id: number) => vehicleId == null || id === vehicleId

  const maintenance = data.maintenances
    .filter((m) => sameVehicle(m.vehicleId) && inRange(m.doneAt ?? m.openedAt, range))
    .reduce((sum, m) => sum + m.cost, 0)

  const fuel = data.fuels
    .filter((f) => sameVehicle(f.vehicleId) && inRange(f.at, range))
    .reduce((sum, f) => sum + fuelCost(f), 0)

  // Multa recorrida ainda não é despesa: fica de fora até o recurso ser julgado.
  const fines = data.fines
    .filter((f) => sameVehicle(f.vehicleId) && f.status !== 'recorrida' && inRange(f.at, range))
    .reduce((sum, f) => sum + f.amount, 0)

  const km = kmDriven(data, range, vehicleId)
  const total = maintenance + fuel + fines

  return { maintenance, fuel, fines, total, km, perKm: km > 0 ? total / km : null }
}

/** Série mensal do custo por categoria — mesma função, um mês de cada vez. */
export function costSeries(data: Dataset, months: number, lang = 'pt-BR', vehicleId?: number | null): CostPoint[] {
  const points: CostPoint[] = []
  const now = new Date()

  for (let i = months - 1; i >= 0; i--) {
    const from = new Date(now.getFullYear(), now.getMonth() - i, 1, 0, 0, 0, 0)
    const to = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59, 999)
    const range = { from: from.toISOString(), to: to.toISOString() }
    const label = new Intl.DateTimeFormat(lang === 'pt-BR' ? 'pt-BR' : lang === 'es' ? 'es-ES' : 'en-US', {
      month: 'short',
    }).format(from)
    points.push({ label, from: range.from, to: range.to, ...costBreakdown(data, range, vehicleId) })
  }

  return points
}

// ---- Manutenção preventiva ----------------------------------------------

/** A preventiva concluída mais recente que deixou o próximo vencimento marcado. */
export function nextService(maintenances: Maintenance[], vehicleId: number): Maintenance | undefined {
  return maintenances
    .filter(
      (m) =>
        m.vehicleId === vehicleId &&
        m.kind === 'preventiva' &&
        m.status === 'concluida' &&
        (m.nextKm !== null || m.nextAt !== null)
    )
    .sort((a, b) => ((a.doneAt ?? a.openedAt) < (b.doneAt ?? b.openedAt) ? 1 : -1))[0]
}

export interface DueInfo {
  /** Quais condições dispararam — a preventiva pode vencer pelas duas. */
  reasons: DueReason[]
  /** Km até a revisão (negativo = já passou); `null` se não há plano por km. */
  kmLeft: number | null
  /** Dias até a revisão (negativo = venceu); `null` se não há plano por data. */
  daysLeft: number | null
  due: boolean
  overdue: boolean
}

/**
 * Compara o plano preventivo com o hodômetro atual e com hoje. As duas
 * condições são independentes: o alerta precisa dizer qual delas disparou.
 */
export function serviceDue(vehicle: Vehicle, service: Maintenance | undefined, kmAhead: number, daysAhead: number): DueInfo {
  const kmLeft = service?.nextKm != null ? service.nextKm - vehicle.odometer : null
  const daysLeft = service?.nextAt != null ? daysUntil(service.nextAt) : null

  const reasons: DueReason[] = []
  if (kmLeft !== null && kmLeft <= kmAhead) reasons.push('km')
  if (daysLeft !== null && daysLeft <= daysAhead) reasons.push('date')

  const overdue = (kmLeft !== null && kmLeft < 0) || (daysLeft !== null && daysLeft < 0)
  return { reasons, kmLeft, daysLeft, due: reasons.length > 0, overdue }
}

// ---- Painel único de pendências -----------------------------------------
// Preventiva vencendo, CNH, seguro e licenciamento no mesmo lugar, ordenados
// por urgência. Km viram "dias equivalentes" para as duas escalas se comparar.

function severityOf(rank: number, daysAhead: number): Severity {
  if (rank < 0) return 'vencido'
  if (rank <= daysAhead / 3) return 'critico'
  return 'atencao'
}

export function pendencies(data: Dataset, kmAhead: number, daysAhead: number): Pending[] {
  const rows: Pending[] = []
  // Km por dia equivalente: converte a folga em km numa escala comparável a dias.
  const kmPerDay = kmAhead / Math.max(daysAhead, 1)

  for (const v of data.vehicles) {
    if (v.state === 'vendido') continue

    // Preventiva
    const service = nextService(data.maintenances, v.id)
    const due = serviceDue(v, service, kmAhead, daysAhead)
    if (service && due.due) {
      const kmRank = due.kmLeft !== null && due.reasons.includes('km') ? due.kmLeft / kmPerDay : Infinity
      const dayRank = due.daysLeft !== null && due.reasons.includes('date') ? due.daysLeft : Infinity
      const rank = Math.min(kmRank, dayRank)
      rows.push({
        id: `prev-${service.id}`,
        kind: 'preventiva',
        severity: severityOf(rank, daysAhead),
        vehicleId: v.id,
        driverId: null,
        subject: v.plate,
        itemKey: service.item,
        reasons: due.reasons,
        kmLeft: due.kmLeft,
        daysLeft: due.daysLeft,
        maintenanceId: service.id,
        rank,
      })
    }

    // Seguro
    const insurance = daysUntil(v.insuranceUntil)
    if (insurance <= daysAhead) {
      rows.push({
        id: `seg-${v.id}`,
        kind: 'seguro',
        severity: severityOf(insurance, daysAhead),
        vehicleId: v.id,
        driverId: null,
        subject: v.plate,
        itemKey: null,
        reasons: ['date'],
        kmLeft: null,
        daysLeft: insurance,
        maintenanceId: null,
        rank: insurance,
      })
    }

    // Licenciamento
    const license = daysUntil(v.licenseUntil)
    if (license <= daysAhead) {
      rows.push({
        id: `lic-${v.id}`,
        kind: 'licenciamento',
        severity: severityOf(license, daysAhead),
        vehicleId: v.id,
        driverId: null,
        subject: v.plate,
        itemKey: null,
        reasons: ['date'],
        kmLeft: null,
        daysLeft: license,
        maintenanceId: null,
        rank: license,
      })
    }
  }

  // CNH
  for (const d of data.drivers) {
    if (!d.active) continue
    const left = daysUntil(d.licenseUntil)
    if (left > daysAhead) continue
    rows.push({
      id: `cnh-${d.id}`,
      kind: 'cnh',
      severity: severityOf(left, daysAhead),
      vehicleId: d.vehicleId,
      driverId: d.id,
      subject: d.name,
      itemKey: null,
      reasons: ['date'],
      kmLeft: null,
      daysLeft: left,
      maintenanceId: null,
      rank: left,
    })
  }

  return rows.sort((a, b) => a.rank - b.rank)
}

// ---- Motoristas ----------------------------------------------------------

/** Pontuação da CNH: soma das multas não recorridas. Nunca é gravada. */
export function driverPoints(fines: Fine[], driverId: number): number {
  return fines.filter((f) => f.driverId === driverId && f.status !== 'recorrida').reduce((sum, f) => sum + f.points, 0)
}

export function isPointsCritical(fines: Fine[], driverId: number): boolean {
  return driverPoints(fines, driverId) > POINTS_LIMIT
}

export function driverFines(fines: Fine[], driverId: number): Fine[] {
  return fines.filter((f) => f.driverId === driverId).sort((a, b) => (a.at < b.at ? 1 : -1))
}

// ---- Viagens -------------------------------------------------------------

export type TripStatus = 'em-curso' | 'concluida'

export function tripStatus(t: Trip): TripStatus {
  return t.endAt === null || t.kmEnd === null ? 'em-curso' : 'concluida'
}

export function tripKm(t: Trip): number | null {
  return t.kmEnd === null ? null : t.kmEnd - t.kmStart
}

/** A viagem só fecha com o checklist de chegada completo. */
export function checklistComplete(marked: string[], items: readonly string[]): boolean {
  return items.every((i) => marked.includes(i))
}

export function openTrips(trips: Trip[]): Trip[] {
  return trips.filter((t) => tripStatus(t) === 'em-curso')
}

/** Viagem em curso de um veículo — impede duas viagens abertas ao mesmo tempo. */
export function openTripOf(trips: Trip[], vehicleId: number): Trip | undefined {
  return trips.find((t) => t.vehicleId === vehicleId && tripStatus(t) === 'em-curso')
}

// ---- Multas --------------------------------------------------------------

export function openFines(fines: Fine[]): Fine[] {
  return fines.filter((f) => f.status === 'aberta' || f.status === 'vencida')
}

export function finesTotal(fines: Fine[]): number {
  return fines.reduce((sum, f) => sum + f.amount, 0)
}

// ---- Recortes por veículo ------------------------------------------------

export function vehicleTrips(trips: Trip[], vehicleId: number): Trip[] {
  return trips.filter((t) => t.vehicleId === vehicleId).sort((a, b) => (a.startAt < b.startAt ? 1 : -1))
}

export function vehicleMaintenances(maintenances: Maintenance[], vehicleId: number): Maintenance[] {
  return maintenances.filter((m) => m.vehicleId === vehicleId).sort((a, b) => (a.openedAt < b.openedAt ? 1 : -1))
}

export function vehicleFuels(fuels: Fuel[], vehicleId: number): Fuel[] {
  return fuels.filter((f) => f.vehicleId === vehicleId).sort((a, b) => (a.at < b.at ? 1 : -1))
}

export function vehicleFines(fines: Fine[], vehicleId: number): Fine[] {
  return fines.filter((f) => f.vehicleId === vehicleId).sort((a, b) => (a.at < b.at ? 1 : -1))
}

export function lastFuel(fuels: Fuel[], vehicleId: number): Fuel | undefined {
  return vehicleFuels(fuels, vehicleId)[0]
}

// ---- Números da frota ----------------------------------------------------

export function countByState(vehicles: Vehicle[], state: VehicleState): number {
  return vehicles.filter((v) => v.state === state).length
}

export function countByKind(vehicles: Vehicle[]): KindStat[] {
  const kinds: VehicleKind[] = ['leve', 'utilitario', 'caminhao', 'onibus']
  return kinds.map((kind) => ({ kind, count: vehicles.filter((v) => v.kind === kind).length }))
}

export function totalOdometer(vehicles: Vehicle[]): number {
  return vehicles.reduce((sum, v) => sum + v.odometer, 0)
}

export function openOrders(maintenances: Maintenance[]): Maintenance[] {
  return maintenances
    .filter((m) => m.status !== 'concluida')
    .sort((a, b) => (a.openedAt < b.openedAt ? 1 : -1))
}

// ---- Formatação específica da frota -------------------------------------

const LOCALE: Record<string, string> = { 'pt-BR': 'pt-BR', en: 'en-US', es: 'es-ES' }

export function formatKm(value: number, lang = 'pt-BR'): string {
  return `${new Intl.NumberFormat(LOCALE[lang] ?? 'pt-BR').format(Math.round(value))} km`
}

export function formatLiters(value: number, lang = 'pt-BR'): string {
  return `${new Intl.NumberFormat(LOCALE[lang] ?? 'pt-BR', { maximumFractionDigits: 1 }).format(value)} L`
}

/** km/l com uma casa; travessão quando ainda não há como calcular. */
export function formatKmL(value: number | null, lang = 'pt-BR'): string {
  if (value === null) return '—'
  return `${new Intl.NumberFormat(LOCALE[lang] ?? 'pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value)} km/l`
}

/** Custo por km com três casas — em centavos por km a diferença aparece. */
export function formatPerKm(value: number | null, lang = 'pt-BR'): string {
  if (value === null) return '—'
  const cfg = lang === 'en' ? { locale: 'en-US', currency: 'USD' } : lang === 'es' ? { locale: 'es-ES', currency: 'EUR' } : { locale: 'pt-BR', currency: 'BRL' }
  return new Intl.NumberFormat(cfg.locale, {
    style: 'currency',
    currency: cfg.currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}
