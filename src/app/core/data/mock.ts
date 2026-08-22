import type { Driver, Fine, Fuel, Maintenance, Trip, Vehicle, VehicleKind } from './types'

// Conjuntos Unsplash curados (IDs já verificados no monorepo).
const IMG: Record<string, string[]> = {
  work: [
    '1497366216548-37526070297c',
    '1497366811353-6870744d04b2',
    '1542744173-8e7e53415bb0',
    '1568992687947-868a62a9f521',
    '1521737711867-e3b97375f902',
    '1504384308090-c894fdcc538d',
    '1560264280-88b68371db39',
    '1486312338219-ce68d2c6f44d',
    '1521791136064-7986c2920216',
    '1560472354-b33ff0c44a43',
    '1516321318423-f06f85e504b3',
    '1600880292203-757bb62b4baf',
  ],
  city: ['1477959858617-67f85cf4f1df', '1496568816309-51d7c20e3b21', '1480714378408-67cf0d13bc1b'],
  people: [
    '1500648767791-00dcc994a43e',
    '1494790108377-be9c29b29330',
    '1507003211169-0a1dd7228f2d',
    '1438761681033-6461ffad8d80',
    '1633332755192-727a05c4013d',
    '1573496359142-b8d87734a5a2',
  ],
}

function imgHash(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h
}

function imgCategory(seed: string): string {
  const s = seed.toLowerCase()
  if (/avatar|driver|motorista|people|person|profile|staff|team|depoimento/.test(s)) return 'people'
  if (/city|rota|route|hero|patio|estrada/.test(s)) return 'city'
  return 'work'
}

function unsplash(id: string, w: number, h: number): string {
  return `https://images.unsplash.com/photo-${id}?w=${w}&h=${h}&fit=crop&q=70&auto=format`
}

/** URL determinística por semente — fotos de veículo e avatares de motorista. */
export function flImage(seed: string, w = 960, h = 640): string {
  const ids = IMG[imgCategory(seed)]
  return unsplash(ids[imgHash('fl-' + seed) % ids.length], w, h)
}

const av = (seed: string) => unsplash(IMG.people[imgHash('fl-av-' + seed) % IMG.people.length], 160, 160)

// As datas são relativas ao dia de hoje: assim o vencimento da preventiva e dos
// documentos continua fazendo sentido em qualquer momento da demonstração.
function daysAgo(days: number, hour = 9): string {
  const d = new Date()
  d.setHours(hour, 0, 0, 0)
  d.setDate(d.getDate() - Math.round(days))
  return d.toISOString()
}

function daysAhead(days: number, hour = 9): string {
  return daysAgo(-days, hour)
}

/** PRNG determinístico — os dados são sempre os mesmos entre recargas. */
function mulberry32(a: number) {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const rnd = mulberry32(20260821)
const between = (min: number, max: number) => min + rnd() * (max - min)
const pick = <T,>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)]

// ---- Checklist de viagem -------------------------------------------------

/** Itens conferidos na saída. Traduzidos por `checklistItems.<slug>`. */
export const CHECKLIST_OUT = ['pneus', 'oleo', 'agua', 'luzes', 'freios', 'documentos', 'extintor'] as const

/** Itens conferidos na chegada. A viagem só fecha com todos marcados. */
export const CHECKLIST_IN = ['pneus', 'luzes', 'avarias', 'carga', 'combustivel', 'limpeza'] as const

/** Tipos de carga — traduzidos por `cargo.<slug>`. */
export const CARGO_KINDS = [
  'bebidas',
  'alimentos',
  'pecas',
  'construcao',
  'eletronicos',
  'graos',
  'moveis',
  'passageiros',
  'equipe',
  'vazio',
] as const

/** Serviços de manutenção — traduzidos por `maintenanceItems.<slug>`. */
export const PREVENTIVE_ITEMS = [
  'troca-oleo',
  'revisao-programada',
  'alinhamento-balanceamento',
  'rodizio-pneus',
  'tacografo',
  'correia-dentada',
] as const

export const CORRECTIVE_ITEMS = [
  'pastilhas-freio',
  'embreagem',
  'suspensao',
  'ar-condicionado',
  'eletrica',
  'funilaria',
  'bateria',
  'radiador',
  'escapamento',
] as const

const WORKSHOPS = [
  'Oficina Central Rodagem',
  'Auto Mecânica Vale',
  'Diesel Norte Serviços',
  'Truck Center BR-116',
  'Pneus & Cia',
  'Concessionária Autorizada',
]

const STATIONS = [
  'Posto Ipiranga BR-116',
  'Posto Shell Anhanguera',
  'Auto Posto Rodovia Norte',
  'Posto Petrobras Centro',
  'Posto Ale Marginal',
  'Rede Frota — Base',
]

/** Rotas com distância aproximada, para as viagens fecharem com o hodômetro. */
const ROUTES: { from: string; to: string; km: number }[] = [
  { from: 'São Paulo', to: 'Campinas', km: 99 },
  { from: 'São Paulo', to: 'Santos', km: 79 },
  { from: 'São Paulo', to: 'Rio de Janeiro', km: 430 },
  { from: 'Campinas', to: 'Ribeirão Preto', km: 220 },
  { from: 'Curitiba', to: 'Joinville', km: 130 },
  { from: 'Curitiba', to: 'Florianópolis', km: 300 },
  { from: 'Belo Horizonte', to: 'Uberlândia', km: 555 },
  { from: 'São Paulo', to: 'Curitiba', km: 410 },
  { from: 'Porto Alegre', to: 'Caxias do Sul', km: 125 },
  { from: 'Goiânia', to: 'Brasília', km: 210 },
  { from: 'São Paulo', to: 'Sorocaba', km: 100 },
  { from: 'Londrina', to: 'Maringá', km: 115 },
  { from: 'Rio de Janeiro', to: 'Vitória', km: 520 },
  { from: 'Bauru', to: 'São Paulo', km: 330 },
  { from: 'Salvador', to: 'Feira de Santana', km: 110 },
  { from: 'Recife', to: 'Caruaru', km: 135 },
]

// ---- Perfil por tipo de veículo -----------------------------------------

interface KindProfile {
  /** Consumo alvo em km/l — o valor real de cada janela varia em volta dele. */
  consumption: number
  tank: number
  /** Km típicos entre dois abastecimentos. */
  kmPerFill: number
  /** Km rodados por dia — converte distância em data. */
  kmPerDay: number
  /** Intervalo da revisão preventiva. */
  serviceKm: number
  diesel: boolean
  fuels: number
}

export const KIND_PROFILE: Record<VehicleKind, KindProfile> = {
  leve: { consumption: 11.4, tank: 48, kmPerFill: 370, kmPerDay: 48, serviceKm: 10000, diesel: false, fuels: 3 },
  utilitario: { consumption: 8.2, tank: 80, kmPerFill: 520, kmPerDay: 72, serviceKm: 15000, diesel: true, fuels: 3 },
  caminhao: { consumption: 2.8, tank: 275, kmPerFill: 700, kmPerDay: 155, serviceKm: 20000, diesel: true, fuels: 4 },
  onibus: { consumption: 3.3, tank: 300, kmPerFill: 830, kmPerDay: 190, serviceKm: 20000, diesel: true, fuels: 4 },
}

const DIESEL_PRICE = 6.29
const GAS_PRICE = 6.04

// ---- Motoristas ----------------------------------------------------------

interface RawDriver {
  name: string
  license: string
  licenseKind: Driver['licenseKind']
  /** Dias até o vencimento da CNH (negativo = vencida). */
  licenseIn: number
  phone: string
  hiredDaysAgo: number
  active: boolean
}

const RAW_DRIVERS: RawDriver[] = [
  { name: 'Anderson Molina', license: '02938475611', licenseKind: 'E', licenseIn: 410, phone: '+55 11 98800-1001', hiredDaysAgo: 1680, active: true },
  { name: 'Cleber Damasceno', license: '03847561220', licenseKind: 'E', licenseIn: 18, phone: '+55 11 98800-1002', hiredDaysAgo: 1220, active: true },
  { name: 'Rogério Pastore', license: '04756122033', licenseKind: 'D', licenseIn: 640, phone: '+55 11 98800-1003', hiredDaysAgo: 2450, active: true },
  { name: 'Wanderson Brito', license: '05612203344', licenseKind: 'E', licenseIn: -12, phone: '+55 11 98800-1004', hiredDaysAgo: 980, active: true },
  { name: 'Silvana Torres', license: '06122033455', licenseKind: 'D', licenseIn: 220, phone: '+55 11 98800-1005', hiredDaysAgo: 760, active: true },
  { name: 'Edmilson Rocha', license: '07220334566', licenseKind: 'C', licenseIn: 51, phone: '+55 11 98800-1006', hiredDaysAgo: 1540, active: true },
  { name: 'Jaqueline Prado', license: '08303345677', licenseKind: 'B', licenseIn: 890, phone: '+55 11 98800-1007', hiredDaysAgo: 420, active: true },
  { name: 'Marcos Vinícius Leal', license: '09403456788', licenseKind: 'E', licenseIn: 27, phone: '+55 11 98800-1008', hiredDaysAgo: 2010, active: true },
  { name: 'Fabiano Queiroz', license: '10504567899', licenseKind: 'C', licenseIn: 305, phone: '+55 11 98800-1009', hiredDaysAgo: 640, active: true },
  { name: 'Patrícia Nogueira', license: '11605678900', licenseKind: 'B', licenseIn: 1120, phone: '+55 11 98800-1010', hiredDaysAgo: 300, active: true },
  { name: 'Reginaldo Sampaio', license: '12706789011', licenseKind: 'D', licenseIn: 74, phone: '+55 11 98800-1011', hiredDaysAgo: 1890, active: true },
  { name: 'Antônio Bezerra', license: '13807890122', licenseKind: 'E', licenseIn: 520, phone: '+55 11 98800-1012', hiredDaysAgo: 3120, active: true },
  { name: 'Douglas Ferrari', license: '14908901233', licenseKind: 'C', licenseIn: 12, phone: '+55 11 98800-1013', hiredDaysAgo: 540, active: true },
  { name: 'Simone Vasques', license: '15009012344', licenseKind: 'B', licenseIn: 700, phone: '+55 11 98800-1014', hiredDaysAgo: 890, active: true },
  { name: 'Ivan Kobayashi', license: '16100123455', licenseKind: 'D', licenseIn: 460, phone: '+55 11 98800-1015', hiredDaysAgo: 1330, active: true },
  { name: 'Nelson Aparecido', license: '17201234566', licenseKind: 'C', licenseIn: 155, phone: '+55 11 98800-1016', hiredDaysAgo: 2680, active: false },
]

export const DRIVERS: Driver[] = RAW_DRIVERS.map((d, i) => ({
  id: i + 1,
  name: d.name,
  avatar: av(`motorista-${i + 1}`),
  license: d.license,
  licenseKind: d.licenseKind,
  licenseUntil: d.licenseIn >= 0 ? daysAhead(d.licenseIn) : daysAgo(-d.licenseIn),
  points: 0, // recalculado ao final do arquivo a partir das multas
  phone: d.phone,
  hiredAt: daysAgo(d.hiredDaysAgo),
  vehicleId: null, // preenchido junto com o vínculo dos veículos
  active: d.active,
}))

// ---- Veículos ------------------------------------------------------------

interface RawVehicle {
  plate: string
  brand: string
  model: string
  year: number
  kind: VehicleKind
  state: Vehicle['state']
  odometer: number
  /** Dias até o vencimento do seguro (negativo = vencido). */
  insuranceIn: number
  /** Dias até o vencimento do licenciamento. */
  licenseIn: number
  acquiredDaysAgo: number
  /** Motorista vinculado (id) ou `null`. */
  driverId: number | null
}

const RAW_VEHICLES: RawVehicle[] = [
  { plate: 'RGM1A01', brand: 'Volvo', model: 'FH 460 6x2', year: 2021, kind: 'caminhao', state: 'ativo', odometer: 486_320, insuranceIn: 128, licenseIn: 61, acquiredDaysAgo: 1620, driverId: 1 },
  { plate: 'RGM1A02', brand: 'Scania', model: 'R 450 A6x2', year: 2022, kind: 'caminhao', state: 'ativo', odometer: 341_780, insuranceIn: 24, licenseIn: 210, acquiredDaysAgo: 1180, driverId: 2 },
  { plate: 'RGM1A03', brand: 'Mercedes-Benz', model: 'Actros 2651', year: 2020, kind: 'caminhao', state: 'manutencao', odometer: 612_940, insuranceIn: 305, licenseIn: -9, acquiredDaysAgo: 2140, driverId: 4 },
  { plate: 'RGM1A04', brand: 'Volkswagen', model: 'Constellation 24.280', year: 2023, kind: 'caminhao', state: 'ativo', odometer: 198_450, insuranceIn: 240, licenseIn: 155, acquiredDaysAgo: 760, driverId: 8 },
  { plate: 'RGM1A05', brand: 'Ford', model: 'Cargo 1719', year: 2019, kind: 'caminhao', state: 'ativo', odometer: 402_110, insuranceIn: 17, licenseIn: 420, acquiredDaysAgo: 2380, driverId: 12 },
  { plate: 'RGM1A06', brand: 'Iveco', model: 'Tector 11-190', year: 2022, kind: 'caminhao', state: 'parado', odometer: 176_540, insuranceIn: 380, licenseIn: 96, acquiredDaysAgo: 980, driverId: null },
  { plate: 'RGM2B01', brand: 'Marcopolo', model: 'Paradiso G7 1050', year: 2019, kind: 'onibus', state: 'ativo', odometer: 478_260, insuranceIn: 88, licenseIn: 19, acquiredDaysAgo: 2260, driverId: 3 },
  { plate: 'RGM2B02', brand: 'Comil', model: 'Campione 3.65', year: 2021, kind: 'onibus', state: 'ativo', odometer: 316_780, insuranceIn: 195, licenseIn: 288, acquiredDaysAgo: 1440, driverId: 5 },
  { plate: 'RGM2B03', brand: 'Busscar', model: 'Vissta Buss 360', year: 2018, kind: 'onibus', state: 'ativo', odometer: 552_030, insuranceIn: -21, licenseIn: 330, acquiredDaysAgo: 2810, driverId: 11 },
  { plate: 'RGM3C01', brand: 'Mercedes-Benz', model: 'Sprinter 416', year: 2022, kind: 'utilitario', state: 'ativo', odometer: 142_380, insuranceIn: 410, licenseIn: 142, acquiredDaysAgo: 1080, driverId: 6 },
  { plate: 'RGM3C02', brand: 'Renault', model: 'Master Furgão L3H2', year: 2021, kind: 'utilitario', state: 'ativo', odometer: 168_920, insuranceIn: 55, licenseIn: 12, acquiredDaysAgo: 1360, driverId: 9 },
  { plate: 'RGM3C03', brand: 'Fiat', model: 'Ducato Cargo', year: 2023, kind: 'utilitario', state: 'ativo', odometer: 74_610, insuranceIn: 268, licenseIn: 205, acquiredDaysAgo: 620, driverId: 13 },
  { plate: 'RGM3C04', brand: 'Ford', model: 'Transit 350L', year: 2020, kind: 'utilitario', state: 'manutencao', odometer: 209_470, insuranceIn: 132, licenseIn: 77, acquiredDaysAgo: 1780, driverId: 16 },
  { plate: 'RGM3C05', brand: 'Toyota', model: 'Hilux SRV 4x4', year: 2023, kind: 'utilitario', state: 'ativo', odometer: 61_240, insuranceIn: 349, licenseIn: 260, acquiredDaysAgo: 540, driverId: 15 },
  { plate: 'RGM3C06', brand: 'Fiat', model: 'Fiorino Endurance', year: 2022, kind: 'utilitario', state: 'ativo', odometer: 88_150, insuranceIn: 74, licenseIn: 39, acquiredDaysAgo: 890, driverId: null },
  { plate: 'RGM4D01', brand: 'Chevrolet', model: 'Onix Plus 1.0', year: 2023, kind: 'leve', state: 'ativo', odometer: 54_720, insuranceIn: 290, licenseIn: 175, acquiredDaysAgo: 610, driverId: 7 },
  { plate: 'RGM4D02', brand: 'Fiat', model: 'Argo Drive 1.3', year: 2022, kind: 'leve', state: 'ativo', odometer: 71_380, insuranceIn: 36, licenseIn: 118, acquiredDaysAgo: 940, driverId: 10 },
  { plate: 'RGM4D03', brand: 'Hyundai', model: 'HB20S Comfort', year: 2021, kind: 'leve', state: 'ativo', odometer: 92_640, insuranceIn: 163, licenseIn: 244, acquiredDaysAgo: 1290, driverId: 14 },
  { plate: 'RGM4D04', brand: 'Toyota', model: 'Corolla GLi', year: 2023, kind: 'leve', state: 'ativo', odometer: 39_810, insuranceIn: 402, licenseIn: 310, acquiredDaysAgo: 500, driverId: null },
  { plate: 'RGM4D05', brand: 'Volkswagen', model: 'Gol 1.0 MPI', year: 2019, kind: 'leve', state: 'parado', odometer: 118_270, insuranceIn: -48, licenseIn: -35, acquiredDaysAgo: 2210, driverId: null },
  { plate: 'RGM4D06', brand: 'Renault', model: 'Kwid Zen', year: 2022, kind: 'leve', state: 'ativo', odometer: 47_930, insuranceIn: 221, licenseIn: 84, acquiredDaysAgo: 830, driverId: null },
  { plate: 'RGM4D07', brand: 'Honda', model: 'City EXL', year: 2020, kind: 'leve', state: 'vendido', odometer: 134_560, insuranceIn: -190, licenseIn: -120, acquiredDaysAgo: 1960, driverId: null },
]

function slugOf(v: RawVehicle): string {
  return `${v.brand}-${v.model}-${v.plate}`
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export const VEHICLES: Vehicle[] = RAW_VEHICLES.map((v, i) => ({
  id: i + 1,
  slug: slugOf(v),
  plate: v.plate,
  model: v.model,
  brand: v.brand,
  year: v.year,
  kind: v.kind,
  state: v.state,
  odometer: v.odometer,
  tankLiters: KIND_PROFILE[v.kind].tank,
  seeds: [`veic-${i + 1}-a`, `veic-${i + 1}-b-patio`, `veic-${i + 1}-c`],
  acquiredAt: daysAgo(v.acquiredDaysAgo),
  insuranceUntil: v.insuranceIn >= 0 ? daysAhead(v.insuranceIn) : daysAgo(-v.insuranceIn),
  licenseUntil: v.licenseIn >= 0 ? daysAhead(v.licenseIn) : daysAgo(-v.licenseIn),
  driverId: v.driverId,
}))

// Vínculo exclusivo dos dois lados: o motorista aponta de volta para o veículo.
for (const v of VEHICLES) {
  if (v.driverId === null) continue
  const driver = DRIVERS.find((d) => d.id === v.driverId)
  if (driver) driver.vehicleId = v.id
}

// ---- Histórico: abastecimentos e viagens ---------------------------------
// Abastecimento e viagem são leituras do MESMO hodômetro, então as duas séries
// nascem juntas: primeiro os quilômetros, depois a linha do tempo. A data de
// cada leitura sai de um mapa monótono odômetro -> data, o que garante que o
// hodômetro nunca ande para trás no tempo, olhando as duas séries misturadas.

interface RawFuel {
  odo: number
  liters: number
  price: number
  full: boolean
  station: string
}

interface RawTrip {
  kmStart: number
  kmEnd: number | null
  dist: number
  origin: string
  destination: string
  cargo: string
  open: boolean
  checklistIn: string[]
}

function fuelRowsFor(v: Vehicle): RawFuel[] {
  const p = KIND_PROFILE[v.kind]
  // Veículo parado/vendido roda menos: um lançamento a menos.
  const n = v.state === 'ativo' || v.state === 'manutencao' ? p.fuels : p.fuels - 1
  if (n < 2) return []

  const gaps: number[] = []
  for (let i = 0; i < n - 1; i++) gaps.push(Math.round(p.kmPerFill * between(0.8, 1.2)))
  const tail = Math.round(p.kmPerFill * between(0.1, 0.7))
  const totalKm = gaps.reduce((a, b) => a + b, 0)

  let odo = v.odometer - tail - totalKm
  let pendingKm = 0
  let pendingLiters = 0
  let lastPartial: boolean = false
  const rows: RawFuel[] = []

  for (let i = 0; i < n; i++) {
    if (i > 0) {
      odo += gaps[i - 1]
      pendingKm += gaps[i - 1]
    }
    // O primeiro lançamento é sempre cheio (abre a janela) e o último também
    // (fecha o cálculo). Um parcial nunca vem seguido de outro parcial.
    const partial: boolean = i > 0 && i < n - 1 && !lastPartial && rnd() < 0.3
    lastPartial = partial

    let liters: number
    if (partial) {
      liters = Math.round((gaps[i - 1] / p.consumption) * between(0.4, 0.6) * 10) / 10
      pendingLiters += liters
    } else {
      // Consumo real da janela — varia em volta do alvo do tipo de veículo.
      const real = p.consumption * between(0.88, 1.12)
      const need = pendingKm > 0 ? pendingKm / real - pendingLiters : p.tank * between(0.5, 0.8)
      liters = Math.round(Math.max(need, 8) * 10) / 10
      pendingKm = 0
      pendingLiters = 0
    }

    const base = p.diesel ? DIESEL_PRICE : GAS_PRICE
    rows.push({
      odo: Math.round(odo),
      liters,
      price: Math.round(base * between(0.94, 1.06) * 100) / 100,
      full: !partial,
      station: STATIONS[(v.id + i) % STATIONS.length],
    })
  }

  return rows
}

function tripRowsFor(v: Vehicle, index: number): RawTrip[] {
  if (v.driverId === null || v.state === 'vendido') return []
  const open = index % 5 === 2 // ~1 em cada 5 veículos está com viagem em curso
  const rows: RawTrip[] = []
  let cursor = v.odometer

  for (let i = 0; i < 4; i++) {
    const route = ROUTES[(v.id * 3 + i * 5) % ROUTES.length]
    const dist = Math.round(route.km * between(0.95, 1.25))
    const kmEnd = cursor - Math.round(between(0, 40))
    const kmStart = kmEnd - dist
    const isOpen = open && i === 0

    rows.push({
      kmStart: isOpen ? v.odometer - Math.round(dist * 0.35) : kmStart,
      kmEnd: isOpen ? null : kmEnd,
      dist,
      origin: route.from,
      destination: route.to,
      cargo:
        v.kind === 'onibus' ? pick(['passageiros', 'equipe']) : CARGO_KINDS[(v.id + i * 3) % (CARGO_KINDS.length - 2)],
      open: isOpen,
      // Viagem em curso chega com a conferência de chegada pela metade — o
      // fechamento só é liberado quando todos os itens estiverem marcados.
      checklistIn: isOpen ? [...CHECKLIST_IN.slice(0, v.id % 4)] : [...CHECKLIST_IN],
    })

    cursor = kmStart - Math.round(between(20, 120))
  }

  return rows.reverse() // do mais antigo para o mais recente
}

/** Velocidade de percurso em km por dia — só define a duração da viagem. */
const TRIP_KM_PER_DAY = 620

function buildHistory(): { fuels: Fuel[]; trips: Trip[] } {
  const fuels: Fuel[] = []
  const trips: Trip[] = []

  VEHICLES.forEach((v, vi) => {
    const rawFuels = fuelRowsFor(v)
    const rawTrips = tripRowsFor(v, vi)
    const readings = [...rawFuels.map((f) => f.odo), ...rawTrips.map((t) => t.kmStart)]
    if (readings.length === 0) return

    const floor = Math.min(...readings) - 40
    const span = Math.max(v.odometer - floor, 1)
    // Janela de histórico do veículo. Parado e vendido têm a série mais antiga.
    const historyDays = between(95, 140)
    const idle = v.state === 'vendido' ? 210 : v.state === 'parado' ? 45 : 0
    /** Mapa monótono: quanto menor o hodômetro, mais antiga a data. */
    const dayOf = (odo: number) => idle + (historyDays * (v.odometer - odo)) / span

    for (const [i, f] of rawFuels.entries()) {
      const day = dayOf(f.odo)
      fuels.push({
        id: 0,
        vehicleId: v.id,
        driverId: v.driverId ?? DRIVERS[(v.id * 3) % DRIVERS.length].id,
        at: daysAgo(Math.max(day, 0.5), 8 + (i % 9)),
        liters: f.liters,
        // O preço sobe um pouco com o tempo: o lançamento mais recente é o mais caro.
        pricePerLiter: Math.round(f.price * (1 + (140 - Math.min(day, 140)) / 2400) * 100) / 100,
        odometer: f.odo,
        station: f.station,
        full: f.full,
      })
    }

    for (const [i, t] of rawTrips.entries()) {
      const startDay = dayOf(t.kmStart)
      // A duração vem da distância, não do mapa: uma viagem de 400 km leva menos
      // de um dia, mesmo que o intervalo até a próxima leitura seja de semanas.
      const endDay = Math.max(startDay - Math.max(t.dist / TRIP_KM_PER_DAY, 0.3), 0.2)
      trips.push({
        id: 0,
        vehicleId: v.id,
        driverId: v.driverId as number,
        origin: t.origin,
        destination: t.destination,
        startAt: daysAgo(Math.max(startDay, 0.6), 6 + (i % 8)),
        endAt: t.open ? null : daysAgo(endDay, 14 + (i % 6)),
        kmStart: t.kmStart,
        kmEnd: t.kmEnd,
        cargo: t.cargo,
        checklistOut: [...CHECKLIST_OUT],
        checklistIn: t.checklistIn,
      })
    }
  })

  return {
    fuels: fuels.sort((a, b) => (a.at < b.at ? 1 : -1)).map((f, i) => ({ ...f, id: i + 1 })),
    trips: trips.sort((a, b) => (a.startAt < b.startAt ? 1 : -1)).map((t, i) => ({ ...t, id: i + 1 })),
  }
}

const HISTORY = buildHistory()

export const FUELS: Fuel[] = HISTORY.fuels
export const TRIPS: Trip[] = HISTORY.trips

// ---- Manutenção ----------------------------------------------------------
// Cada veículo tem a última preventiva concluída (com o próximo vencimento por
// km e por data) e uma ou duas ordens extras. O vencimento de alguns é forçado
// para que o painel de pendências tenha o que mostrar.

/** Como a preventiva de cada veículo está em relação ao vencimento. */
type DuePlan = 'ok' | 'km-vencido' | 'km-perto' | 'data-vencida' | 'data-perto' | 'ambos'

const DUE_PLAN: DuePlan[] = [
  'km-vencido', // 1
  'ok', // 2
  'km-perto', // 3
  'data-vencida', // 4
  'km-vencido', // 5
  'ok', // 6
  'data-perto', // 7
  'ok', // 8
  'ambos', // 9
  'km-vencido', // 10
  'ok', // 11
  'data-vencida', // 12
  'data-perto', // 13
  'ok', // 14
  'km-perto', // 15
  'ok', // 16
  'ok', // 17
  'ok', // 18
  'ok', // 19
  'ok', // 20
  'ok', // 21
  'ok', // 22
]

function buildMaintenances(): Maintenance[] {
  const rows: Maintenance[] = []
  let id = 0

  VEHICLES.forEach((v, vi) => {
    const p = KIND_PROFILE[v.kind]
    const plan = DUE_PLAN[vi] ?? 'ok'

    // Última preventiva concluída: define o próximo vencimento.
    const doneKm = v.odometer - Math.round(p.serviceKm * between(0.55, 0.95))
    const doneDay = (v.odometer - doneKm) / p.kmPerDay

    // O plano decide qual das duas condições vence — a outra fica folgada, para
    // que o alerta possa dizer exatamente o que disparou.
    let nextKm = doneKm + p.serviceKm
    let nextDays = Math.round(between(70, 200))

    if (plan === 'km-vencido') nextKm = v.odometer - Math.round(between(180, 1400))
    if (plan === 'km-perto') nextKm = v.odometer + Math.round(between(120, 700))
    if (plan === 'data-vencida' || plan === 'data-perto' || plan === 'ok') {
      nextKm = v.odometer + Math.round(p.serviceKm * between(0.45, 0.9))
    }
    if (plan === 'data-vencida') nextDays = -Math.round(between(3, 26))
    if (plan === 'data-perto') nextDays = Math.round(between(4, 18))
    if (plan === 'ambos') {
      nextKm = v.odometer - Math.round(between(200, 900))
      nextDays = -Math.round(between(2, 12))
    }

    rows.push({
      id: ++id,
      vehicleId: v.id,
      kind: 'preventiva',
      item: PREVENTIVE_ITEMS[vi % PREVENTIVE_ITEMS.length],
      status: 'concluida',
      openedAt: daysAgo(doneDay + 2, 9),
      doneAt: daysAgo(doneDay, 16),
      odometer: Math.round(doneKm),
      cost: Math.round(between(0.7, 1.4) * (v.kind === 'leve' ? 620 : v.kind === 'utilitario' ? 1180 : 2650)),
      workshop: WORKSHOPS[(v.id + 1) % WORKSHOPS.length],
      nextKm: Math.round(nextKm),
      nextAt: nextDays >= 0 ? daysAhead(nextDays) : daysAgo(-nextDays),
    })

    // Corretiva anterior — histórico e custo (parte da frota).
    if (vi % 4 === 0) {
      const corrDay = doneDay + between(20, 140)
      rows.push({
        id: ++id,
        vehicleId: v.id,
        kind: 'corretiva',
        item: CORRECTIVE_ITEMS[(vi * 3) % CORRECTIVE_ITEMS.length],
        status: 'concluida',
        openedAt: daysAgo(corrDay + 1, 8),
        doneAt: daysAgo(corrDay, 17),
        odometer: Math.round(doneKm - p.kmPerDay * between(10, 40)),
        cost: Math.round(between(0.5, 1.6) * (v.kind === 'leve' ? 480 : v.kind === 'utilitario' ? 940 : 2100)),
        workshop: WORKSHOPS[v.id % WORKSHOPS.length],
        nextKm: null,
        nextAt: null,
      })
    }
  })

  // Ordens em andamento: os veículos em manutenção têm ordem aberta.
  const openPlan: { vehicleId: number; status: Maintenance['status']; kind: Maintenance['kind']; item: string }[] = [
    { vehicleId: 3, status: 'em-execucao', kind: 'corretiva', item: 'embreagem' },
    { vehicleId: 13, status: 'em-execucao', kind: 'corretiva', item: 'suspensao' },
    { vehicleId: 5, status: 'aberta', kind: 'corretiva', item: 'ar-condicionado' },
    { vehicleId: 9, status: 'aberta', kind: 'preventiva', item: 'rodizio-pneus' },
    { vehicleId: 1, status: 'aberta', kind: 'corretiva', item: 'eletrica' },
    { vehicleId: 11, status: 'em-execucao', kind: 'corretiva', item: 'radiador' },
    { vehicleId: 17, status: 'aberta', kind: 'corretiva', item: 'bateria' },
  ]

  for (const o of openPlan) {
    const v = VEHICLES.find((x) => x.id === o.vehicleId)
    if (!v) continue
    rows.push({
      id: ++id,
      vehicleId: v.id,
      kind: o.kind,
      item: o.item,
      status: o.status,
      openedAt: daysAgo(between(1, 12), 10),
      doneAt: null,
      odometer: v.odometer,
      cost: Math.round(between(0.6, 1.5) * (v.kind === 'leve' ? 520 : v.kind === 'utilitario' ? 1020 : 2380)),
      workshop: WORKSHOPS[(v.id + 3) % WORKSHOPS.length],
      nextKm: null,
      nextAt: null,
    })
  }

  return rows.sort((a, b) => (a.openedAt < b.openedAt ? 1 : -1)).map((m, i) => ({ ...m, id: i + 1 }))
}

export const MAINTENANCES: Maintenance[] = buildMaintenances()

// ---- Multas --------------------------------------------------------------
// A pontuação da CNH sai daqui: soma dos pontos das multas não recorridas.
// O motorista 3 passa de 20 pontos de propósito, para a marcação aparecer.

interface RawFine {
  vehicleId: number
  driverId: number
  code: string
  description: string
  points: number
  amount: number
  daysAgo: number
  status: Fine['status']
}

const RAW_FINES: RawFine[] = [
  { vehicleId: 7, driverId: 3, code: '51851', description: 'sinal-vermelho', points: 7, amount: 293.47, daysAgo: 168, status: 'paga' },
  { vehicleId: 7, driverId: 3, code: '55414', description: 'celular', points: 7, amount: 293.47, daysAgo: 96, status: 'aberta' },
  { vehicleId: 7, driverId: 3, code: '54870', description: 'faixa-pedestre', points: 7, amount: 293.47, daysAgo: 41, status: 'aberta' },
  { vehicleId: 1, driverId: 1, code: '74630', description: 'velocidade-50', points: 5, amount: 195.23, daysAgo: 132, status: 'paga' },
  { vehicleId: 1, driverId: 1, code: '74550', description: 'velocidade-20', points: 4, amount: 130.16, daysAgo: 58, status: 'aberta' },
  { vehicleId: 2, driverId: 2, code: '76331', description: 'excesso-peso', points: 5, amount: 195.23, daysAgo: 205, status: 'recorrida' },
  { vehicleId: 2, driverId: 2, code: '74550', description: 'velocidade-20', points: 4, amount: 130.16, daysAgo: 77, status: 'vencida' },
  { vehicleId: 3, driverId: 4, code: '51930', description: 'ultrapassagem', points: 7, amount: 880.41, daysAgo: 149, status: 'paga' },
  { vehicleId: 3, driverId: 4, code: '60501', description: 'estacionamento', points: 4, amount: 130.16, daysAgo: 24, status: 'aberta' },
  { vehicleId: 4, driverId: 8, code: '55500', description: 'cinto', points: 5, amount: 195.23, daysAgo: 111, status: 'paga' },
  { vehicleId: 8, driverId: 5, code: '74550', description: 'velocidade-20', points: 4, amount: 130.16, daysAgo: 63, status: 'recorrida' },
  { vehicleId: 10, driverId: 6, code: '60501', description: 'estacionamento', points: 4, amount: 130.16, daysAgo: 189, status: 'paga' },
  { vehicleId: 11, driverId: 9, code: '74630', description: 'velocidade-50', points: 5, amount: 195.23, daysAgo: 35, status: 'aberta' },
  { vehicleId: 12, driverId: 13, code: '55414', description: 'celular', points: 7, amount: 293.47, daysAgo: 88, status: 'vencida' },
  { vehicleId: 16, driverId: 7, code: '74550', description: 'velocidade-20', points: 4, amount: 130.16, daysAgo: 142, status: 'paga' },
  { vehicleId: 17, driverId: 10, code: '54870', description: 'faixa-pedestre', points: 7, amount: 293.47, daysAgo: 19, status: 'aberta' },
  { vehicleId: 18, driverId: 14, code: '60501', description: 'estacionamento', points: 4, amount: 130.16, daysAgo: 71, status: 'paga' },
  { vehicleId: 9, driverId: 11, code: '74630', description: 'velocidade-50', points: 5, amount: 195.23, daysAgo: 8, status: 'aberta' },
]

export const FINES: Fine[] = RAW_FINES.map((f, i) => ({
  id: i + 1,
  vehicleId: f.vehicleId,
  driverId: f.driverId,
  at: daysAgo(f.daysAgo, 11),
  code: f.code,
  description: f.description,
  points: f.points,
  amount: f.amount,
  dueAt: daysAgo(f.daysAgo - 30, 11),
  status: f.status,
}))

// Retrato da pontuação: a fonte da verdade continua sendo `driverPoints()`.
for (const d of DRIVERS) {
  d.points = FINES.filter((f) => f.driverId === d.id && f.status !== 'recorrida').reduce((sum, f) => sum + f.points, 0)
}

// ---- Empresa e alertas ---------------------------------------------------

export interface Company {
  name: string
  cnpj: string
  phone: string
  email: string
  address: string
}

export const COMPANY: Company = {
  name: 'Rodagem Transportes Ltda',
  cnpj: '18.442.907/0001-63',
  phone: '+55 11 4002-8922',
  email: 'operacao@rodagem.com',
  address: 'Rod. Anhanguera, km 32 — Cajamar / SP',
}

/** Antecedência dos alertas de preventiva e de documento. */
export interface AlertSettings {
  km: number
  days: number
}

export const ALERTS: AlertSettings = { km: 1000, days: 30 }

// ---- Conteúdo do site público -------------------------------------------

export const TESTIMONIALS = [
  { id: 1, key: 'transportadora', name: 'Márcia Bittencourt', avatar: av('depoimento-1') },
  { id: 2, key: 'distribuidora', name: 'Everton Sales', avatar: av('depoimento-2') },
  { id: 3, key: 'fretamento', name: 'Luana Ferrari', avatar: av('depoimento-3') },
]

export interface PlanTier {
  key: string
  vehicles: number
  price: number
  featured: boolean
  features: string[]
}

export const PLANS: PlanTier[] = [
  {
    key: 'partida',
    vehicles: 10,
    price: 149,
    featured: false,
    features: ['vehicles', 'drivers', 'fuel', 'alerts'],
  },
  {
    key: 'estrada',
    vehicles: 40,
    price: 389,
    featured: true,
    features: ['vehicles', 'drivers', 'fuel', 'alerts', 'maintenance', 'costPerKm', 'checklist'],
  },
  {
    key: 'frota',
    vehicles: 150,
    price: 890,
    featured: false,
    features: ['vehicles', 'drivers', 'fuel', 'alerts', 'maintenance', 'costPerKm', 'checklist', 'api', 'support'],
  },
]

/** Especificações da vitrine de tipos de veículo (`/frota`). */
export const KIND_SHOWCASE: { kind: VehicleKind; seed: string }[] = [
  { kind: 'leve', seed: 'vitrine-leve' },
  { kind: 'utilitario', seed: 'vitrine-utilitario-patio' },
  { kind: 'caminhao', seed: 'vitrine-caminhao' },
  { kind: 'onibus', seed: 'vitrine-onibus-estrada' },
]
