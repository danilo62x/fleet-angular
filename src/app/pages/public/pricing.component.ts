import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { PLANS } from '@app/core/data/mock';
import { formatCurrency } from '@app/lib/format';
import { usePageTitle } from '@app/core/page-title';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';

/** Linhas do comparativo: cada uma diz em quais planos o recurso existe. */
const COMPARE: { key: string; plans: string[] }[] = [
  { key: 'vehicles', plans: ['partida', 'estrada', 'frota'] },
  { key: 'drivers', plans: ['partida', 'estrada', 'frota'] },
  { key: 'fuel', plans: ['partida', 'estrada', 'frota'] },
  { key: 'alerts', plans: ['partida', 'estrada', 'frota'] },
  { key: 'maintenance', plans: ['estrada', 'frota'] },
  { key: 'costPerKm', plans: ['estrada', 'frota'] },
  { key: 'checklist', plans: ['estrada', 'frota'] },
  { key: 'api', plans: ['frota'] },
  { key: 'support', plans: ['frota'] },
];

const FAQ = ['change', 'limit', 'data', 'trial', 'cancel', 'invoice'];

@Component({
  selector: 'app-pricing-page',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <section class="border-b border-themed">
        <div class="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 lg:px-8">
          <p class="text-xs font-semibold tracking-wider text-brand-500 uppercase">{{ t('pricing.eyebrow') }}</p>
          <h1 class="mx-auto mt-2 max-w-3xl text-3xl font-bold text-heading sm:text-title-md">
            {{ t('pricing.title') }}
          </h1>
          <p class="mx-auto mt-4 max-w-2xl text-sm text-muted sm:text-base">{{ t('pricing.subtitle') }}</p>

          <div class="mt-8 inline-flex items-center gap-1 rounded-full border border-themed p-1">
            <button
              type="button"
              (click)="yearly.set(false)"
              [class]="
                'rounded-full px-4 py-2 text-sm font-medium transition ' +
                (yearly() ? 'text-muted' : 'bg-brand-500 text-white')
              "
            >
              {{ t('pricing.monthly') }}
            </button>
            <button
              type="button"
              (click)="yearly.set(true)"
              [class]="
                'rounded-full px-4 py-2 text-sm font-medium transition ' +
                (yearly() ? 'bg-brand-500 text-white' : 'text-muted')
              "
            >
              {{ t('pricing.yearly') }}
            </button>
          </div>
          <p class="mt-2 text-xs text-muted">{{ t('pricing.yearlyHint') }}</p>
        </div>
      </section>

      <section class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div class="grid gap-6 lg:grid-cols-3">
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
              <h2 class="text-lg font-semibold text-heading">{{ t('plans.' + plan.key + '.name') }}</h2>
              <p class="mt-1 text-sm text-muted">{{ t('plans.' + plan.key + '.desc') }}</p>

              <p class="mt-5 text-title-sm font-bold break-words text-heading">{{ price(plan.price) }}</p>
              <p class="text-xs text-muted">{{ yearly() ? t('pricing.perYear') : t('pricing.perMonth') }}</p>
              <p class="mt-1 text-sm font-medium text-brand-500">
                {{ t(pl('pricing.upTo', plan.vehicles), { count: plan.vehicles }) }}
              </p>

              <ul class="mt-6 flex-1 space-y-2.5">
                @for (f of plan.features; track f) {
                  <li class="flex items-start gap-2.5 text-sm text-body">
                    <app-icon name="check" [size]="14" class="mt-1 shrink-0 text-success-600" />
                    <span class="min-w-0">{{ t('pricing.features.' + f) }}</span>
                  </li>
                }
              </ul>

              <a
                routerLink="/contato"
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

      <!-- Comparativo -->
      <section class="surface-card border-y border-themed">
        <div class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <h2 class="text-center text-2xl font-bold text-heading">{{ t('pricing.compareTitle') }}</h2>
          <div class="mt-8 overflow-x-auto">
            <table class="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr class="border-b border-themed">
                  <th class="py-3 pr-4 font-medium text-muted">{{ t('pricing.feature') }}</th>
                  @for (p of plans; track p.key) {
                    <th class="px-4 py-3 text-center font-medium text-heading">{{ t('plans.' + p.key + '.name') }}</th>
                  }
                </tr>
              </thead>
              <tbody>
                @for (row of compare; track row.key) {
                  <tr class="border-b border-themed last:border-0">
                    <td class="py-3 pr-4 text-body">{{ t('pricing.features.' + row.key) }}</td>
                    @for (p of plans; track p.key) {
                      <td class="px-4 py-3 text-center">
                        @if (row.plans.includes(p.key)) {
                          <app-icon name="check" [size]="16" class="mx-auto text-success-600" />
                        } @else {
                          <span class="text-gray-300 dark:text-gray-600">—</span>
                        }
                      </td>
                    }
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- FAQ -->
      <section class="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
        <h2 class="text-center text-2xl font-bold text-heading">{{ t('pricing.faqTitle') }}</h2>
        <div class="mt-8 space-y-3">
          @for (key of faq; track key) {
            <div class="surface-card rounded-xl border">
              <button
                type="button"
                (click)="toggle(key)"
                class="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
                [attr.aria-expanded]="open() === key"
              >
                <span class="min-w-0 text-sm font-medium text-heading">{{ t('pricing.faq.' + key + '.q') }}</span>
                <app-icon
                  name="chevron-down"
                  [size]="18"
                  [class]="'shrink-0 text-muted transition ' + (open() === key ? 'rotate-180' : '')"
                />
              </button>
              @if (open() === key) {
                <p class="px-5 pb-4 text-sm text-muted">{{ t('pricing.faq.' + key + '.a') }}</p>
              }
            </div>
          }
        </div>
      </section>
    </ng-container>
  `,
})
export class PricingPageComponent {
  private lang = activeLang();

  protected pl = usePlural();
  protected readonly plans = PLANS;
  protected readonly compare = COMPARE;
  protected readonly faq = FAQ;

  protected readonly open = signal<string | null>(FAQ[0]);
  protected readonly yearly = signal(false);

  constructor() {
    usePageTitle('pricing.title');
  }

  protected toggle(key: string) {
    this.open.set(this.open() === key ? null : key);
  }

  protected price(base: number) {
    return formatCurrency(this.yearly() ? base * 10 : base, this.lang());
  }
}
