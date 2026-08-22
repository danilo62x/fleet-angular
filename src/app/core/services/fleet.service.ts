import { Injectable, effect, signal } from '@angular/core';
import {
  ALERTS,
  CHECKLIST_IN,
  CHECKLIST_OUT,
  COMPANY,
  DRIVERS,
  FINES,
  FUELS,
  KIND_PROFILE,
  MAINTENANCES,
  TRIPS,
  VEHICLES,
  flImage,
  type AlertSettings,
  type Company,
} from '../data/mock';
import { checklistComplete, slugify } from '../data/query';
import type {
  Driver,
  Fine,
  FineStatus,
  Fuel,
  Maintenance,
  MaintenanceKind,
  OrderStatus,
  Trip,
  Vehicle,
  VehicleState,
} from '../data/types';

const STORAGE_KEY = 'fl-data';

const nextId = (rows: { id: number }[]) => (rows.length ? Math.max(...rows.map((r) => r.id)) + 1 : 1);

/**
 * Resultado de uma ação que pode ser recusada. O motivo vem junto para a tela
 * montar a mensagem certa — hodômetro para trás e checklist incompleto são
 * recusas diferentes.
 */
export type FleetResult =
  | { ok: true }
  | { ok: false; reason: 'odometer'; current: number; given: number }
  | { ok: false; reason: 'checklist'; missing: string[] }
  | { ok: false; reason: 'notFound' };

export interface NewVehicleInput {
  plate: string;
  brand: string;
  model: string;
  year: number;
  kind: Vehicle['kind'];
  state: VehicleState;
  odometer: number;
  insuranceUntil: string;
  licenseUntil: string;
  driverId: number | null;
}

export interface NewDriverInput {
  name: string;
  license: string;
  licenseKind: Driver['licenseKind'];
  licenseUntil: string;
  phone: string;
  vehicleId: number | null;
  active: boolean;
}

export interface NewTripInput {
  vehicleId: number;
  driverId: number;
  origin: string;
  destination: string;
  cargo: string;
  kmStart: number;
  checklistOut: string[];
}

export interface NewFuelInput {
  vehicleId: number;
  driverId: number;
  liters: number;
  pricePerLiter: number;
  odometer: number;
  station: string;
  full: boolean;
}

export interface NewOrderInput {
  vehicleId: number;
  kind: MaintenanceKind;
  item: string;
  workshop: string;
  cost: number;
  odometer: number;
}

export interface CompleteOrderInput {
  cost: number;
  /** Plano da próxima preventiva. */
  nextKm: number | null;
  nextAt: string | null;
}

export interface NewFineInput {
  vehicleId: number;
  driverId: number;
  code: string;
  description: string;
  points: number;
  amount: number;
  dueAt: string;
}

interface Snapshot {
  vehicles: Vehicle[];
  drivers: Driver[];
  trips: Trip[];
  maintenances: Maintenance[];
  fuels: Fuel[];
  fines: Fine[];
  company: Company;
  alerts: AlertSettings;
}

const seed = (): Snapshot => ({
  vehicles: VEHICLES.map((v) => ({ ...v, seeds: [...v.seeds] })),
  drivers: DRIVERS.map((d) => ({ ...d })),
  trips: TRIPS.map((t) => ({ ...t, checklistOut: [...t.checklistOut], checklistIn: [...t.checklistIn] })),
  maintenances: MAINTENANCES.map((m) => ({ ...m })),
  fuels: FUELS.map((f) => ({ ...f })),
  fines: FINES.map((f) => ({ ...f })),
  company: { ...COMPANY },
  alerts: { ...ALERTS },
});

function loadPersisted(): Snapshot {
  const fallback = seed();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { state?: Partial<Snapshot> } & Partial<Snapshot>;
      const s = parsed.state ?? parsed;
      return { ...fallback, ...s };
    }
  } catch {}
  return fallback;
}

@Injectable({ providedIn: 'root' })
export class FleetService {
  private initial = loadPersisted();

  readonly vehicles = signal<Vehicle[]>(this.initial.vehicles);
  readonly drivers = signal<Driver[]>(this.initial.drivers);
  readonly trips = signal<Trip[]>(this.initial.trips);
  readonly maintenances = signal<Maintenance[]>(this.initial.maintenances);
  readonly fuels = signal<Fuel[]>(this.initial.fuels);
  readonly fines = signal<Fine[]>(this.initial.fines);
  readonly company = signal<Company>(this.initial.company);
  readonly alerts = signal<AlertSettings>(this.initial.alerts);

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            vehicles: this.vehicles(),
            drivers: this.drivers(),
            trips: this.trips(),
            maintenances: this.maintenances(),
            fuels: this.fuels(),
            fines: this.fines(),
            company: this.company(),
            alerts: this.alerts(),
          })
        );
      } catch {}
    });
  }

  /** O conjunto inteiro, no formato que `query.ts` espera. */
  dataset() {
    return {
      vehicles: this.vehicles(),
      drivers: this.drivers(),
      trips: this.trips(),
      maintenances: this.maintenances(),
      fuels: this.fuels(),
      fines: this.fines(),
    };
  }

  // ---- Veículos ----------------------------------------------------------

  addVehicle(data: NewVehicleInput): Vehicle {
    const id = nextId(this.vehicles());
    const vehicle: Vehicle = {
      id,
      slug: slugify(`${data.brand} ${data.model} ${data.plate}`) || `veiculo-${id}`,
      plate: data.plate.toUpperCase(),
      model: data.model,
      brand: data.brand,
      year: data.year,
      kind: data.kind,
      state: data.state,
      odometer: data.odometer,
      tankLiters: KIND_PROFILE[data.kind].tank,
      seeds: [`veic-${id}-a`, `veic-${id}-b-patio`, `veic-${id}-c`],
      acquiredAt: new Date().toISOString(),
      insuranceUntil: data.insuranceUntil,
      licenseUntil: data.licenseUntil,
      driverId: null,
    };
    this.vehicles.update((list) => [...list, vehicle]);
    if (data.driverId !== null) this.assignDriver(id, data.driverId);
    return vehicle;
  }

  updateVehicle(id: number, patch: Partial<Vehicle>) {
    const { driverId, ...rest } = patch;
    this.vehicles.update((list) => list.map((v) => (v.id === id ? { ...v, ...rest } : v)));
    // O vínculo nunca é gravado direto: passa sempre pelo assignDriver.
    if (driverId !== undefined) this.assignDriver(id, driverId);
  }

  removeVehicle(id: number) {
    this.vehicles.update((list) => list.filter((v) => v.id !== id));
    this.drivers.update((list) => list.map((d) => (d.vehicleId === id ? { ...d, vehicleId: null } : d)));
    this.trips.update((list) => list.filter((t) => t.vehicleId !== id));
    this.maintenances.update((list) => list.filter((m) => m.vehicleId !== id));
    this.fuels.update((list) => list.filter((f) => f.vehicleId !== id));
    this.fines.update((list) => list.filter((f) => f.vehicleId !== id));
  }

  setVehicleState(id: number, state: VehicleState) {
    this.vehicles.update((list) => list.map((v) => (v.id === id ? { ...v, state } : v)));
  }

  // ---- Motoristas --------------------------------------------------------

  addDriver(data: NewDriverInput): Driver {
    const id = nextId(this.drivers());
    const driver: Driver = {
      id,
      name: data.name,
      avatar: flImage(`motorista-${id}-avatar`, 160, 160),
      license: data.license,
      licenseKind: data.licenseKind,
      licenseUntil: data.licenseUntil,
      points: 0,
      phone: data.phone,
      hiredAt: new Date().toISOString(),
      vehicleId: null,
      active: data.active,
    };
    this.drivers.update((list) => [...list, driver]);
    if (data.vehicleId !== null) this.assignDriver(data.vehicleId, id);
    return driver;
  }

  updateDriver(id: number, patch: Partial<Driver>) {
    const { vehicleId, ...rest } = patch;
    this.drivers.update((list) => list.map((d) => (d.id === id ? { ...d, ...rest } : d)));
    if (vehicleId !== undefined) {
      const current = this.drivers().find((d) => d.id === id);
      if (current && current.vehicleId !== null && current.vehicleId !== vehicleId) {
        // Solta o veículo que este motorista ocupava.
        this.assignDriver(current.vehicleId, null);
      }
      if (vehicleId !== null) this.assignDriver(vehicleId, id);
    }
  }

  removeDriver(id: number) {
    this.drivers.update((list) => list.filter((d) => d.id !== id));
    this.vehicles.update((list) => list.map((v) => (v.driverId === id ? { ...v, driverId: null } : v)));
  }

  /**
   * Vincular é exclusivo dos dois lados: ao ligar motorista e veículo, o
   * veículo anterior do motorista e o motorista anterior do veículo ficam
   * livres. Nunca sobra um vínculo pendurado.
   */
  assignDriver(vehicleId: number, driverId: number | null) {
    const vehicles = this.vehicles();
    const drivers = this.drivers();
    const vehicle = vehicles.find((v) => v.id === vehicleId);
    if (!vehicle) return;

    const previousDriverId = vehicle.driverId;
    const previousVehicleId =
      driverId !== null ? (drivers.find((d) => d.id === driverId)?.vehicleId ?? null) : null;

    const nextVehicles = vehicles.map((v) => {
      if (v.id === vehicleId) return { ...v, driverId };
      // O veículo que o motorista ocupava antes fica sem motorista.
      if (driverId !== null && v.id === previousVehicleId) return { ...v, driverId: null };
      return v;
    });

    const nextDrivers = drivers.map((d) => {
      if (driverId !== null && d.id === driverId) return { ...d, vehicleId };
      // O motorista que estava neste veículo fica sem veículo.
      if (previousDriverId !== null && d.id === previousDriverId && d.id !== driverId) {
        return { ...d, vehicleId: null };
      }
      return d;
    });

    this.vehicles.set(nextVehicles);
    this.drivers.set(nextDrivers);
  }

  // ---- Viagens -----------------------------------------------------------

  addTrip(data: NewTripInput): FleetResult {
    const vehicle = this.vehicles().find((v) => v.id === data.vehicleId);
    if (!vehicle) return { ok: false, reason: 'notFound' };
    // A saída também é uma leitura de hodômetro: não pode ser menor.
    if (data.kmStart < vehicle.odometer) {
      return { ok: false, reason: 'odometer', current: vehicle.odometer, given: data.kmStart };
    }
    const trip: Trip = {
      id: nextId(this.trips()),
      vehicleId: data.vehicleId,
      driverId: data.driverId,
      origin: data.origin,
      destination: data.destination,
      startAt: new Date().toISOString(),
      endAt: null,
      kmStart: data.kmStart,
      kmEnd: null,
      cargo: data.cargo,
      checklistOut: [...data.checklistOut],
      checklistIn: [],
    };
    this.trips.update((list) => [trip, ...list]);
    this.vehicles.update((list) =>
      list.map((v) => (v.id === data.vehicleId ? { ...v, odometer: data.kmStart } : v))
    );
    return { ok: true };
  }

  toggleChecklist(tripId: number, side: 'out' | 'in', item: string) {
    const key = side === 'out' ? 'checklistOut' : 'checklistIn';
    this.trips.update((list) =>
      list.map((t) => {
        if (t.id !== tripId) return t;
        const current = t[key];
        return {
          ...t,
          [key]: current.includes(item) ? current.filter((i) => i !== item) : [...current, item],
        };
      })
    );
  }

  /**
   * Fechar a viagem exige as duas coisas: checklist de chegada completo e
   * hodômetro à frente do atual.
   */
  closeTrip(tripId: number, kmEnd: number): FleetResult {
    const trip = this.trips().find((t) => t.id === tripId);
    if (!trip) return { ok: false, reason: 'notFound' };

    if (!checklistComplete(trip.checklistIn, CHECKLIST_IN)) {
      return {
        ok: false,
        reason: 'checklist',
        missing: CHECKLIST_IN.filter((i) => !trip.checklistIn.includes(i)),
      };
    }

    const vehicle = this.vehicles().find((v) => v.id === trip.vehicleId);
    const current = Math.max(vehicle?.odometer ?? 0, trip.kmStart);
    if (kmEnd < current) {
      return { ok: false, reason: 'odometer', current, given: kmEnd };
    }

    this.trips.update((list) =>
      list.map((t) => (t.id === tripId ? { ...t, endAt: new Date().toISOString(), kmEnd } : t))
    );
    this.vehicles.update((list) =>
      list.map((v) => (v.id === trip.vehicleId ? { ...v, odometer: kmEnd } : v))
    );
    return { ok: true };
  }

  removeTrip(id: number) {
    this.trips.update((list) => list.filter((t) => t.id !== id));
  }

  // ---- Manutenção --------------------------------------------------------

  openOrder(data: NewOrderInput): Maintenance {
    const order: Maintenance = {
      id: nextId(this.maintenances()),
      vehicleId: data.vehicleId,
      kind: data.kind,
      item: data.item,
      status: 'aberta',
      openedAt: new Date().toISOString(),
      doneAt: null,
      odometer: data.odometer,
      cost: data.cost,
      workshop: data.workshop,
      nextKm: null,
      nextAt: null,
    };
    this.maintenances.update((list) => [order, ...list]);
    return order;
  }

  setOrderStatus(id: number, status: OrderStatus) {
    this.maintenances.update((list) =>
      list.map((m) =>
        m.id === id
          ? { ...m, status, doneAt: status === 'concluida' ? (m.doneAt ?? new Date().toISOString()) : null }
          : m
      )
    );
  }

  completeOrder(id: number, data: CompleteOrderInput) {
    this.maintenances.update((list) =>
      list.map((m) =>
        m.id === id
          ? {
              ...m,
              status: 'concluida' as OrderStatus,
              doneAt: new Date().toISOString(),
              cost: data.cost,
              nextKm: data.nextKm,
              nextAt: data.nextAt,
            }
          : m
      )
    );
  }

  removeOrder(id: number) {
    this.maintenances.update((list) => list.filter((m) => m.id !== id));
  }

  // ---- Abastecimento -----------------------------------------------------

  /** O hodômetro nunca anda para trás: leitura menor que a atual é recusada. */
  addFuel(data: NewFuelInput): FleetResult {
    const vehicle = this.vehicles().find((v) => v.id === data.vehicleId);
    if (!vehicle) return { ok: false, reason: 'notFound' };
    if (data.odometer < vehicle.odometer) {
      return { ok: false, reason: 'odometer', current: vehicle.odometer, given: data.odometer };
    }
    const fuel: Fuel = {
      id: nextId(this.fuels()),
      vehicleId: data.vehicleId,
      driverId: data.driverId,
      at: new Date().toISOString(),
      liters: data.liters,
      pricePerLiter: data.pricePerLiter,
      odometer: data.odometer,
      station: data.station,
      full: data.full,
    };
    this.fuels.update((list) => [fuel, ...list]);
    this.vehicles.update((list) =>
      list.map((v) => (v.id === data.vehicleId ? { ...v, odometer: data.odometer } : v))
    );
    return { ok: true };
  }

  removeFuel(id: number) {
    this.fuels.update((list) => list.filter((f) => f.id !== id));
  }

  // ---- Multas ------------------------------------------------------------

  addFine(data: NewFineInput): Fine {
    const fine: Fine = {
      id: nextId(this.fines()),
      vehicleId: data.vehicleId,
      driverId: data.driverId,
      at: new Date().toISOString(),
      code: data.code,
      description: data.description,
      points: data.points,
      amount: data.amount,
      dueAt: data.dueAt,
      status: 'aberta',
    };
    this.fines.update((list) => [fine, ...list]);
    return fine;
  }

  setFineStatus(id: number, status: FineStatus) {
    this.fines.update((list) => list.map((f) => (f.id === id ? { ...f, status } : f)));
  }

  removeFine(id: number) {
    this.fines.update((list) => list.filter((f) => f.id !== id));
  }

  updateCompany(patch: Partial<Company>) {
    this.company.update((c) => ({ ...c, ...patch }));
  }

  updateAlerts(patch: Partial<AlertSettings>) {
    this.alerts.update((a) => ({ ...a, ...patch }));
  }

  reset() {
    const fresh = seed();
    this.vehicles.set(fresh.vehicles);
    this.drivers.set(fresh.drivers);
    this.trips.set(fresh.trips);
    this.maintenances.set(fresh.maintenances);
    this.fuels.set(fresh.fuels);
    this.fines.set(fresh.fines);
    this.company.set(fresh.company);
    this.alerts.set(fresh.alerts);
  }
}

export { CHECKLIST_IN, CHECKLIST_OUT };
