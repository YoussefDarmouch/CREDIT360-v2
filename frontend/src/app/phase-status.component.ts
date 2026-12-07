import { Component } from '@angular/core';

@Component({
  selector: 'c360-phase-status',
  standalone: true,
  template: `
    <main>
      <section aria-labelledby="title">
        <h1 id="title">CRÉDIT 360° V2</h1>
        <p>Socle technique initialisé.</p>
        <p>Aucun module métier n’est activé dans cette phase.</p>
      </section>
    </main>
  `,
})
export class PhaseStatusComponent {}
