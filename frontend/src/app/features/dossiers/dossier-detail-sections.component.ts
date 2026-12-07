import { Component, Input } from '@angular/core';

export interface DossierDetailSection {
  readonly id: string;
  readonly label: string;
}

@Component({
  selector: 'c360-dossier-detail-sections',
  standalone: true,
  template: `
    @if (sections.length) {
      <nav class="section-nav" aria-label="Sections du dossier">
        @for (section of sections; track section.id) {
          <a [href]="'#' + section.id">{{ section.label }}</a>
        }
      </nav>
    }
  `,
  styles: [`
    :host{display:block;margin:0 0 1rem}.section-nav{display:flex;gap:.45rem;overflow-x:auto;padding:.35rem;border:1px solid var(--color-border);border-radius:.65rem;background:#fff}
    a{flex:0 0 auto;padding:.55rem .75rem;border-radius:.45rem;color:var(--color-secondary);font-size:.82rem;font-weight:700;text-decoration:none;white-space:nowrap}
    a:hover,a:focus-visible{background:var(--color-primary-light);color:var(--color-primary);outline:none}
  `],
})
export class DossierDetailSectionsComponent {
  @Input() sections: readonly DossierDetailSection[] = [];
}
