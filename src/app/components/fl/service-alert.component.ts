import { ChangeDetectionStrategy, Component, Input, computed, signal } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { formatDate } from '@app/lib/format';
import { formatKm, type DueInfo } from '@app/core/data/query';
import type { Maintenance } from '@app/core/data/types';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';

const EMPTY_DUE: DueInfo = { reasons: [], kmLeft: null, daysLeft: null, due: false, overdue: false };

/**
 * Situação do plano preventivo do veículo. As duas condições aparecem sempre —
 * a que disparou fica marcada, com quanto falta (ou quanto passou).
 */
@Component({
  selector: 'fl-service-alert',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (!service) {
        <div class="flex items-start gap-3 rounded-xl border border-dashed border-themed p-4">
          <app-icon name="info" [size]="18" class="mt-0.5 shrink-0 text-gray-400" />
          <p class="text-sm text-muted">{{ t('maintenance.noPlan') }}</p>
        </div>
      } @else {
        <div [class]="'rounded-xl border p-4 ' + tone()">
          <div class="flex items-start gap-3">
            <app-icon [name]="icon()" [size]="20" [class]="'mt-0.5 shrink-0 ' + iconTone()" />
            <div class="min-w-0 flex-1">
              <p class="text-sm font-semibold text-heading">
                {{
                  due.overdue
                    ? t('maintenance.planOverdue')
                    : due.due
                      ? t('maintenance.planDue')
                      : t('maintenance.planOk')
                }}
              </p>
              <p class="mt-0.5 text-xs text-muted">
                {{ t('maintenance.planItem', { item: t('maintenanceItems.' + service.item) }) }}
              </p>

              <dl class="mt-3 grid gap-3 sm:grid-cols-2">
                <div
                  [class]="
                    'min-w-0 rounded-lg border px-3 py-2 ' +
                    (kmFired() ? 'border-warning-300 dark:border-warning-500/40' : 'border-themed')
                  "
                >
                  <dt class="flex items-center gap-1.5 text-xs text-muted">
                    <app-icon name="gauge" [size]="13" />
                    {{ t('maintenance.byKm') }}
                  </dt>
                  <dd class="mt-1 text-sm font-medium text-heading">
                    {{ service.nextKm !== null ? km(service.nextKm) : '—' }}
                  </dd>
                  @if (due.kmLeft !== null) {
                    <dd
                      [class]="
                        'mt-0.5 text-xs ' +
                        (due.kmLeft < 0 ? 'text-error-500' : kmFired() ? 'text-warning-600' : 'text-muted')
                      "
                    >
                      {{
                        due.kmLeft < 0
                          ? t(pl('alerts.kmOverdue', -due.kmLeft), { count: -due.kmLeft })
                          : t(pl('alerts.kmLeft', due.kmLeft), { count: due.kmLeft })
                      }}
                    </dd>
                  }
                </div>

                <div
                  [class]="
                    'min-w-0 rounded-lg border px-3 py-2 ' +
                    (dateFired() ? 'border-warning-300 dark:border-warning-500/40' : 'border-themed')
                  "
                >
                  <dt class="flex items-center gap-1.5 text-xs text-muted">
                    <app-icon name="calendar" [size]="13" />
                    {{ t('maintenance.byDate') }}
                  </dt>
                  <dd class="mt-1 text-sm font-medium text-heading">
                    {{ service.nextAt ? date(service.nextAt) : '—' }}
                  </dd>
                  @if (due.daysLeft !== null) {
                    <dd
                      [class]="
                        'mt-0.5 text-xs ' +
                        (due.daysLeft < 0 ? 'text-error-500' : dateFired() ? 'text-warning-600' : 'text-muted')
                      "
                    >
                      {{
                        due.daysLeft < 0
                          ? t(pl('alerts.daysOverdue', -due.daysLeft), { count: -due.daysLeft })
                          : due.daysLeft === 0
                            ? t('alerts.today')
                            : t(pl('alerts.daysLeft', due.daysLeft), { count: due.daysLeft })
                      }}
                    </dd>
                  }
                </div>
              </dl>
            </div>
          </div>
        </div>
      }
    </ng-container>
  `,
})
export class ServiceAlertComponent {
  @Input() service: Maintenance | undefined;

  @Input({ required: true }) set due(v: DueInfo) {
    this._due.set(v);
  }
  get due() {
    return this._due();
  }
  private _due = signal<DueInfo>(EMPTY_DUE);

  protected lang = activeLang();
  protected pl = usePlural();

  protected readonly tone = computed(() => {
    const d = this._due();
    if (d.overdue) return 'border-error-200 bg-error-50/70 dark:border-error-500/30 dark:bg-error-500/10';
    if (d.due) return 'border-warning-200 bg-warning-50/70 dark:border-warning-500/30 dark:bg-warning-500/10';
    return 'border-themed';
  });

  protected readonly icon = computed(() => {
    const d = this._due();
    return d.overdue ? 'alert-triangle' : d.due ? 'clock' : 'check-circle';
  });

  protected readonly iconTone = computed(() => {
    const d = this._due();
    return d.overdue ? 'text-error-500' : d.due ? 'text-warning-600' : 'text-success-600';
  });

  protected readonly kmFired = computed(() => this._due().reasons.includes('km'));
  protected readonly dateFired = computed(() => this._due().reasons.includes('date'));

  protected km(value: number) {
    return formatKm(value, this.lang());
  }
  protected date(iso: string) {
    return formatDate(iso, this.lang());
  }
}
