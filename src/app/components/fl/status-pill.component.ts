import { ChangeDetectionStrategy, Component, Input, computed, signal } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { BadgeComponent } from '@app/components/ui/badge.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { POINTS_LIMIT, type TripStatus } from '@app/core/data/query';
import type { FineStatus, OrderStatus, Severity, VehicleKind, VehicleState } from '@app/core/data/types';
import { usePlural } from '@app/lib/i18n';

type Color = 'brand' | 'success' | 'warning' | 'error' | 'gray';

const STATE_COLOR: Record<VehicleState, Color> = {
  ativo: 'success',
  manutencao: 'warning',
  parado: 'gray',
  vendido: 'error',
};

export const KIND_ICON: Record<VehicleKind, string> = {
  leve: 'car',
  utilitario: 'van',
  caminhao: 'truck',
  onibus: 'bus',
};

const ORDER_COLOR: Record<OrderStatus, Color> = {
  aberta: 'warning',
  'em-execucao': 'brand',
  concluida: 'success',
};

const ORDER_ICON: Record<OrderStatus, string> = {
  aberta: 'clock',
  'em-execucao': 'wrench',
  concluida: 'check-circle',
};

const FINE_COLOR: Record<FineStatus, Color> = {
  aberta: 'warning',
  paga: 'success',
  recorrida: 'brand',
  vencida: 'error',
};

export const SEVERITY_COLOR: Record<Severity, Color> = {
  vencido: 'error',
  critico: 'warning',
  atencao: 'gray',
};

@Component({
  selector: 'fl-vehicle-state-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge *transloco="let t" [color]="color()" [dot]="true">{{ t('states.' + state) }}</app-badge>
  `,
})
export class VehicleStatePillComponent {
  @Input({ required: true }) set state(v: VehicleState) {
    this._state.set(v);
  }
  get state() {
    return this._state();
  }
  private _state = signal<VehicleState>('ativo');
  protected readonly color = computed(() => STATE_COLOR[this._state()]);
}

@Component({
  selector: 'fl-kind-badge',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge *transloco="let t" color="gray" [icon]="icon()">{{ t('kinds.' + kind + '.name') }}</app-badge>
  `,
})
export class KindBadgeComponent {
  @Input({ required: true }) set kind(v: VehicleKind) {
    this._kind.set(v);
  }
  get kind() {
    return this._kind();
  }
  private _kind = signal<VehicleKind>('leve');
  protected readonly icon = computed(() => KIND_ICON[this._kind()]);
}

@Component({
  selector: 'fl-order-status-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge *transloco="let t" [color]="color()" [icon]="icon()">{{ t('orderStatuses.' + status) }}</app-badge>
  `,
})
export class OrderStatusPillComponent {
  @Input({ required: true }) set status(v: OrderStatus) {
    this._status.set(v);
  }
  get status() {
    return this._status();
  }
  private _status = signal<OrderStatus>('aberta');
  protected readonly color = computed(() => ORDER_COLOR[this._status()]);
  protected readonly icon = computed(() => ORDER_ICON[this._status()]);
}

@Component({
  selector: 'fl-fine-status-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge *transloco="let t" [color]="color()" [dot]="true">{{ t('fineStatuses.' + status) }}</app-badge>
  `,
})
export class FineStatusPillComponent {
  @Input({ required: true }) set status(v: FineStatus) {
    this._status.set(v);
  }
  get status() {
    return this._status();
  }
  private _status = signal<FineStatus>('aberta');
  protected readonly color = computed(() => FINE_COLOR[this._status()]);
}

@Component({
  selector: 'fl-trip-status-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge
      *transloco="let t"
      [color]="status === 'em-curso' ? 'brand' : 'success'"
      [icon]="status === 'em-curso' ? 'route' : 'check-circle'"
      >{{ t('tripStatuses.' + status) }}</app-badge
    >
  `,
})
export class TripStatusPillComponent {
  @Input({ required: true }) status: TripStatus = 'em-curso';
}

@Component({
  selector: 'fl-severity-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge *transloco="let t" [color]="color()" [dot]="true">{{ t('severities.' + severity) }}</app-badge>
  `,
})
export class SeverityPillComponent {
  @Input({ required: true }) set severity(v: Severity) {
    this._severity.set(v);
  }
  get severity() {
    return this._severity();
  }
  private _severity = signal<Severity>('atencao');
  protected readonly color = computed(() => SEVERITY_COLOR[this._severity()]);
}

/**
 * Pontuação da CNH. Acima do limite o motorista aparece marcado — o número vem
 * da soma das multas não recorridas, nunca de um campo gravado.
 */
@Component({
  selector: 'fl-points-badge',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      *transloco="let t"
      [class]="'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ' + tone()"
      [attr.title]="critical() ? t('drivers.pointsOver', { limit: limit }) : null"
    >
      @if (critical()) {
        <app-icon name="alert-triangle" [size]="12" [strokeWidth]="2.2" />
      }
      {{ t(pl('drivers.pointsValue', points), { count: points }) }}
    </span>
  `,
})
export class PointsBadgeComponent {
  @Input({ required: true }) set points(v: number) {
    this._points.set(v);
  }
  get points() {
    return this._points();
  }
  private _points = signal(0);

  protected readonly limit = POINTS_LIMIT;
  protected pl = usePlural();

  protected readonly critical = computed(() => this._points() > POINTS_LIMIT);
  protected readonly tone = computed(() => {
    const p = this._points();
    if (p > POINTS_LIMIT) return 'bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500';
    if (p >= POINTS_LIMIT / 2) return 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-500';
    return 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300';
  });
}
