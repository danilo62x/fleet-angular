import { Injectable, computed, effect, signal } from '@angular/core';
import type { PeriodKey } from '../data/query';
import type { VehicleKind, VehicleState } from '../data/types';

export type KindFilter = VehicleKind | 'todos';
export type StateFilter = VehicleState | 'todos';

const STORAGE_KEY = 'fl-filters';

interface Persisted {
  kind: KindFilter;
  state: StateFilter;
  period: PeriodKey;
}

function load(): Persisted {
  const fallback: Persisted = { kind: 'todos', state: 'todos', period: 'mes' };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Persisted> & { state?: unknown };
      // `state` também é um campo do filtro (string): só vale como envelope do
      // zustand quando vem como objeto.
      const s =
        parsed.state && typeof parsed.state === 'object'
          ? (parsed.state as Partial<Persisted>)
          : (parsed as Partial<Persisted>);
      return { ...fallback, ...s };
    }
  } catch {}
  return fallback;
}

@Injectable({ providedIn: 'root' })
export class FiltersService {
  private initial = load();

  /** Busca da listagem de veículos (placa, modelo, marca). */
  readonly search = signal('');
  readonly kind = signal<KindFilter>(this.initial.kind);
  readonly state = signal<StateFilter>(this.initial.state);
  /** Período dos relatórios de custo. */
  readonly period = signal<PeriodKey>(this.initial.period);

  /** Quantos filtros da listagem estão ativos. */
  readonly activeCount = computed(
    () => [this.search() !== '', this.kind() !== 'todos', this.state() !== 'todos'].filter(Boolean).length
  );

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ kind: this.kind(), state: this.state(), period: this.period() })
        );
      } catch {}
    });
  }

  setSearch(value: string) {
    this.search.set(value);
  }
  setKind(value: KindFilter) {
    this.kind.set(value);
  }
  setState(value: StateFilter) {
    this.state.set(value);
  }
  setPeriod(value: PeriodKey) {
    this.period.set(value);
  }
  clear() {
    this.search.set('');
    this.kind.set('todos');
    this.state.set('todos');
  }
}
