import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'c360-change-password',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <main class="auth-shell">
      <section class="auth-card" aria-labelledby="password-title">
        <div class="brand-mark" aria-hidden="true">360°</div>
        <p class="eyebrow">SÉCURITÉ DU COMPTE</p>
        <h1 id="password-title">Changez votre mot de passe</h1>
        <p class="intro">Un nouveau mot de passe est requis avant de poursuivre.</p>
        @if (error) { <p class="form-error" role="alert">{{ error }}</p> }
        @if (success) { <p class="success-message" role="status">Mot de passe modifié. Connectez-vous avec votre nouveau mot de passe.</p> }
        @if (!success) {
          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <label for="current-password">Mot de passe temporaire ou actuel</label>
            <input id="current-password" type="password" autocomplete="current-password" formControlName="currentPassword" required />
            <label for="new-password">Nouveau mot de passe</label>
            <input id="new-password" type="password" autocomplete="new-password" formControlName="newPassword" required />
            <small>12 caractères minimum</small>
            <label for="confirm-password">Confirmer le nouveau mot de passe</label>
            <input id="confirm-password" type="password" autocomplete="new-password" formControlName="confirmPassword" required />
            <button class="primary-button" type="submit" [disabled]="busy || form.invalid">
              {{ busy ? 'Enregistrement…' : 'Modifier le mot de passe' }}
            </button>
          </form>
        }
        @if (success) { <a class="text-link" routerLink="/login">Aller à la connexion</a> }
      </section>
    </main>
  `,
})
export class ChangePasswordComponent {
  private readonly builder = inject(FormBuilder).nonNullable;
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly form = this.builder.group({
    currentPassword: ['', Validators.required],
    newPassword: ['', [Validators.required, Validators.minLength(12), Validators.maxLength(72)]],
    confirmPassword: ['', Validators.required],
  });
  busy = false;
  success = false;
  error = '';

  submit(): void {
    if (this.form.invalid || this.busy) return;
    const { currentPassword, newPassword, confirmPassword } = this.form.getRawValue();
    if (newPassword !== confirmPassword) { this.error = 'Les mots de passe ne correspondent pas.'; return; }
    this.busy = true;
    this.error = '';
    this.auth.changePassword(currentPassword, newPassword).subscribe({
      next: () => { this.busy = false; this.success = true; void this.router.navigateByUrl('/login'); },
      error: () => { this.busy = false; this.error = 'Modification impossible. Vérifiez votre mot de passe et réessayez.'; },
    });
  }
}
