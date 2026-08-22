import { ChangeDetectionStrategy, Component, Input, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { SEVERITY_COLOR, SeverityPillComponent } from './status-pill.component';
import type { Pending, PendingKind } from '@app/core/data/types';
import { activeLang } from '@app/lib/lang';
import { pluralKey } from '@app/lib/i18n';

const KIND_ICON: Record<PendingKind, string> = {
  preventiva: 'wrench',
  cnh: 'id-card',
  seguro: 'shield',
  licenciamento: 'file-text',
};

const TONE: Record<string, string> = {
  error: 'bg-error-50 text-error-500 dark:bg-error-500/15',
  warning: 'bg-warning-50 text-warning-600 dark:bg-warning-500/15',
  gray: 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-300',
  brand: 'bg-brand-50 text-brand-500 dark:bg-brand-500/15',
  success: 'bg-success-50 text-success-600 dark:bg-success-500/15',
};

/**
 * O texto do alerta diz QUAL das duas condições disparou e quanto falta. Uma
 * preventiva pode vencer por km, por data, ou pelas duas — e cada uma vira uma
 * frase própria.
 */
export function pendingReasons(transloco: TranslocoService, p: Pending, lang: string): string[] {
  const out: string[] = [];
  const t = (key: string, params?: Record<string, unknown>) => transloco.translate(key, params);
  if (p.reasons.includes('km') && p.kmLeft !== null) {
    const n = p.kmLeft < 0 ? -p.kmLeft : p.kmLeft;
    const base = p.kmLeft < 0 ? 'alerts.kmOverdue' : 'alerts.kmLeft';
    out.push(t(pluralKey(base, n, lang), { count: n }));
  }
  if (p.reasons.includes('date') && p.daysLeft !== null) {
    if (p.daysLeft === 0) {
      out.push(t('alerts.today'));
    } else {
      const n = p.daysLeft < 0 ? -p.daysLeft : p.daysLeft;
      const base = p.daysLeft < 0 ? 'alerts.daysOverdue' : 'alerts.daysLeft';
      out.push(t(pluralKey(base, n, lang), { count: n }));
    }
  }
  return out;
}

export function pendingTitle(transloco: TranslocoService, p: Pending): string {
  if (p.kind === 'preventiva' && p.itemKey) {
    return transloco.translate('alerts.kinds.preventivaItem', {
      item: transloco.translate(`maintenanceItems.${p.itemKey}`),
    });
  }
  return transloco.translate(`alerts.kinds.${p.kind}`);
}

/** Linha compacta — usada no sino de notificações. */
@Component({
  selector: 'fl-pending-line',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex items-start gap-3">
      <span [class]="'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ' + tone()">
        <app-icon [name]="icon()" [size]="16" />
      </span>
      <div class="min-w-0 flex-1">
        <p class="truncate text-sm font-medium text-heading">{{ title() }}</p>
        <p class="truncate text-xs text-muted">{{ pending.subject }} · {{ reasons().join(' · ') }}</p>
      </div>
    </div>
  `,
})
export class PendingLineComponent {
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  @Input({ required: true }) set pending(v: Pending) {
    this._pending.set(v);
  }
  get pending() {
    return this._pending();
  }
  private _pending = signal<Pending>({
    id: '',
    kind: 'preventiva',
    severity: 'atencao',
    vehicleId: null,
    driverId: null,
    subject: '',
    itemKey: null,
    reasons: [],
    kmLeft: null,
    daysLeft: null,
    maintenanceId: null,
    rank: 0,
  });

  protected readonly tone = computed(() => TONE[SEVERITY_COLOR[this._pending().severity]]);
  protected readonly icon = computed(() => KIND_ICON[this._pending().kind]);
  protected readonly title = computed(() => {
    this.lang();
    return pendingTitle(this.transloco, this._pending());
  });
  protected readonly reasons = computed(() => pendingReasons(this.transloco, this._pending(), this.lang()));
}

/** Linha do painel de pendências, com a gravidade e o atalho para o veículo. */
@Component({
  selector: 'fl-pending-row',
  standalone: true,
  imports: [NgTemplateOutlet, RouterLink, IconComponent, SeverityPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (to) {
      <a [routerLink]="to" class="block rounded-xl border border-themed p-3 transition hover:border-brand-300">
        <ng-container *ngTemplateOutlet="body" />
      </a>
    } @else {
      <div class="rounded-xl border border-themed p-3">
        <ng-container *ngTemplateOutlet="body" />
      </div>
    }

    <ng-template #body>
      <div class="flex items-start gap-3">
        <span [class]="'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ' + tone()">
          <app-icon [name]="icon()" [size]="18" />
        </span>
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2">
            <p class="min-w-0 truncate text-sm font-medium text-heading">{{ title() }}</p>
            <fl-severity-pill [severity]="pending.severity" />
          </div>
          <p class="mt-0.5 truncate text-xs text-muted">{{ pending.subject }}</p>
          <p class="mt-1 text-xs font-medium text-body">{{ reasons().join(' · ') }}</p>
        </div>
        @if (to) {
          <app-icon name="chevron-right" [size]="16" class="mt-1 shrink-0 text-gray-400" />
        }
      </div>
    </ng-template>
  `,
})
export class PendingRowComponent {
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  @Input({ required: true }) set pending(v: Pending) {
    this._pending.set(v);
  }
  get pending() {
    return this._pending();
  }
  private _pending = signal<Pending>({
    id: '',
    kind: 'preventiva',
    severity: 'atencao',
    vehicleId: null,
    driverId: null,
    subject: '',
    itemKey: null,
    reasons: [],
    kmLeft: null,
    daysLeft: null,
    maintenanceId: null,
    rank: 0,
  });

  @Input() to?: string;

  protected readonly tone = computed(() => TONE[SEVERITY_COLOR[this._pending().severity]]);
  protected readonly icon = computed(() => KIND_ICON[this._pending().kind]);
  protected readonly title = computed(() => {
    this.lang();
    return pendingTitle(this.transloco, this._pending());
  });
  protected readonly reasons = computed(() => pendingReasons(this.transloco, this._pending(), this.lang()));
}
