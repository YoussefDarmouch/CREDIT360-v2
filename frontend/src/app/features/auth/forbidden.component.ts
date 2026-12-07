import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'c360-forbidden',
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="auth-shell">
      <section class="auth-card status-card" aria-labelledby="forbidden-title">
        <div class="status-code">403</div>
        <p class="eyebrow">ACCÈS RESTREINT</p>
        <h1 id="forbidden-title">Cette page n’est pas accessible</h1>
        <p class="intro">Votre compte ne dispose pas de l’autorisation requise.</p>
        <a class="primary-button button-link" routerLink="/">Revenir à mon espace</a>
      </section>
    </main>
  `,
})
export class ForbiddenComponent { }
