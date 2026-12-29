import { CommonModule, DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, EventEmitter, Inject, Input, OnChanges, Output, SimpleChanges, ViewChild } from '@angular/core';

@Component({
  selector: 'c360-modal-form',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog class="ui-dialog" [attr.data-size]="size" [attr.aria-labelledby]="titleId" [attr.aria-busy]="busy" (cancel)="onCancel($event)" (close)="restoreFocus()">
      <header>
        <div>
          @if (eyebrow) { <p>{{ eyebrow }}</p> }
          <h2 [id]="titleId">{{ title }}</h2>
        </div>
        <button class="icon" type="button" aria-label="Fermer" [disabled]="busy" (click)="dismissDialog()">×</button>
      </header>
      <section class="ui-dialog-body"><ng-content select="[modal-body]" /></section>
      <footer><ng-content select="[modal-actions]" /></footer>
    </dialog>
  `,
  styles: [`
    .ui-dialog:not([open]) { display: none; }
    .ui-dialog { width: min(40rem, calc(100vw - 2rem)); max-height: min(90dvh, 54rem); padding: 0; overflow: hidden; border: 1px solid var(--border-default); border-radius: var(--radius-lg); background: var(--bg-surface); color: var(--text-primary); box-shadow: var(--shadow-lg); }
    .ui-dialog[open] { display: grid; grid-template-rows: auto minmax(0, 1fr) auto; }
    .ui-dialog[data-size="sm"] { width: min(30rem, calc(100vw - 2rem)); }
    .ui-dialog[data-size="md"] { width: min(40rem, calc(100vw - 2rem)); }
    .ui-dialog[data-size="lg"] { width: min(56.25rem, calc(100vw - 2rem)); }
    .ui-dialog[data-size="xl"] { width: min(68.75rem, calc(100vw - 2rem)); }
    .ui-dialog::backdrop { background: rgba(15, 23, 42, 0.58); backdrop-filter: blur(2px); }
    header, footer { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1rem 1.25rem; background: var(--bg-surface); }
    header { border-bottom: 1px solid var(--border-default); }
    header > div { min-width: 0; }
    header p { margin: 0 0 0.2rem; color: var(--primary-text); font-size: var(--ds-font-size-xs); font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; }
    header h2 { margin: 0; color: var(--text-primary); font-size: var(--ds-font-size-lg); }
    header .icon { flex: 0 0 auto; width: 2.25rem; height: 2.25rem; border: 0; border-radius: 50%; background: transparent; color: var(--text-secondary); font-size: 1.5rem; cursor: pointer; }
    header .icon:hover { background: var(--bg-surface-subtle); color: var(--text-primary); }
    .ui-dialog-body { min-height: 0; min-width: 0; overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; padding: 1.25rem; background: var(--bg-surface); color: var(--text-primary); }
    footer { justify-content: flex-end; border-top: 1px solid var(--border-default); }
    footer ::ng-deep [modal-actions] { display: flex; width: 100%; flex-wrap: wrap; justify-content: flex-end; gap: 0.6rem; }
    footer ::ng-deep button { min-width: max-content; min-height: 2.5rem; padding: 0.5rem 0.9rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); font-weight: 600; cursor: pointer; }
    footer ::ng-deep button:hover:not(:disabled) { border-color: var(--border-strong); background: var(--bg-surface-subtle); }
    @media (max-width: 480px) { header, footer { padding: 0.8rem; } .ui-dialog-body { padding: 0.9rem; } footer ::ng-deep button { flex: 1 1 auto; } }
  `],
})
export class ModalFormComponent implements OnChanges {
  @Input() open = false;
  @Input() title = '';
  @Input() eyebrow = '';
  @Input() busy = false;
  @Input() size: 'sm' | 'md' | 'lg' | 'xl' = 'md';
  @Output() dismiss = new EventEmitter<void>();
  @ViewChild('dialog') private dialog?: ElementRef<HTMLDialogElement>;
  private previouslyFocused: HTMLElement | null = null;
  readonly titleId = 'ui-dialog-title-' + ModalFormComponent.nextId++;
  private static nextId = 0;

  constructor(@Inject(DOCUMENT) private readonly doc: Document) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['open'] && this.dialog) {
      if (this.open) this.show();
      else this.close();
    }
  }

  ngAfterViewInit(): void { if (this.open) this.show(); }
  private show(): void {
    const element = this.dialog?.nativeElement;
    if (!element || element.open) return;
    this.previouslyFocused = this.doc.activeElement instanceof HTMLElement ? this.doc.activeElement : null;
    element.showModal();
  }
  private close(): void { const element = this.dialog?.nativeElement; if (element?.open) element.close(); }
  onCancel(event: Event): void { event.preventDefault(); if (!this.busy) this.dismissDialog(); }
  dismissDialog(): void { if (this.busy) return; this.close(); this.dismiss.emit(); }
  restoreFocus(): void { this.previouslyFocused?.focus(); this.previouslyFocused = null; }
}

@Component({
  selector: 'c360-confirm-dialog',
  standalone: true,
  imports: [ModalFormComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <c360-modal-form [open]="open" [title]="title" [busy]="busy" size="sm" eyebrow="Confirmation" (dismiss)="cancel.emit()">
      <p modal-body>{{ message }}</p>
      <div modal-actions>
        <button type="button" [disabled]="busy" (click)="cancel.emit()">Annuler</button>
        <button class="confirm" type="button" [disabled]="busy" (click)="confirm.emit()">{{ busy ? 'Traitement…' : confirmLabel }}</button>
      </div>
    </c360-modal-form>
  `,
  styles: [`.confirm { border-color: var(--primary); background: var(--primary); color: var(--text-on-primary); font-weight: 600; } .confirm:hover:not(:disabled) { border-color: var(--primary-hover); background: var(--primary-hover); }`],
})
export class ConfirmDialogComponent {
  @Input() open = false;
  @Input() title = 'Confirmer l’action';
  @Input() message = '';
  @Input() confirmLabel = 'Confirmer';
  @Input() busy = false;
  @Output() confirm = new EventEmitter<void>();
  @Output() cancel = new EventEmitter<void>();
}
