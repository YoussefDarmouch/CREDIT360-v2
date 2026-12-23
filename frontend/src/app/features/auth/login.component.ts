import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'c360-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <main class="auth-shell">
      <aside class="auth-story" aria-label="CRÉDIT 360°">
        <div class="brand-lockup"><span class="brand-mark small" aria-hidden="true">360°</span><span>CRÉDIT 360°<small>Banque Populaire · Espace métier</small></span></div>
        <div class="auth-story-copy"><p class="eyebrow">FINANCEMENT, EN TOUTE CLARTÉ</p><h2>Chaque dossier avance avec une vision claire.</h2><p>Un espace de travail conçu pour suivre les demandes, faciliter l’instruction et accompagner chaque étape du parcours de crédit.</p></div>
        <div class="auth-story-foot">CRÉDIT 360° <span aria-hidden="true">·</span> ESPACE COLLABORATEUR</div>
      </aside>
      <section class="auth-card" aria-labelledby="login-title">
        <div class="brand-mark" aria-hidden="true">360°</div>
        <p class="eyebrow">BANQUE POPULAIRE · ESPACE COLLABORATEUR</p>
        <h1 id="login-title">Bienvenue</h1>
        <p class="intro">Connectez-vous à votre espace CRÉDIT 360°.</p>
        @if (error) { <p class="form-error" role="alert">{{ error }}</p> }
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <label for="email">Adresse e-mail</label>
          <input id="email" type="email" autocomplete="username" formControlName="email" required />
          @if (form.controls.email.touched && form.controls.email.invalid) {
            <small class="field-error">Saisissez une adresse e-mail valide.</small>
          }
          <label for="password">Mot de passe</label>
          <input id="password" type="password" autocomplete="current-password" formControlName="password" required />
          @if (form.controls.password.touched && form.controls.password.invalid) {
            <small class="field-error">Le mot de passe est requis.</small>
          }
          <button class="primary-button" type="submit" [disabled]="busy || form.invalid">
            {{ busy ? 'Connexion…' : 'Se connecter' }}
          </button>
        </form>
        <a class="text-link" routerLink="/forgot-password">Mot de passe oublié ?</a>
        <p class="security-note">Connexion sécurisée · Vos accès sont protégés</p>
      </section>
    </main>
  `,
})
export class LoginComponent {
  private readonly builder = inject(FormBuilder).nonNullable;
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly form = this.builder.group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(320)]],
    password: ['', [Validators.required]],
  });
  busy = false;
  error = '';

  submit(): void {
    if (this.form.invalid || this.busy) return;
    this.busy = true;
    this.error = '';
    const { email, password } = this.form.getRawValue();
    this.auth.login(email, password).subscribe({
      next: (session) => { this.busy = false; void this.router.navigateByUrl(this.auth.landingPath(session.user)); },
      error: () => { this.busy = false; this.error = 'Connexion impossible. Vérifiez vos identifiants puis réessayez.'; },
    });
  }
}
