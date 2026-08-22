import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { FilterBarComponent } from '@app/components/ui/filter-bar.component';
import { FilterSelectComponent } from '@app/components/ui/filter-select.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { AvatarComponent } from '@app/components/ui/avatar.component';
import { KpiCardComponent } from '@app/components/fl/kpi-card.component';
import { TripStatusPillComponent } from '@app/components/fl/status-pill.component';
import { TripCloseDialogComponent, TripStartDialogComponent } from '@app/components/fl/trip-dialog.component';
import { FleetService } from '@app/core/services/fleet.service';
import { CHECKLIST_IN, CHECKLIST_OUT } from '@app/core/data/mock';
import { driverById, formatKm, tripKm, tripStatus, vehicleById } from '@app/core/data/query';
import { formatDate } from '@app/lib/format';
import type { Trip } from '@app/core/data/types';
import { usePageTitle } from '@app/core/page-title';
import { activeLang } from '@app/lib/lang';

@Component({
  selector: 'app-trips-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    FilterBarComponent,
    FilterSelectComponent,
    EmptyStateComponent,
    IconComponent,
    AvatarComponent,
    KpiCardComponent,
    TripStatusPillComponent,
    TripStartDialogComponent,
    TripCloseDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header [title]="t('trips.title')" [subtitle]="t('trips.subtitle')">
        <button
          type="button"
          (click)="starting.set(true)"
          class="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="plus" [size]="16" />
          {{ t('trips.new') }}
        </button>
      </app-page-header>

      <div class="mb-5 grid gap-4 sm:grid-cols-3">
        <fl-kpi-card [title]="t('trips.kpi.total')" [value]="fleet.trips().length" icon="route" accent="brand" />
        <fl-kpi-card
          [title]="t('trips.kpi.running')"
          [value]="running()"
          icon="clock"
          accent="warning"
          [hint]="t('trips.kpi.runningHint')"
        />
        <fl-kpi-card [title]="t('trips.kpi.km')" [value]="totalKm()" icon="gauge" accent="success" />
      </div>

      <app-filter-bar
        [search]="search()"
        (searchChange)="search.set($event)"
        [searchPlaceholder]="t('trips.searchPlaceholder')"
      >
        <app-filter-select [value]="status()" (valueChange)="status.set($any($event))" [label]="t('common.status')">
          <option value="todos">{{ t('common.all') }}</option>
          <option value="em-curso">{{ t('tripStatuses.em-curso') }}</option>
          <option value="concluida">{{ t('tripStatuses.concluida') }}</option>
        </app-filter-select>
        <app-filter-select
          [value]="vehicleFilter()"
          (valueChange)="vehicleFilter.set($event)"
          [label]="t('trips.vehicle')"
        >
          <option value="todos">{{ t('common.all') }}</option>
          @for (v of fleet.vehicles(); track v.id) {
            <option [value]="v.id">{{ v.plate }}</option>
          }
        </app-filter-select>
      </app-filter-bar>

      @if (filtered().length === 0) {
        <div class="surface-card rounded-2xl border">
          <app-empty-state icon="route" [title]="t('trips.emptyTitle')" [description]="t('trips.emptyDesc')" />
        </div>
      } @else {
        <div class="surface-card overflow-hidden rounded-2xl border">
          <div class="overflow-x-auto">
            <table class="w-full min-w-[960px] text-left text-sm">
              <thead>
                <tr class="border-b border-themed">
                  <th class="px-5 py-3 font-medium text-muted">{{ t('trips.route') }}</th>
                  <th class="px-5 py-3 font-medium text-muted">{{ t('trips.vehicle') }}</th>
                  <th class="px-5 py-3 font-medium text-muted">{{ t('trips.driver') }}</th>
                  <th class="px-5 py-3 font-medium text-muted">{{ t('trips.cargo') }}</th>
                  <th class="px-5 py-3 font-medium text-muted">{{ t('trips.km') }}</th>
                  <th class="px-5 py-3 font-medium text-muted">{{ t('trips.checklists') }}</th>
                  <th class="px-5 py-3 font-medium text-muted">{{ t('common.status') }}</th>
                  <th class="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody>
                @for (trip of filtered(); track trip.id) {
                  <tr class="border-b border-themed last:border-0 hover:bg-gray-50 dark:hover:bg-white/5">
                    <td class="px-5 py-3">
                      <p class="font-medium text-heading">{{ trip.origin }} → {{ trip.destination }}</p>
                      <p class="text-xs text-muted">{{ date(trip.startAt) }}</p>
                    </td>
                    <td class="px-5 py-3">
                      @if (vehicleOf(trip.vehicleId); as vehicle) {
                        <a [routerLink]="['/app/veiculos', vehicle.slug]" class="text-brand-500 hover:text-brand-600">{{
                          vehicle.plate
                        }}</a>
                      } @else {
                        —
                      }
                    </td>
                    <td class="max-w-[180px] px-5 py-3">
                      <span class="flex items-center gap-2">
                        @if (driverOf(trip.driverId); as driver) {
                          <app-avatar [src]="driver.avatar" [name]="driver.name" size="xs" />
                          <span class="min-w-0 truncate text-body">{{ driver.name }}</span>
                        } @else {
                          <span class="min-w-0 truncate text-body">—</span>
                        }
                      </span>
                    </td>
                    <td class="px-5 py-3 text-body">{{ t('cargo.' + trip.cargo) }}</td>
                    <td class="px-5 py-3 whitespace-nowrap text-body">
                      @if (kmOf(trip) !== null) {
                        {{ km(kmOf(trip)!) }}
                      } @else {
                        <span class="text-muted">—</span>
                      }
                    </td>
                    <td class="px-5 py-3 whitespace-nowrap">
                      <span class="flex items-center gap-3 text-xs">
                        <span class="inline-flex items-center gap-1 text-muted" [title]="t('trips.checklistOut')">
                          <app-icon name="upload" [size]="13" />
                          {{ outDone(trip) }}/{{ checklistOut.length }}
                        </span>
                        <span
                          [class]="
                            'inline-flex items-center gap-1 ' +
                            (inDone(trip) === checklistIn.length ? 'text-success-600' : 'text-warning-600')
                          "
                          [title]="t('trips.checklistIn')"
                        >
                          <app-icon name="download" [size]="13" />
                          {{ inDone(trip) }}/{{ checklistIn.length }}
                        </span>
                      </span>
                    </td>
                    <td class="px-5 py-3"><fl-trip-status-pill [status]="statusOf(trip)" /></td>
                    <td class="px-5 py-3 text-right whitespace-nowrap">
                      @if (statusOf(trip) === 'em-curso') {
                        <button
                          type="button"
                          (click)="closing.set(trip.id)"
                          class="rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-brand-600"
                        >
                          {{ t('trips.close') }}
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

      <p class="mt-4 flex items-start gap-2 text-xs text-muted">
        <app-icon name="info" [size]="14" class="mt-0.5 shrink-0" />
        <span class="min-w-0">{{ t('trips.checklistBlocks') }}</span>
      </p>

      <fl-trip-start-dialog [open]="starting()" (closed)="starting.set(false)" />
      <fl-trip-close-dialog [open]="closing() !== null" [tripId]="closing()" (closed)="closing.set(null)" />
    </ng-container>
  `,
})
export class TripsPageComponent {
  fleet = inject(FleetService);
  private lang = activeLang();

  protected readonly checklistOut = CHECKLIST_OUT;
  protected readonly checklistIn = CHECKLIST_IN;

  protected readonly status = signal<'todos' | 'em-curso' | 'concluida'>('todos');
  protected readonly vehicleFilter = signal('todos');
  protected readonly search = signal('');
  protected readonly starting = signal(false);
  protected readonly closing = signal<number | null>(null);

  constructor() {
    usePageTitle('appNav.trips');
  }

  protected readonly filtered = computed(() => {
    const term = this.search().trim().toLowerCase();
    const status = this.status();
    const vehicleFilter = this.vehicleFilter();
    return this.fleet.trips().filter((trip) => {
      if (status !== 'todos' && tripStatus(trip) !== status) return false;
      if (vehicleFilter !== 'todos' && String(trip.vehicleId) !== vehicleFilter) return false;
      if (!term) return true;
      return `${trip.origin} ${trip.destination}`.toLowerCase().includes(term);
    });
  });

  protected readonly running = computed(
    () => this.fleet.trips().filter((trip) => tripStatus(trip) === 'em-curso').length
  );
  protected readonly totalKm = computed(() =>
    formatKm(
      this.fleet.trips().reduce((sum, trip) => sum + (tripKm(trip) ?? 0), 0),
      this.lang()
    )
  );

  protected statusOf(trip: Trip) {
    return tripStatus(trip);
  }
  protected kmOf(trip: Trip) {
    return tripKm(trip);
  }
  protected outDone(trip: Trip) {
    return CHECKLIST_OUT.filter((i) => trip.checklistOut.includes(i)).length;
  }
  protected inDone(trip: Trip) {
    return CHECKLIST_IN.filter((i) => trip.checklistIn.includes(i)).length;
  }
  protected vehicleOf(id: number) {
    return vehicleById(this.fleet.vehicles(), id);
  }
  protected driverOf(id: number) {
    return driverById(this.fleet.drivers(), id);
  }
  protected km(value: number) {
    return formatKm(value, this.lang());
  }
  protected date(iso: string) {
    return formatDate(iso, this.lang());
  }
}
