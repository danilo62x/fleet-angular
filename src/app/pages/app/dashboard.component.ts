import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { KpiCardComponent } from '@app/components/fl/kpi-card.component';
import { CostChartComponent } from '@app/components/fl/cost-chart.component';
import { PendingRowComponent } from '@app/components/fl/pending-row.component';
import { FineStatusPillComponent } from '@app/components/fl/status-pill.component';
import { FleetService } from '@app/core/services/fleet.service';
import { FiltersService } from '@app/core/services/filters.service';
import {
  PERIOD_KEYS,
  consumptionByKind,
  costBreakdown,
  costSeries,
  countByState,
  driverById,
  fleetConsumption,
  formatKm,
  formatKmL,
  formatPerKm,
  openFines,
  pendencies,
  periodRange,
  vehicleById,
  type PeriodKey,
} from '@app/core/data/query';
import { formatCurrency, formatDate } from '@app/lib/format';
import { usePageTitle } from '@app/core/page-title';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    IconComponent,
    EmptyStateComponent,
    KpiCardComponent,
    CostChartComponent,
    PendingRowComponent,
    FineStatusPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header [title]="t('dashboard.title')" [subtitle]="t('dashboard.subtitle')">
        <div class="flex flex-wrap items-center gap-1 rounded-lg border border-themed p-1">
          @for (key of periods; track key) {
            <button
              type="button"
              (click)="filters.setPeriod(key)"
              [class]="
                'rounded-md px-3 py-1.5 text-xs font-medium transition ' +
                (key === filters.period() ? 'bg-brand-500 text-white' : 'text-muted hover:text-heading')
              "
            >
              {{ t('periods.' + key) }}
            </button>
          }
        </div>
      </app-page-header>

      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <fl-kpi-card
          [title]="t('dashboard.kpi.active')"
          [value]="active()"
          icon="truck"
          accent="success"
          [hint]="t(pl('dashboard.kpi.activeHint', total()), { count: total() })"
        />
        <fl-kpi-card
          [title]="t('dashboard.kpi.inShop')"
          [value]="inShop()"
          icon="wrench"
          accent="warning"
          [hint]="t('dashboard.kpi.inShopHint')"
        />
        <fl-kpi-card
          [title]="t('metrics.costPerKm')"
          [value]="perKm()"
          icon="bar-chart"
          accent="brand"
          [hint]="t('dashboard.kpi.costHint', { km: km(cost().km) })"
        />
        <fl-kpi-card
          [title]="t('metrics.consumption')"
          [value]="consumption()"
          icon="fuel"
          accent="info"
          [hint]="t('dashboard.kpi.consumptionHint')"
        />
      </div>

      <div class="mt-6 grid gap-6 xl:grid-cols-3">
        <div class="surface-card rounded-2xl border border-themed p-5 shadow-theme-sm md:p-6 xl:col-span-2">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="min-w-0">
              <h2 class="text-base font-semibold text-heading">{{ t('dashboard.chart.title') }}</h2>
              <p class="mt-0.5 text-xs text-muted">{{ t('dashboard.chart.subtitle') }}</p>
            </div>
            <span class="text-xs text-muted">{{
              t(pl('dashboard.chart.lastMonths', 6), { count: 6 })
            }}</span>
          </div>
          <div class="mt-4">
            <fl-cost-chart [points]="series()" />
          </div>
        </div>

        <div class="surface-card rounded-2xl border border-themed p-5 shadow-theme-sm md:p-6">
          <h2 class="text-base font-semibold text-heading">{{ t('dashboard.breakdown.title') }}</h2>
          <p class="mt-0.5 text-xs text-muted">{{ t('periods.' + filters.period()) }}</p>

          <ul class="mt-4 space-y-3">
            @for (c of categories(); track c.key) {
              <li>
                <div class="flex items-center justify-between gap-2 text-sm">
                  <span class="flex min-w-0 items-center gap-2 text-body">
                    <app-icon [name]="c.icon" [size]="15" [class]="c.color" />
                    <span class="min-w-0 truncate">{{ t('metrics.' + c.key) }}</span>
                  </span>
                  <span class="shrink-0 font-medium text-heading">{{ c.amount }}</span>
                </div>
                <div class="mt-1.5 h-1.5 w-full rounded-full bg-gray-100 dark:bg-gray-800">
                  <div class="h-1.5 rounded-full bg-brand-500" [style.width.%]="c.share"></div>
                </div>
              </li>
            }
          </ul>

          <dl class="mt-5 space-y-2 border-t border-themed pt-4 text-sm">
            <div class="flex items-center justify-between gap-2">
              <dt class="text-muted">{{ t('metrics.total') }}</dt>
              <dd class="font-semibold text-heading">{{ money(cost().total) }}</dd>
            </div>
            <div class="flex items-center justify-between gap-2">
              <dt class="text-muted">{{ t('metrics.km') }}</dt>
              <dd class="font-medium text-heading">{{ km(cost().km) }}</dd>
            </div>
            <div class="flex items-center justify-between gap-2">
              <dt class="text-muted">{{ t('metrics.costPerKm') }}</dt>
              <dd class="font-semibold text-brand-500">{{ perKm() }}</dd>
            </div>
          </dl>

          <div class="mt-5 border-t border-themed pt-4">
            <h3 class="text-sm font-semibold text-heading">{{ t('dashboard.byKind') }}</h3>
            <ul class="mt-2 space-y-1.5 text-sm">
              @for (k of byKind(); track k.kind) {
                <li class="flex items-center justify-between gap-2">
                  <span class="min-w-0 truncate text-muted">{{ t('kinds.' + k.kind + '.name') }}</span>
                  <span class="shrink-0 font-medium text-heading">{{ kmL(k.kmL) }}</span>
                </li>
              }
            </ul>
          </div>
        </div>
      </div>

      <div class="mt-6 grid gap-6 xl:grid-cols-3">
        <!-- Pendências -->
        <div class="surface-card rounded-2xl border border-themed p-5 shadow-theme-sm md:p-6 xl:col-span-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="min-w-0">
              <h2 class="text-base font-semibold text-heading">{{ t('alerts.title') }}</h2>
              <p class="mt-0.5 text-xs text-muted">
                {{ t('alerts.subtitle', { km: fleet.alerts().km, days: fleet.alerts().days }) }}
              </p>
            </div>
            <a routerLink="/app/configuracoes" class="shrink-0 text-xs font-medium text-brand-500">{{
              t('alerts.tune')
            }}</a>
          </div>

          @if (pending().length === 0) {
            <app-empty-state
              icon="check-circle"
              [title]="t('alerts.emptyTitle')"
              [description]="t('alerts.emptyDesc')"
            />
          } @else {
            <ul class="mt-4 space-y-3">
              @for (p of topPending(); track p.id) {
                <li><fl-pending-row [pending]="p" [to]="pendingLink(p.kind, p.vehicleId)" /></li>
              }
            </ul>
          }
        </div>

        <!-- Multas em aberto -->
        <div class="surface-card rounded-2xl border border-themed p-5 shadow-theme-sm md:p-6">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-base font-semibold text-heading">{{ t('dashboard.fines.title') }}</h2>
            <span class="shrink-0 text-xs text-muted">{{
              t(pl('dashboard.fines.count', unpaid().length), { count: unpaid().length })
            }}</span>
          </div>

          @if (unpaid().length === 0) {
            <p class="mt-6 text-sm text-muted">{{ t('dashboard.fines.empty') }}</p>
          } @else {
            <ul class="mt-4 space-y-3">
              @for (f of topFines(); track f.id) {
                <li class="rounded-xl border border-themed p-3">
                  <div class="flex items-start justify-between gap-2">
                    <p class="min-w-0 flex-1 truncate text-sm font-medium text-heading">
                      {{ t('fineTypes.' + f.description) }}
                    </p>
                    <fl-fine-status-pill [status]="f.status" />
                  </div>
                  <p class="mt-1 truncate text-xs text-muted">
                    {{ plate(f.vehicleId) }} · {{ driverName(f.driverId) }}
                  </p>
                  <div class="mt-1.5 flex items-center justify-between gap-2 text-xs">
                    <span class="text-muted">{{ date(f.at) }}</span>
                    <span class="font-medium text-heading">{{ money(f.amount) }}</span>
                  </div>
                </li>
              }
            </ul>
          }
        </div>
      </div>
    </ng-container>
  `,
})
export class DashboardPageComponent {
  fleet = inject(FleetService);
  filters = inject(FiltersService);
  private lang = activeLang();

  protected pl = usePlural();
  protected readonly periods = PERIOD_KEYS;

  constructor() {
    usePageTitle('appNav.dashboard');
  }

  private readonly data = computed(() => this.fleet.dataset());
  private readonly range = computed(() => periodRange(this.filters.period()));

  protected readonly cost = computed(() => costBreakdown(this.data(), this.range()));
  protected readonly series = computed(() => costSeries(this.data(), 6, this.lang()));
  protected readonly pending = computed(() => {
    const alerts = this.fleet.alerts();
    return pendencies(this.data(), alerts.km, alerts.days);
  });
  protected readonly topPending = computed(() => this.pending().slice(0, 8));
  private readonly running = computed(() => this.fleet.vehicles().filter((v) => v.state !== 'vendido'));
  protected readonly byKind = computed(() => consumptionByKind(this.fleet.fuels(), this.running()));
  protected readonly unpaid = computed(() => openFines(this.fleet.fines()));
  protected readonly topFines = computed(() => this.unpaid().slice(0, 6));

  protected readonly total = computed(() => this.fleet.vehicles().length);
  protected readonly active = computed(() => countByState(this.fleet.vehicles(), 'ativo'));
  protected readonly inShop = computed(() => countByState(this.fleet.vehicles(), 'manutencao'));

  protected readonly perKm = computed(() => formatPerKm(this.cost().perKm, this.lang()));
  protected readonly consumption = computed(() =>
    formatKmL(fleetConsumption(this.fleet.fuels(), this.running()), this.lang())
  );

  protected readonly categories = computed(() => {
    const cost = this.cost();
    const lang = this.lang();
    const rows = [
      { key: 'maintenance', value: cost.maintenance, icon: 'wrench', color: 'text-brand-500' },
      { key: 'fuel', value: cost.fuel, icon: 'fuel', color: 'text-success-600' },
      { key: 'fines', value: cost.fines, icon: 'ticket', color: 'text-error-500' },
    ];
    return rows.map((c) => ({
      ...c,
      amount: formatCurrency(c.value, lang),
      share: cost.total > 0 ? Math.min((c.value / cost.total) * 100, 100) : 0,
    }));
  });

  protected km(value: number) {
    return formatKm(value, this.lang());
  }
  protected kmL(value: number | null) {
    return formatKmL(value, this.lang());
  }
  protected money(value: number) {
    return formatCurrency(value, this.lang());
  }
  protected date(iso: string) {
    return formatDate(iso, this.lang());
  }
  protected plate(id: number) {
    return vehicleById(this.fleet.vehicles(), id)?.plate ?? '—';
  }
  protected driverName(id: number) {
    return driverById(this.fleet.drivers(), id)?.name ?? '—';
  }
  protected pendingLink(kind: string, vehicleId: number | null) {
    if (kind === 'cnh') return '/app/motoristas';
    const vehicle = vehicleById(this.fleet.vehicles(), vehicleId);
    return vehicle ? `/app/veiculos/${vehicle.slug}` : '/app/veiculos';
  }

  protected setPeriod(key: PeriodKey) {
    this.filters.setPeriod(key);
  }
}
