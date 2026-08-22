import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { FilterBarComponent } from '@app/components/ui/filter-bar.component';
import { FilterSelectComponent } from '@app/components/ui/filter-select.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { KpiCardComponent } from '@app/components/fl/kpi-card.component';
import { PendingRowComponent } from '@app/components/fl/pending-row.component';
import { OrderStatusPillComponent } from '@app/components/fl/status-pill.component';
import {
  OrderCompleteDialogComponent,
  OrderOpenDialogComponent,
} from '@app/components/fl/order-dialog.component';
import { FleetService } from '@app/core/services/fleet.service';
import { UiService } from '@app/core/services/ui.service';
import { costBreakdown, formatKm, openOrders, pendencies, periodRange, vehicleById } from '@app/core/data/query';
import { formatCurrency, formatDate } from '@app/lib/format';
import type { Maintenance, OrderStatus } from '@app/core/data/types';
import { usePageTitle } from '@app/core/page-title';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';

const STATUSES: OrderStatus[] = ['aberta', 'em-execucao', 'concluida'];

@Component({
  selector: 'app-maintenance-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    FilterBarComponent,
    FilterSelectComponent,
    EmptyStateComponent,
    IconComponent,
    KpiCardComponent,
    PendingRowComponent,
    OrderStatusPillComponent,
    OrderOpenDialogComponent,
    OrderCompleteDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header [title]="t('maintenance.title')" [subtitle]="t('maintenance.subtitle')">
        <button
          type="button"
          (click)="creating.set(true)"
          class="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="plus" [size]="16" />
          {{ t('maintenance.new') }}
        </button>
      </app-page-header>

      <div class="mb-6 grid gap-4 sm:grid-cols-3">
        <fl-kpi-card [title]="t('maintenance.kpi.open')" [value]="open().length" icon="wrench" accent="warning" />
        <fl-kpi-card
          [title]="t('maintenance.kpi.due')"
          [value]="duePlans().length"
          icon="clock"
          accent="error"
          [hint]="t('maintenance.kpi.dueHint', { km: fleet.alerts().km, days: fleet.alerts().days })"
        />
        <fl-kpi-card
          [title]="t('maintenance.kpi.cost')"
          [value]="maintenanceCost()"
          icon="dollar"
          accent="brand"
          [hint]="t('periods.90d')"
        />
      </div>

      <!-- Plano preventivo vencendo -->
      <section class="surface-card mb-6 rounded-2xl border p-5 shadow-theme-sm md:p-6">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="min-w-0">
            <h2 class="text-base font-semibold text-heading">{{ t('maintenance.planTitle') }}</h2>
            <p class="mt-0.5 text-xs text-muted">{{ t('maintenance.planSubtitle') }}</p>
          </div>
          <a routerLink="/app/configuracoes" class="shrink-0 text-xs font-medium text-brand-500">{{
            t('alerts.tune')
          }}</a>
        </div>

        @if (duePlans().length === 0) {
          <app-empty-state
            icon="check-circle"
            [title]="t('maintenance.planEmptyTitle')"
            [description]="t('maintenance.planEmptyDesc')"
          />
        } @else {
          <ul class="mt-4 grid gap-3 lg:grid-cols-2">
            @for (p of duePlans(); track p.id) {
              <li><fl-pending-row [pending]="p" [to]="vehicleLink(p.vehicleId)" /></li>
            }
          </ul>
        }
      </section>

      <app-filter-bar
        [search]="search()"
        (searchChange)="search.set($event)"
        [searchPlaceholder]="t('maintenance.searchPlaceholder')"
      >
        <app-filter-select [value]="status()" (valueChange)="status.set($any($event))" [label]="t('common.status')">
          <option value="todos">{{ t('common.all') }}</option>
          @for (s of statuses; track s) {
            <option [value]="s">{{ t('orderStatuses.' + s) }}</option>
          }
        </app-filter-select>
        <app-filter-select [value]="kind()" (valueChange)="kind.set($any($event))" [label]="t('maintenance.kind')">
          <option value="todos">{{ t('common.all') }}</option>
          <option value="preventiva">{{ t('maintenanceKinds.preventiva') }}</option>
          <option value="corretiva">{{ t('maintenanceKinds.corretiva') }}</option>
        </app-filter-select>
        <span class="text-sm text-muted">{{
          t(pl('maintenance.showing', filtered().length), { count: filtered().length })
        }}</span>
      </app-filter-bar>

      @if (filtered().length === 0) {
        <div class="surface-card rounded-2xl border">
          <app-empty-state
            icon="wrench"
            [title]="t('maintenance.emptyTitle')"
            [description]="t('maintenance.emptyDesc')"
          />
        </div>
      } @else {
        <div class="surface-card overflow-hidden rounded-2xl border">
          <div class="overflow-x-auto">
            <table class="w-full min-w-[980px] text-left text-sm">
              <thead>
                <tr class="border-b border-themed">
                  <th class="px-5 py-3 font-medium text-muted">{{ t('maintenance.item') }}</th>
                  <th class="px-5 py-3 font-medium text-muted">{{ t('maintenance.vehicle') }}</th>
                  <th class="px-5 py-3 font-medium text-muted">{{ t('maintenance.kind') }}</th>
                  <th class="px-5 py-3 font-medium text-muted">{{ t('common.status') }}</th>
                  <th class="px-5 py-3 font-medium text-muted">{{ t('maintenance.workshop') }}</th>
                  <th class="px-5 py-3 font-medium text-muted">{{ t('maintenance.next') }}</th>
                  <th class="px-5 py-3 font-medium text-muted">{{ t('maintenance.cost') }}</th>
                  <th class="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody>
                @for (m of filtered(); track m.id) {
                  <tr class="border-b border-themed last:border-0 hover:bg-gray-50 dark:hover:bg-white/5">
                    <td class="px-5 py-3">
                      <p class="font-medium text-heading">{{ t('maintenanceItems.' + m.item) }}</p>
                      <p class="text-xs text-muted">{{ date(m.doneAt ?? m.openedAt) }}</p>
                    </td>
                    <td class="px-5 py-3">
                      @if (vehicleOf(m.vehicleId); as vehicle) {
                        <a [routerLink]="['/app/veiculos', vehicle.slug]" class="text-brand-500 hover:text-brand-600">{{
                          vehicle.plate
                        }}</a>
                      } @else {
                        —
                      }
                    </td>
                    <td class="px-5 py-3 text-body">{{ t('maintenanceKinds.' + m.kind) }}</td>
                    <td class="px-5 py-3"><fl-order-status-pill [status]="m.status" /></td>
                    <td class="max-w-[180px] truncate px-5 py-3 text-muted">{{ m.workshop }}</td>
                    <td class="px-5 py-3 text-xs whitespace-nowrap text-body">
                      @if (m.nextKm !== null) {
                        <span class="block">{{ km(m.nextKm) }}</span>
                      }
                      @if (m.nextAt !== null) {
                        <span class="block text-muted">{{ date(m.nextAt) }}</span>
                      }
                      @if (m.nextKm === null && m.nextAt === null) {
                        <span class="text-muted">—</span>
                      }
                    </td>
                    <td class="px-5 py-3 whitespace-nowrap text-body">{{ money(m.cost) }}</td>
                    <td class="px-5 py-3 text-right whitespace-nowrap">
                      @if (m.status === 'aberta') {
                        <button
                          type="button"
                          (click)="fleet.setOrderStatus(m.id, 'em-execucao')"
                          class="mr-3 text-xs font-medium text-muted hover:text-heading"
                        >
                          {{ t('maintenance.start') }}
                        </button>
                      }
                      @if (m.status !== 'concluida') {
                        <button
                          type="button"
                          (click)="completing.set(m)"
                          class="text-xs font-medium text-brand-500 hover:text-brand-600"
                        >
                          {{ t('maintenance.complete') }}
                        </button>
                      } @else {
                        <button
                          type="button"
                          (click)="remove(m.id)"
                          class="text-gray-400 transition hover:text-error-500"
                          [attr.aria-label]="t('common.delete')"
                        >
                          <app-icon name="trash" [size]="16" />
                        </button>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <fl-order-open-dialog [open]="creating()" (closed)="creating.set(false)" />
      <fl-order-complete-dialog
        [open]="completing() !== null"
        [order]="completing()"
        (closed)="completing.set(null)"
      />
    </ng-container>
  `,
})
export class MaintenancePageComponent {
  fleet = inject(FleetService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected pl = usePlural();
  protected readonly statuses = STATUSES;

  protected readonly status = signal<'todos' | OrderStatus>('todos');
  protected readonly kind = signal<'todos' | 'preventiva' | 'corretiva'>('todos');
  protected readonly search = signal('');
  protected readonly creating = signal(false);
  protected readonly completing = signal<Maintenance | null>(null);

  constructor() {
    usePageTitle('appNav.maintenance');
  }

  private readonly data = computed(() => this.fleet.dataset());

  // Só as pendências de preventiva — documento tem painel próprio na visão geral.
  protected readonly duePlans = computed(() => {
    const alerts = this.fleet.alerts();
    return pendencies(this.data(), alerts.km, alerts.days).filter((p) => p.kind === 'preventiva');
  });

  protected readonly open = computed(() => openOrders(this.fleet.maintenances()));
  protected readonly maintenanceCost = computed(() =>
    formatCurrency(costBreakdown(this.data(), periodRange('90d')).maintenance, this.lang())
  );

  protected readonly filtered = computed(() => {
    const term = this.search().trim().toLowerCase();
    const status = this.status();
    const kind = this.kind();
    const vehicles = this.fleet.vehicles();
    return this.fleet
      .maintenances()
      .filter((m) => {
        if (status !== 'todos' && m.status !== status) return false;
        if (kind !== 'todos' && m.kind !== kind) return false;
        if (!term) return true;
        const vehicle = vehicleById(vehicles, m.vehicleId);
        return `${m.workshop} ${vehicle?.plate ?? ''}`.toLowerCase().includes(term);
      })
      .sort((a, b) => (a.openedAt < b.openedAt ? 1 : -1));
  });

  protected vehicleOf(id: number) {
    return vehicleById(this.fleet.vehicles(), id);
  }
  protected vehicleLink(vehicleId: number | null) {
    const vehicle = vehicleById(this.fleet.vehicles(), vehicleId);
    return vehicle ? `/app/veiculos/${vehicle.slug}` : undefined;
  }
  protected km(value: number) {
    return formatKm(value, this.lang());
  }
  protected money(value: number) {
    return formatCurrency(value, this.lang());
  }
  protected date(iso: string) {
    return formatDate(iso, this.lang());
  }
  protected remove(id: number) {
    this.fleet.removeOrder(id);
    this.ui.notifySuccess(this.transloco.translate('maintenance.removed'));
  }
}
