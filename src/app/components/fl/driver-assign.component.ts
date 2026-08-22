import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ModalComponent } from '@app/components/ui/modal.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { FleetService } from '@app/core/services/fleet.service';
import { UiService } from '@app/core/services/ui.service';
import { driverById, vehicleById, vehicleLabel } from '@app/core/data/query';
import type { Vehicle } from '@app/core/data/types';

/**
 * Vincular motorista. O aviso mostra o que a troca vai desfazer: o vínculo é
 * exclusivo dos dois lados, então tanto o veículo anterior do motorista quanto
 * o motorista anterior do veículo ficam livres.
 */
@Component({
  selector: 'fl-driver-assign',
  standalone: true,
  imports: [FormsModule, TranslocoModule, ModalComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-modal
        [open]="open"
        [title]="t('vehicles.assignTitle')"
        [subtitle]="label()"
        [hasFooter]="true"
        (closed)="closed.emit()"
      >
        <label class="block text-sm font-medium text-heading" for="assign-driver">{{ t('vehicles.driver') }}</label>
        <select
          id="assign-driver"
          [ngModel]="selected()"
          (ngModelChange)="selected.set($event)"
          class="focus-ring mt-2 w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body"
        >
          <option value="">{{ t('vehicles.noDriver') }}</option>
          @for (d of activeDrivers(); track d.id) {
            <option [value]="d.id">{{ d.name }} · {{ t('licenseKinds.' + d.licenseKind) }}</option>
          }
        </select>

        <ul class="mt-4 space-y-2 text-xs">
          @if (currentDriver() && currentDriver()!.id !== nextId()) {
            <li
              class="flex items-start gap-2 rounded-lg bg-warning-50 px-3 py-2 text-warning-700 dark:bg-warning-500/10 dark:text-warning-500"
            >
              <app-icon name="alert-triangle" [size]="14" class="mt-0.5 shrink-0" />
              <span>{{ t('vehicles.willRelease', { name: currentDriver()!.name }) }}</span>
            </li>
          }
          @if (releasedVehicle()) {
            <li
              class="flex items-start gap-2 rounded-lg bg-warning-50 px-3 py-2 text-warning-700 dark:bg-warning-500/10 dark:text-warning-500"
            >
              <app-icon name="alert-triangle" [size]="14" class="mt-0.5 shrink-0" />
              <span>{{
                t('vehicles.willFreeVehicle', {
                  plate: releasedVehicle()!.plate,
                  name: nextDriver()?.name ?? ''
                })
              }}</span>
            </li>
          }
          <li class="flex items-start gap-2 text-muted">
            <app-icon name="info" [size]="14" class="mt-0.5 shrink-0" />
            <span>{{ t('vehicles.exclusiveHint') }}</span>
          </li>
        </ul>

        <ng-container modalFooter>
          <button
            type="button"
            (click)="closed.emit()"
            class="rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="button"
            (click)="submit()"
            class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            {{ t('common.save') }}
          </button>
        </ng-container>
      </app-modal>
    </ng-container>
  `,
})
export class DriverAssignComponent {
  private fleet = inject(FleetService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);

  @Input() open = false;

  @Input({ required: true }) set vehicle(v: Vehicle) {
    this._vehicle.set(v);
    this.selected.set(v.driverId === null ? '' : String(v.driverId));
  }
  get vehicle() {
    return this._vehicle()!;
  }
  private _vehicle = signal<Vehicle | null>(null);

  @Output() closed = new EventEmitter<void>();

  protected selected = signal<string>('');

  protected readonly activeDrivers = computed(() => this.fleet.drivers().filter((d) => d.active));
  protected readonly label = computed(() => {
    const v = this._vehicle();
    return v ? vehicleLabel(v) : '';
  });
  protected readonly nextId = computed(() => (this.selected() === '' ? null : Number(this.selected())));
  protected readonly nextDriver = computed(() => driverById(this.fleet.drivers(), this.nextId()));
  protected readonly currentDriver = computed(() =>
    driverById(this.fleet.drivers(), this._vehicle()?.driverId ?? null)
  );
  protected readonly releasedVehicle = computed(() => {
    const next = this.nextDriver();
    const vehicle = this._vehicle();
    if (!next || !vehicle) return undefined;
    if (next.vehicleId == null || next.vehicleId === vehicle.id) return undefined;
    return vehicleById(this.fleet.vehicles(), next.vehicleId);
  });

  protected submit() {
    const vehicle = this._vehicle();
    if (!vehicle) return;
    const id = this.nextId();
    this.fleet.assignDriver(vehicle.id, id);
    this.ui.notifySuccess(
      id === null
        ? this.transloco.translate('vehicles.unlinked')
        : this.transloco.translate('vehicles.linked', { name: this.nextDriver()?.name ?? '' })
    );
    this.closed.emit();
  }
}
