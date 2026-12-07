import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'c360-forgot-password',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <main class="auth-shell">
      <section class="auth-card" aria-labelledby="forgot-title">
        <a class="back-link" routerLink="/login">← Retour à la connexion</a>
        <p class="eyebrow">RÉCUPÉRATION DU COMPTE</p>
        <h1 id="forgot-title">Mot de passe oublié</h1>
        @if (!sent) {
          <p class="intro">Saisissez votre adresse professionnelle. Si elle correspond à un compte actif, un lien vous sera envoyé.</p>
          @if (error) { <p class="form-error" role="alert">{{ error }}</p> }
          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <label for="email">Adresse e-mail</label>
            <input id="email" type="email" autocomplete="email" formControlName="email" required />
            @if (form.controls.email.touched && form.controls.email.invalid) {
              <small class="field-error">Saisissez une adresse e-mail valide.</small>
            }
            <button class="primary-button" type="submit" [disabled]="busy || form.invalid">Envoyer le lien</button>
          </form>
        } @else {
          <p class="success-message" role="status">Si un compte actif correspond à cette adresse, un message de réinitialisation a été envoyé.</p>
        }
        <a class="text-link" routerLink="/login">Retour à la connexion</a>
      </section>
    </main>
  `,
})
export class ForgotPasswordComponent {
  private readonly builder = inject(FormBuilder).nonNullable;
  private readonly auth = inject(AuthService);
  readonly form = this.builder.group({ email: ['', [Validators.required, Validators.email, Validators.maxLength(320)]] });
  busy = false;
  sent = false;
  error = '';

  submit(): void {
    if (this.form.invalid || this.busy) return;
    this.busy = true;
    this.error = '';
    this.auth.forgotPassword(this.form.controls.email.value).subscribe({
      next: () => { this.busy = false; this.sent = true; },
      error: () => { this.busy = false; this.error = 'La demande n’a pas pu être traitée. Réessayez plus tard.'; },
    });
  }
}
