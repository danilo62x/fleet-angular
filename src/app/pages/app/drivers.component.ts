import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { FilterBarComponent } from '@app/components/ui/filter-bar.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { ModalComponent } from '@app/components/ui/modal.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { AvatarComponent } from '@app/components/ui/avatar.component';
import { BadgeComponent } from '@app/components/ui/badge.component';
import { PointsBadgeComponent } from '@app/components/fl/status-pill.component';
import { FleetService, type NewDriverInput } from '@app/core/services/fleet.service';
import { UiService } from '@app/core/services/ui.service';
import { POINTS_LIMIT, daysUntil, driverPoints, vehicleById, vehicleLabel } from '@app/core/data/query';
import { formatDate } from '@app/lib/format';
import type { Driver, LicenseKind } from '@app/core/data/types';
import { usePageTitle } from '@app/core/page-title';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';

const LICENSE_KINDS: LicenseKind[] = ['A', 'B', 'C', 'D', 'E'];

const CONTROL =
  'focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body placeholder:text-muted';

@Component({
  selector: 'app-driver-dialog',
  standalone: true,
  imports: [FormsModule, TranslocoModule, ModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-modal
        [open]="open"
        [title]="driver ? t('drivers.edit') : t('drivers.new')"
        [subtitle]="t('drivers.dialogHint')"
        size="lg"
        [hasFooter]="true"
        (closed)="closed.emit()"
      >
        <form [id]="formId" (ngSubmit)="submit()" class="grid gap-4 sm:grid-cols-2">
          <div class="min-w-0 sm:col-span-2">
            <label class="mb-1.5 block text-sm font-medium text-heading" [attr.for]="formId + '-name'">{{
              t('drivers.name')
            }}</label>
            <input
              [id]="formId + '-name'"
              name="name"
              [ngModel]="name()"
              (ngModelChange)="name.set($event)"
              [class]="control"
            />
          </div>
          <div class="min-w-0">
            <label class="mb-1.5 block text-sm font-medium text-heading" [attr.for]="formId + '-license'">{{
              t('drivers.license')
            }}</label>
            <input
              [id]="formId + '-license'"
              name="license"
              [ngModel]="license()"
              (ngModelChange)="license.set($event)"
              [class]="control"
            />
          </div>
          <div class="min-w-0">
            <label class="mb-1.5 block text-sm font-medium text-heading" [attr.for]="formId + '-kind'">{{
              t('drivers.licenseKind')
            }}</label>
            <select
              [id]="formId + '-kind'"
              name="licenseKind"
              [ngModel]="licenseKind()"
              (ngModelChange)="licenseKind.set($event)"
              [class]="control"
            >
              @for (k of licenseKinds; track k) {
                <option [value]="k">{{ t('licenseKinds.' + k) }}</option>
              }
            </select>
          </div>
          <div class="min-w-0">
            <label class="mb-1.5 block text-sm font-medium text-heading" [attr.for]="formId + '-until'">{{
              t('drivers.licenseUntil')
            }}</label>
            <input
              [id]="formId + '-until'"
              type="date"
              name="licenseUntil"
              [ngModel]="licenseUntil()"
              (ngModelChange)="licenseUntil.set($event)"
              [class]="control"
            />
          </div>
          <div class="min-w-0">
            <label class="mb-1.5 block text-sm font-medium text-heading" [attr.for]="formId + '-phone'">{{
              t('drivers.phone')
            }}</label>
            <input
              [id]="formId + '-phone'"
              name="phone"
              [ngModel]="phone()"
              (ngModelChange)="phone.set($event)"
              [class]="control"
            />
          </div>
          <div class="min-w-0 sm:col-span-2">
            <label class="mb-1.5 block text-sm font-medium text-heading" [attr.for]="formId + '-vehicle'">{{
              t('drivers.vehicle')
            }}</label>
            <select
              [id]="formId + '-vehicle'"
              name="vehicleId"
              [ngModel]="vehicleId()"
              (ngModelChange)="vehicleId.set($event)"
              [class]="control"
            >
              <option value="">{{ t('drivers.noVehicle') }}</option>
              @for (v of selectableVehicles(); track v.id) {
                <option [value]="v.id">{{ label(v.id) }}</option>
              }
            </select>
            <p class="mt-1 text-xs text-muted">{{ t('vehicles.exclusiveHint') }}</p>
          </div>
          <label class="flex cursor-pointer items-center gap-2 text-sm text-body sm:col-span-2">
            <input
              type="checkbox"
              name="active"
              [ngModel]="active()"
              (ngModelChange)="active.set($event)"
              class="h-4 w-4 rounded border-themed accent-brand-500"
            />
            {{ t('drivers.activeLabel') }}
          </label>

          <p class="rounded-lg bg-gray-50 px-3 py-2 text-xs text-muted sm:col-span-2 dark:bg-gray-900/40">
            {{ t('drivers.pointsHint', { limit: limit }) }}
          </p>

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
            [attr.form]="formId"
            class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            {{ t('common.save') }}
          </button>
        </ng-container>
      </app-modal>
    </ng-container>
  `,
})
export class DriverDialogComponent {
  private fleet = inject(FleetService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);

  @Input() open = false;
  /** Identificador do formulário — os dois diálogos convivem na mesma página. */
  @Input() formId = 'driver-form';

  @Input() set driver(v: Driver | null) {
    this._driver.set(v);
  }
  get driver() {
    return this._driver();
  }
  private _driver = signal<Driver | null>(null);

  @Output() closed = new EventEmitter<void>();

  protected readonly control = CONTROL;
  protected readonly licenseKinds = LICENSE_KINDS;
  protected readonly limit = POINTS_LIMIT;

  protected name = signal('');
  protected license = signal('');
  protected licenseKind = signal<LicenseKind>('B');
  protected licenseUntil = signal('');
  protected phone = signal('');
  protected vehicleId = signal('');
  protected active = signal(true);
  protected error = signal('');

  protected readonly selectableVehicles = computed(() =>
    this.fleet.vehicles().filter((v) => v.state !== 'vendido')
  );

  constructor() {
    // Reinicia o formulário quando o motorista editado muda.
    effect(() => {
      const driver = this._driver();
      this.name.set(driver?.name ?? '');
      this.license.set(driver?.license ?? '');
      this.licenseKind.set(driver?.licenseKind ?? 'B');
      this.licenseUntil.set(driver ? driver.licenseUntil.slice(0, 10) : '');
      this.phone.set(driver?.phone ?? '');
      this.vehicleId.set(driver?.vehicleId ? String(driver.vehicleId) : '');
      this.active.set(driver?.active ?? true);
      this.error.set('');
    });
  }

  protected label(id: number) {
    const v = vehicleById(this.fleet.vehicles(), id);
    return v ? vehicleLabel(v) : '';
  }

  protected submit() {
    if (!this.name().trim() || !this.license().trim()) {
      this.error.set(this.transloco.translate('validation.required'));
      return;
    }
    const until = this.licenseUntil() ? new Date(this.licenseUntil()).toISOString() : new Date().toISOString();
    const payload: NewDriverInput = {
      name: this.name().trim(),
      license: this.license().trim(),
      licenseKind: this.licenseKind(),
      licenseUntil: until,
      phone: this.phone().trim(),
      vehicleId: this.vehicleId() === '' ? null : Number(this.vehicleId()),
      active: this.active(),
    };

    const driver = this._driver();
    if (driver) {
      this.fleet.updateDriver(driver.id, payload);
      this.ui.notifySuccess(this.transloco.translate('drivers.updated'));
    } else {
      this.fleet.addDriver(payload);
      this.ui.notifySuccess(this.transloco.translate('drivers.created'));
    }
    this.closed.emit();
  }
}

@Component({
  selector: 'app-drivers-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    FilterBarComponent,
    EmptyStateComponent,
    IconComponent,
    AvatarComponent,
    BadgeComponent,
    PointsBadgeComponent,
    DriverDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header
        [title]="t('drivers.title')"
        [subtitle]="t(pl('drivers.subtitle', totalCount()), { count: totalCount() })"
      >
        <button
          type="button"
          (click)="creating.set(true)"
          class="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="plus" [size]="16" />
          {{ t('drivers.new') }}
        </button>
      </app-page-header>

      <app-filter-bar
        [search]="search()"
        (searchChange)="search.set($event)"
        [searchPlaceholder]="t('drivers.searchPlaceholder')"
      >
        <label class="flex cursor-pointer items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            [ngModel]="onlyCritical()"
            (ngModelChange)="onlyCritical.set($event)"
            class="h-4 w-4 rounded border-themed accent-brand-500"
          />
          {{ t('drivers.onlyCritical', { limit: limit }) }}
        </label>
        <span class="text-sm text-muted">{{
          t(pl('drivers.criticalCount', critical()), { count: critical() })
        }}</span>
      </app-filter-bar>

      @if (filtered().length === 0) {
        <div class="surface-card rounded-2xl border">
          <app-empty-state icon="id-card" [title]="t('drivers.emptyTitle')" [description]="t('drivers.emptyDesc')" />
        </div>
      } @else {
        <div class="surface-card overflow-hidden rounded-2xl border">
          <div class="overflow-x-auto">
            <table class="w-full min-w-[880px] text-left text-sm">
              <thead>
                <tr class="border-b border-themed">
                  <th class="px-5 py-3 font-medium text-muted">{{ t('drivers.driver') }}</th>
                  <th class="px-5 py-3 font-medium text-muted">{{ t('drivers.license') }}</th>
                  <th class="px-5 py-3 font-medium text-muted">{{ t('drivers.licenseUntil') }}</th>
                  <th class="px-5 py-3 font-medium text-muted">{{ t('drivers.points') }}</th>
                  <th class="px-5 py-3 font-medium text-muted">{{ t('drivers.vehicle') }}</th>
                  <th class="px-5 py-3 font-medium text-muted">{{ t('common.status') }}</th>
                  <th class="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody>
                @for (d of filtered(); track d.id) {
                  <tr class="border-b border-themed last:border-0 hover:bg-gray-50 dark:hover:bg-white/5">
                    <td class="px-5 py-3">
                      <div class="flex items-center gap-3">
                        <app-avatar [src]="d.avatar" [name]="d.name" size="sm" />
                        <div class="min-w-0">
                          <p class="truncate font-medium text-heading">{{ d.name }}</p>
                          <p class="truncate text-xs text-muted">{{ d.phone }}</p>
                        </div>
                      </div>
                    </td>
                    <td class="px-5 py-3 whitespace-nowrap text-body">
                      {{ d.license
                      }}<span
                        class="ml-2 rounded bg-gray-100 px-1.5 py-0.5 text-xs font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300"
                        >{{ t('licenseKinds.' + d.licenseKind) }}</span
                      >
                    </td>
                    <td class="px-5 py-3 whitespace-nowrap">
                      <span class="block text-body">{{ date(d.licenseUntil) }}</span>
                      <span
                        [class]="
                          'block text-xs ' +
                          (left(d) < 0
                            ? 'text-error-500'
                            : left(d) <= fleet.alerts().days
                              ? 'text-warning-600'
                              : 'text-muted')
                        "
                      >
                        {{
                          left(d) < 0
                            ? t(pl('alerts.daysOverdue', -left(d)), { count: -left(d) })
                            : t(pl('alerts.daysLeft', left(d)), { count: left(d) })
                        }}
                      </span>
                    </td>
                    <td class="px-5 py-3"><fl-points-badge [points]="points(d.id)" /></td>
                    <td class="max-w-[200px] px-5 py-3">
                      @if (vehicleOf(d.vehicleId); as vehicle) {
                        <a
                          [routerLink]="['/app/veiculos', vehicle.slug]"
                          class="block truncate text-brand-500 hover:text-brand-600"
                          >{{ label(vehicle.id) }}</a
                        >
                      } @else {
                        <span class="text-muted">{{ t('drivers.noVehicle') }}</span>
                      }
                    </td>
                    <td class="px-5 py-3">
                      <app-badge [color]="d.active ? 'success' : 'gray'" [dot]="true">{{
                        d.active ? t('drivers.active') : t('drivers.inactive')
                      }}</app-badge>
                    </td>
                    <td class="px-5 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        (click)="editing.set(d)"
                        class="mr-3 text-gray-400 transition hover:text-brand-500"
                        [attr.aria-label]="t('common.edit')"
                      >
                        <app-icon name="edit" [size]="16" />
                      </button>
                      <button
                        type="button"
                        (click)="remove(d.id)"
                        class="text-gray-400 transition hover:text-error-500"
                        [attr.aria-label]="t('common.delete')"
                      >
                        <app-icon name="trash" [size]="16" />
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <app-driver-dialog formId="driver-create-form" [open]="creating()" [driver]="null" (closed)="creating.set(false)" />
      <app-driver-dialog
        formId="driver-edit-form"
        [open]="editing() !== null"
        [driver]="editing()"
        (closed)="editing.set(null)"
      />
    </ng-container>
  `,
})
export class DriversPageComponent {
  fleet = inject(FleetService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected pl = usePlural();
  protected readonly limit = POINTS_LIMIT;

  protected readonly search = signal('');
  protected readonly onlyCritical = signal(false);
  protected readonly editing = signal<Driver | null>(null);
  protected readonly creating = signal(false);

  constructor() {
    usePageTitle('appNav.drivers');
  }

  protected readonly totalCount = computed(() => this.fleet.drivers().length);

  protected readonly filtered = computed(() => {
    const term = this.search().trim().toLowerCase();
    const onlyCritical = this.onlyCritical();
    const fines = this.fleet.fines();
    return this.fleet.drivers().filter((d) => {
      if (onlyCritical && driverPoints(fines, d.id) <= POINTS_LIMIT) return false;
      if (!term) return true;
      return `${d.name} ${d.license}`.toLowerCase().includes(term);
    });
  });

  protected readonly critical = computed(() => {
    const fines = this.fleet.fines();
    return this.fleet.drivers().filter((d) => driverPoints(fines, d.id) > POINTS_LIMIT).length;
  });

  protected points(id: number) {
    return driverPoints(this.fleet.fines(), id);
  }
  protected left(d: Driver) {
    return daysUntil(d.licenseUntil);
  }
  protected vehicleOf(id: number | null) {
    return vehicleById(this.fleet.vehicles(), id);
  }
  protected label(id: number) {
    const v = vehicleById(this.fleet.vehicles(), id);
    return v ? vehicleLabel(v) : '';
  }
  protected date(iso: string) {
    return formatDate(iso, this.lang());
  }
  protected remove(id: number) {
    this.fleet.removeDriver(id);
    this.ui.notifySuccess(this.transloco.translate('drivers.removed'));
  }
}
