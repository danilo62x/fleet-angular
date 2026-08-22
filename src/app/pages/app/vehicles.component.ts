import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { FilterBarComponent } from '@app/components/ui/filter-bar.component';
import { FilterSelectComponent } from '@app/components/ui/filter-select.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { ModalComponent } from '@app/components/ui/modal.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { VehicleCardComponent } from '@app/components/fl/vehicle-card.component';
import { KIND_ICON, KindBadgeComponent, VehicleStatePillComponent } from '@app/components/fl/status-pill.component';
import { FleetService, type NewVehicleInput } from '@app/core/services/fleet.service';
import { FiltersService, type KindFilter, type StateFilter } from '@app/core/services/filters.service';
import { UiService } from '@app/core/services/ui.service';
import { averageConsumption, driverById, formatKm, formatKmL } from '@app/core/data/query';
import type { VehicleKind, VehicleState } from '@app/core/data/types';
import { usePageTitle } from '@app/core/page-title';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';

const KINDS: VehicleKind[] = ['leve', 'utilitario', 'caminhao', 'onibus'];
const STATES: VehicleState[] = ['ativo', 'manutencao', 'parado', 'vendido'];

const CONTROL =
  'focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body placeholder:text-muted';

@Component({
  selector: 'app-new-vehicle-dialog',
  standalone: true,
  imports: [FormsModule, TranslocoModule, ModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-modal
        [open]="open"
        [title]="t('vehicles.new')"
        [subtitle]="t('vehicles.newHint')"
        size="lg"
        [hasFooter]="true"
        (closed)="closed.emit()"
      >
        <form id="vehicle-form" (ngSubmit)="submit()" class="grid gap-4 sm:grid-cols-2">
          <div class="min-w-0">
            <label class="mb-1.5 block text-sm font-medium text-heading" for="v-plate">{{ t('vehicles.plate') }}</label>
            <input id="v-plate" name="plate" [ngModel]="plate()" (ngModelChange)="plate.set($event)" [class]="control" />
          </div>
          <div class="min-w-0">
            <label class="mb-1.5 block text-sm font-medium text-heading" for="v-kind">{{ t('vehicles.kind') }}</label>
            <select id="v-kind" name="kind" [ngModel]="kind()" (ngModelChange)="kind.set($event)" [class]="control">
              @for (k of kinds; track k) {
                <option [value]="k">{{ t('kinds.' + k + '.name') }}</option>
              }
            </select>
          </div>
          <div class="min-w-0">
            <label class="mb-1.5 block text-sm font-medium text-heading" for="v-brand">{{ t('vehicles.brand') }}</label>
            <input id="v-brand" name="brand" [ngModel]="brand()" (ngModelChange)="brand.set($event)" [class]="control" />
          </div>
          <div class="min-w-0">
            <label class="mb-1.5 block text-sm font-medium text-heading" for="v-model">{{ t('vehicles.model') }}</label>
            <input id="v-model" name="model" [ngModel]="model()" (ngModelChange)="model.set($event)" [class]="control" />
          </div>
          <div class="min-w-0">
            <label class="mb-1.5 block text-sm font-medium text-heading" for="v-year">{{ t('vehicles.year') }}</label>
            <input
              id="v-year"
              type="number"
              name="year"
              [ngModel]="year()"
              (ngModelChange)="year.set($event)"
              [class]="control"
            />
          </div>
          <div class="min-w-0">
            <label class="mb-1.5 block text-sm font-medium text-heading" for="v-odo">{{ t('vehicles.odometer') }}</label>
            <input
              id="v-odo"
              type="number"
              min="0"
              name="odometer"
              [ngModel]="odometer()"
              (ngModelChange)="odometer.set($event)"
              [class]="control"
            />
          </div>
          <div class="min-w-0 sm:col-span-2">
            <label class="mb-1.5 block text-sm font-medium text-heading" for="v-driver">{{
              t('vehicles.driver')
            }}</label>
            <select
              id="v-driver"
              name="driverId"
              [ngModel]="driverId()"
              (ngModelChange)="driverId.set($event)"
              [class]="control"
            >
              <option value="">{{ t('vehicles.noDriver') }}</option>
              @for (d of activeDrivers(); track d.id) {
                <option [value]="d.id">{{ d.name }}</option>
              }
            </select>
            <p class="mt-1 text-xs text-muted">{{ t('vehicles.exclusiveHint') }}</p>
          </div>

          @if (error()) {
            <p class="text-sm text-error-500 sm:col-span-2">{{ error() }}</p>
          }
        </form>

        <ng-container modalFooter>
          <button
            type="button"
            (click)="closed.emit()"
            class="rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="submit"
            form="vehicle-form"
            class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            {{ t('common.save') }}
          </button>
        </ng-container>
      </app-modal>
    </ng-container>
  `,
})
export class NewVehicleDialogComponent {
  private fleet = inject(FleetService);
  private transloco = inject(TranslocoService);

  @Input() open = false;
  @Output() closed = new EventEmitter<void>();
  @Output() created = new EventEmitter<NewVehicleInput>();

  protected readonly control = CONTROL;
  protected readonly kinds = KINDS;
  protected readonly activeDrivers = computed(() => this.fleet.drivers().filter((d) => d.active));

  protected plate = signal('');
  protected brand = signal('');
  protected model = signal('');
  protected year = signal(String(new Date().getFullYear()));
  protected kind = signal<VehicleKind>('leve');
  protected odometer = signal('0');
  protected driverId = signal('');
  protected error = signal('');

  protected submit() {
    if (!this.plate().trim() || !this.brand().trim() || !this.model().trim()) {
      this.error.set(this.transloco.translate('validation.required'));
      return;
    }
    const in12 = new Date();
    in12.setFullYear(in12.getFullYear() + 1);
    this.created.emit({
      plate: this.plate().trim(),
      brand: this.brand().trim(),
      model: this.model().trim(),
      year: Number(this.year()) || new Date().getFullYear(),
      kind: this.kind(),
      state: 'ativo',
      odometer: Number(this.odometer()) || 0,
      insuranceUntil: in12.toISOString(),
      licenseUntil: in12.toISOString(),
      driverId: this.driverId() === '' ? null : Number(this.driverId()),
    });
    this.plate.set('');
    this.brand.set('');
    this.model.set('');
    this.odometer.set('0');
    this.driverId.set('');
    this.error.set('');
    this.closed.emit();
  }
}

@Component({
  selector: 'app-vehicles-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    FilterBarComponent,
    FilterSelectComponent,
    EmptyStateComponent,
    IconComponent,
    VehicleCardComponent,
    KindBadgeComponent,
    VehicleStatePillComponent,
    NewVehicleDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header
        [title]="t('vehicles.title')"
        [subtitle]="t(pl('vehicles.subtitle', totalCount()), { count: totalCount() })"
      >
        <div class="flex items-center gap-2">
          <div class="hidden items-center gap-1 rounded-lg border border-themed p-1 sm:flex">
            @for (v of views; track v) {
              <button
                type="button"
                (click)="view.set(v)"
                [attr.aria-label]="t('vehicles.view.' + v)"
                [class]="
                  'flex h-8 w-8 items-center justify-center rounded-md transition ' +
                  (view() === v ? 'bg-brand-500 text-white' : 'text-muted hover:text-heading')
                "
              >
                <app-icon [name]="v === 'table' ? 'list' : 'grid'" [size]="16" />
              </button>
            }
          </div>
          <button
            type="button"
            (click)="dialog.set(true)"
            class="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            <app-icon name="plus" [size]="16" />
            {{ t('vehicles.new') }}
          </button>
        </div>
      </app-page-header>

      <app-filter-bar
        [search]="filters.search()"
        (searchChange)="filters.setSearch($event)"
        [searchPlaceholder]="t('vehicles.searchPlaceholder')"
      >
        <app-filter-select
          [value]="filters.kind()"
          (valueChange)="filters.setKind($any($event))"
          [label]="t('vehicles.kind')"
        >
          <option value="todos">{{ t('common.all') }}</option>
          @for (k of kinds; track k) {
            <option [value]="k">{{ t('kinds.' + k + '.name') }}</option>
          }
        </app-filter-select>
        <app-filter-select
          [value]="filters.state()"
          (valueChange)="filters.setState($any($event))"
          [label]="t('vehicles.state')"
        >
          <option value="todos">{{ t('common.all') }}</option>
          @for (s of states; track s) {
            <option [value]="s">{{ t('states.' + s) }}</option>
          }
        </app-filter-select>
        <span class="text-sm text-muted">{{
          t(pl('vehicles.showing', filtered().length), { count: filtered().length })
        }}</span>
      </app-filter-bar>

      @if (filtered().length === 0) {
        <div class="surface-card rounded-2xl border">
          <app-empty-state
            icon="truck"
            [title]="t('vehicles.emptyTitle')"
            [description]="t('vehicles.emptyDesc')"
            [hasAction]="true"
          >
            <button
              type="button"
              (click)="filters.clear()"
              class="rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
            >
              {{ t('common.clearFilters') }}
            </button>
          </app-empty-state>
        </div>
      } @else if (view() === 'grid') {
        <div class="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          @for (v of filtered(); track v.id) {
            <fl-vehicle-card [vehicle]="v" [driver]="driverOf(v.driverId)" [kmL]="consumptionOf(v.id)" />
          }
        </div>
      } @else {
        <div class="surface-card overflow-hidden rounded-2xl border">
          <div class="overflow-x-auto">
            <table class="w-full min-w-[840px] text-left text-sm">
              <thead>
                <tr class="border-b border-themed">
                  <th class="px-5 py-3 font-medium text-muted">{{ t('vehicles.plate') }}</th>
                  <th class="px-5 py-3 font-medium text-muted">{{ t('vehicles.vehicle') }}</th>
                  <th class="px-5 py-3 font-medium text-muted">{{ t('vehicles.year') }}</th>
                  <th class="px-5 py-3 font-medium text-muted">{{ t('vehicles.kind') }}</th>
                  <th class="px-5 py-3 font-medium text-muted">{{ t('vehicles.state') }}</th>
                  <th class="px-5 py-3 font-medium text-muted">{{ t('vehicles.odometer') }}</th>
                  <th class="px-5 py-3 font-medium text-muted">{{ t('metrics.consumption') }}</th>
                  <th class="px-5 py-3 font-medium text-muted">{{ t('vehicles.driver') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (v of filtered(); track v.id) {
                  <tr class="border-b border-themed last:border-0 hover:bg-gray-50 dark:hover:bg-white/5">
                    <td class="px-5 py-3">
                      <a
                        [routerLink]="['/app/veiculos', v.slug]"
                        class="inline-flex items-center gap-2 font-medium text-heading hover:text-brand-500"
                      >
                        <app-icon [name]="kindIcon(v.kind)" [size]="16" class="text-gray-400" />
                        {{ v.plate }}
                      </a>
                    </td>
                    <td class="max-w-[220px] truncate px-5 py-3 text-body">{{ v.brand }} {{ v.model }}</td>
                    <td class="px-5 py-3 text-body">{{ v.year }}</td>
                    <td class="px-5 py-3"><fl-kind-badge [kind]="v.kind" /></td>
                    <td class="px-5 py-3"><fl-vehicle-state-pill [state]="v.state" /></td>
                    <td class="px-5 py-3 whitespace-nowrap text-body">{{ km(v.odometer) }}</td>
                    <td class="px-5 py-3 whitespace-nowrap text-body">{{ kmL(consumptionOf(v.id)) }}</td>
                    <td class="max-w-[180px] truncate px-5 py-3 text-body">
                      @if (driverOf(v.driverId); as driver) {
                        {{ driver.name }}
                      } @else {
                        <span class="text-muted">{{ t('vehicles.noDriver') }}</span>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <app-new-vehicle-dialog [open]="dialog()" (closed)="dialog.set(false)" (created)="create($event)" />
    </ng-container>
  `,
})
export class VehiclesPageComponent {
  fleet = inject(FleetService);
  filters = inject(FiltersService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected pl = usePlural();
  protected readonly kinds = KINDS;
  protected readonly states = STATES;
  protected readonly views: ('table' | 'grid')[] = ['table', 'grid'];

  protected readonly view = signal<'table' | 'grid'>('table');
  protected readonly dialog = signal(false);

  constructor() {
    usePageTitle('appNav.vehicles');
  }

  protected readonly totalCount = computed(() => this.fleet.vehicles().length);

  protected readonly filtered = computed(() => {
    const term = this.filters.search().trim().toLowerCase();
    const kind: KindFilter = this.filters.kind();
    const state: StateFilter = this.filters.state();
    return this.fleet.vehicles().filter((v) => {
      if (kind !== 'todos' && v.kind !== kind) return false;
      if (state !== 'todos' && v.state !== state) return false;
      if (!term) return true;
      return `${v.plate} ${v.brand} ${v.model} ${v.year}`.toLowerCase().includes(term);
    });
  });

  protected driverOf(id: number | null) {
    return driverById(this.fleet.drivers(), id);
  }
  protected consumptionOf(vehicleId: number) {
    return averageConsumption(this.fleet.fuels(), vehicleId);
  }
  protected km(value: number) {
    return formatKm(value, this.lang());
  }
  protected kmL(value: number | null) {
    return formatKmL(value, this.lang());
  }
  protected kindIcon(kind: VehicleKind) {
    return KIND_ICON[kind];
  }

  protected create(payload: NewVehicleInput) {
    this.fleet.addVehicle(payload);
    this.ui.notifySuccess(this.transloco.translate('vehicles.created'));
  }
}
