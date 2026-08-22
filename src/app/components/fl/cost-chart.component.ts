import { ChangeDetectionStrategy, Component, Input, computed, inject, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import type { ApexOptions } from 'apexcharts';
import { ApexChartComponent } from '@app/components/ui/apex-chart.component';
import { formatCompact, formatCurrency } from '@app/lib/format';
import type { CostPoint } from '@app/core/data/types';
import { activeLang } from '@app/lib/lang';

/**
 * Custo por categoria mês a mês. A linha de custo por km vem da mesma
 * `costBreakdown()` que alimenta o KPI — as duas leituras nunca divergem.
 */
@Component({
  selector: 'fl-cost-chart',
  standalone: true,
  imports: [ApexChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-apex-chart type="line" [height]="height" [series]="$any(series())" [options]="options()" />
  `,
})
export class CostChartComponent {
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  @Input({ required: true }) set points(v: CostPoint[]) {
    this._points.set(v);
  }
  get points() {
    return this._points();
  }
  private _points = signal<CostPoint[]>([]);

  @Input() height = 320;

  /** `perKm` sobrepõe a linha de custo por km ao empilhado das categorias. */
  @Input() set showPerKm(v: boolean) {
    this._showPerKm.set(v);
  }
  private _showPerKm = signal(true);

  protected readonly series = computed(() => {
    this.lang();
    const points = this._points();
    const out: { name: string; type: string; data: (number | null)[] }[] = [
      {
        name: this.transloco.translate('metrics.maintenance'),
        type: 'column',
        data: points.map((p) => Math.round(p.maintenance)),
      },
      {
        name: this.transloco.translate('metrics.fuel'),
        type: 'column',
        data: points.map((p) => Math.round(p.fuel)),
      },
      {
        name: this.transloco.translate('metrics.fines'),
        type: 'column',
        data: points.map((p) => Math.round(p.fines)),
      },
    ];
    if (this._showPerKm()) {
      out.push({
        name: this.transloco.translate('metrics.costPerKm'),
        type: 'line',
        // `null` (não `0`) onde não houve quilometragem: o gráfico corta a linha
        // em vez de fingir custo zero.
        data: points.map((p) => (p.perKm === null ? null : Math.round(p.perKm * 100) / 100)),
      });
    }
    return out;
  });

  protected readonly options = computed<ApexOptions>(() => {
    const lang = this.lang();
    const showPerKm = this._showPerKm();
    const categories = this._points().map((p) => p.label);
    const moneyName = this.transloco.translate('metrics.maintenance');
    const perKmName = this.transloco.translate('metrics.costPerKm');

    const moneyAxis = {
      seriesName: moneyName,
      labels: { formatter: (v: number) => formatCompact(Math.round(v), lang) },
    };

    return {
      colors: ['#465fff', '#12b76a', '#f04438', '#f79009'],
      chart: { stacked: true, type: 'line' },
      stroke: { width: showPerKm ? [0, 0, 0, 3] : [0, 0, 0], curve: 'smooth' },
      plotOptions: { bar: { borderRadius: 4, columnWidth: '55%' } },
      xaxis: { categories },
      yaxis: showPerKm
        ? [
            moneyAxis,
            { ...moneyAxis, show: false },
            { ...moneyAxis, show: false },
            {
              opposite: true,
              seriesName: perKmName,
              labels: { formatter: (v: number) => formatCurrency(v, lang) },
            },
          ]
        : [moneyAxis, { ...moneyAxis, show: false }, { ...moneyAxis, show: false }],
      legend: { show: true, position: 'top', horizontalAlign: 'right' },
      tooltip: {
        shared: true,
        intersect: false,
        y: { formatter: (v: number) => formatCurrency(v, lang) },
      },
    } as ApexOptions;
  });
}
