import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ThemeService } from '../../core/services/theme.service';

@Component({
  selector: 'c360-profile',
  standalone: true,
  imports: [RouterLink, DatePipe],
  template: `
    <div class="profile-page">
      <header class="profile-topbar">
        <div class="topbar-inner">
          <a class="brand-lockup" routerLink="/">
            <span class="brand-mark small">360°</span>
            <span>CRÉDIT 360°</span>
          </a>
          <div class="topbar-actions">
            <button
              type="button"
              class="icon-btn"
              (click)="theme.toggle()"
              [attr.aria-label]="theme.theme() === 'dark' ? 'Activer le mode clair' : 'Activer le mode sombre'"
              [attr.title]="theme.theme() === 'dark' ? 'Mode clair' : 'Mode sombre'"
            >
              @if (theme.theme() === 'dark') {
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" /></svg>
              } @else {
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>
              }
            </button>
            <a class="secondary" routerLink="/">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6M9 12h11" /></svg>
              Retour à l’espace
            </a>
            <button class="quiet-button" type="button" (click)="logout()">Déconnexion</button>
          </div>
        </div>
      </header>

      <main class="profile-container">
        <div class="profile-grid">
          <!-- Left Identity Card -->
          <aside class="identity-card">
            <div class="identity-banner" aria-hidden="true"></div>
            <div class="identity-body">
              <div class="avatar-lg" aria-hidden="true">{{ initials }}</div>
              <p class="eyebrow">MON COMPTE</p>
              <h1>{{ auth.user?.fullName }}</h1>
              <p class="email">{{ auth.user?.email }}</p>
              <span class="role-badge">{{ roleLabel }}</span>

              <div class="quick-stats">
                <div>
                  <span>Habilitations actives</span>
                  <strong>{{ auth.user?.permissions?.length ?? 0 }}</strong>
                </div>
                @if (auth.user?.lastLoginAt) {
                  <div>
                    <span>Dernière connexion</span>
                    <strong>{{ auth.user?.lastLoginAt | date:'short' }}</strong>
                  </div>
                }
              </div>

              <div class="identity-actions">
                <a class="primary-button button-link" routerLink="/change-password">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>
                  Modifier mon mot de passe
                </a>
              </div>
            </div>
          </aside>

          <!-- Right Details & Security Sections -->
          <section class="details-column">
            <article class="info-card">
              <header class="card-head">
                <div>
                  <p class="eyebrow">IDENTITÉ PROFESSIONNELLE</p>
                  <h2>Mon profil</h2>
                </div>
              </header>
              <dl class="info-grid">
                <div>
                  <dt>Nom affiché</dt>
                  <dd>{{ auth.user?.fullName || '—' }}</dd>
                </div>
                @if (auth.user?.firstName) {
                  <div>
                    <dt>Prénom</dt>
                    <dd>{{ auth.user?.firstName }}</dd>
                  </div>
                }
                @if (auth.user?.lastName) {
                  <div>
                    <dt>Nom</dt>
                    <dd>{{ auth.user?.lastName }}</dd>
                  </div>
                }
                @if (auth.user?.professionalRegistration) {
                  <div>
                    <dt>Matricule</dt>
                    <dd>{{ auth.user?.professionalRegistration }}</dd>
                  </div>
                }
                <div>
                  <dt>Email professionnel</dt>
                  <dd>{{ auth.user?.email || '—' }}</dd>
                </div>
                @if (auth.user?.professionalPhone) {
                  <div>
                    <dt>Téléphone</dt>
                    <dd>{{ auth.user?.professionalPhone }}</dd>
                  </div>
                }
                @if (auth.user?.professionalFunction) {
                  <div>
                    <dt>Fonction</dt>
                    <dd>{{ auth.user?.professionalFunction }}</dd>
                  </div>
                }
                <div>
                  <dt>Rôle</dt>
                  <dd>{{ auth.user?.role }}</dd>
                </div>
              </dl>
            </article>

            <article class="info-card">
              <header class="card-head">
                <div>
                  <p class="eyebrow">SÉCURITÉ &amp; ACCÈS</p>
                  <h2>Permissions actives</h2>
                </div>
              </header>
              @if (auth.user?.permissions?.length) {
                <div class="permissions-list">
                  @for (perm of auth.user!.permissions; track perm) {
                    <span class="perm-chip">{{ perm }}</span>
                  }
                </div>
              } @else {
                <p class="muted-note">Aucune permission active chargée pour cette session.</p>
              }
            </article>
          </section>
        </div>
      </main>
    </div>
  `,
  styles: [`
    :host { display: block; min-height: 100vh; background: var(--bg-canvas); color: var(--text-primary); }
    .profile-page { min-height: 100vh; display: grid; grid-template-rows: auto 1fr; }
    .profile-topbar {
      position: sticky;
      top: 0;
      z-index: 30;
      background: var(--bg-surface);
      border-bottom: 1px solid var(--border-default);
      box-shadow: var(--shadow-sm);
    }
    .topbar-inner {
      max-width: 72rem;
      margin: 0 auto;
      padding: 0.75rem clamp(1rem, 3vw, 2rem);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
    }
    .brand-lockup { display: inline-flex; align-items: center; gap: 0.7rem; color: var(--text-primary); text-decoration: none; font-weight: 700; }
    .topbar-actions { display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap; }
    .icon-btn {
      display: grid;
      place-items: center;
      width: 2.25rem;
      height: 2.25rem;
      border: 1px solid var(--border-default);
      border-radius: var(--radius-sm);
      background: var(--bg-surface);
      color: var(--text-secondary);
      cursor: pointer;
    }
    .icon-btn:hover { background: var(--bg-surface-subtle); border-color: var(--border-strong); color: var(--text-primary); }
    .icon-btn svg, .secondary svg, .primary-button svg { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.8; }
    .secondary {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      min-height: 2.25rem;
      padding: 0.4rem 0.8rem;
      border: 1px solid var(--border-default);
      border-radius: var(--radius-sm);
      background: var(--bg-surface);
      color: var(--text-primary);
      text-decoration: none;
      font-size: 0.84rem;
      font-weight: 600;
    }
    .secondary:hover { background: var(--bg-surface-subtle); border-color: var(--border-strong); }

    .profile-container { width: 100%; max-width: 72rem; margin: 0 auto; padding: clamp(1.25rem, 3vw, 2.25rem) clamp(1rem, 3vw, 2rem); }
    .profile-grid { display: grid; grid-template-columns: minmax(17rem, 21rem) minmax(0, 1fr); gap: 1.5rem; align-items: start; }

    .identity-card, .info-card {
      border: 1px solid var(--border-default);
      border-radius: var(--radius-lg);
      background: var(--bg-surface);
      box-shadow: var(--shadow-sm);
      overflow: hidden;
    }
    .identity-banner { height: 4.75rem; background: linear-gradient(135deg, var(--bg-sidebar), var(--primary)); }
    .identity-body { padding: 0 1.35rem 1.5rem; margin-top: -2.25rem; }
    .avatar-lg {
      width: 4.5rem;
      height: 4.5rem;
      display: grid;
      place-items: center;
      border-radius: 50%;
      border: 3px solid var(--bg-surface);
      background: var(--primary);
      color: var(--text-on-primary);
      font-size: 1.35rem;
      font-weight: 700;
      box-shadow: var(--shadow-md);
      margin-bottom: 0.85rem;
    }
    .identity-body h1 { margin: 0.2rem 0 0.25rem; font-size: 1.35rem; color: var(--text-primary); }
    .email { margin: 0 0 0.75rem; color: var(--text-secondary); font-size: 0.85rem; overflow-wrap: anywhere; }
    .role-badge {
      display: inline-flex;
      padding: 0.22rem 0.65rem;
      border-radius: 999px;
      border: 1px solid var(--info-border);
      background: var(--primary-soft);
      color: var(--primary-text);
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.04em;
    }
    .quick-stats {
      display: grid;
      gap: 0.75rem;
      margin: 1.25rem 0;
      padding: 1rem 0;
      border-top: 1px solid var(--border-default);
      border-bottom: 1px solid var(--border-default);
    }
    .quick-stats > div { display: flex; align-items: baseline; justify-content: space-between; gap: 0.75rem; }
    .quick-stats span { color: var(--text-muted); font-size: 0.78rem; }
    .quick-stats strong { color: var(--text-primary); font-size: 0.9rem; font-variant-numeric: tabular-nums; }
    .identity-actions { display: grid; }
    .identity-actions .primary-button { margin-top: 0; gap: 0.5rem; }

    .details-column { display: grid; gap: 1.25rem; }
    .info-card { padding: 1.35rem; }
    .card-head { margin-bottom: 1.1rem; padding-bottom: 0.75rem; border-bottom: 1px solid var(--border-default); }
    .card-head h2 { margin: 0.15rem 0 0; font-size: 1.1rem; color: var(--text-primary); }
    .info-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
      gap: 1rem 1.5rem;
      margin: 0;
    }
    .info-grid dt { color: var(--text-muted); font-size: 0.75rem; font-weight: 600; margin-bottom: 0.25rem; }
    .info-grid dd { margin: 0; color: var(--text-primary); font-size: 0.92rem; font-weight: 600; overflow-wrap: anywhere; }

    .permissions-list { display: flex; flex-wrap: wrap; gap: 0.45rem; }
    .perm-chip {
      padding: 0.25rem 0.55rem;
      border: 1px solid var(--border-default);
      border-radius: var(--radius-sm);
      background: var(--bg-surface-subtle);
      color: var(--text-secondary);
      font-size: 0.75rem;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
    .muted-note { margin: 0; color: var(--text-muted); font-size: 0.85rem; }

    @media (max-width: 820px) {
      .profile-grid { grid-template-columns: 1fr; }
    }
  `],
})
export class ProfileComponent {
  readonly auth = inject(AuthService);
  readonly theme = inject(ThemeService);
  private readonly router = inject(Router);

  get initials(): string {
    return (this.auth.user?.fullName ?? this.auth.user?.email ?? 'C360')
      .trim()
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part.charAt(0).toLocaleUpperCase('fr-FR'))
      .join('');
  }

  get roleLabel(): string {
    return this.auth.user?.role?.toLocaleUpperCase('fr-FR') ?? '';
  }

  logout(): void {
    this.auth.logout().subscribe({
      complete: () => void this.router.navigateByUrl('/login'),
      error: () => { this.auth.clearSession(); void this.router.navigateByUrl('/login'); },
    });
  }
}
