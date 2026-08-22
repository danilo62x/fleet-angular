import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { KIND_ICON } from '@app/components/fl/status-pill.component';
import { FleetService } from '@app/core/services/fleet.service';
import { KIND_PROFILE, KIND_SHOWCASE, flImage } from '@app/core/data/mock';
import { consumptionByKind, formatKm, formatKmL, formatLiters } from '@app/core/data/query';
import type { VehicleKind } from '@app/core/data/types';
import { usePageTitle } from '@app/core/page-title';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';

@Component({
  selector: 'app-fleet-page',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <section class="border-b border-themed">
        <div class="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 lg:px-8">
          <p class="text-xs font-semibold tracking-wider text-brand-500 uppercase">{{ t('fleetPage.eyebrow') }}</p>
          <h1 class="mx-auto mt-2 max-w-3xl text-3xl font-bold text-heading sm:text-title-md">
            {{ t('fleetPage.title') }}
          </h1>
          <p class="mx-auto mt-4 max-w-2xl text-sm text-muted sm:text-base">{{ t('fleetPage.subtitle') }}</p>
        </div>
      </section>

      <section class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div class="grid gap-8 lg:grid-cols-2">
          @for (entry of showcase(); track entry.kind) {
            <article class="surface-card overflow-hidden rounded-2xl border shadow-theme-sm">
              <img [src]="entry.image" alt="" loading="lazy" class="h-48 w-full object-cover sm:h-56" />
              <div class="p-6">
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div class="min-w-0">
                    <h2 class="flex items-center gap-2 text-xl font-bold text-heading">
                      <app-icon [name]="kindIcon(entry.kind)" [size]="20" class="text-brand-500" />
                      <span class="min-w-0 truncate">{{ t('kinds.' + entry.kind + '.name') }}</span>
                    </h2>
                    <p class="mt-1 text-sm text-muted">{{ t('kinds.' + entry.kind + '.desc') }}</p>
                  </div>
                  <span
                    class="shrink-0 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-600 dark:bg-brand-500/15 dark:text-brand-400"
                  >
                    {{ t(pl('fleetPage.inDemo', entry.count), { count: entry.count }) }}
                  </span>
                </div>

                <dl class="mt-5 grid grid-cols-2 gap-4 border-t border-themed pt-5 text-sm sm:grid-cols-4">
                  <div class="min-w-0">
                    <dt class="text-xs text-muted">{{ t('fleetPage.tank') }}</dt>
                    <dd class="mt-0.5 font-medium text-heading">{{ entry.tank }}</dd>
                  </div>
                  <div class="min-w-0">
                    <dt class="text-xs text-muted">{{ t('metrics.consumption') }}</dt>
                    <dd class="mt-0.5 font-medium text-heading">{{ entry.kmL }}</dd>
                  </div>
                  <div class="min-w-0">
                    <dt class="text-xs text-muted">{{ t('fleetPage.serviceEvery') }}</dt>
                    <dd class="mt-0.5 font-medium text-heading">{{ entry.serviceKm }}</dd>
                  </div>
                  <div class="min-w-0">
                    <dt class="text-xs text-muted">{{ t('fleetPage.fuelType') }}</dt>
                    <dd class="mt-0.5 font-medium text-heading">
                      {{ entry.diesel ? t('fleetPage.diesel') : t('fleetPage.gasoline') }}
                    </dd>
                  </div>
                </dl>

                <ul class="mt-5 space-y-2">
                  @for (p of specs; track p) {
                    <li class="flex items-start gap-2.5 text-sm text-body">
                      <app-icon name="check" [size]="14" class="mt-1 shrink-0 text-success-600" />
                      <span class="min-w-0">{{ t('kinds.' + entry.kind + '.specs.' + p) }}</span>
                    </li>
                  }
                </ul>
              </div>
            </article>
          }
        </div>
      </section>

      <section class="surface-card border-y border-themed">
        <div class="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div class="grid gap-8 lg:grid-cols-3">
            @for (k of notes; track k) {
              <div class="min-w-0">
                <h3 class="text-base font-semibold text-heading">{{ t('fleetPage.notes.' + k + '.title') }}</h3>
                <p class="mt-1.5 text-sm text-muted">{{ t('fleetPage.notes.' + k + '.desc') }}</p>
              </div>
            }
          </div>
        </div>
      </section>

      <section class="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 lg:px-8">
        <h2 class="text-2xl font-bold text-heading">{{ t('fleetPage.ctaTitle') }}</h2>
        <p class="mx-auto mt-3 max-w-xl text-sm text-muted">{{ t('fleetPage.ctaDesc') }}</p>
        <div class="mt-8 flex flex-wrap justify-center gap-3">
          <a
            routerLink="/precos"
            class="inline-flex h-12 items-center gap-2 rounded-lg bg-brand-500 px-6 text-sm font-semibold text-white transition hover:bg-brand-600"
          >
            {{ t('nav.pricing') }}
            <app-icon name="arrow-right" [size]="18" />
          </a>
          <a
            routerLink="/contato"
            class="inline-flex h-12 items-center rounded-lg border border-themed px-6 text-sm font-semibold text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            {{ t('nav.contact') }}
          </a>
        </div>
      </section>
    </ng-container>
  `,
})
export class FleetPageComponent {
  private fleet = inject(FleetService);
  private lang = activeLang();

  protected pl = usePlural();
  protected readonly specs = ['a', 'b', 'c'];
  protected readonly notes = ['mixed', 'documents', 'scale'];

  constructor() {
    usePageTitle('fleetPage.title');
  }

  private readonly active = computed(() => this.fleet.vehicles().filter((v) => v.state !== 'vendido'));
  private readonly byKind = computed(() => consumptionByKind(this.fleet.fuels(), this.active()));

  protected readonly showcase = computed(() => {
    const lang = this.lang();
    const active = this.active();
    const byKind = this.byKind();
    return KIND_SHOWCASE.map((entry) => {
      const profile = KIND_PROFILE[entry.kind];
      return {
        kind: entry.kind,
        image: flImage(entry.seed, 900, 500),
        count: active.filter((v) => v.kind === entry.kind).length,
        tank: formatLiters(profile.tank, lang),
        kmL: formatKmL(byKind.find((b) => b.kind === entry.kind)?.kmL ?? null, lang),
        serviceKm: formatKm(profile.serviceKm, lang),
        diesel: profile.diesel,
      };
    });
  });

  protected kindIcon(kind: VehicleKind) {
    return KIND_ICON[kind];
  }
}
