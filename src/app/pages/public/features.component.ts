import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { flImage } from '@app/core/data/mock';
import { usePageTitle } from '@app/core/page-title';

const FEATURES = [
  { key: 'preventive', icon: 'wrench', seed: 'recurso-preventiva', points: ['km', 'date', 'alert'] },
  { key: 'costPerKm', icon: 'bar-chart', seed: 'recurso-custo-patio', points: ['formula', 'category', 'compare'] },
  { key: 'checklist', icon: 'clipboard-check', seed: 'recurso-checklist', points: ['out', 'in', 'block'] },
  { key: 'fines', icon: 'ticket', seed: 'recurso-multas-city', points: ['points', 'limit', 'status'] },
];

const EXTRAS = [
  { key: 'consumption', icon: 'fuel' },
  { key: 'odometer', icon: 'gauge' },
  { key: 'documents', icon: 'file-text' },
  { key: 'assign', icon: 'id-card' },
  { key: 'multiLanguage', icon: 'globe' },
  { key: 'darkMode', icon: 'moon' },
];

@Component({
  selector: 'app-features-page',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <section class="border-b border-themed">
        <div class="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 lg:px-8">
          <p class="text-xs font-semibold tracking-wider text-brand-500 uppercase">{{ t('features.eyebrow') }}</p>
          <h1 class="mx-auto mt-2 max-w-3xl text-3xl font-bold text-heading sm:text-title-md">
            {{ t('features.title') }}
          </h1>
          <p class="mx-auto mt-4 max-w-2xl text-sm text-muted sm:text-base">{{ t('features.subtitle') }}</p>
        </div>
      </section>

      <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        @for (f of features; track f.key; let i = $index) {
          <section class="grid items-center gap-10 border-b border-themed py-16 lg:grid-cols-2">
            <div [class]="'min-w-0 ' + (i % 2 === 1 ? 'lg:order-2' : '')">
              <span
                class="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15"
              >
                <app-icon [name]="f.icon" [size]="24" />
              </span>
              <h2 class="mt-5 text-2xl font-bold text-heading">{{ t('features.' + f.key + '.title') }}</h2>
              <p class="mt-3 text-sm text-muted sm:text-base">{{ t('features.' + f.key + '.desc') }}</p>
              <ul class="mt-6 space-y-3">
                @for (p of f.points; track p) {
                  <li class="flex items-start gap-3">
                    <span
                      class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-success-50 text-success-600 dark:bg-success-500/15"
                    >
                      <app-icon name="check" [size]="12" [strokeWidth]="2.6" />
                    </span>
                    <span class="min-w-0 text-sm text-body">{{ t('features.' + f.key + '.points.' + p) }}</span>
                  </li>
                }
              </ul>
              <p class="mt-6 rounded-xl border border-dashed border-themed p-4 text-xs text-muted">
                {{ t('features.' + f.key + '.note') }}
              </p>
            </div>
            <div [class]="'min-w-0 ' + (i % 2 === 1 ? 'lg:order-1' : '')">
              <img
                [src]="image(f.seed)"
                alt=""
                loading="lazy"
                class="h-56 w-full rounded-2xl object-cover shadow-theme-lg sm:h-72 lg:h-80"
              />
            </div>
          </section>
        }
      </div>

      <section class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <h2 class="text-center text-2xl font-bold text-heading">{{ t('features.extras.title') }}</h2>
        <div class="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          @for (e of extras; track e.key) {
            <div class="surface-card rounded-2xl border p-5">
              <span
                class="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-500 dark:bg-brand-500/15"
              >
                <app-icon [name]="e.icon" [size]="18" />
              </span>
              <h3 class="mt-4 text-base font-semibold text-heading">{{ t('features.extras.' + e.key + '.title') }}</h3>
              <p class="mt-1.5 text-sm text-muted">{{ t('features.extras.' + e.key + '.desc') }}</p>
            </div>
          }
        </div>

        <div class="mt-12 flex flex-wrap justify-center gap-3">
          <a
            routerLink="/precos"
            class="inline-flex h-12 items-center gap-2 rounded-lg bg-brand-500 px-6 text-sm font-semibold text-white transition hover:bg-brand-600"
          >
            {{ t('features.cta') }}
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
export class FeaturesPageComponent {
  protected readonly features = FEATURES;
  protected readonly extras = EXTRAS;

  constructor() {
    usePageTitle('features.title');
  }

  protected image(seed: string) {
    return flImage(seed, 900, 640);
  }
}
