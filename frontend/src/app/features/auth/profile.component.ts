import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'c360-profile',
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="home-shell">
      <header class="app-header">
        <a class="brand-lockup" routerLink="/"><span class="brand-mark small">360°</span><span>CRÉDIT 360°</span></a>
        <button class="quiet-button" type="button" (click)="logout()">Déconnexion</button>
      </header>
      <section class="welcome-panel profile-panel">
        <p class="eyebrow">MON COMPTE</p><h1>Mon profil</h1>
        <dl><dt>Nom affiché</dt><dd>{{ auth.user?.fullName }}</dd>
          @if (auth.user?.firstName) { <dt>Prénom</dt><dd>{{ auth.user?.firstName }}</dd> }
          @if (auth.user?.lastName) { <dt>Nom</dt><dd>{{ auth.user?.lastName }}</dd> }
          @if (auth.user?.professionalRegistration) { <dt>Matricule</dt><dd>{{ auth.user?.professionalRegistration }}</dd> }
          <dt>Email professionnel</dt><dd>{{ auth.user?.email }}</dd>
          @if (auth.user?.professionalPhone) { <dt>Téléphone</dt><dd>{{ auth.user?.professionalPhone }}</dd> }
          @if (auth.user?.professionalFunction) { <dt>Fonction</dt><dd>{{ auth.user?.professionalFunction }}</dd> }
          <dt>Rôle</dt><dd>{{ auth.user?.role }}</dd></dl>
        <a class="primary-button" routerLink="/change-password">Modifier mon mot de passe</a>
      </section>
    </main>
  `,
  styles: [`dl{display:grid;grid-template-columns:minmax(8rem,12rem) 1fr;gap:.8rem 1.4rem;margin:2rem 0;color:#536176}dt{font-weight:700;color:#20344f}dd{margin:0}`],
})
export class ProfileComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  logout(): void { this.auth.logout().subscribe({ complete: () => void this.router.navigateByUrl('/login'), error: () => { this.auth.clearSession(); void this.router.navigateByUrl('/login'); } }); }
}
