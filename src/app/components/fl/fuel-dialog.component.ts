import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ModalComponent } from '@app/components/ui/modal.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { FleetService } from '@app/core/services/fleet.service';
import { UiService } from '@app/core/services/ui.service';
import { formatKm, vehicleById, vehicleLabel } from '@app/core/data/query';
import { formatCurrency } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';

const CONTROL =
  'focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body placeholder:text-muted';

/**
 * Lançar abastecimento. O hodômetro é validado contra o do veículo: leitura
 * menor que a atual é recusada com a mensagem do que está errado.
 */
@Component({
  selector: 'fl-fuel-dialog',
  standalone: true,
  imports: [FormsModule, TranslocoModule, ModalComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-modal
        [open]="open"
        [title]="t('fuel.new')"
        [subtitle]="subtitle()"
        size="lg"
        [hasFooter]="true"
        (closed)="closed.emit()"
      >
        <form id="fuel-form" (ngSubmit)="submit()" class="space-y-4">
          @if (vehicleId === undefined) {
            <div>
              <label class="mb-1.5 block text-sm font-medium text-heading" for="fuel-vehicle">{{
                t('fuel.vehicle')
              }}</label>
              <select id="fuel-vehicle" [ngModel]="vid()" (ngModelChange)="vid.set($event)" name="vid" [class]="control">
                @for (v of selectable(); track v.id) {
                  <option [value]="v.id">{{ label(v.id) }}</option>
                }
              </select>
            </div>
          }

          <div class="grid gap-4 sm:grid-cols-2">
            <div class="min-w-0">
              <label class="mb-1.5 block text-sm font-medium text-heading" for="fuel-odometer">{{
                t('vehicles.odometer')
              }}</label>
              <input
                id="fuel-odometer"
                type="number"
                min="0"
                step="1"
                name="odometer"
                [ngModel]="odometer()"
                (ngModelChange)="odometer.set($event)"
                [placeholder]="vehicle() ? String(vehicle()!.odometer) : ''"
                [class]="control"
              />
              @if (vehicle()) {
                <p class="mt-1 text-xs text-muted">
                  {{ t('fuel.currentOdometer', { km: km(vehicle()!.odometer) }) }}
                </p>
              }
            </div>

            <div class="min-w-0">
              <label class="mb-1.5 block text-sm font-medium text-heading" for="fuel-station">{{
                t('fuel.station')
              }}</label>
              <input
                id="fuel-station"
                name="station"
                [ngModel]="station()"
                (ngModelChange)="station.set($event)"
                [placeholder]="t('fuel.stationPlaceholder')"
                [class]="control"
              />
            </div>

            <div class="min-w-0">
              <label class="mb-1.5 block text-sm font-medium text-heading" for="fuel-liters">{{
                t('fuel.liters')
              }}</label>
              <input
                id="fuel-liters"
                type="number"
                min="0"
                step="0.1"
                name="liters"
                [ngModel]="liters()"
                (ngModelChange)="liters.set($event)"
                [class]="control"
              />
            </div>

            <div class="min-w-0">
              <label class="mb-1.5 block text-sm font-medium text-heading" for="fuel-price">{{
                t('fuel.pricePerLiter')
              }}</label>
              <input
                id="fuel-price"
                type="number"
                min="0"
                step="0.01"
                name="price"
                [ngModel]="price()"
                (ngModelChange)="price.set($event)"
                [class]="control"
              />
            </div>
          </div>

          <label class="flex cursor-pointer items-start gap-2.5 rounded-lg border border-themed p-3">
            <input
              type="checkbox"
              name="full"
              [ngModel]="full()"
              (ngModelChange)="full.set($event)"
              class="mt-0.5 h-4 w-4 shrink-0 rounded border-themed accent-brand-500"
            />
            <span class="min-w-0">
              <span class="block text-sm font-medium text-heading">{{ t('fuel.fullTank') }}</span>
              <span class="block text-xs text-muted">{{ t('fuel.fullTankHint') }}</span>
            </span>
          </label>

          <div class="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2 text-sm dark:bg-gray-900/40">
            <span class="text-muted">{{ t('fuel.total') }}</span>
            <span class="font-semibold text-heading">{{ total() }}</span>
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
            form="fuel-form"
            class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            {{ t('fuel.save') }}
          </button>
        </ng-container>
      </app-modal>
    </ng-container>
  `,
})
export class FuelDialogComponent {
  private fleet = inject(FleetService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  @Input() open = false;
  /** Trava o veículo (na ficha do veículo o campo não deve aparecer). */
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

  protected readonly selectable = computed(() => this.fleet.vehicles().filter((v) => v.state !== 'vendido'));

  protected vid = signal('');
  protected odometer = signal('');
  protected liters = signal('');
  protected price = signal('');
  protected station = signal('');
  protected full = signal(true);
  protected error = signal('');

  constructor() {
    const first = this.selectable()[0];
    if (first) this.vid.set(String(first.id));
  }

  protected readonly vehicle = computed(() =>
    vehicleById(this.fleet.vehicles(), this._vehicleId() ?? (Number(this.vid()) || null))
  );
  protected readonly subtitle = computed(() => {
    const v = this.vehicle();
    return v ? vehicleLabel(v) : undefined;
  });
  protected readonly total = computed(() =>
    formatCurrency((Number(this.liters()) || 0) * (Number(this.price()) || 0), this.lang())
  );

  protected label(id: number) {
    const v = vehicleById(this.fleet.vehicles(), id);
    return v ? vehicleLabel(v) : '';
  }
  protected km(value: number) {
    return formatKm(value, this.lang());
  }

  private reset() {
    this.odometer.set('');
    this.liters.set('');
    this.price.set('');
    this.station.set('');
    this.full.set(true);
    this.error.set('');
  }

  protected submit() {
    this.error.set('');
    const vehicle = this.vehicle();
    if (!vehicle) return;

    const km = Number(this.odometer());
    const l = Number(this.liters());
    const p = Number(this.price());
    if (!km || !l || !p) {
      this.error.set(this.transloco.translate('fuel.errors.required'));
      return;
    }

    const driverId = vehicle.driverId ?? this.fleet.drivers()[0]?.id ?? 1;
    const result = this.fleet.addFuel({
      vehicleId: vehicle.id,
      driverId,
      liters: l,
      pricePerLiter: p,
      odometer: km,
      station: this.station().trim() || this.transloco.translate('fuel.unknownStation'),
      full: this.full(),
    });

    if (!result.ok) {
      const message =
        result.reason === 'odometer'
          ? this.transloco.translate('fuel.errors.odometer', {
              current: formatKm(result.current, this.lang()),
              given: formatKm(result.given, this.lang()),
            })
          : this.transloco.translate('common.error');
      this.error.set(message);
      this.ui.notifyError(message);
      return;
    }

    this.ui.notifySuccess(this.transloco.translate('fuel.created'));
    this.reset();
    this.closed.emit();
  }
}
