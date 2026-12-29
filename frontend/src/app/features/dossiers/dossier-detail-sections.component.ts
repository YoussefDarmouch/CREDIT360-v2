import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';

export interface DossierDetailSection {
  readonly id: string;
  readonly label: string;
}

@Component({
  selector: 'c360-dossier-detail-sections',
  standalone: true,
  template: `
    @if (sections.length) {
      <nav class="section-nav" role="tablist" aria-label="Sections du dossier">
        @for (section of sections; track section.id) {
          <button type="button" role="tab" [attr.aria-selected]="section.id === activeId" [class.active]="section.id === activeId" (click)="activeIdChange.emit(section.id)">{{ section.label }}</button>
        }
      </nav>
    }
  `,
  styles: [`
    :host{display:block;margin:0 0 .75rem;min-width:0}.section-nav{display:flex;flex-wrap:wrap;gap:.35rem;padding:.35rem;border:1px solid var(--border-default);border-radius:var(--radius-md);background:var(--bg-surface);min-width:0}
    button{flex:0 0 auto;padding:.55rem .75rem;border:0;border-bottom:2px solid transparent;border-radius:var(--radius-sm);background:transparent;color:var(--text-secondary);font:inherit;font-size:.82rem;font-weight:600;white-space:nowrap;cursor:pointer;transition:color var(--transition-fast),background-color var(--transition-fast)}
    button:hover,button:focus-visible,button.active{border-color:var(--primary);background:var(--primary-soft);color:var(--primary-text);outline:none}
  `],
})
export class DossierDetailSectionsComponent implements OnChanges {
  @Input() sections: readonly DossierDetailSection[] = [];
  @Input() activeId = '';
  @Output() readonly activeIdChange = new EventEmitter<string>();

  ngOnChanges(): void {
    if (this.sections.length > 0 && !this.sections.some(s => s.id === this.activeId)) {
      const fallbackId = this.sections[0].id;
      Promise.resolve().then(() => this.activeIdChange.emit(fallbackId));
    }
  }
}
