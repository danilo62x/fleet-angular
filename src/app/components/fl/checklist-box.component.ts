import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, signal } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';

/**
 * Checklist de saída ou de chegada. O de chegada é o que trava o fechamento da
 * viagem — por isso o contador fica sempre à vista.
 */
@Component({
  selector: 'fl-checklist-box',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="rounded-xl border border-themed p-4" *transloco="let t">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h4 class="text-sm font-semibold text-heading">{{ title }}</h4>
        <span
          [class]="
            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ' +
            (complete()
              ? 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500'
              : 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-500')
          "
        >
          @if (complete()) {
            <app-icon name="check" [size]="12" [strokeWidth]="2.4" />
          }
          {{ t('trips.checklistProgress', { done: done(), total: items.length }) }}
        </span>
      </div>

      <ul class="mt-3 grid gap-2 sm:grid-cols-2">
        @for (item of items; track item) {
          <li>
            <label
              [class]="
                'flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm transition ' +
                (isChecked(item)
                  ? 'border-success-200 bg-success-50/60 dark:border-success-500/30 dark:bg-success-500/10'
                  : 'border-themed') +
                (readOnly ? '' : ' cursor-pointer hover:border-brand-300')
              "
            >
              <input
                type="checkbox"
                [checked]="isChecked(item)"
                [disabled]="readOnly"
                (change)="toggled.emit(item)"
                class="h-4 w-4 shrink-0 rounded border-themed accent-brand-500"
              />
              <span [class]="'min-w-0 truncate ' + (isChecked(item) ? 'text-heading' : 'text-body')">
                {{ t('checklistItems.' + item) }}
              </span>
            </label>
          </li>
        }
      </ul>
    </div>
  `,
})
export class ChecklistBoxComponent {
  @Input() title = '';

  @Input({ required: true }) set items(v: readonly string[]) {
    this._items.set(v);
  }
  get items() {
    return this._items();
  }
  private _items = signal<readonly string[]>([]);

  @Input({ required: true }) set marked(v: string[]) {
    this._marked.set(v);
  }
  get marked() {
    return this._marked();
  }
  private _marked = signal<string[]>([]);

  /** Somente leitura (viagem já fechada). */
  @Input() readOnly = false;

  @Output() toggled = new EventEmitter<string>();

  protected readonly done = computed(() => this._items().filter((i) => this._marked().includes(i)).length);
  protected readonly complete = computed(() => this.done() === this._items().length);

  protected isChecked(item: string) {
    return this._marked().includes(item);
  }
}
