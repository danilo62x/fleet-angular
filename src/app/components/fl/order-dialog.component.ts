import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ModalComponent } from '@app/components/ui/modal.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { FleetService } from '@app/core/services/fleet.service';
import { UiService } from '@app/core/services/ui.service';
import { CORRECTIVE_ITEMS, KIND_PROFILE, PREVENTIVE_ITEMS } from '@app/core/data/mock';
import { formatKm, vehicleById, vehicleLabel } from '@app/core/data/query';
import type { Maintenance, MaintenanceKind } from '@app/core/data/types';
import { activeLang } from '@app/lib/lang';

const CONTROL =
  'focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body placeholder:text-muted';

/** Abrir ordem de serviço. */
@Component({
  selector: 'fl-order-open-dialog',
  standalone: true,
  imports: [FormsModule, TranslocoModule, ModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-modal
        [open]="open"
        [title]="t('maintenance.new')"
        [subtitle]="subtitle()"
        size="lg"
        [hasFooter]="true"
        (closed)="closed.emit()"
      >
        <form id="order-form" (ngSubmit)="submit()" class="space-y-4">
          @if (vehicleId === undefined) {
            <div>
              <label class="mb-1.5 block text-sm font-medium text-heading" for="order-vehicle">{{
                t('maintenance.vehicle')
              }}</label>
              <select
                id="order-vehicle"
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
          }

          <div class="grid gap-4 sm:grid-cols-2">
            <div class="min-w-0">
              <label class="mb-1.5 block text-sm font-medium text-heading" for="order-kind">{{
                t('maintenance.kind')
              }}</label>
              <select
                id="order-kind"
                name="kind"
                [ngModel]="kind()"
                (ngModelChange)="onKind($event)"
                [class]="control"
              >
                <option value="preventiva">{{ t('maintenanceKinds.preventiva') }}</option>
                <option value="corretiva">{{ t('maintenanceKinds.corretiva') }}</option>
              </select>
            </div>

            <div class="min-w-0">
              <label class="mb-1.5 block text-sm font-medium text-heading" for="order-item">{{
                t('maintenance.item')
              }}</label>
              <select
                id="order-item"
                name="item"
                [ngModel]="item()"
                (ngModelChange)="item.set($event)"
                [class]="control"
              >
                @for (i of items(); track i) {
                  <option [value]="i">{{ t('maintenanceItems.' + i) }}</option>
                }
              </select>
            </div>

            <div class="min-w-0">
              <label class="mb-1.5 block text-sm font-medium text-heading" for="order-workshop">{{
                t('maintenance.workshop')
              }}</label>
              <input
                id="order-workshop"
                name="workshop"
                [ngModel]="workshop()"
                (ngModelChange)="workshop.set($event)"
                [placeholder]="t('maintenance.workshopPlaceholder')"
                [class]="control"
              />
            </div>

            <div class="min-w-0">
              <label class="mb-1.5 block text-sm font-medium text-heading" for="order-cost">{{
                t('maintenance.cost')
              }}</label>
              <input
                id="order-cost"
                type="number"
                min="0"
                step="0.01"
                name="cost"
                [ngModel]="cost()"
                (ngModelChange)="cost.set($event)"
                [class]="control"
              />
            </div>
          </div>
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
            form="order-form"
            class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            {{ t('maintenance.open') }}
          </button>
        </ng-container>
      </app-modal>
    </ng-container>
  `,
})
export class OrderOpenDialogComponent {
  private fleet = inject(FleetService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);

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
  protected readonly selectable = computed(() => this.fleet.vehicles().filter((v) => v.state !== 'vendido'));

  protected vid = signal('');
  protected kind = signal<MaintenanceKind>('preventiva');
  protected item = signal<string>(PREVENTIVE_ITEMS[0]);
  protected workshop = signal('');
  protected cost = signal('');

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
  protected readonly items = computed<readonly string[]>(() =>
    this.kind() === 'preventiva' ? PREVENTIVE_ITEMS : CORRECTIVE_ITEMS
  );

  protected label(id: number) {
    const v = vehicleById(this.fleet.vehicles(), id);
    return v ? vehicleLabel(v) : '';
  }

  protected onKind(next: MaintenanceKind) {
    this.kind.set(next);
    this.item.set(next === 'preventiva' ? PREVENTIVE_ITEMS[0] : CORRECTIVE_ITEMS[0]);
  }

  protected submit() {
    const vehicle = this.vehicle();
    if (!vehicle) return;
    const items = this.items();
    this.fleet.openOrder({
      vehicleId: vehicle.id,
      kind: this.kind(),
      item: items.includes(this.item()) ? this.item() : items[0],
      workshop: this.workshop().trim() || this.transloco.translate('maintenance.ownWorkshop'),
      cost: Number(this.cost()) || 0,
      odometer: vehicle.odometer,
    });
    this.ui.notifySuccess(this.transloco.translate('maintenance.created'));
    this.workshop.set('');
    this.cost.set('');
    this.closed.emit();
  }
}

/**
 * Concluir a ordem. Se for preventiva, o próximo vencimento é definido aqui —
 * é dele que sai o alerta por km e por data.
 */
@Component({
  selector: 'fl-order-complete-dialog',
  standalone: true,
  imports: [FormsModule, TranslocoModule, ModalComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (order) {
        <app-modal
          [open]="open"
          [title]="t('maintenance.complete')"
          [subtitle]="subtitle()"
          [hasFooter]="true"
          (closed)="closed.emit()"
        >
          <form id="order-complete-form" (ngSubmit)="submit()" class="space-y-4">
            <p class="text-sm text-muted">
              {{ t('maintenance.completeHint', { item: t('maintenanceItems.' + order.item) }) }}
            </p>

            <div>
              <label class="mb-1.5 block text-sm font-medium text-heading" for="complete-cost">{{
                t('maintenance.cost')
              }}</label>
              <input
                id="complete-cost"
                type="number"
                min="0"
                step="0.01"
                name="cost"
                [ngModel]="cost()"
                (ngModelChange)="cost.set($event)"
                [placeholder]="String(order.cost)"
                [class]="control"
              />
            </div>

            @if (preventive()) {
              <div class="grid gap-4 sm:grid-cols-2">
                <div class="min-w-0">
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="complete-next-km">{{
                    t('maintenance.nextKm')
                  }}</label>
                  <input
                    id="complete-next-km"
                    type="number"
                    min="0"
                    name="nextKm"
                    [ngModel]="nextKm()"
                    (ngModelChange)="nextKm.set($event)"
                    [placeholder]="String(suggestedKm())"
                    [class]="control"
                  />
                  <p class="mt-1 text-xs text-muted">{{ km(suggestedKm()) }}</p>
                </div>
                <div class="min-w-0">
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="complete-next-at">{{
                    t('maintenance.nextAt')
                  }}</label>
                  <input
                    id="complete-next-at"
                    type="date"
                    name="nextAt"
                    [ngModel]="nextAt()"
                    (ngModelChange)="nextAt.set($event)"
                    [class]="control"
                  />
                  <p class="mt-1 text-xs text-muted">{{ t('maintenance.nextAtHint') }}</p>
                </div>
              </div>
            }

            <p
              class="flex items-start gap-2 rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-700 dark:bg-brand-500/10 dark:text-brand-300"
            >
              <app-icon name="info" [size]="14" class="mt-0.5 shrink-0" />
              <span class="min-w-0">{{ t('maintenance.planExplainer') }}</span>
            </p>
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
              form="order-complete-form"
              class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              {{ t('maintenance.confirmComplete') }}
            </button>
          </ng-container>
        </app-modal>
      }
    </ng-container>
  `,
})
export class OrderCompleteDialogComponent {
  private fleet = inject(FleetService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  @Input() open = false;

  @Input() set order(v: Maintenance | null) {
    this._order.set(v);
  }
  get order() {
    return this._order();
  }
  private _order = signal<Maintenance | null>(null);

  @Output() closed = new EventEmitter<void>();

  protected readonly control = CONTROL;
  protected readonly String = String;

  protected cost = signal('');
  protected nextKm = signal('');
  protected nextAt = signal('');

  protected readonly vehicle = computed(() => {
    const o = this._order();
    return o ? vehicleById(this.fleet.vehicles(), o.vehicleId) : undefined;
  });
  protected readonly subtitle = computed(() => {
    const v = this.vehicle();
    return v ? vehicleLabel(v) : undefined;
  });
  protected readonly preventive = computed(() => this._order()?.kind === 'preventiva');
  protected readonly suggestedKm = computed(() => {
    const v = this.vehicle();
    return v ? v.odometer + KIND_PROFILE[v.kind].serviceKm : 0;
  });

  protected km(value: number) {
    return formatKm(value, this.lang());
  }

  private suggestedAt(): Date {
    const d = new Date();
    d.setMonth(d.getMonth() + 6);
    return d;
  }

  protected submit() {
    const order = this._order();
    if (!order) return;
    const preventive = this.preventive();
    this.fleet.completeOrder(order.id, {
      cost: Number(this.cost()) || order.cost,
      nextKm: preventive ? Number(this.nextKm()) || this.suggestedKm() : null,
      nextAt: preventive
        ? new Date(this.nextAt() || this.suggestedAt().toISOString().slice(0, 10)).toISOString()
        : null,
    });
    this.ui.notifySuccess(this.transloco.translate('maintenance.completed'));
    this.cost.set('');
    this.nextKm.set('');
    this.nextAt.set('');
    this.closed.emit();
  }
}
