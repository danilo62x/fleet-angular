import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ModalComponent } from '@app/components/ui/modal.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { ChecklistBoxComponent } from './checklist-box.component';
import { FleetService } from '@app/core/services/fleet.service';
import { UiService } from '@app/core/services/ui.service';
import { CARGO_KINDS, CHECKLIST_IN, CHECKLIST_OUT } from '@app/core/data/mock';
import { checklistComplete, driverById, formatKm, openTripOf, vehicleById, vehicleLabel } from '@app/core/data/query';
import { activeLang } from '@app/lib/lang';

const CONTROL =
  'focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body placeholder:text-muted';

/** Abrir viagem: hodômetro de saída e conferência de saída. */
@Component({
  selector: 'fl-trip-start-dialog',
  standalone: true,
  imports: [FormsModule, TranslocoModule, ModalComponent, IconComponent, ChecklistBoxComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-modal
        [open]="open"
        [title]="t('trips.new')"
        [subtitle]="subtitle()"
        size="lg"
        [hasFooter]="true"
        (closed)="closed.emit()"
      >
        @if (selectable().length === 0 && vehicleId === undefined) {
          <p class="text-sm text-muted">{{ t('trips.noVehicleAvailable') }}</p>
        } @else {
          <form id="trip-form" (ngSubmit)="submit()" class="space-y-4">
            @if (vehicleId === undefined) {
              <div class="grid gap-4 sm:grid-cols-2">
                <div class="min-w-0">
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="trip-vehicle">{{
                    t('trips.vehicle')
                  }}</label>
                  <select
                    id="trip-vehicle"
                    name="vid"
                    [ngModel]="vid()"
                    (ngModelChange)="vid.set($event)"
                    [class]="control"
                  >
                    @for (v of selectable(); track v.id) {
                      <option [value]="v.id">{{ label(v.id) }}</option>
                    }
                  </select>
                </div>
                <div class="min-w-0">
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="trip-driver">{{
                    t('trips.driver')
                  }}</label>
                  <select
                    id="trip-driver"
                    name="did"
                    [ngModel]="did()"
                    (ngModelChange)="did.set($event)"
                    [class]="control"
                  >
                    <option value="">
                      {{ vehicleDriverName() || t('vehicles.noDriver') }}
                    </option>
                    @for (d of activeDrivers(); track d.id) {
                      <option [value]="d.id">{{ d.name }}</option>
                    }
                  </select>
                </div>
              </div>
            }

            <div class="grid gap-4 sm:grid-cols-2">
              <div class="min-w-0">
                <label class="mb-1.5 block text-sm font-medium text-heading" for="trip-origin">{{
                  t('trips.origin')
                }}</label>
                <input
                  id="trip-origin"
                  name="origin"
                  [ngModel]="origin()"
                  (ngModelChange)="origin.set($event)"
                  [placeholder]="t('trips.originPlaceholder')"
                  [class]="control"
                />
              </div>
              <div class="min-w-0">
                <label class="mb-1.5 block text-sm font-medium text-heading" for="trip-destination">{{
                  t('trips.destination')
                }}</label>
                <input
                  id="trip-destination"
                  name="destination"
                  [ngModel]="destination()"
                  (ngModelChange)="destination.set($event)"
                  [placeholder]="t('trips.destinationPlaceholder')"
                  [class]="control"
                />
              </div>
              <div class="min-w-0">
                <label class="mb-1.5 block text-sm font-medium text-heading" for="trip-cargo">{{
                  t('trips.cargo')
                }}</label>
                <select
                  id="trip-cargo"
                  name="cargo"
                  [ngModel]="cargo()"
                  (ngModelChange)="cargo.set($event)"
                  [class]="control"
                >
                  @for (c of cargoKinds; track c) {
                    <option [value]="c">{{ t('cargo.' + c) }}</option>
                  }
                </select>
              </div>
              <div class="min-w-0">
                <label class="mb-1.5 block text-sm font-medium text-heading" for="trip-km">{{
                  t('trips.kmStart')
                }}</label>
                <input
                  id="trip-km"
                  type="number"
                  min="0"
                  name="kmStart"
                  [ngModel]="kmStart()"
                  (ngModelChange)="kmStart.set($event)"
                  [placeholder]="vehicle() ? String(vehicle()!.odometer) : ''"
                  [class]="control"
                />
                @if (vehicle()) {
                  <p class="mt-1 text-xs text-muted">
                    {{ t('fuel.currentOdometer', { km: km(vehicle()!.odometer) }) }}
                  </p>
                }
              </div>
            </div>

            <fl-checklist-box
              [title]="t('trips.checklistOut')"
              [items]="checklistOut"
              [marked]="marked()"
              (toggled)="toggle($event)"
            />

            @if (error()) {
              <p
                class="flex items-start gap-2 rounded-lg bg-error-50 px-3 py-2 text-sm text-error-600 dark:bg-error-500/15 dark:text-error-500"
              >
                <app-icon name="alert-triangle" [size]="16" class="mt-0.5 shrink-0" />
                <span class="min-w-0">{{ error() }}</span>
              </p>
            }
          </form>
        }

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
            form="trip-form"
            [disabled]="selectable().length === 0 && vehicleId === undefined"
            class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600 disabled:opacity-50"
          >
            {{ t('trips.start') }}
          </button>
        </ng-container>
      </app-modal>
    </ng-container>
  `,
})
export class TripStartDialogComponent {
  private fleet = inject(FleetService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  @Input() open = false;
  @Input() set vehicleId(v: number | undefined) {
    this._vehicleId.set(v);
    if (v !== undefined) this.vid.set(String(v));
  }
  get vehicleId() {
    return this._vehicleId();
  }
  private _vehicleId = signal<number | undefined>(undefined);

  @Output() closed = new EventEmitter<void>();

  protected readonly control = CONTROL;
  protected readonly String = String;
  protected readonly cargoKinds = CARGO_KINDS;
  protected readonly checklistOut = CHECKLIST_OUT;

  protected vid = signal('');
  protected did = signal('');
  protected origin = signal('');
  protected destination = signal('');
  protected cargo = signal<string>(CARGO_KINDS[0]);
  protected kmStart = signal('');
  protected marked = signal<string[]>([...CHECKLIST_OUT]);
  protected error = signal('');

  protected readonly selectable = computed(() =>
    this.fleet.vehicles().filter((v) => v.state === 'ativo' && !openTripOf(this.fleet.trips(), v.id))
  );

  constructor() {
    const first = this.selectable()[0];
    if (first) this.vid.set(String(first.id));
  }

  protected readonly activeDrivers = computed(() => this.fleet.drivers().filter((d) => d.active));
  protected readonly vehicle = computed(() =>
    vehicleById(this.fleet.vehicles(), this._vehicleId() ?? (Number(this.vid()) || null))
  );
  protected readonly subtitle = computed(() => {
    const v = this.vehicle();
    return v ? vehicleLabel(v) : undefined;
  });
  protected readonly vehicleDriverName = computed(() => {
    const v = this.vehicle();
    if (!v || v.driverId === null) return '';
    return driverById(this.fleet.drivers(), v.driverId)?.name ?? '';
  });

  protected label(id: number) {
    const v = vehicleById(this.fleet.vehicles(), id);
    return v ? vehicleLabel(v) : '';
  }
  protected km(value: number) {
    return formatKm(value, this.lang());
  }

  protected toggle(item: string) {
    this.marked.update((list) => (list.includes(item) ? list.filter((i) => i !== item) : [...list, item]));
  }

  protected submit() {
    this.error.set('');
    const vehicle = this.vehicle();
    if (!vehicle) return;

    if (!this.origin().trim() || !this.destination().trim()) {
      this.error.set(this.transloco.translate('trips.errors.route'));
      return;
    }

    const driverId =
      this.did() === '' ? (vehicle.driverId ?? this.fleet.drivers()[0]?.id ?? 1) : Number(this.did());
    const km = Number(this.kmStart()) || vehicle.odometer;

    const result = this.fleet.addTrip({
      vehicleId: vehicle.id,
      driverId,
      origin: this.origin().trim(),
      destination: this.destination().trim(),
      cargo: this.cargo(),
      kmStart: km,
      checklistOut: this.marked(),
    });

    if (!result.ok) {
      const message =
        result.reason === 'odometer'
          ? this.transloco.translate('trips.errors.odometerStart', {
              current: formatKm(result.current, this.lang()),
              given: formatKm(result.given, this.lang()),
            })
          : this.transloco.translate('common.error');
      this.error.set(message);
      this.ui.notifyError(message);
      return;
    }

    this.ui.notifySuccess(this.transloco.translate('trips.created'));
    this.origin.set('');
    this.destination.set('');
    this.kmStart.set('');
    this.marked.set([...CHECKLIST_OUT]);
    this.closed.emit();
  }
}

/**
 * Fechar viagem. Duas travas: o checklist de chegada precisa estar completo e
 * o hodômetro de chegada não pode ser menor que o atual do veículo.
 */
@Component({
  selector: 'fl-trip-close-dialog',
  standalone: true,
  imports: [FormsModule, TranslocoModule, ModalComponent, IconComponent, ChecklistBoxComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (trip(); as trip) {
        <app-modal
          [open]="open"
          [title]="t('trips.close')"
          [subtitle]="trip.origin + ' → ' + trip.destination"
          size="lg"
          [hasFooter]="true"
          (closed)="closed.emit()"
        >
          <form id="trip-close-form" (ngSubmit)="submit()" class="space-y-4">
            <fl-checklist-box
              [title]="t('trips.checklistIn')"
              [items]="checklistIn"
              [marked]="trip.checklistIn"
              (toggled)="toggle($event)"
            />

            @if (!complete()) {
              <p
                class="flex items-start gap-2 rounded-lg bg-warning-50 px-3 py-2 text-sm text-warning-700 dark:bg-warning-500/10 dark:text-warning-500"
              >
                <app-icon name="info" [size]="16" class="mt-0.5 shrink-0" />
                <span class="min-w-0">{{ t('trips.checklistBlocks') }}</span>
              </p>
            }

            <div>
              <label class="mb-1.5 block text-sm font-medium text-heading" for="trip-km-end">{{
                t('trips.kmEnd')
              }}</label>
              <input
                id="trip-km-end"
                type="number"
                min="0"
                name="kmEnd"
                [ngModel]="kmEnd()"
                (ngModelChange)="kmEnd.set($event)"
                [placeholder]="String(current())"
                [class]="control"
              />
              <p class="mt-1 text-xs text-muted">{{ t('fuel.currentOdometer', { km: km(current()) }) }}</p>
            </div>

            @if (error()) {
              <p
                class="flex items-start gap-2 rounded-lg bg-error-50 px-3 py-2 text-sm text-error-600 dark:bg-error-500/15 dark:text-error-500"
              >
                <app-icon name="alert-triangle" [size]="16" class="mt-0.5 shrink-0" />
                <span class="min-w-0">{{ error() }}</span>
              </p>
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
              form="trip-close-form"
              [disabled]="!complete()"
              [attr.title]="complete() ? null : t('trips.errors.checklistShort')"
              class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {{ t('trips.confirmClose') }}
            </button>
          </ng-container>
        </app-modal>
      }
    </ng-container>
  `,
})
export class TripCloseDialogComponent {
  private fleet = inject(FleetService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  @Input() open = false;

  /** Id da viagem — a viagem em si é lida da store, para o checklist reagir. */
  @Input() set tripId(v: number | null) {
    this._tripId.set(v);
  }
  get tripId() {
    return this._tripId();
  }
  private _tripId = signal<number | null>(null);

  @Output() closed = new EventEmitter<void>();

  protected readonly control = CONTROL;
  protected readonly String = String;
  protected readonly checklistIn = CHECKLIST_IN;

  protected kmEnd = signal('');
  protected error = signal('');

  // A viagem vem da store, e não de uma cópia: marcar o checklist precisa
  // liberar o botão de fechar na hora.
  protected readonly trip = computed(() => {
    const id = this._tripId();
    return id === null ? undefined : this.fleet.trips().find((x) => x.id === id);
  });

  protected readonly current = computed(() => {
    const trip = this.trip();
    if (!trip) return 0;
    const vehicle = vehicleById(this.fleet.vehicles(), trip.vehicleId);
    return Math.max(vehicle?.odometer ?? 0, trip.kmStart);
  });

  protected readonly complete = computed(() => {
    const trip = this.trip();
    return trip ? checklistComplete(trip.checklistIn, CHECKLIST_IN) : false;
  });

  protected km(value: number) {
    return formatKm(value, this.lang());
  }

  protected toggle(item: string) {
    const trip = this.trip();
    if (trip) this.fleet.toggleChecklist(trip.id, 'in', item);
  }

  protected submit() {
    this.error.set('');
    const trip = this.trip();
    if (!trip) return;

    const km = Number(this.kmEnd());
    if (!km) {
      this.error.set(this.transloco.translate('trips.errors.kmRequired'));
      return;
    }

    const result = this.fleet.closeTrip(trip.id, km);
    if (!result.ok) {
      const message =
        result.reason === 'checklist'
          ? this.transloco.translate('trips.errors.checklist', {
              items: result.missing.map((i) => this.transloco.translate(`checklistItems.${i}`)).join(', '),
            })
          : result.reason === 'odometer'
            ? this.transloco.translate('trips.errors.odometerEnd', {
                current: formatKm(result.current, this.lang()),
                given: formatKm(result.given, this.lang()),
              })
            : this.transloco.translate('common.error');
      this.error.set(message);
      this.ui.notifyError(message);
      return;
    }

    this.ui.notifySuccess(this.transloco.translate('trips.closed'));
    this.kmEnd.set('');
    this.closed.emit();
  }
}
