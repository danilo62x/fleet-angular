import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { KindBadgeComponent, VehicleStatePillComponent } from './status-pill.component';
import { flImage } from '@app/core/data/mock';
import { formatKm, formatKmL } from '@app/core/data/query';
import type { Driver, Vehicle } from '@app/core/data/types';
import { activeLang } from '@app/lib/lang';

@Component({
  selector: 'fl-vehicle-card',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent, KindBadgeComponent, VehicleStatePillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a
      *transloco="let t"
      [routerLink]="['/app/veiculos', vehicle.slug]"
      class="surface-card group flex flex-col overflow-hidden rounded-2xl border shadow-theme-sm transition hover:border-brand-300"
    >
      <div class="relative h-40 w-full overflow-hidden">
        <img
          [src]="photo()"
          [alt]="vehicle.brand + ' ' + vehicle.model"
          loading="lazy"
          class="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        <span class="absolute top-3 left-3">
          <fl-vehicle-state-pill [state]="vehicle.state" />
        </span>
      </div>

      <div class="flex flex-1 flex-col p-4">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <p class="truncate text-base font-semibold text-heading">{{ vehicle.plate }}</p>
            <p class="truncate text-sm text-muted">{{ vehicle.brand }} {{ vehicle.model }} · {{ vehicle.year }}</p>
          </div>
          <fl-kind-badge [kind]="vehicle.kind" />
        </div>

        <dl class="mt-4 grid grid-cols-2 gap-3 text-xs">
          <div class="min-w-0">
            <dt class="text-muted">{{ t('vehicles.odometer') }}</dt>
            <dd class="mt-0.5 truncate font-medium text-heading">{{ odometer() }}</dd>
          </div>
          <div class="min-w-0">
            <dt class="text-muted">{{ t('metrics.consumption') }}</dt>
            <dd class="mt-0.5 truncate font-medium text-heading">{{ consumption() }}</dd>
          </div>
        </dl>

        <div class="mt-4 flex items-center gap-2 border-t border-themed pt-3 text-xs text-muted">
          <app-icon name="user" [size]="14" />
          <span class="min-w-0 truncate">{{ driver ? driver.name : t('vehicles.noDriver') }}</span>
        </div>
      </div>
    </a>
  `,
})
export class VehicleCardComponent {
  @Input({ required: true }) vehicle!: Vehicle;
  @Input() driver?: Driver;
  @Input() kmL: number | null = null;

  private lang = activeLang();

  protected photo() {
    return flImage(this.vehicle.seeds[0], 640, 400);
  }
  protected odometer() {
    return formatKm(this.vehicle.odometer, this.lang());
  }
  protected consumption() {
    return formatKmL(this.kmL, this.lang());
  }
}
