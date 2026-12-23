import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';

export interface DetailTab { id: string; label: string; }
@Component({
  selector: 'c360-detail-tabs',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ui-tabs" role="tablist" aria-label="Sections du détail">
      @for (tab of tabs; track tab.id) {
        <button type="button" role="tab" [attr.aria-selected]="tab.id === activeId" [class.active]="tab.id === activeId" (click)="activeIdChange.emit(tab.id)">{{ tab.label }}</button>
      }
    </div>
  `,
  styles: [`
    .ui-tabs { display: flex; gap: 0.25rem; overflow-x: auto; border-bottom: 1px solid var(--border-default); }
    .ui-tabs button { flex: 0 0 auto; padding: 0.7rem 1rem; border: 0; border-bottom: 3px solid transparent; background: transparent; color: var(--text-secondary); font-weight: 600; cursor: pointer; transition: color var(--transition-fast), border-color var(--transition-fast); }
    .ui-tabs button:hover { color: var(--text-primary); }
    .ui-tabs button.active { border-color: var(--primary); color: var(--primary-text); }
    .ui-tabs button:focus-visible { outline-offset: -2px; }
  `],
})
export class DetailTabsComponent {
  @Input() tabs: DetailTab[] = [];
  @Input() activeId = '';
  @Output() activeIdChange = new EventEmitter<string>();
}

export interface HistoryEvent { title: string; date: string | Date; description?: string; actor?: string; }
@Component({
  selector: 'c360-history-timeline',
  standalone: true,
  imports: [CommonModule, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="ui-timeline" aria-label="Historique">
      @for (event of events; track $index) {
        <li>
          <span class="dot" aria-hidden="true"></span>
          <div>
            <div class="line"><strong>{{ event.title }}</strong><time>{{ event.date | date:'dd/MM/yyyy HH:mm' }}</time></div>
            @if (event.description) { <p>{{ event.description }}</p> }
            @if (event.actor) { <small>{{ event.actor }}</small> }
          </div>
        </li>
      }
    </ol>
  `,
  styles: [`
    .ui-timeline { list-style: none; margin: 0; padding: 0; }
    .ui-timeline li { position: relative; display: grid; grid-template-columns: 1rem 1fr; gap: 0.75rem; padding-bottom: 1.25rem; }
    .ui-timeline li:not(:last-child):before { position: absolute; content: ''; left: 0.42rem; top: 0.8rem; bottom: 0; width: 1px; background: var(--border-default); }
    .dot { z-index: 1; width: 0.85rem; height: 0.85rem; margin-top: 0.2rem; border: 2px solid var(--primary); border-radius: 50%; background: var(--bg-surface); }
    .line { display: flex; justify-content: space-between; gap: 1rem; color: var(--text-primary); }
    .line time, .ui-timeline small { color: var(--text-muted); font-size: var(--ds-font-size-xs); }
    .ui-timeline p { margin: 0.25rem 0; color: var(--text-secondary); }
    @media (max-width: 560px) { .line { flex-direction: column; gap: 0.2rem; } }
  `],
})
export class HistoryTimelineComponent {
  @Input() events: HistoryEvent[] = [];
}

export interface WorkflowStep { label: string; description?: string; }
@Component({
  selector: 'c360-workflow-stepper',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="ui-stepper" aria-label="Étapes du parcours">
      @for (step of steps; let i = $index; track i) {
        <li [class.done]="i < activeIndex" [class.current]="i === activeIndex" [attr.aria-current]="i === activeIndex ? 'step' : null">
          <span class="number">{{ isDone(i) ? '✓' : i + 1 }}</span>
          <div><strong>{{ step.label }}</strong>@if (step.description) { <small>{{ step.description }}</small> }</div>
        </li>
      }
    </ol>
  `,
  styles: [`
    .ui-stepper { display: flex; list-style: none; margin: 0; padding: 0; overflow-x: auto; }
    .ui-stepper li { position: relative; display: flex; align-items: flex-start; gap: 0.55rem; flex: 1; min-width: 8.5rem; padding: 0.3rem 0.75rem 0.5rem 0; color: var(--text-secondary); }
    .ui-stepper li:not(:last-child):after { content: ''; position: absolute; top: 0.9rem; left: 2rem; right: 0.25rem; height: 2px; background: var(--border-default); }
    .number { z-index: 1; display: grid; place-items: center; flex: 0 0 1.75rem; height: 1.75rem; border: 1px solid var(--border-default); border-radius: 50%; background: var(--bg-surface); color: var(--text-primary); font-size: var(--ds-font-size-xs); font-weight: 700; }
    .current { color: var(--text-primary) !important; }
    .current .number { border-color: var(--primary); background: var(--primary); color: var(--text-on-primary); }
    .done .number { border-color: var(--success); background: var(--success); color: #FFFFFF; }
    .ui-stepper strong, .ui-stepper small { display: block; }
    .ui-stepper small { margin-top: 0.2rem; color: var(--text-muted); font-size: var(--ds-font-size-xs); }
  `],
})
export class WorkflowStepperComponent {
  @Input() steps: WorkflowStep[] = [];
  @Input() activeIndex = 0;
  isDone(index: number): boolean { return index < this.activeIndex; }
}
