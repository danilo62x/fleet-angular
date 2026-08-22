import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { AvatarComponent } from '@app/components/ui/avatar.component';
import { KIND_ICON } from '@app/components/fl/status-pill.component';
import { FleetService } from '@app/core/services/fleet.service';
import { PLANS, TESTIMONIALS, flImage } from '@app/core/data/mock';
import { countByKind, fleetConsumption, formatKm, formatKmL, totalOdometer } from '@app/core/data/query';
import { formatCurrency, formatNumber } from '@app/lib/format';
import type { VehicleKind } from '@app/core/data/types';
import { usePageTitle } from '@app/core/page-title';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';

const CONTROLS = [
  { key: 'vehicles', icon: 'truck' },
  { key: 'drivers', icon: 'id-card' },
  { key: 'trips', icon: 'route' },
  { key: 'maintenance', icon: 'wrench' },
  { key: 'fuel', icon: 'fuel' },
  { key: 'fines', icon: 'ticket' },
];

const STEPS = [
  { key: 'register', icon: 'plus-circle' },
  { key: 'record', icon: 'clipboard-check' },
  { key: 'watch', icon: 'bell' },
  { key: 'decide', icon: 'bar-chart' },
];

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent, AvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <!-- Hero -->
      <section class="relative overflow-hidden bg-gradient-to-br from-brand-600 via-brand-500 to-brand-700">
        <div class="absolute inset-0 opacity-30">
          <div class="absolute -top-24 -right-24 h-96 w-96 rounded-full bg-white/20 blur-3xl"></div>
          <div class="absolute -bottom-32 -left-24 h-96 w-96 rounded-full bg-brand-900/40 blur-3xl"></div>
        </div>
        <div class="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 md:py-28 lg:px-8">
          <div class="grid items-center gap-12 lg:grid-cols-2">
            <div class="min-w-0">
              <span
                class="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white"
              >
                <app-icon name="gauge" [size]="14" />
                {{ t('home.hero.badge') }}
              </span>
              <h1 class="mt-5 text-3xl leading-tight font-bold text-white sm:text-title-md lg:text-title-lg">
                {{ t('home.hero.title') }}
              </h1>
              <p class="mt-5 max-w-xl text-base text-white/85 sm:text-lg">{{ t('home.hero.subtitle') }}</p>

              <div class="mt-8 flex flex-wrap gap-3">
                <a
                  routerLink="/login"
                  class="inline-flex h-12 items-center gap-2 rounded-lg bg-white px-6 text-sm font-semibold text-brand-600 transition hover:bg-brand-50"
                >
                  <app-icon name="log-in" [size]="18" />
                  {{ t('home.hero.demo') }}
                </a>
                <a
                  routerLink="/precos"
                  class="inline-flex h-12 items-center gap-2 rounded-lg border border-white/40 px-6 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  {{ t('home.hero.plans') }}
                  <app-icon name="arrow-right" [size]="18" />
                </a>
              </div>

              <div class="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 text-sm text-white/85">
                <span class="inline-flex items-center gap-2">
                  <app-icon name="check-circle" [size]="16" />
                  {{ t('home.hero.noInstall') }}
                </span>
                <span class="inline-flex items-center gap-2">
                  <app-icon name="shield-check" [size]="16" />
                  {{ t('home.hero.lgpd') }}
                </span>
              </div>
            </div>

            <div class="relative min-w-0">
              <img
                [src]="heroImage"
                alt=""
                class="h-64 w-full rounded-3xl object-cover shadow-theme-xl sm:h-80 lg:h-96"
              />
              <div
                class="surface-card absolute -bottom-6 right-4 left-4 rounded-2xl border p-4 shadow-theme-lg sm:right-auto sm:left-8 sm:w-64"
              >
                <p class="text-xs text-muted">{{ t('metrics.consumption') }}</p>
                <p class="mt-1 text-title-sm font-bold text-heading">{{ consumption() }}</p>
                <p class="mt-1 text-xs text-muted">{{ t('home.hero.consumptionHint') }}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Números da operação -->
      <section class="surface-card border-y border-themed">
        <div class="mx-auto max-w-7xl px-4 py-14 pt-16 sm:px-6 lg:px-8">
          <div class="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            @for (item of numbers(); track item.label) {
              <div class="min-w-0 text-center">
                <p class="text-title-sm font-bold break-words text-brand-500">{{ item.value }}</p>
                <p class="mt-1 text-sm text-muted">{{ t(item.label) }}</p>
              </div>
            }
          </div>
        </div>
      </section>

      <!-- O que o sistema controla -->
      <section class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div class="mx-auto max-w-2xl text-center">
          <p class="text-xs font-semibold tracking-wider text-brand-500 uppercase">{{ t('home.controls.eyebrow') }}</p>
          <h2 class="mt-1 text-2xl font-bold text-heading sm:text-title-sm">{{ t('home.controls.title') }}</h2>
          <p class="mt-3 text-sm text-muted">{{ t('home.controls.subtitle') }}</p>
        </div>
        <div class="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          @for (c of controls; track c.key) {
            <div class="surface-card rounded-2xl border p-5 shadow-theme-sm">
              <span
                class="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15"
              >
                <app-icon [name]="c.icon" [size]="20" />
              </span>
              <h3 class="mt-4 text-base font-semibold text-heading">{{ t('home.controls.' + c.key + '.title') }}</h3>
              <p class="mt-1.5 text-sm text-muted">{{ t('home.controls.' + c.key + '.desc') }}</p>
            </div>
          }
        </div>
      </section>

      <!-- Tipos atendidos -->
      <section class="surface-card border-y border-themed">
        <div class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div class="flex flex-wrap items-end justify-between gap-3">
            <div class="min-w-0">
              <p class="text-xs font-semibold tracking-wider text-brand-500 uppercase">{{ t('home.kinds.eyebrow') }}</p>
              <h2 class="mt-1 text-2xl font-bold text-heading">{{ t('home.kinds.title') }}</h2>
            </div>
            <a routerLink="/frota" class="inline-flex items-center gap-1.5 text-sm font-medium text-brand-500">
              {{ t('home.kinds.all') }}
              <app-icon name="arrow-right" [size]="16" />
            </a>
          </div>
          <div class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            @for (k of kinds(); track k.kind) {
              <a routerLink="/frota" class="rounded-2xl border border-themed p-5 transition hover:border-brand-300">
                <span
                  class="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15"
                >
                  <app-icon [name]="kindIcon(k.kind)" [size]="22" />
                </span>
                <h3 class="mt-4 text-base font-semibold text-heading">{{ t('kinds.' + k.kind + '.name') }}</h3>
                <p class="mt-1 text-sm text-muted">
                  {{ t(pl('home.kinds.count', k.count), { count: k.count }) }}
                </p>
              </a>
            }
          </div>
        </div>
      </section>

      <!-- Como funciona -->
      <section class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div class="mx-auto max-w-2xl text-center">
          <p class="text-xs font-semibold tracking-wider text-brand-500 uppercase">{{ t('home.steps.eyebrow') }}</p>
          <h2 class="mt-1 text-2xl font-bold text-heading sm:text-title-sm">{{ t('home.steps.title') }}</h2>
        </div>
        <ol class="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          @for (s of steps; track s.key; let i = $index) {
            <li class="relative rounded-2xl border border-themed p-5">
              <span class="flex h-10 w-10 items-center justify-center rounded-full bg-brand-500 text-sm font-bold text-white">
                {{ i + 1 }}
              </span>
              <h3 class="mt-4 flex items-center gap-2 text-base font-semibold text-heading">
                <app-icon [name]="s.icon" [size]="18" class="text-brand-500" />
                <span class="min-w-0 truncate">{{ t('home.steps.' + s.key + '.title') }}</span>
              </h3>
              <p class="mt-1.5 text-sm text-muted">{{ t('home.steps.' + s.key + '.desc') }}</p>
            </li>
          }
        </ol>
      </section>

      <!-- Depoimentos -->
      <section class="surface-card border-y border-themed">
        <div class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div class="mx-auto max-w-2xl text-center">
            <p class="text-xs font-semibold tracking-wider text-brand-500 uppercase">
              {{ t('home.testimonials.eyebrow') }}
            </p>
            <h2 class="mt-1 text-2xl font-bold text-heading sm:text-title-sm">{{ t('home.testimonials.title') }}</h2>
          </div>
          <div class="mt-10 grid gap-6 lg:grid-cols-3">
            @for (item of testimonials; track item.id) {
              <figure class="rounded-2xl border border-themed p-6">
                <app-icon name="quote" [size]="22" class="text-brand-300" />
                <blockquote class="mt-3 text-sm leading-relaxed text-body">
                  {{ t('home.testimonials.' + item.key + '.text') }}
                </blockquote>
                <figcaption class="mt-5 flex items-center gap-3">
                  <app-avatar [src]="item.avatar" [name]="item.name" size="sm" />
                  <span class="min-w-0">
                    <span class="block truncate text-sm font-semibold text-heading">{{ item.name }}</span>
                    <span class="block truncate text-xs text-muted">{{
                      t('home.testimonials.' + item.key + '.role')
                    }}</span>
                  </span>
                </figcaption>
              </figure>
            }
          </div>
        </div>
      </section>

      <!-- Planos -->
      <section class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div class="mx-auto max-w-2xl text-center">
          <p class="text-xs font-semibold tracking-wider text-brand-500 uppercase">{{ t('home.plans.eyebrow') }}</p>
          <h2 class="mt-1 text-2xl font-bold text-heading sm:text-title-sm">{{ t('home.plans.title') }}</h2>
          <p class="mt-3 text-sm text-muted">{{ t('home.plans.subtitle') }}</p>
        </div>
        <div class="mt-10 grid gap-6 lg:grid-cols-3">
          @for (plan of plans; track plan.key) {
            <div
              [class]="
                'surface-card flex flex-col rounded-2xl border p-6 shadow-theme-sm ' +
                (plan.featured ? 'border-brand-500 ring-1 ring-brand-500' : '')
              "
            >
              @if (plan.featured) {
                <span
                  class="mb-3 inline-flex w-fit rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-600 dark:bg-brand-500/15 dark:text-brand-400"
                  >{{ t('pricing.popular') }}</span
                >
              }
              <h3 class="text-lg font-semibold text-heading">{{ t('plans.' + plan.key + '.name') }}</h3>
              <p class="mt-1 text-sm text-muted">
                {{ t(pl('pricing.upTo', plan.vehicles), { count: plan.vehicles }) }}
              </p>
              <p class="mt-4 text-title-sm font-bold text-heading">{{ price(plan.price) }}</p>
              <p class="text-xs text-muted">{{ t('pricing.perMonth') }}</p>
              <a
                routerLink="/precos"
                [class]="
                  'mt-6 flex h-11 items-center justify-center rounded-lg text-sm font-medium transition ' +
                  (plan.featured
                    ? 'bg-brand-500 text-white hover:bg-brand-600'
                    : 'border border-themed text-body hover:bg-gray-50 dark:hover:bg-gray-800')
                "
              >
                {{ t('pricing.choose') }}
              </a>
            </div>
          }
        </div>
      </section>

      <!-- Chamada final -->
      <section class="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div class="rounded-3xl bg-gradient-to-br from-brand-600 to-brand-800 px-6 py-12 text-center md:px-12">
          <h2 class="text-2xl font-bold text-white sm:text-title-sm">{{ t('home.cta.title') }}</h2>
          <p class="mx-auto mt-3 max-w-xl text-sm text-white/85">{{ t('home.cta.subtitle') }}</p>
          <div class="mt-8 flex flex-wrap justify-center gap-3">
            <a
              routerLink="/login"
              class="inline-flex h-12 items-center gap-2 rounded-lg bg-white px-6 text-sm font-semibold text-brand-600 transition hover:bg-brand-50"
            >
              {{ t('home.cta.enter') }}
              <app-icon name="arrow-right" [size]="18" />
            </a>
            <a
              routerLink="/contato"
              class="inline-flex h-12 items-center rounded-lg border border-white/40 px-6 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              {{ t('home.cta.talk') }}
            </a>
          </div>
        </div>
      </section>
    </ng-container>
  `,
})
export class HomePageComponent {
  private fleet = inject(FleetService);
  private lang = activeLang();

  protected pl = usePlural();
  protected readonly controls = CONTROLS;
  protected readonly steps = STEPS;
  protected readonly plans = PLANS;
  protected readonly testimonials = TESTIMONIALS;
  protected readonly heroImage = flImage('hero-estrada', 900, 640);

  constructor() {
    usePageTitle();
  }

  private readonly active = computed(() => this.fleet.vehicles().filter((v) => v.state !== 'vendido'));

  protected readonly kinds = computed(() => countByKind(this.active()));
  protected readonly consumption = computed(() =>
    formatKmL(fleetConsumption(this.fleet.fuels(), this.active()), this.lang())
  );
  protected readonly numbers = computed(() => {
    const lang = this.lang();
    return [
      { value: formatNumber(this.active().length, lang), label: 'home.numbers.vehicles' },
      {
        value: formatNumber(this.fleet.drivers().filter((d) => d.active).length, lang),
        label: 'home.numbers.drivers',
      },
      { value: formatNumber(this.fleet.trips().length, lang), label: 'home.numbers.trips' },
      { value: formatKm(totalOdometer(this.active()), lang), label: 'home.numbers.km' },
    ];
  });

  protected kindIcon(kind: string) {
    return KIND_ICON[kind as VehicleKind];
  }
  protected price(value: number) {
    return formatCurrency(value, this.lang());
  }
}
