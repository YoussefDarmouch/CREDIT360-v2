import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'c360-reset-password',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <main class="auth-shell">
      <section class="auth-card" aria-labelledby="reset-title">
        <a class="back-link" routerLink="/login">← Retour à la connexion</a>
        <p class="eyebrow">SÉCURITÉ DU COMPTE</p>
        <h1 id="reset-title">Créer un nouveau mot de passe</h1>
        @if (!token) { <p class="form-error" role="alert">Le lien est incomplet ou invalide.</p> }
        @if (error) { <p class="form-error" role="alert">{{ error }}</p> }
        @if (done) {
          <p class="success-message" role="status">Votre mot de passe a été modifié. Vous pouvez vous connecter.</p>
          <a class="primary-button button-link" routerLink="/login">Aller à la connexion</a>
        } @else if (token) {
          <p class="intro">Choisissez une phrase de passe d’au moins 12 caractères.</p>
          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <label for="new-password">Nouveau mot de passe</label>
            <input id="new-password" type="password" autocomplete="new-password" formControlName="password" required />
            <label for="confirm-password">Confirmer le mot de passe</label>
            <input id="confirm-password" type="password" autocomplete="new-password" formControlName="confirmation" required />
            @if (form.controls.password.touched && form.controls.password.invalid) {
              <small class="field-error">Utilisez au moins 12 caractères.</small>
            }
            @if (form.controls.confirmation.touched && form.controls.confirmation.value !== form.controls.password.value) {
              <small class="field-error">Les mots de passe ne correspondent pas.</small>
            }
            <button class="primary-button" type="submit" [disabled]="busy || form.invalid || form.controls.password.value !== form.controls.confirmation.value">
              {{ busy ? 'Modification…' : 'Enregistrer le mot de passe' }}
            </button>
          </form>
        }
      </section>
    </main>
  `,
})
export class ResetPasswordComponent {
  private readonly builder = inject(FormBuilder).nonNullable;
  private readonly auth = inject(AuthService);
  readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token');
  readonly form = this.builder.group({
    password: ['', [Validators.required, Validators.minLength(12), Validators.maxLength(72)]],
    confirmation: ['', [Validators.required]],
  });
  busy = false;
  done = false;
  error = '';

  submit(): void {
    const { password, confirmation } = this.form.getRawValue();
    if (!this.token || this.form.invalid || password !== confirmation || this.busy) return;
    this.busy = true;
    this.auth.resetPassword(this.token, password).subscribe({
      next: () => { this.busy = false; this.done = true; this.auth.clearSession(); },
      error: () => { this.busy = false; this.error = 'Le lien est invalide ou expiré. Demandez un nouveau lien.'; },
    });
  }
}
