import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { DossierApiService, DossierDashboard } from '../../core/services/dossier-api.service';
import { NotificationModalService } from '../../core/services/notification-modal.service';
import { StatusBadgeComponent } from '../../shared/ui/ui-primitives.component';

@Component({
  selector: 'c360-advisor-dashboard',
  standalone: true,
  imports: [RouterLink, DatePipe, DecimalPipe, StatusBadgeComponent],
  template: `
    <section class="heading">
      <div>
        <p class="eyebrow">ESPACE CONSEILLER</p>
        <h1>Tableau de bord</h1>
        <p>Suivi de votre portefeuille client, de vos dossiers et de vos crédits actifs.</p>
      </div>
      @if (auth.hasPermission('UC-011')) {
        <a class="primary compact-action" routerLink="/dossiers/nouveau">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          <span>Nouveau dossier</span>
        </a>
      }
    </section>

    @if (loading) {
      <p class="state" role="status">Chargement des indicateurs…</p>
    } @else if (error) {
      <div class="notice error" role="alert">
        {{ error }}
        <button type="button" class="secondary" (click)="load()">Réessayer</button>
      </div>
    } @else if (data) {
      <!-- KPI Cards -->
      <section class="kpi-grid" aria-label="Indicateurs de votre espace">
        <a class="kpi-card" [routerLink]="auth.hasPermission('UC-008') ? '/clients' : null">
          <div class="kpi-top">
            <span>Clients accessibles</span>
            <span class="kpi-icon is-info" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            </span>
          </div>
          <strong>{{ data.accessibleClients }}</strong>
          <small>Portefeuille client</small>
        </a>

        <a class="kpi-card" [routerLink]="auth.hasPermission('UC-012') ? '/dossiers' : null">
          <div class="kpi-top">
            <span>Dossiers en cours</span>
            <span class="kpi-icon is-primary" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>
            </span>
          </div>
          <strong>{{ inProgressCount }}</strong>
          <small>Sur {{ data.totalApplications }} dossier(s)</small>
        </a>

        <a class="kpi-card" [routerLink]="auth.hasPermission('UC-012') ? '/dossiers' : null" [queryParams]="auth.hasPermission('UC-012') ? { status: 'COMPLEMENT_REQUIS' } : null">
          <div class="kpi-top">
            <span>Compléments à traiter</span>
            <span class="kpi-icon is-warning" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
            </span>
          </div>
          <strong>{{ count('COMPLEMENT_REQUIS') }}</strong>
          <small>Action conseiller requise</small>
        </a>

        <a class="kpi-card" [routerLink]="auth.hasPermission('UC-012') ? '/dossiers' : null" [queryParams]="auth.hasPermission('UC-012') ? { status: 'ACCEPTE' } : null">
          <div class="kpi-top">
            <span>Dossiers acceptés</span>
            <span class="kpi-icon is-success" aria-hidden="true">
              <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>
            </span>
          </div>
          <strong>{{ acceptedCount }}</strong>
          <small>Signés : {{ count('SIGNE') }} · Refusés : {{ count('REFUSE') }}</small>
        </a>

        <a class="kpi-card" [routerLink]="auth.hasPermission('UC-038') ? '/credits' : null">
          <div class="kpi-top">
            <span>Crédits actifs</span>
            <span class="kpi-icon is-primary" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg>
            </span>
          </div>
          <strong>{{ count('MIS_EN_PLACE') }}</strong>
          <small>Dossiers mis en place</small>
        </a>
      </section>

      <!-- Donut Chart + Quick Actions -->
      <div class="main-grid">
        <section class="panel" aria-label="Répartition par statut">
          <div class="panel-head">
            <div>
              <p class="eyebrow">PORTEFEUILLE</p>
              <h2>Répartition par statut</h2>
            </div>
            <span class="total-pill">{{ data.totalApplications }} dossier(s)</span>
          </div>

          @if (donutSegments.length === 0) {
            <p class="empty">Aucun dossier enregistré pour le moment.</p>
          } @else {
            <div class="donut-layout">
              <div class="donut-wrap">
                <svg class="donut-svg" viewBox="0 0 180 180" role="img" [attr.aria-label]="'Répartition de ' + data.totalApplications + ' dossiers par statut'">
                  <circle class="donut-track" cx="90" cy="90" r="68" />
                  @for (seg of donutSegments; track seg.status) {
                    <circle
                      class="donut-segment"
                      cx="90"
                      cy="90"
                      r="68"
                      [attr.stroke]="seg.color"
                      [attr.stroke-dasharray]="seg.dashArray"
                      [attr.stroke-dashoffset]="seg.dashOffset"
                    />
                  }
                </svg>
                <div class="donut-center">
                  <strong>{{ data.totalApplications }}</strong>
                  <span>Dossiers</span>
                </div>
              </div>

              <ul class="donut-legend">
                @for (seg of donutSegments; track seg.status) {
                  <li>
                    <span class="legend-left">
                      <span class="legend-dot" [style.background]="seg.color"></span>
                      <span class="legend-label">{{ seg.label }}</span>
                    </span>
                    <span class="legend-right">
                      <strong>{{ seg.count }}</strong>
                      <small>{{ seg.percent }} %</small>
                    </span>
                  </li>
                }
              </ul>
            </div>
          }
        </section>

        <section class="panel" aria-label="Accès rapides">
          <div class="panel-head">
            <div>
              <p class="eyebrow">ACCÈS RAPIDES</p>
              <h2>Opérations courantes</h2>
            </div>
          </div>

          <div class="quick-actions-grid">
            @for (action of quickActions; track action.route) {
              <a class="quick-action-tile" [routerLink]="action.route">
                <span class="qa-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path [attr.d]="action.icon" /></svg>
                </span>
                <span class="qa-text">
                  <strong>{{ action.label }}</strong>
                  <small>{{ action.hint }}</small>
                </span>
                <svg class="qa-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
              </a>
            }
          </div>
        </section>
      </div>

      <!-- Recent Dossiers Table -->
      <section class="panel" aria-label="Dossiers récemment mis à jour">
        <div class="panel-head">
          <div>
            <p class="eyebrow">ACTIVITÉ</p>
            <h2>Dossiers récemment mis à jour</h2>
          </div>
          @if (auth.hasPermission('UC-012')) {
            <a class="secondary compact-link" routerLink="/dossiers">Mes dossiers</a>
          }
        </div>

        @if (data.recentlyUpdated.length === 0) {
          <p class="empty">Aucun dossier à afficher pour le moment.</p>
        } @else {
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Référence</th>
                  <th>Client</th>
                  <th>Produit</th>
                  <th class="num">Montant</th>
                  <th>Statut</th>
                  <th>Mis à jour</th>
                  <th class="actions-col">Action</th>
                </tr>
              </thead>
              <tbody>
                @for (item of data.recentlyUpdated; track item.id) {
                  <tr>
                    <td><strong>{{ item.reference }}</strong></td>
                    <td><span class="client-semibold">{{ item.clientName }}</span></td>
                    <td>{{ item.productLabel }}</td>
                    <td class="num">{{ item.requestedAmount | number:'1.2-2':'fr-FR' }} MAD</td>
                    <td><c360-status-badge [label]="statusLabel(item.status)" [tone]="statusTone(item.status)" /></td>
                    <td>{{ item.updatedAt | date:'dd/MM/yyyy HH:mm' }}</td>
                    <td class="actions-col">
                      <button
                        type="button"
                        class="icon-btn"
                        title="Voir les détails"
                        [attr.aria-label]="'Voir les détails du dossier ' + item.reference"
                        (click)="openDossierModal(item.reference)"
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    }
  `,
  styles: [`
    :host { display: block; width: 100%; min-width: 0; }
    .heading { display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap; margin-bottom: 1rem; }
    .heading h1 { margin: 0.2rem 0; color: var(--text-primary); }
    .heading p:last-child { margin: 0; color: var(--text-secondary); }
    .eyebrow { margin: 0; color: var(--primary-text); font-size: 0.7rem; font-weight: 700; letter-spacing: 0.1em; }
    .compact-action { display: inline-flex; align-items: center; gap: 0.4rem; min-height: 2.35rem; padding: 0.45rem 0.9rem; border-radius: var(--radius-sm); background: var(--primary); color: var(--text-on-primary, #fff); text-decoration: none; font-weight: 600; font-size: 0.84rem; }
    .compact-action:hover { background: var(--primary-hover); }
    .compact-action svg { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }

    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); gap: 0.75rem; margin-bottom: 1rem; }
    .kpi-card { display: grid; gap: 0.3rem; padding: 0.9rem 1rem; border: 1px solid var(--border-default); border-radius: var(--radius-lg); background: var(--bg-surface); box-shadow: var(--shadow-sm); text-decoration: none; color: inherit; transition: border-color var(--transition-fast), transform var(--transition-fast), box-shadow var(--transition-fast); }
    .kpi-card:hover { border-color: var(--primary); transform: translateY(-1px); box-shadow: var(--shadow-md); }
    .kpi-top { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
    .kpi-top > span:first-child { color: var(--text-secondary); font-size: 12px; font-weight: 600; }
    .kpi-icon { display: inline-flex; align-items: center; justify-content: center; width: 1.9rem; height: 1.9rem; border-radius: var(--radius-sm); flex: none; }
    .kpi-icon svg { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .kpi-icon.is-info { background: var(--primary-soft); color: var(--primary-text); }
    .kpi-icon.is-primary { background: var(--info-soft, var(--primary-soft)); color: var(--info, var(--primary-text)); }
    .kpi-icon.is-warning { background: var(--warning-soft); color: var(--warning); }
    .kpi-icon.is-success { background: var(--success-soft); color: var(--success); }
    .kpi-card strong { color: var(--text-primary); font-size: 1.35rem; font-weight: 700; line-height: 1.2; font-variant-numeric: tabular-nums; }
    .kpi-card small { color: var(--text-muted); font-size: 12px; }

    .main-grid { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 0.85rem; margin-bottom: 1rem; align-items: stretch; }
    .panel { padding: 1rem 1.1rem; border: 1px solid var(--border-default); border-radius: var(--radius-lg); background: var(--bg-surface); box-shadow: var(--shadow-sm); min-width: 0; }
    .main-grid .panel { display: grid; gap: 0.85rem; align-content: start; }
    .panel-head { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap; }
    .panel-head h2 { margin: 0.15rem 0 0; color: var(--text-primary); font-size: 1rem; }
    .total-pill { display: inline-flex; padding: 0.24rem 0.6rem; border-radius: 999px; border: 1px solid var(--border-default); background: var(--bg-surface-subtle); color: var(--text-secondary); font-size: 12px; font-weight: 600; }

    .donut-layout { display: grid; grid-template-columns: 160px minmax(0, 1fr); gap: 1.1rem; align-items: center; }
    .donut-wrap { position: relative; width: 160px; height: 160px; margin-inline: auto; }
    .donut-svg { width: 100%; height: 100%; transform: rotate(-90deg); }
    .donut-track { fill: none; stroke: var(--bg-surface-subtle); stroke-width: 18; }
    .donut-segment { fill: none; stroke-width: 18; stroke-linecap: butt; transition: stroke-dashoffset 0.3s ease; }
    .donut-center { position: absolute; inset: 0; display: grid; place-content: center; text-align: center; pointer-events: none; }
    .donut-center strong { color: var(--text-primary); font-size: 1.35rem; font-weight: 700; line-height: 1.1; font-variant-numeric: tabular-nums; }
    .donut-center span { color: var(--text-muted); font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; }
    .donut-legend { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.45rem; }
    .donut-legend li { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; font-size: 13px; }
    .legend-left { display: inline-flex; align-items: center; gap: 0.45rem; min-width: 0; }
    .legend-dot { width: 10px; height: 10px; border-radius: 50%; flex: none; }
    .legend-label { color: var(--text-primary); font-weight: 500; text-transform: capitalize; }
    .legend-right { display: inline-flex; align-items: baseline; gap: 0.4rem; font-variant-numeric: tabular-nums; }
    .legend-right strong { color: var(--text-primary); font-size: 13px; font-weight: 700; }
    .legend-right small { color: var(--text-muted); font-size: 11px; }

    .quick-actions-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.55rem; }
    .quick-action-tile { display: flex; align-items: center; gap: 0.65rem; padding: 0.65rem 0.75rem; border: 1px solid var(--border-default); border-radius: var(--radius-md); background: var(--bg-surface-subtle); text-decoration: none; color: inherit; transition: border-color var(--transition-fast), background-color var(--transition-fast); }
    .quick-action-tile:hover { border-color: var(--primary); background: var(--primary-soft); }
    .qa-icon { display: inline-flex; align-items: center; justify-content: center; width: 2rem; height: 2rem; border-radius: var(--radius-sm); background: var(--bg-surface); border: 1px solid var(--border-default); color: var(--primary-text); flex: none; }
    .qa-icon svg { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .qa-text { display: grid; gap: 1px; min-width: 0; flex: 1 1 auto; }
    .qa-text strong { color: var(--text-primary); font-size: 13px; font-weight: 600; line-height: 1.25; }
    .qa-text small { color: var(--text-muted); font-size: 11px; line-height: 1.25; }
    .qa-arrow { width: 1rem; height: 1rem; flex: none; fill: none; stroke: var(--text-muted); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }

    .secondary { display: inline-flex; align-items: center; justify-content: center; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); font: inherit; font-weight: 600; cursor: pointer; text-decoration: none; }
    .compact-link { min-height: 2rem; padding: 0.3rem 0.75rem; font-size: 12px; }
    .table-wrap { overflow: auto; margin-top: 0.75rem; }
    table { width: 100%; border-collapse: collapse; text-align: left; font-size: 0.82rem; }
    th, td { padding: 0.7rem 0.6rem; border-bottom: 1px solid var(--border-default); white-space: nowrap; }
    th { background: var(--bg-surface-subtle); color: var(--text-secondary); font-size: 0.69rem; text-transform: uppercase; letter-spacing: 0.04em; }
    td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
    th.actions-col, td.actions-col { text-align: right; }
    tbody tr:hover { background: var(--bg-surface-subtle); }
    .client-semibold { font-weight: 600; color: var(--text-primary); }
    .icon-btn { display: inline-flex; align-items: center; justify-content: center; width: 2rem; height: 2rem; padding: 0; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-secondary); cursor: pointer; }
    .icon-btn:hover { border-color: var(--border-strong); color: var(--text-primary); background: var(--bg-surface-subtle); }
    .icon-btn svg { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }

    .state, .empty { padding: 1rem; text-align: center; color: var(--text-muted); font-size: 0.84rem; }
    .notice { padding: 0.8rem; border-radius: var(--radius-sm); }
    .notice.error { background: var(--danger-soft); color: var(--danger); }
    @media (max-width: 1024px) { .main-grid { grid-template-columns: 1fr; } }
    @media (max-width: 600px) { .quick-actions-grid, .donut-layout { grid-template-columns: 1fr; } }
  `],
})
export class AdvisorDashboardComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(DossierApiService);
  private readonly router = inject(Router);
  private readonly notificationModal = inject(NotificationModalService);

  data: DossierDashboard | null = null;
  loading = false;
  error = '';

  get statusEntries(): [string, number][] {
    return Object.entries(this.data?.applicationsByStatus ?? {});
  }

  get inProgressCount(): number {
    return this.count('A_COMPLETER') + this.count('EN_ANALYSE') + this.count('EN_COURS') + this.count('EN_ATTENTE_DECISION');
  }

  get acceptedCount(): number {
    return this.count('ACCEPTE');
  }

  get donutSegments(): { status: string; label: string; count: number; percent: number; color: string; dashArray: string; dashOffset: number }[] {
    const entries = this.statusEntries.filter(([, count]) => count > 0);
    const total = this.data?.totalApplications ?? 0;
    if (!total || !entries.length) return [];
    const circumference = 2 * Math.PI * 68;
    let offset = 0;
    return entries.map(([status, count]) => {
      const length = (count / total) * circumference;
      const segment = {
        status,
        label: this.statusLabel(status),
        count,
        percent: Math.round((count / total) * 100),
        color: this.statusChartColor(status),
        dashArray: `${length} ${circumference - length}`,
        dashOffset: -offset,
      };
      offset += length;
      return segment;
    });
  }

  get quickActions(): { label: string; hint: string; route: string; icon: string }[] {
    const actions: { label: string; hint: string; route: string; icon: string }[] = [];
    if (this.auth.hasPermission('UC-008')) {
      actions.push({ label: 'Clients', hint: 'Fiches et recherche', route: '/clients', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2' });
    }
    if (this.auth.hasPermission('UC-010')) {
      actions.push({ label: 'Simulations', hint: 'Calcul et historique', route: '/simulations', icon: 'M4 2h16v20H4z' });
    }
    if (this.auth.hasPermission('UC-011')) {
      actions.push({ label: 'Nouveau dossier', hint: 'Créer un brouillon', route: '/dossiers/nouveau', icon: 'M12 5v14M5 12h14' });
    }
    if (this.auth.hasPermission('UC-012')) {
      actions.push({ label: 'Mes dossiers', hint: 'Suivi et pièces', route: '/dossiers', icon: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z' });
    }
    if (this.auth.hasPermission('UC-038')) {
      actions.push({ label: 'Crédits mis en place', hint: 'Échéanciers', route: '/credits', icon: 'M3 5v14a2 2 0 0 0 2 2h15' });
    }
    if (this.auth.hasPermission('UC-050')) {
      actions.push({ label: 'Mainlevées', hint: 'Suivi des garanties', route: '/mainlevees', icon: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z' });
    }
    return actions;
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.api.dashboard().subscribe({
      next: data => { this.data = data; this.loading = false; },
      error: () => { this.loading = false; this.error = 'Le tableau de bord n’a pas pu être chargé.'; },
    });
  }

  openDossierModal(reference: string): void {
    if (this.auth.hasPermission('UC-012') && this.auth.hasPermission('UC-013')) {
      this.notificationModal.requestOpen({ target: 'dossier', reference, tab: 'dossier-information' });
      void this.router.navigateByUrl('/dossiers');
      return;
    }
    if (this.auth.hasPermission('UC-013')) {
      void this.router.navigate(['/dossiers', reference]);
    }
  }

  count(status: string): number {
    return this.data?.applicationsByStatus[status] ?? 0;
  }

  statusLabel(status: string): string {
    return status.replaceAll('_', ' ').toLocaleLowerCase('fr-FR');
  }

  statusTone(status: string): 'warning' | 'info' | 'danger' | 'success' | 'neutral' {
    switch (status) {
      case 'A_COMPLETER':
      case 'COMPLEMENT_REQUIS': return 'warning';
      case 'EN_ANALYSE':
      case 'EN_COURS':
      case 'EN_ATTENTE_DECISION':
      case 'ACCEPTE':
      case 'SIGNE': return 'info';
      case 'REFUSE':
      case 'ANNULE': return 'danger';
      case 'MIS_EN_PLACE':
      case 'SOLDE': return 'success';
      default: return 'neutral';
    }
  }

  private statusChartColor(status: string): string {
    switch (status) {
      case 'A_COMPLETER':
      case 'COMPLEMENT_REQUIS': return '#F59E0B';
      case 'EN_ANALYSE':
      case 'EN_COURS': return '#3B82F6';
      case 'EN_ATTENTE_DECISION': return '#6366F1';
      case 'ACCEPTE':
      case 'SIGNE': return '#0EA5E9';
      case 'MIS_EN_PLACE':
      case 'SOLDE': return '#10B981';
      case 'REFUSE':
      case 'ANNULE': return '#EF4444';
      default: return '#64748B';
    }
  }
}
