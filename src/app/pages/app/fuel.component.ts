import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule } from '@jsverse/transloco';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { FilterBarComponent } from '@app/components/ui/filter-bar.component';
import { FilterSelectComponent } from '@app/components/ui/filter-select.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { KpiCardComponent } from '@app/components/fl/kpi-card.component';
import { ConsumptionTableComponent } from '@app/components/fl/consumption-table.component';
import { FuelDialogComponent } from '@app/components/fl/fuel-dialog.component';
import { FleetService } from '@app/core/services/fleet.service';
import {
  consumptionByKind,
  consumptionRows,
  fleetConsumption,
  formatKmL,
  formatLiters,
  fuelCost,
  vehicleLabel,
} from '@app/core/data/query';
import { formatCurrency } from '@app/lib/format';
import type { ConsumptionRow } from '@app/core/data/types';
import { usePageTitle } from '@app/core/page-title';
import { activeLang } from '@app/lib/lang';

@Component({
  selector: 'app-fuel-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslocoModule,
    PageHeaderComponent,
    FilterBarComponent,
    FilterSelectComponent,
    IconComponent,
    KpiCardComponent,
    ConsumptionTableComponent,
    FuelDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header [title]="t('fuel.title')" [subtitle]="t('fuel.subtitle')">
        <button
          type="button"
          (click)="dialog.set(true)"
          class="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="plus" [size]="16" />
          {{ t('fuel.new') }}
        </button>
      </app-page-header>

      <div class="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <fl-kpi-card [title]="t('fuel.entries')" [value]="rows().length" icon="fuel" accent="brand" />
        <fl-kpi-card [title]="t('fuel.liters')" [value]="litersText()" icon="droplet" accent="info" />
        <fl-kpi-card [title]="t('fuel.spent')" [value]="spentText()" icon="dollar" accent="warning" />
        <fl-kpi-card
          [title]="t('metrics.consumption')"
          [value]="consumption()"
          icon="gauge"
          accent="success"
          [hint]="t('fuel.methodShort')"
        />
      </div>

      <section class="surface-card mb-6 rounded-2xl border p-5 shadow-theme-sm md:p-6">
        <h2 class="text-base font-semibold text-heading">{{ t('fuel.byKindTitle') }}</h2>
        <p class="mt-0.5 text-xs text-muted">{{ t('fuel.byKindSubtitle') }}</p>
        <dl class="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          @for (k of byKind(); track k.kind) {
            <div class="min-w-0 rounded-xl border border-themed p-4">
              <dt class="truncate text-xs text-muted">{{ t('kinds.' + k.kind + '.name') }}</dt>
              <dd class="mt-1 text-lg font-bold text-heading">{{ kmL(k.kmL) }}</dd>
            </div>
          }
        </dl>
      </section>

      <app-filter-bar [searchable]="false">
        <app-filter-select
          [value]="vehicleFilter()"
          (valueChange)="vehicleFilter.set($event)"
          [label]="t('fuel.vehicle')"
        >
          <option value="todos">{{ t('common.all') }}</option>
          @for (v of fleet.vehicles(); track v.id) {
            <option [value]="v.id">{{ label(v.id) }}</option>
          }
        </app-filter-select>
        <label class="flex cursor-pointer items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            [ngModel]="onlyFull()"
            (ngModelChange)="onlyFull.set($event)"
            class="h-4 w-4 rounded border-themed accent-brand-500"
          />
          {{ t('fuel.onlyFull') }}
        </label>
      </app-filter-bar>

      <div class="surface-card rounded-2xl border p-5 shadow-theme-sm md:p-6">
        <p class="mb-4 flex items-start gap-2 text-xs text-muted">
          <app-icon name="info" [size]="14" class="mt-0.5 shrink-0" />
          <span class="min-w-0">{{ t('fuel.methodHint') }}</span>
        </p>
        <fl-consumption-table
          [rows]="rows()"
          [showVehicle]="vehicleFilter() === 'todos'"
          [removable]="true"
          (removed)="fleet.removeFuel($event)"
        />
      </div>

      <fl-fuel-dialog [open]="dialog()" (closed)="dialog.set(false)" />
    </ng-container>
  `,
})
export class FuelPageComponent {
  fleet = inject(FleetService);
  private lang = activeLang();

  protected readonly vehicleFilter = signal('todos');
  protected readonly onlyFull = signal(false);
  protected readonly dialog = signal(false);

  constructor() {
    usePageTitle('appNav.fuel');
  }

  // O consumo é sempre calculado por veículo: cada um tem a própria sequência
  // de cheios. Só depois as linhas são reunidas em ordem cronológica.
  protected readonly rows = computed<ConsumptionRow[]>(() => {
    const fuels = this.fleet.fuels();
    const filter = this.vehicleFilter();
    const onlyFull = this.onlyFull();
    const all = this.fleet.vehicles().flatMap((v) => consumptionRows(fuels, v.id));
    return all
      .filter((r) => (filter === 'todos' ? true : String(r.fuel.vehicleId) === filter))
      .filter((r) => (onlyFull ? r.fuel.full : true))
      .sort((a, b) => (a.fuel.at < b.fuel.at ? -1 : 1));
  });

  private readonly running = computed(() => this.fleet.vehicles().filter((v) => v.state !== 'vendido'));

  protected readonly litersText = computed(() =>
    formatLiters(
      this.rows().reduce((sum, r) => sum + r.fuel.liters, 0),
      this.lang()
    )
  );
  protected readonly spentText = computed(() =>
    formatCurrency(
      this.rows().reduce((sum, r) => sum + fuelCost(r.fuel), 0),
      this.lang()
    )
  );
  protected readonly consumption = computed(() => {
    const filter = this.vehicleFilter();
    const vehicles = filter === 'todos' ? this.running() : this.running().filter((v) => String(v.id) === filter);
    return formatKmL(fleetConsumption(this.fleet.fuels(), vehicles), this.lang());
  });
  protected readonly byKind = computed(() => consumptionByKind(this.fleet.fuels(), this.running()));

  protected kmL(value: number | null) {
    return formatKmL(value, this.lang());
  }
  protected label(id: number) {
    const v = this.fleet.vehicles().find((x) => x.id === id);
    return v ? vehicleLabel(v) : '';
  }
}
