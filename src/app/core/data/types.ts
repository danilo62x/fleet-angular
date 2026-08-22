// Domínio da frota. Nada aqui guarda número derivado: consumo, custo por km,
// pontuação da CNH e vencimento de preventiva são sempre calculados em
// `query.ts` a partir destes registros.

export type VehicleKind = 'leve' | 'utilitario' | 'caminhao' | 'onibus'
export type VehicleState = 'ativo' | 'manutencao' | 'parado' | 'vendido'
export type OrderStatus = 'aberta' | 'em-execucao' | 'concluida'
export type FineStatus = 'aberta' | 'paga' | 'recorrida' | 'vencida'
export type MaintenanceKind = 'preventiva' | 'corretiva'
export type LicenseKind = 'A' | 'B' | 'C' | 'D' | 'E'

export interface Vehicle {
  id: number
  slug: string
  plate: string
  model: string
  brand: string
  year: number
  kind: VehicleKind
  state: VehicleState
  /** Hodômetro atual em km. Só anda para frente. */
  odometer: number
  tankLiters: number
  /** Sementes de imagem — a galeria da ficha do veículo. */
  seeds: string[]
  acquiredAt: string
  insuranceUntil: string
  licenseUntil: string
  driverId: number | null
}

export interface Driver {
  id: number
  name: string
  avatar: string
  license: string
  licenseKind: LicenseKind
  licenseUntil: string
  /**
   * Retrato da pontuação no momento em que os dados foram semeados. A tela
   * sempre mostra o valor recalculado por `driverPoints()` — as multas são a
   * fonte da verdade.
   */
  points: number
  phone: string
  hiredAt: string
  vehicleId: number | null
  active: boolean
}

export interface Trip {
  id: number
  vehicleId: number
  driverId: number
  origin: string
  destination: string
  startAt: string
  /** `null` enquanto a viagem está em curso. */
  endAt: string | null
  kmStart: number
  /** `null` enquanto a viagem está em curso. */
  kmEnd: number | null
  /** Chave do tipo de carga — traduzida por `cargo.<slug>`. */
  cargo: string
  /** Itens marcados na saída (chaves de `checklistItems.*`). */
  checklistOut: string[]
  /** Itens marcados na chegada (chaves de `checklistItems.*`). */
  checklistIn: string[]
}

export interface Maintenance {
  id: number
  vehicleId: number
  kind: MaintenanceKind
  /** Chave do serviço — traduzida por `maintenanceItems.<slug>`. */
  item: string
  status: OrderStatus
  openedAt: string
  doneAt: string | null
  odometer: number
  cost: number
  workshop: string
  /** Próxima revisão por quilometragem. */
  nextKm: number | null
  /** Próxima revisão por data. */
  nextAt: string | null
}

export interface Fuel {
  id: number
  vehicleId: number
  driverId: number
  at: string
  liters: number
  pricePerLiter: number
  odometer: number
  station: string
  /** Tanque cheio fecha o intervalo de cálculo do consumo. */
  full: boolean
}

export interface Fine {
  id: number
  vehicleId: number
  driverId: number
  at: string
  /** Código do CTB. */
  code: string
  /** Chave da infração — traduzida por `fineTypes.<slug>`. */
  description: string
  points: number
  amount: number
  dueAt: string
  status: FineStatus
}

// ---- Resultados derivados ------------------------------------------------

/** Uma linha do extrato de abastecimento com o consumo já calculado. */
export interface ConsumptionRow {
  fuel: Fuel
  /** km desde o abastecimento cheio anterior; `null` sem cheio anterior. */
  km: number | null
  /** Litros acumulados na janela (inclui os parciais que não fecharam). */
  liters: number
  /** km/l — só existe em tanque cheio com cheio anterior. */
  kmL: number | null
  /** Abastecimento parcial: acumula e não fecha o cálculo. */
  partial: boolean
}

export interface CostBreakdown {
  maintenance: number
  fuel: number
  fines: number
  total: number
  km: number
  /** `null` quando não houve km rodado no período. */
  perKm: number | null
}

/** Um ponto do gráfico de custo por categoria. */
export interface CostPoint extends CostBreakdown {
  label: string
  from: string
  to: string
}

export type DueReason = 'km' | 'date'
export type PendingKind = 'preventiva' | 'cnh' | 'seguro' | 'licenciamento'
export type Severity = 'vencido' | 'critico' | 'atencao'

/** Item do painel único de pendências (preventiva + documentos). */
export interface Pending {
  id: string
  kind: PendingKind
  severity: Severity
  vehicleId: number | null
  driverId: number | null
  /** Rótulo livre (placa, nome do motorista). */
  subject: string
  /** Chave i18n do serviço/documento, quando houver. */
  itemKey: string | null
  /** Qual condição disparou o alerta — a preventiva pode disparar pelas duas. */
  reasons: DueReason[]
  /** Km que faltam até a revisão (negativo = passou). */
  kmLeft: number | null
  /** Dias que faltam até o vencimento (negativo = venceu). */
  daysLeft: number | null
  maintenanceId: number | null
  /** Quanto menor, mais urgente. */
  rank: number
}

export interface KindStat {
  kind: VehicleKind
  count: number
}

export interface SeriesPoint {
  label: string
  value: number
}
