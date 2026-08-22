import { ChangeDetectionStrategy, Component, Input, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { TabsComponent, type TabItem } from '@app/components/ui/tabs.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { AvatarComponent } from '@app/components/ui/avatar.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import type { Crumb } from '@app/components/ui/breadcrumb.component';
import { ConsumptionTableComponent } from '@app/components/fl/consumption-table.component';
import { ServiceAlertComponent } from '@app/components/fl/service-alert.component';
import { DriverAssignComponent } from '@app/components/fl/driver-assign.component';
import { FuelDialogComponent } from '@app/components/fl/fuel-dialog.component';
import { ChecklistBoxComponent } from '@app/components/fl/checklist-box.component';
import {
  OrderCompleteDialogComponent,
  OrderOpenDialogComponent,
} from '@app/components/fl/order-dialog.component';
import { TripCloseDialogComponent, TripStartDialogComponent } from '@app/components/fl/trip-dialog.component';
import {
  FineStatusPillComponent,
  KindBadgeComponent,
  OrderStatusPillComponent,
  PointsBadgeComponent,
  TripStatusPillComponent,
  VehicleStatePillComponent,
} from '@app/components/fl/status-pill.component';
import { FleetService } from '@app/core/services/fleet.service';
import { CHECKLIST_IN, CHECKLIST_OUT, flImage } from '@app/core/data/mock';
import {
  averageConsumption,
  consumptionRows,
  costBreakdown,
  daysUntil,
  driverById,
  driverPoints,
  formatKm,
  formatKmL,
  formatLiters,
  formatPerKm,
  nextService,
  periodRange,
  serviceDue,
  tripKm,
  tripStatus,
  vehicleBySlug,
  vehicleFines,
  vehicleMaintenances,
  vehicleTrips,
  type DueInfo,
} from '@app/core/data/query';
import { formatCurrency, formatDate } from '@app/lib/format';
import type { Maintenance, Trip } from '@app/core/data/types';
import { setLiteralTitle } from '@app/core/page-title';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';

const EMPTY_DUE: DueInfo = { reasons: [], kmLeft: null, daysLeft: null, due: false, overdue: false };

@Component({
  selector: 'app-vehicle-detail-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    TabsComponent,
    IconComponent,
    AvatarComponent,
    EmptyStateComponent,
    ConsumptionTableComponent,
    ServiceAlertComponent,
    DriverAssignComponent,
    FuelDialogComponent,
    ChecklistBoxComponent,
    OrderOpenDialogComponent,
    OrderCompleteDialogComponent,
    TripStartDialogComponent,
    TripCloseDialogComponent,
    FineStatusPillComponent,
    KindBadgeComponent,
    OrderStatusPillComponent,
    PointsBadgeComponent,
    TripStatusPillComponent,
    VehicleStatePillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (vehicle(); as vehicle) {
        <app-page-header
          [title]="vehicle.plate"
          [subtitle]="vehicle.brand + ' ' + vehicle.model + ' · ' + vehicle.year"
          [crumbs]="crumbs(t, vehicle.plate)"
        >
          <div class="flex flex-wrap items-center gap-2">
            <fl-kind-badge [kind]="vehicle.kind" />
            <fl-vehicle-state-pill [state]="vehicle.state" />
            <button
              type="button"
              (click)="fuelOpen.set(true)"
              class="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              <app-icon name="fuel" [size]="16" />
              {{ t('fuel.new') }}
            </button>
          </div>
        </app-page-header>

        <div class="surface-card rounded-2xl border p-5 shadow-theme-sm md:p-6">
          <app-tabs [tabs]="tabs(t)" [value]="tab()" (onChange)="tab.set($event)">
            @switch (tab()) {
              <!-- Ficha -->
              @case (0) {
                <div class="grid gap-6 lg:grid-cols-3">
                  <div class="min-w-0 lg:col-span-2">
                    <div class="grid gap-3 sm:grid-cols-3">
                      @for (seed of vehicle.seeds; track seed; let i = $index) {
                        <img
                          [src]="image(seed)"
                          alt=""
                          loading="lazy"
                          [class]="'h-32 w-full rounded-xl object-cover ' + (i === 0 ? 'sm:col-span-3 sm:h-56' : '')"
                        />
                      }
                    </div>

                    <dl class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      @for (f of sheetFields(t); track f.label) {
                        <div class="min-w-0 rounded-xl border border-themed p-4">
                          <dt class="text-xs text-muted">{{ f.label }}</dt>
                          <dd class="mt-1 truncate text-sm font-medium text-heading">{{ f.value }}</dd>
                        </div>
                      }
                    </dl>

                    <div class="mt-6 rounded-xl border border-themed p-4">
                      <h3 class="text-sm font-semibold text-heading">{{ t('vehicle.cost90') }}</h3>
                      <dl class="mt-3 grid gap-3 sm:grid-cols-4">
                        @for (c of costFields(t); track c.label) {
                          <div class="min-w-0">
                            <dt class="text-xs text-muted">{{ c.label }}</dt>
                            <dd class="mt-0.5 truncate text-sm font-semibold text-heading">{{ c.value }}</dd>
                          </div>
                        }
                      </dl>
                      <p class="mt-3 text-xs text-muted">
                        {{ t('vehicle.costHint', { km: km(cost().km) }) }}
                      </p>
                    </div>
                  </div>

                  <div class="min-w-0 space-y-4">
                    <div class="rounded-xl border border-themed p-4">
                      <h3 class="text-sm font-semibold text-heading">{{ t('vehicle.documents') }}</h3>
                      <ul class="mt-3 space-y-3">
                        <li class="flex items-start justify-between gap-3">
                          <span class="flex min-w-0 items-center gap-2 text-sm text-body">
                            <app-icon name="shield" [size]="15" class="shrink-0 text-gray-400" />
                            <span class="min-w-0 truncate">{{ t('vehicle.insurance') }}</span>
                          </span>
                          <span class="shrink-0 text-right">
                            <span class="block text-sm text-heading">{{ date(vehicle.insuranceUntil) }}</span>
                            <span [class]="'block text-xs ' + docTone(insuranceLeft())">{{
                              docLabel(t, insuranceLeft())
                            }}</span>
                          </span>
                        </li>
                        <li class="flex items-start justify-between gap-3">
                          <span class="flex min-w-0 items-center gap-2 text-sm text-body">
                            <app-icon name="file-text" [size]="15" class="shrink-0 text-gray-400" />
                            <span class="min-w-0 truncate">{{ t('vehicle.license') }}</span>
                          </span>
                          <span class="shrink-0 text-right">
                            <span class="block text-sm text-heading">{{ date(vehicle.licenseUntil) }}</span>
                            <span [class]="'block text-xs ' + docTone(licenseLeft())">{{
                              docLabel(t, licenseLeft())
                            }}</span>
                          </span>
                        </li>
                      </ul>
                    </div>

                    <div class="rounded-xl border border-themed p-4">
                      <div class="flex items-center justify-between gap-2">
                        <h3 class="text-sm font-semibold text-heading">{{ t('vehicles.driver') }}</h3>
                        <button type="button" (click)="assignOpen.set(true)" class="text-xs font-medium text-brand-500">
                          {{ driver() ? t('vehicles.change') : t('vehicles.assign') }}
                        </button>
                      </div>
                      @if (driver(); as driver) {
                        <div class="mt-3">
                          <div class="flex items-center gap-3">
                            <app-avatar [src]="driver.avatar" [name]="driver.name" size="md" />
                            <div class="min-w-0">
                              <p class="truncate text-sm font-medium text-heading">{{ driver.name }}</p>
                              <p class="truncate text-xs text-muted">
                                {{ t('drivers.license') }} {{ driver.license }} ·
                                {{ t('licenseKinds.' + driver.licenseKind) }}
                              </p>
                            </div>
                          </div>
                          <div class="mt-3 flex flex-wrap items-center gap-2">
                            <fl-points-badge [points]="points(driver.id)" />
                            <span class="text-xs text-muted">
                              {{ t('drivers.licenseUntil') }}: {{ date(driver.licenseUntil) }}
                            </span>
                          </div>
                        </div>
                      } @else {
                        <p class="mt-3 text-sm text-muted">{{ t('vehicles.noDriver') }}</p>
                      }
                    </div>

                    <div class="rounded-xl border border-themed p-4">
                      <h3 class="text-sm font-semibold text-heading">{{ t('metrics.consumption') }}</h3>
                      <p class="mt-2 text-title-sm font-bold text-heading">{{ consumption() }}</p>
                      <p class="mt-1 text-xs text-muted">{{ t('vehicle.consumptionHint') }}</p>
                    </div>
                  </div>
                </div>
              }

              <!-- Manutenção -->
              @case (1) {
                <div class="space-y-5">
                  <fl-service-alert [service]="service()" [due]="due()" />

                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <h3 class="text-sm font-semibold text-heading">{{ t('maintenance.history') }}</h3>
                    <button
                      type="button"
                      (click)="orderOpen.set(true)"
                      class="inline-flex h-9 items-center gap-2 rounded-lg border border-themed px-3 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
                    >
                      <app-icon name="plus" [size]="15" />
                      {{ t('maintenance.new') }}
                    </button>
                  </div>

                  @if (orders().length === 0) {
                    <app-empty-state
                      icon="wrench"
                      [title]="t('maintenance.emptyTitle')"
                      [description]="t('maintenance.emptyDesc')"
                    />
                  } @else {
                    <div class="overflow-x-auto">
                      <table class="w-full min-w-[720px] text-left text-sm">
                        <thead>
                          <tr class="border-b border-themed">
                            <th class="py-2.5 pr-4 font-medium text-muted">{{ t('maintenance.item') }}</th>
                            <th class="px-4 py-2.5 font-medium text-muted">{{ t('maintenance.kind') }}</th>
                            <th class="px-4 py-2.5 font-medium text-muted">{{ t('common.status') }}</th>
                            <th class="px-4 py-2.5 font-medium text-muted">{{ t('vehicles.odometer') }}</th>
                            <th class="px-4 py-2.5 font-medium text-muted">{{ t('maintenance.workshop') }}</th>
                            <th class="px-4 py-2.5 font-medium text-muted">{{ t('maintenance.cost') }}</th>
                            <th class="py-2.5 pl-4"></th>
                          </tr>
                        </thead>
                        <tbody>
                          @for (m of orders(); track m.id) {
                            <tr class="border-b border-themed last:border-0">
                              <td class="py-3 pr-4">
                                <p class="font-medium text-heading">{{ t('maintenanceItems.' + m.item) }}</p>
                                <p class="text-xs text-muted">{{ date(m.doneAt ?? m.openedAt) }}</p>
                              </td>
                              <td class="px-4 py-3 text-body">{{ t('maintenanceKinds.' + m.kind) }}</td>
                              <td class="px-4 py-3"><fl-order-status-pill [status]="m.status" /></td>
                              <td class="px-4 py-3 whitespace-nowrap text-body">{{ km(m.odometer) }}</td>
                              <td class="max-w-[180px] truncate px-4 py-3 text-muted">{{ m.workshop }}</td>
                              <td class="px-4 py-3 whitespace-nowrap text-body">{{ money(m.cost) }}</td>
                              <td class="py-3 pl-4 text-right whitespace-nowrap">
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
                                }
                              </td>
                            </tr>
                          }
                        </tbody>
                      </table>
                    </div>
                  }
                </div>
              }

              <!-- Abastecimento -->
              @case (2) {
                <div class="space-y-5">
                  <div class="grid gap-4 sm:grid-cols-3">
                    <div class="rounded-xl border border-themed p-4">
                      <p class="text-xs text-muted">{{ t('metrics.consumption') }}</p>
                      <p class="mt-1 text-lg font-bold text-heading">{{ consumption() }}</p>
                    </div>
                    <div class="rounded-xl border border-themed p-4">
                      <p class="text-xs text-muted">{{ t('fuel.entries') }}</p>
                      <p class="mt-1 text-lg font-bold text-heading">{{ rows().length }}</p>
                    </div>
                    <div class="rounded-xl border border-themed p-4">
                      <p class="text-xs text-muted">{{ t('vehicles.odometer') }}</p>
                      <p class="mt-1 text-lg font-bold text-heading">{{ km(vehicle.odometer) }}</p>
                    </div>
                  </div>

                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <p class="min-w-0 text-xs text-muted">{{ t('fuel.methodHint') }}</p>
                    <button
                      type="button"
                      (click)="fuelOpen.set(true)"
                      class="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-themed px-3 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
                    >
                      <app-icon name="plus" [size]="15" />
                      {{ t('fuel.new') }}
                    </button>
                  </div>

                  <fl-consumption-table [rows]="rows()" [removable]="true" (removed)="fleet.removeFuel($event)" />
                </div>
              }

              <!-- Viagens -->
              @case (3) {
                <div class="space-y-5">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <h3 class="text-sm font-semibold text-heading">{{ t('trips.title') }}</h3>
                    <button
                      type="button"
                      (click)="tripOpen.set(true)"
                      class="inline-flex h-9 items-center gap-2 rounded-lg border border-themed px-3 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
                    >
                      <app-icon name="plus" [size]="15" />
                      {{ t('trips.new') }}
                    </button>
                  </div>

                  @if (trips().length === 0) {
                    <app-empty-state icon="route" [title]="t('trips.emptyTitle')" [description]="t('trips.emptyDesc')" />
                  } @else {
                    <ul class="space-y-3">
                      @for (trip of trips(); track trip.id) {
                        <li class="rounded-xl border border-themed p-4">
                          <div class="flex flex-wrap items-start justify-between gap-3">
                            <div class="min-w-0">
                              <p class="truncate text-sm font-medium text-heading">
                                {{ trip.origin }} → {{ trip.destination }}
                              </p>
                              <p class="mt-0.5 text-xs text-muted">
                                {{ date(trip.startAt) }} · {{ t('cargo.' + trip.cargo) }}
                              </p>
                            </div>
                            <div class="flex shrink-0 items-center gap-2">
                              <fl-trip-status-pill [status]="statusOf(trip)" />
                              @if (statusOf(trip) === 'em-curso') {
                                <button
                                  type="button"
                                  (click)="closing.set(trip.id)"
                                  class="rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-brand-600"
                                >
                                  {{ t('trips.close') }}
                                </button>
                              }
                            </div>
                          </div>

                          <div class="mt-3 grid gap-3 sm:grid-cols-2">
                            <fl-checklist-box
                              [title]="t('trips.checklistOut')"
                              [items]="checklistOut"
                              [marked]="trip.checklistOut"
                              [readOnly]="true"
                            />
                            <fl-checklist-box
                              [title]="t('trips.checklistIn')"
                              [items]="checklistIn"
                              [marked]="trip.checklistIn"
                              [readOnly]="true"
                            />
                          </div>

                          <p class="mt-3 text-xs text-muted">
                            {{
                              kmOf(trip) !== null
                                ? t('trips.kmDone', { km: km(kmOf(trip)!) })
                                : t('trips.kmStartOnly', { km: km(trip.kmStart) })
                            }}
                          </p>
                        </li>
                      }
                    </ul>
                  }
                </div>
              }

              <!-- Multas -->
              @case (4) {
                @if (fines().length === 0) {
                  <app-empty-state icon="ticket" [title]="t('fines.emptyTitle')" [description]="t('fines.emptyDesc')" />
                } @else {
                  <div class="overflow-x-auto">
                    <table class="w-full min-w-[680px] text-left text-sm">
                      <thead>
                        <tr class="border-b border-themed">
                          <th class="py-2.5 pr-4 font-medium text-muted">{{ t('fines.infraction') }}</th>
                          <th class="px-4 py-2.5 font-medium text-muted">{{ t('fines.code') }}</th>
                          <th class="px-4 py-2.5 font-medium text-muted">{{ t('fines.driver') }}</th>
                          <th class="px-4 py-2.5 font-medium text-muted">{{ t('fines.points') }}</th>
                          <th class="px-4 py-2.5 font-medium text-muted">{{ t('fines.amount') }}</th>
                          <th class="px-4 py-2.5 font-medium text-muted">{{ t('common.status') }}</th>
                        </tr>
                      </thead>
                      <tbody>
                        @for (f of fines(); track f.id) {
                          <tr class="border-b border-themed last:border-0">
                            <td class="py-3 pr-4">
                              <p class="font-medium text-heading">{{ t('fineTypes.' + f.description) }}</p>
                              <p class="text-xs text-muted">{{ date(f.at) }}</p>
                            </td>
                            <td class="px-4 py-3 text-body">{{ f.code }}</td>
                            <td class="max-w-[160px] truncate px-4 py-3 text-body">{{ driverName(f.driverId) }}</td>
                            <td class="px-4 py-3 text-body">{{ f.points }}</td>
                            <td class="px-4 py-3 whitespace-nowrap text-body">{{ money(f.amount) }}</td>
                            <td class="px-4 py-3"><fl-fine-status-pill [status]="f.status" /></td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                }
              }
            }
          </app-tabs>
        </div>

        <fl-driver-assign [open]="assignOpen()" [vehicle]="vehicle" (closed)="assignOpen.set(false)" />
        <fl-fuel-dialog [open]="fuelOpen()" [vehicleId]="vehicle.id" (closed)="fuelOpen.set(false)" />
        <fl-order-open-dialog [open]="orderOpen()" [vehicleId]="vehicle.id" (closed)="orderOpen.set(false)" />
        <fl-order-complete-dialog
          [open]="completing() !== null"
          [order]="completing()"
          (closed)="completing.set(null)"
        />
        <fl-trip-start-dialog [open]="tripOpen()" [vehicleId]="vehicle.id" (closed)="tripOpen.set(false)" />
        <fl-trip-close-dialog [open]="closing() !== null" [tripId]="closing()" (closed)="closing.set(null)" />
      } @else {
        <div class="surface-card rounded-2xl border">
          <app-empty-state
            icon="truck"
            [title]="t('vehicles.notFound')"
            [description]="t('vehicles.notFoundDesc')"
            [hasAction]="true"
          >
            <a
              routerLink="/app/veiculos"
              class="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white"
            >
              <app-icon name="arrow-left" [size]="16" />
              {{ t('appNav.vehicles') }}
            </a>
          </app-empty-state>
        </div>
      }
    </ng-container>
  `,
})
export class VehicleDetailPageComponent {
  fleet = inject(FleetService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected pl = usePlural();
  protected readonly checklistOut = CHECKLIST_OUT;
  protected readonly checklistIn = CHECKLIST_IN;

  /** Vem do `withComponentInputBinding()` do router. */
  @Input() set slug(v: string) {
    this._slug.set(v ?? '');
  }
  private _slug = signal('');

  protected readonly tab = signal(0);
  protected readonly assignOpen = signal(false);
  protected readonly fuelOpen = signal(false);
  protected readonly orderOpen = signal(false);
  protected readonly tripOpen = signal(false);
  protected readonly completing = signal<Maintenance | null>(null);
  protected readonly closing = signal<number | null>(null);

  protected readonly vehicle = computed(() => vehicleBySlug(this.fleet.vehicles(), this._slug()));

  constructor() {
    // O título é a placa (ou o aviso de não encontrado) e acompanha tanto a
    // troca de veículo quanto a de idioma.
    effect(() => {
      const vehicle = this.vehicle();
      this.lang();
      setLiteralTitle(vehicle ? vehicle.plate : this.transloco.translate('vehicles.notFound'));
    });
  }

  protected readonly rows = computed(() => {
    const vehicle = this.vehicle();
    return vehicle ? consumptionRows(this.fleet.fuels(), vehicle.id) : [];
  });

  protected readonly service = computed(() => {
    const vehicle = this.vehicle();
    return vehicle ? nextService(this.fleet.maintenances(), vehicle.id) : undefined;
  });

  protected readonly due = computed<DueInfo>(() => {
    const vehicle = this.vehicle();
    if (!vehicle) return EMPTY_DUE;
    const alerts = this.fleet.alerts();
    return serviceDue(vehicle, this.service(), alerts.km, alerts.days);
  });

  protected readonly cost = computed(() => {
    const vehicle = this.vehicle();
    if (!vehicle) return { maintenance: 0, fuel: 0, fines: 0, total: 0, km: 0, perKm: null };
    return costBreakdown(this.fleet.dataset(), periodRange('90d'), vehicle.id);
  });

  protected readonly driver = computed(() => {
    const vehicle = this.vehicle();
    return vehicle ? driverById(this.fleet.drivers(), vehicle.driverId) : undefined;
  });

  protected readonly trips = computed(() => {
    const vehicle = this.vehicle();
    return vehicle ? vehicleTrips(this.fleet.trips(), vehicle.id) : [];
  });

  protected readonly orders = computed(() => {
    const vehicle = this.vehicle();
    return vehicle ? vehicleMaintenances(this.fleet.maintenances(), vehicle.id) : [];
  });

  protected readonly fines = computed(() => {
    const vehicle = this.vehicle();
    return vehicle ? vehicleFines(this.fleet.fines(), vehicle.id) : [];
  });

  protected readonly consumption = computed(() => {
    const vehicle = this.vehicle();
    return formatKmL(vehicle ? averageConsumption(this.fleet.fuels(), vehicle.id) : null, this.lang());
  });

  protected readonly insuranceLeft = computed(() => {
    const vehicle = this.vehicle();
    return vehicle ? daysUntil(vehicle.insuranceUntil) : 0;
  });
  protected readonly licenseLeft = computed(() => {
    const vehicle = this.vehicle();
    return vehicle ? daysUntil(vehicle.licenseUntil) : 0;
  });

  protected tabs(t: (key: string) => string): TabItem[] {
    return [
      { label: t('vehicle.tabs.sheet'), icon: 'file-text' },
      { label: t('vehicle.tabs.maintenance'), icon: 'wrench' },
      { label: t('vehicle.tabs.fuel'), icon: 'fuel' },
      { label: t('vehicle.tabs.trips'), icon: 'route' },
      { label: t('vehicle.tabs.fines'), icon: 'ticket' },
    ];
  }

  protected crumbs(t: (key: string) => string, plate: string): Crumb[] {
    return [
      { label: t('appNav.dashboard'), href: '/app', icon: 'dashboard' },
      { label: t('appNav.vehicles'), href: '/app/veiculos' },
      { label: plate },
    ];
  }

  protected sheetFields(t: (key: string) => string) {
    const vehicle = this.vehicle();
    if (!vehicle) return [];
    return [
      { label: t('vehicles.brand'), value: vehicle.brand },
      { label: t('vehicles.model'), value: vehicle.model },
      { label: t('vehicles.year'), value: String(vehicle.year) },
      { label: t('vehicles.odometer'), value: this.km(vehicle.odometer) },
      { label: t('vehicles.tank'), value: formatLiters(vehicle.tankLiters, this.lang()) },
      { label: t('vehicles.acquiredAt'), value: this.date(vehicle.acquiredAt) },
    ];
  }

  protected costFields(t: (key: string) => string) {
    const cost = this.cost();
    return [
      { label: t('metrics.maintenance'), value: this.money(cost.maintenance) },
      { label: t('metrics.fuel'), value: this.money(cost.fuel) },
      { label: t('metrics.fines'), value: this.money(cost.fines) },
      { label: t('metrics.costPerKm'), value: formatPerKm(cost.perKm, this.lang()) },
    ];
  }

  protected docTone(left: number) {
    if (left < 0) return 'text-error-500';
    return left <= this.fleet.alerts().days ? 'text-warning-600' : 'text-muted';
  }

  protected docLabel(t: (key: string, params?: Record<string, unknown>) => string, left: number) {
    if (left < 0) return t(this.pl('alerts.daysOverdue', -left), { count: -left });
    if (left === 0) return t('alerts.today');
    return t(this.pl('alerts.daysLeft', left), { count: left });
  }

  protected image(seed: string) {
    return flImage(seed, 480, 320);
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
  protected points(driverId: number) {
    return driverPoints(this.fleet.fines(), driverId);
  }
  protected driverName(id: number) {
    return driverById(this.fleet.drivers(), id)?.name ?? '—';
  }
  protected statusOf(trip: Trip) {
    return tripStatus(trip);
  }
  protected kmOf(trip: Trip) {
    return tripKm(trip);
  }
}
