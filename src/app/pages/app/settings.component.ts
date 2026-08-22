import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { TabsComponent, type TabItem } from '@app/components/ui/tabs.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { SwitchToggleComponent } from '@app/components/ui/switch-toggle.component';
import { AuthService } from '@app/core/services/auth.service';
import { FleetService } from '@app/core/services/fleet.service';
import { UiService } from '@app/core/services/ui.service';
import { LANGUAGES } from '@app/core/transloco-loader';
import { pendencies } from '@app/core/data/query';
import { usePageTitle } from '@app/core/page-title';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';

const CONTROL =
  'focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body placeholder:text-muted';

type CompanyField = 'name' | 'cnpj' | 'phone' | 'email' | 'address';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslocoModule,
    PageHeaderComponent,
    TabsComponent,
    IconComponent,
    SwitchToggleComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header [title]="t('settings.title')" [subtitle]="t('settings.subtitle')" [hasAction]="false" />

      <div class="surface-card rounded-2xl border p-5 shadow-theme-sm md:p-6">
        <app-tabs [tabs]="tabs(t)" [value]="tab()" (onChange)="tab.set($event)">
          @switch (tab()) {
            @case (0) {
              <form class="max-w-xl space-y-4" (ngSubmit)="saveProfile()">
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="s-name">{{
                    t('settings.profile.name')
                  }}</label>
                  <input id="s-name" name="name" [ngModel]="name()" (ngModelChange)="name.set($event)" [class]="control" />
                </div>
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="s-email">{{
                    t('settings.profile.email')
                  }}</label>
                  <input
                    id="s-email"
                    type="email"
                    name="email"
                    [ngModel]="email()"
                    (ngModelChange)="email.set($event)"
                    [class]="control"
                  />
                </div>
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="s-role">{{
                    t('settings.profile.role')
                  }}</label>
                  <input id="s-role" name="role" [ngModel]="role()" (ngModelChange)="role.set($event)" [class]="control" />
                </div>
                <button
                  type="submit"
                  class="rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-brand-600"
                >
                  {{ t('common.save') }}
                </button>
              </form>
            }

            @case (1) {
              <form class="max-w-xl space-y-4" (ngSubmit)="saved()">
                @for (field of companyFields; track field) {
                  <div>
                    <label class="mb-1.5 block text-sm font-medium text-heading" [attr.for]="'c-' + field">{{
                      t('settings.company.' + field)
                    }}</label>
                    <input
                      [id]="'c-' + field"
                      [name]="'company-' + field"
                      [ngModel]="fleet.company()[field]"
                      (ngModelChange)="updateCompany(field, $event)"
                      [class]="control"
                    />
                  </div>
                }
                <button
                  type="submit"
                  class="rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-brand-600"
                >
                  {{ t('common.save') }}
                </button>
              </form>
            }

            @case (2) {
              <div class="max-w-xl space-y-5">
                <p class="text-sm text-muted">{{ t('settings.alerts.intro') }}</p>

                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="a-km">{{
                    t('settings.alerts.km')
                  }}</label>
                  <input
                    id="a-km"
                    type="number"
                    min="100"
                    step="100"
                    name="alert-km"
                    [ngModel]="fleet.alerts().km"
                    (ngModelChange)="fleet.updateAlerts({ km: +$event || 0 })"
                    [class]="control"
                  />
                  <p class="mt-1 text-xs text-muted">{{ t('settings.alerts.kmHint') }}</p>
                </div>

                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="a-days">{{
                    t('settings.alerts.days')
                  }}</label>
                  <input
                    id="a-days"
                    type="number"
                    min="1"
                    step="1"
                    name="alert-days"
                    [ngModel]="fleet.alerts().days"
                    (ngModelChange)="fleet.updateAlerts({ days: +$event || 0 })"
                    [class]="control"
                  />
                  <p class="mt-1 text-xs text-muted">{{ t('settings.alerts.daysHint') }}</p>
                </div>

                <div class="rounded-xl border border-themed p-4">
                  <p class="flex items-start gap-2 text-sm text-body">
                    <app-icon name="bell" [size]="16" class="mt-0.5 shrink-0 text-brand-500" />
                    <span class="min-w-0">{{
                      t(pl('settings.alerts.preview', preview()), { count: preview() })
                    }}</span>
                  </p>
                </div>
              </div>
            }

            @case (3) {
              <div class="max-w-xl space-y-5">
                <div class="flex items-center justify-between gap-4 rounded-xl border border-themed p-4">
                  <div class="min-w-0">
                    <p class="text-sm font-medium text-heading">{{ t('settings.appearance.dark') }}</p>
                    <p class="mt-0.5 text-xs text-muted">{{ t('settings.appearance.darkHint') }}</p>
                  </div>
                  <app-switch-toggle [checked]="ui.darkMode()" (changed)="ui.setDarkMode($event)" />
                </div>

                <div class="rounded-xl border border-themed p-4">
                  <p class="text-sm font-medium text-heading">{{ t('settings.appearance.language') }}</p>
                  <div class="mt-3 flex flex-wrap gap-2">
                    @for (langOption of languages; track langOption.code) {
                      <button
                        type="button"
                        (click)="setLanguage(langOption.code)"
                        [class]="
                          'inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition ' +
                          (lang() === langOption.code
                            ? 'border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400'
                            : 'border-themed text-body hover:bg-gray-50 dark:hover:bg-gray-800')
                        "
                      >
                        <span aria-hidden="true">{{ langOption.flag }}</span>
                        {{ langOption.label }}
                      </button>
                    }
                  </div>
                </div>

                <div class="rounded-xl border border-themed p-4">
                  <p class="text-sm font-medium text-heading">{{ t('settings.appearance.cookies') }}</p>
                  <p class="mt-0.5 text-xs text-muted">{{ t('settings.appearance.cookiesHint') }}</p>
                  <button
                    type="button"
                    (click)="ui.openCookieBanner()"
                    class="mt-3 rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
                  >
                    {{ t('settings.appearance.reviewCookies') }}
                  </button>
                </div>

                <div class="rounded-xl border border-error-200 p-4 dark:border-error-500/30">
                  <p class="text-sm font-medium text-heading">{{ t('settings.reset.title') }}</p>
                  <p class="mt-0.5 text-xs text-muted">{{ t('settings.reset.desc') }}</p>
                  <button
                    type="button"
                    (click)="reset()"
                    class="mt-3 inline-flex items-center gap-2 rounded-lg border border-error-300 px-4 py-2 text-sm font-medium text-error-600 transition hover:bg-error-50 dark:border-error-500/40 dark:hover:bg-error-500/10"
                  >
                    <app-icon name="refresh-cw" [size]="15" />
                    {{ t('settings.reset.action') }}
                  </button>
                </div>
              </div>
            }
          }
        </app-tabs>
      </div>
    </ng-container>
  `,
})
export class SettingsPageComponent {
  fleet = inject(FleetService);
  ui = inject(UiService);
  private auth = inject(AuthService);
  private transloco = inject(TranslocoService);
  protected lang = activeLang();

  protected pl = usePlural();
  protected readonly control = CONTROL;
  protected readonly languages = LANGUAGES;
  protected readonly companyFields: CompanyField[] = ['name', 'cnpj', 'phone', 'email', 'address'];

  protected readonly tab = signal(0);
  protected name = signal(this.auth.user()?.name ?? '');
  protected email = signal(this.auth.user()?.email ?? '');
  protected role = signal(this.auth.user()?.role ?? '');

  constructor() {
    usePageTitle('appNav.settings');
  }

  protected readonly preview = computed(() => {
    const alerts = this.fleet.alerts();
    return pendencies(this.fleet.dataset(), alerts.km, alerts.days).length;
  });

  protected tabs(t: (key: string) => string): TabItem[] {
    return [
      { label: t('settings.tabs.profile'), icon: 'user' },
      { label: t('settings.tabs.company'), icon: 'building' },
      { label: t('settings.tabs.alerts'), icon: 'bell' },
      { label: t('settings.tabs.appearance'), icon: 'sun' },
    ];
  }

  protected updateCompany(field: CompanyField, value: string) {
    this.fleet.updateCompany({ [field]: value });
  }

  protected saveProfile() {
    this.auth.updateProfile({ name: this.name(), email: this.email(), role: this.role() });
    this.saved();
  }

  protected saved() {
    this.ui.notifySuccess(this.transloco.translate('settings.saved'));
  }

  protected setLanguage(code: string) {
    this.transloco.setActiveLang(code);
    try {
      localStorage.setItem('lang', code);
    } catch {}
  }

  protected reset() {
    this.fleet.reset();
    this.ui.notifySuccess(this.transloco.translate('settings.reset.done'));
  }
}
