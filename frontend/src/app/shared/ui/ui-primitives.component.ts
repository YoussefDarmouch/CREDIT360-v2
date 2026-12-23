import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'c360-page-header',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="ui-page-header">
      <div>
        @if (eyebrow) { <p class="ui-eyebrow">{{ eyebrow }}</p> }
        <h1>{{ title }}</h1>
        @if (description) { <p>{{ description }}</p> }
      </div>
      <div class="ui-page-actions"><ng-content select="[page-actions]" /></div>
    </header>
  `,
  styles: [`
    .ui-page-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 1.5rem; margin-bottom: 1.5rem; }
    .ui-page-header h1 { margin: 0; color: var(--text-primary); font-size: var(--ds-font-size-xl); }
    .ui-page-header p:not(.ui-eyebrow) { margin: 0.4rem 0 0; color: var(--text-secondary); }
    .ui-eyebrow { margin: 0 0 0.35rem; color: var(--primary-text); font-size: var(--ds-font-size-xs); font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; }
    .ui-page-actions { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    @media (max-width: 600px) { .ui-page-header { flex-direction: column; } .ui-page-actions { width: 100%; } }
  `],
})
export class PageHeaderComponent {
  @Input({ required: true }) title = '';
  @Input() description = '';
  @Input() eyebrow = '';
}

@Component({
  selector: 'c360-status-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="ui-status" [attr.data-tone]="tone">{{ label }}</span>`,
  styles: [`
    .ui-status {
      display: inline-flex;
      align-items: center;
      width: max-content;
      padding: 0.2rem 0.6rem;
      border: 1px solid var(--border-default);
      border-radius: 999px;
      background: var(--bg-surface-subtle);
      color: var(--text-secondary);
      font-size: var(--ds-font-size-xs);
      font-weight: 600;
    }
    .ui-status[data-tone=success] { border-color: var(--success-border); background: var(--success-soft); color: var(--success); }
    .ui-status[data-tone=warning] { border-color: var(--warning-border); background: var(--warning-soft); color: var(--warning); }
    .ui-status[data-tone=danger] { border-color: var(--danger-border); background: var(--danger-soft); color: var(--danger); }
    .ui-status[data-tone=info] { border-color: var(--info-border); background: var(--info-soft); color: var(--info); }
  `],
})
export class StatusBadgeComponent {
  @Input({ required: true }) label = '';
  @Input() tone: 'neutral' | 'success' | 'warning' | 'danger' | 'info' = 'neutral';
}

@Component({
  selector: 'c360-alert-banner',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="ui-alert" [attr.data-tone]="tone" [attr.role]="tone === 'danger' ? 'alert' : 'status'">
      <div>@if (title) { <strong>{{ title }}</strong> }<ng-content /></div>
      @if (dismissible) { <button type="button" aria-label="Fermer le message" (click)="dismiss.emit()">×</button> }
    </section>
  `,
  styles: [`
    .ui-alert { display: flex; justify-content: space-between; gap: 1rem; padding: 1rem; border: 1px solid var(--border-default); border-left: 4px solid var(--primary); border-radius: var(--radius-md); background: var(--bg-surface); color: var(--text-primary); }
    .ui-alert[data-tone=success] { border-left-color: var(--success); background: var(--success-soft); }
    .ui-alert[data-tone=warning] { border-left-color: var(--warning); background: var(--warning-soft); }
    .ui-alert[data-tone=danger] { border-left-color: var(--danger); background: var(--danger-soft); }
    .ui-alert strong { display: block; margin-bottom: 0.2rem; }
    .ui-alert button { border: 0; background: transparent; color: inherit; cursor: pointer; font-size: 1.2rem; }
  `],
})
export class AlertBannerComponent {
  @Input() title = '';
  @Input() tone: 'info' | 'success' | 'warning' | 'danger' = 'info';
  @Input() dismissible = false;
  @Output() dismiss = new EventEmitter<void>();
}

@Component({
  selector: 'c360-empty-state',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section class="ui-state"><span aria-hidden="true">⌕</span><h2>{{ title }}</h2><p>{{ description }}</p><ng-content /></section>`,
  styles: [`
    .ui-state { display: grid; justify-items: center; text-align: center; gap: 0.5rem; padding: 2.5rem 1rem; border: 1px dashed var(--border-strong); border-radius: var(--radius-lg); background: var(--bg-surface); color: var(--text-primary); }
    .ui-state > span { font-size: 2rem; color: var(--text-muted); }
    .ui-state h2, .ui-state p { margin: 0; }
    .ui-state p { color: var(--text-secondary); }
  `],
})
export class EmptyStateComponent {
  @Input() title = 'Aucun résultat';
  @Input() description = '';
}

@Component({
  selector: 'c360-loading-state',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="ui-loading" role="status" aria-live="polite"><span class="ui-spinner" aria-hidden="true"></span><span>{{ label }}</span></div>`,
  styles: [`
    .ui-loading { display: flex; align-items: center; gap: 0.65rem; padding: 1rem; color: var(--text-secondary); }
    .ui-spinner { width: 1rem; height: 1rem; border: 2px solid var(--border-strong); border-top-color: var(--primary); border-radius: 50%; animation: ui-spin 0.8s linear infinite; }
    @keyframes ui-spin { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .ui-spinner { animation: none; } }
  `],
})
export class LoadingStateComponent {
  @Input() label = 'Chargement…';
}

@Component({
  selector: 'c360-error-state',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="ui-error" role="alert">
      <div><h2>{{ title }}</h2><p>{{ message }}</p></div>
      @if (retryable) { <button type="button" (click)="retry.emit()">Réessayer</button> }
    </section>
  `,
  styles: [`
    .ui-error { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1rem; border: 1px solid var(--danger-border); border-radius: var(--radius-md); background: var(--danger-soft); color: var(--danger); }
    .ui-error h2, .ui-error p { margin: 0; }
    .ui-error p { margin-top: 0.25rem; }
    .ui-error button { padding: 0.5rem 0.75rem; border: 1px solid var(--danger-border); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); cursor: pointer; }
  `],
})
export class ErrorStateComponent {
  @Input() title = 'Une erreur est survenue';
  @Input() message = '';
  @Input() retryable = false;
  @Output() retry = new EventEmitter<void>();
}

@Component({
  selector: 'c360-kpi-card',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<article class="ui-kpi"><span>{{ label }}</span><strong>{{ value }}</strong>@if (detail) { <small>{{ detail }}</small> }</article>`,
  styles: [`
    .ui-kpi { display: grid; gap: 0.35rem; padding: 1rem; border: 1px solid var(--border-default); border-radius: var(--radius-lg); background: var(--bg-surface); box-shadow: var(--shadow-sm); }
    .ui-kpi span, .ui-kpi small { color: var(--text-secondary); font-size: var(--ds-font-size-sm); }
    .ui-kpi strong { color: var(--text-primary); font-size: 1.6rem; font-variant-numeric: tabular-nums; }
  `],
})
export class KpiCardComponent {
  @Input() label = '';
  @Input() value: string | number = '';
  @Input() detail = '';
}

@Component({
  selector: 'c360-toast',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="ui-toast" [attr.data-tone]="tone" [attr.role]="tone === 'danger' ? 'alert' : 'status'" aria-live="polite"><span>{{ message }}</span><button type="button" aria-label="Fermer la notification" (click)="dismiss.emit()">×</button></div>`,
  styles: [`
    .ui-toast { display: flex; align-items: center; justify-content: space-between; gap: 1rem; max-width: 28rem; padding: 0.8rem 1rem; border: 1px solid var(--border-default); border-left: 4px solid var(--primary); border-radius: var(--radius-md); background: var(--bg-surface); box-shadow: var(--shadow-md); color: var(--text-primary); }
    .ui-toast[data-tone=success] { border-left-color: var(--success); }
    .ui-toast[data-tone=warning] { border-left-color: var(--warning); }
    .ui-toast[data-tone=danger] { border-left-color: var(--danger); }
    .ui-toast button { border: 0; background: transparent; color: var(--text-secondary); cursor: pointer; font-size: 1.1rem; }
  `],
})
export class ToastComponent {
  @Input() message = '';
  @Input() tone: 'success' | 'warning' | 'danger' | 'info' = 'info';
  @Output() dismiss = new EventEmitter<void>();
}
