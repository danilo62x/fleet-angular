import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, inject, signal } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { formatCurrency, formatDate } from '@app/lib/format';
import { FleetService } from '@app/core/services/fleet.service';
import { formatKm, formatKmL, formatLiters, fuelCost, vehicleById } from '@app/core/data/query';
import type { ConsumptionRow } from '@app/core/data/types';
import { activeLang } from '@app/lib/lang';

/**
 * Extrato de abastecimento com o consumo calculado. A conta é sempre
 * `(hodômetro atual − hodômetro do cheio anterior) / litros da janela`:
 * abastecimento parcial não fecha nada, só acumula litros para o próximo cheio.
 */
@Component({
  selector: 'fl-consumption-table',
  standalone: true,
  imports: [TranslocoModule, IconComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (rows.length === 0) {
        <app-empty-state icon="fuel" [title]="t('fuel.emptyTitle')" [description]="t('fuel.emptyDesc')" />
      } @else {
        <div class="overflow-x-auto">
          <table [class]="'w-full text-left text-sm ' + (showVehicle ? 'min-w-[840px]' : 'min-w-[720px]')">
            <thead>
              <tr class="border-b border-themed">
                <th class="py-2.5 pr-4 font-medium text-muted">{{ t('fuel.date') }}</th>
                @if (showVehicle) {
                  <th class="px-4 py-2.5 font-medium text-muted">{{ t('fuel.vehicle') }}</th>
                }
                <th class="px-4 py-2.5 font-medium text-muted">{{ t('vehicles.odometer') }}</th>
                <th class="px-4 py-2.5 font-medium text-muted">{{ t('fuel.liters') }}</th>
                <th class="px-4 py-2.5 font-medium text-muted">{{ t('fuel.total') }}</th>
                @if (showStation) {
                  <th class="px-4 py-2.5 font-medium text-muted">{{ t('fuel.station') }}</th>
                }
                <th class="px-4 py-2.5 font-medium text-muted">{{ t('metrics.consumption') }}</th>
                @if (removable) {
                  <th class="py-2.5 pl-4"></th>
                }
              </tr>
            </thead>
            <tbody>
              @for (row of ordered(); track row.fuel.id) {
                <tr class="border-b border-themed last:border-0">
                  <td class="py-3 pr-4 whitespace-nowrap text-body">{{ date(row.fuel.at) }}</td>
                  @if (showVehicle) {
                    <td class="px-4 py-3 whitespace-nowrap font-medium text-heading">{{ plate(row.fuel.vehicleId) }}</td>
                  }
                  <td class="px-4 py-3 whitespace-nowrap text-body">{{ km(row.fuel.odometer) }}</td>
                  <td class="px-4 py-3 whitespace-nowrap">
                    <span class="text-body">{{ liters(row.fuel.liters) }}</span>
                    @if (row.partial) {
                      <span
                        class="ml-2 inline-flex items-center gap-1 rounded-full bg-warning-50 px-2 py-0.5 text-[11px] font-medium text-warning-700 dark:bg-warning-500/15 dark:text-warning-500"
                        >{{ t('fuel.partial') }}</span
                      >
                    } @else {
                      <span
                        class="ml-2 inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300"
                        >{{ t('fuel.full') }}</span
                      >
                    }
                  </td>
                  <td class="px-4 py-3 whitespace-nowrap text-body">{{ cost(row) }}</td>
                  @if (showStation) {
                    <td class="max-w-[200px] truncate px-4 py-3 text-muted" [title]="row.fuel.station">
                      {{ row.fuel.station }}
                    </td>
                  }
                  <td class="px-4 py-3 whitespace-nowrap">
                    @if (row.kmL !== null) {
                      <span class="font-medium text-heading">{{ kmL(row.kmL) }}</span>
                    } @else {
                      <span
                        class="inline-flex items-center gap-1 text-xs text-muted"
                        [title]="row.partial ? t('fuel.partialHint') : t('fuel.noPreviousFull')"
                      >
                        <app-icon name="info" [size]="13" />
                        {{ row.partial ? t('fuel.accumulating') : t('fuel.noBaseline') }}
                      </span>
                    }
                    @if (row.kmL !== null && row.km !== null) {
                      <span class="block text-[11px] text-muted">
                        {{ t('fuel.window', { km: km(row.km), liters: liters(row.liters) }) }}
                      </span>
                    }
                  </td>
                  @if (removable) {
                    <td class="py-3 pl-4 text-right">
                      <button
                        type="button"
                        (click)="removed.emit(row.fuel.id)"
                        class="text-gray-400 transition hover:text-error-500"
                        [attr.aria-label]="t('common.delete')"
                      >
                        <app-icon name="trash" [size]="16" />
                      </button>
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </ng-container>
  `,
})
export class ConsumptionTableComponent {
  private fleet = inject(FleetService);
  private lang = activeLang();

  @Input({ required: true }) set rows(v: ConsumptionRow[]) {
    this._rows.set(v);
  }
  get rows() {
    return this._rows();
  }
  private _rows = signal<ConsumptionRow[]>([]);

  /** Mostra a coluna do posto (na ficha do veículo há espaço; na lista, não). */
  @Input() showStation = true;
  /** Mostra a placa — a lista geral mistura veículos. */
  @Input() showVehicle = false;
  /** Habilita a coluna de remover. */
  @Input() removable = false;

  @Output() removed = new EventEmitter<number>();

  // Do mais recente para o mais antigo — a leitura natural do extrato.
  protected readonly ordered = computed(() => this._rows().slice().reverse());

  protected date(iso: string) {
    return formatDate(iso, this.lang());
  }
  protected km(value: number) {
    return formatKm(value, this.lang());
  }
  protected liters(value: number) {
    return formatLiters(value, this.lang());
  }
  protected kmL(value: number | null) {
    return formatKmL(value, this.lang());
  }
  protected cost(row: ConsumptionRow) {
    return formatCurrency(fuelCost(row.fuel), this.lang());
  }
  protected plate(vehicleId: number) {
    return vehicleById(this.fleet.vehicles(), vehicleId)?.plate ?? '—';
  }
}
