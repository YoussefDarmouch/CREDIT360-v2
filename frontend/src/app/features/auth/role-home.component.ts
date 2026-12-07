import { Component, inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'c360-role-home',
  standalone: true,
  template: `
    <section class="welcome-panel" aria-labelledby="home-title">
      <p class="eyebrow">ACCUEIL</p>
      <h1 id="home-title">Bonjour, {{ auth.user?.fullName }}</h1>
      <p class="intro">Bienvenue dans votre espace CRÉDIT 360°.</p>
    </section>
  `,
  styles: [`
    .welcome-panel{padding:clamp(1.25rem,3vw,2rem);border:1px solid var(--color-border);border-radius:.9rem;background:var(--color-surface);box-shadow:0 8px 26px #10203f0d}
    .eyebrow{margin:0;color:var(--color-primary);font-size:.7rem;font-weight:800;letter-spacing:.1em}.welcome-panel h1{margin:.5rem 0;color:var(--color-navy);font-size:clamp(1.5rem,3vw,2rem)}.intro{margin:.4rem 0 0;color:var(--color-secondary)}
  `],
})
export class RoleHomeComponent {
  readonly auth = inject(AuthService);
}
