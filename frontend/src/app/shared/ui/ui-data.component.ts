import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, EventEmitter, Input, OnInit, Output, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject } from 'rxjs';
import { debounceTime } from 'rxjs/operators';

export interface UiColumn { key: string; label: string; }
export interface UiFilterOption { value: string; label: string; }

@Component({
  selector: 'c360-data-table',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ui-table-wrap" role="region" [attr.aria-label]="caption" tabindex="0">
      <table>
        <caption>{{ caption }}</caption>
        <thead>
          <tr>
            @for (column of columns; track column.key) {
              <th scope="col">{{ column.label }}</th>
            }
            @if (rowActionLabel) {
              <th scope="col">Actions</th>
            }
          </tr>
        </thead>
        <tbody>
          @for (row of rows; track $index) {
            <tr>
              @for (column of columns; track column.key) {
                <td>{{ row[column.key] }}</td>
              }
              @if (rowActionLabel) {
                <td><button type="button" (click)="rowAction.emit(row)">{{ rowActionLabel }}</button></td>
              }
            </tr>
          }
        </tbody>
      </table>
      @if (!rows.length) {
        <p class="empty">Aucun résultat.</p>
      }
    </div>
  `,
  styles: [`
    .ui-table-wrap { overflow: auto; border: 1px solid var(--border-default); border-radius: var(--radius-lg); background: var(--bg-surface); }
    table { width: 100%; border-collapse: collapse; text-align: left; }
    caption { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); }
    th, td { padding: 0.75rem 1rem; border-bottom: 1px solid var(--border-default); white-space: nowrap; }
    th { background: var(--bg-surface-subtle); color: var(--text-secondary); font-size: var(--ds-font-size-xs); text-transform: uppercase; letter-spacing: 0.04em; font-weight: 600; }
    td { color: var(--text-primary); }
    tbody tr { transition: background-color var(--transition-fast); }
    tbody tr:last-child td { border-bottom: 0; }
    tbody tr:hover { background: var(--bg-surface-subtle); }
    button { border: 0; background: transparent; color: var(--primary-text); font-weight: 600; cursor: pointer; }
    button:hover { text-decoration: underline; }
    .empty { padding: 1rem; color: var(--text-secondary); margin: 0; }
  `],
})
export class DataTableComponent {
  @Input() columns: UiColumn[] = [];
  @Input() rows: Record<string, string | number>[] = [];
  @Input() caption = 'Tableau de données';
  @Input() rowActionLabel = '';
  @Output() rowAction = new EventEmitter<Record<string, string | number>>();
}

@Component({
  selector: 'c360-filter-bar',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="ui-filters" role="search" (submit)="$event.preventDefault(); emitNow()">
      <label>
        <span>Rechercher</span>
        <input
          type="search"
          [value]="queryValue"
          (input)="onQueryInput($any($event.target).value)"
          [placeholder]="searchPlaceholder"
        />
      </label>
      @if (options.length) {
        <label>
          <span>{{ filterLabel }}</span>
          <select [value]="filterValue" (change)="onFilterChange($any($event.target).value)">
            <option value="">Tous</option>
            @for (option of options; track option.value) {
              <option [value]="option.value" [selected]="filterValue === option.value">{{ option.label }}</option>
            }
          </select>
        </label>
      }
      <button type="button" class="quiet" (click)="resetFilters()">Réinitialiser</button>
    </form>
  `,
  styles: [`
    .ui-filters { display: flex; align-items: end; gap: 0.65rem; flex-wrap: wrap; padding: 0.8rem 1rem; border: 1px solid var(--border-default); border-radius: var(--radius-md); background: var(--bg-surface); }
    label { display: grid; gap: 0.3rem; min-width: 11rem; color: var(--text-secondary); font-size: var(--ds-font-size-xs); font-weight: 600; }
    label:first-of-type { flex: 1 1 20rem; }
    input, select {
      width: 100%;
      height: 2.45rem;
      box-sizing: border-box;
      padding: 0 0.7rem;
      border: 1px solid var(--border-default);
      border-radius: var(--radius-sm);
      background: var(--bg-surface);
      color: var(--text-primary);
      transition: border-color var(--transition-fast), box-shadow var(--transition-fast);
    }
    input::placeholder { color: var(--text-muted); }
    input:focus, select:focus { border-color: var(--primary); box-shadow: 0 0 0 3px var(--primary-ring); outline: none; }
    button.quiet {
      height: 2.45rem;
      padding: 0 0.9rem;
      border: 1px solid var(--border-default);
      border-radius: var(--radius-sm);
      background: var(--bg-surface);
      color: var(--text-primary);
      font-weight: 600;
      white-space: nowrap;
      cursor: pointer;
      transition: background-color var(--transition-fast), border-color var(--transition-fast);
    }
    button.quiet:hover { border-color: var(--border-strong); background: var(--bg-surface-subtle); }
    @media (max-width: 600px) {
      .ui-filters { align-items: stretch; }
      .ui-filters > * { width: 100%; }
      label:first-of-type { flex-basis: 100%; }
    }
  `],
})
export class FilterBarComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchInput$ = new Subject<string>();

  @Input() searchPlaceholder = 'Référence ou client';
  @Input() filterLabel = 'Statut';
  @Input() options: UiFilterOption[] = [];
  @Input() queryValue = '';
  @Input() filterValue = '';
  @Output() apply = new EventEmitter<{ query: string; filter: string }>();

  ngOnInit(): void {
    this.searchInput$
      .pipe(debounceTime(350), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.emitNow());
  }

  onQueryInput(value: string): void {
    this.queryValue = value;
    this.searchInput$.next(value);
  }

  onFilterChange(value: string): void {
    this.filterValue = value;
    this.emitNow();
  }

  resetFilters(): void {
    this.queryValue = '';
    this.filterValue = '';
    this.emitNow();
  }

  emitNow(): void {
    this.apply.emit({ query: this.queryValue, filter: this.filterValue });
  }
}

@Component({
  selector: 'c360-pagination',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="ui-pagination" aria-label="Pagination">
      <button type="button" [disabled]="page <= 1" (click)="pageChange.emit(page - 1)">Précédent</button>
      <span aria-live="polite">Page {{ page }} sur {{ pageCount }}</span>
      <button type="button" [disabled]="page >= pageCount" (click)="pageChange.emit(page + 1)">Suivant</button>
    </nav>
  `,
  styles: [`
    .ui-pagination { display: flex; align-items: center; justify-content: center; gap: 1rem; margin-top: 1rem; color: var(--text-secondary); }
    button {
      padding: 0.5rem 0.85rem;
      border: 1px solid var(--border-default);
      border-radius: var(--radius-sm);
      background: var(--bg-surface);
      color: var(--text-primary);
      font-weight: 600;
      cursor: pointer;
      transition: background-color var(--transition-fast), border-color var(--transition-fast);
    }
    button:hover:not(:disabled) { border-color: var(--border-strong); background: var(--bg-surface-subtle); }
    button:disabled { opacity: 0.45; cursor: not-allowed; }
  `],
})
export class PaginationComponent {
  @Input() page = 1;
  @Input() pageCount = 1;
  @Output() pageChange = new EventEmitter<number>();
}

@Component({
  selector: 'c360-file-upload',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="ui-file">
      <span>{{ label }}</span>
      <input type="file" [accept]="accept" [multiple]="multiple" [disabled]="disabled" (change)="choose($event)" />
      @if (hint) {
        <small>{{ hint }}</small>
      }
    </label>
  `,
  imports: [CommonModule],
  styles: [`
    .ui-file { display: grid; gap: 0.35rem; color: var(--text-primary); font-weight: 600; }
    .ui-file input { height: auto; padding: 0.6rem; border: 1px dashed var(--border-strong); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-secondary); }
    .ui-file small { color: var(--text-muted); font-weight: 400; }
  `],
})
export class FileUploadComponent {
  @Input() label = 'Ajouter un fichier';
  @Input() accept = '.pdf,.jpg,.jpeg,.png';
  @Input() multiple = false;
  @Input() disabled = false;
  @Input() hint = 'Le fichier sera vérifié par le serveur.';
  @Output() filesSelected = new EventEmitter<FileList | null>();
  choose(event: Event): void { this.filesSelected.emit((event.target as HTMLInputElement).files); }
}

@Component({
  selector: 'c360-searchable-select',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="ui-search-select">
      <span>{{ label }}</span>
      <input [attr.list]="listId" [value]="selectedLabel" [placeholder]="placeholder" (input)="select($any($event.target).value)" [attr.aria-label]="label" />
      <datalist [id]="listId">
        @for (option of options; track option.value) {
          <option [value]="option.label"></option>
        }
      </datalist>
    </label>
  `,
  styles: [`
    .ui-search-select { display: grid; gap: 0.35rem; color: var(--text-primary); font-weight: 600; }
    .ui-search-select input { height: 2.5rem; padding: 0 0.75rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); }
    .ui-search-select span { font-size: var(--ds-font-size-sm); }
  `],
})
export class SearchableSelectComponent {
  private static nextId = 0;
  @Input() label = 'Choisir';
  @Input() placeholder = 'Rechercher';
  @Input() options: UiFilterOption[] = [];
  @Input() selectedValue = '';
  @Output() selectedValueChange = new EventEmitter<string>();
  readonly listId = 'ui-search-options-' + SearchableSelectComponent.nextId++;
  get selectedLabel(): string { return this.options.find(option => option.value === this.selectedValue)?.label ?? ''; }
  select(label: string): void {
    const option = this.options.find(item => item.label === label);
    if (option) this.selectedValueChange.emit(option.value);
  }
}
