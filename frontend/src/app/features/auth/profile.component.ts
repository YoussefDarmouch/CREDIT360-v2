import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { DossierApiService, DossierSummary } from '../../core/services/dossier-api.service';
import { NotificationModalService } from '../../core/services/notification-modal.service';
import { ThemeService } from '../../core/services/theme.service';
import { WorkflowNotification, WorkflowNotificationApiService } from '../../core/services/workflow-notification-api.service';
import { AnalysisWorkspaceComponent } from '../dossiers/analysis-workspace.component';
import { DossiersPageComponent } from '../dossiers/dossiers-page.component';

interface CalendarDay {
  day: number | null;
  isoDate: string;
  isToday: boolean;
  hasEvent: boolean;
}

interface ChartBar {
  label: string;
  count: number;
  percent: number;
}

@Component({
  selector: 'c360-profile',
  standalone: true,
  imports: [RouterLink, DatePipe, DecimalPipe, FormsModule, AnalysisWorkspaceComponent, DossiersPageComponent],
  template: `
    <div class="profile-page">
      <!-- Topbar -->
      <header class="profile-topbar">
        <div class="topbar-inner">
          <a class="brand-lockup" routerLink="/">
            <span class="brand-mark">360°</span>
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

      <!-- Hero Cover Banner -->
      <section class="hero-banner">
        <div class="hero-inner">
          <div class="hero-left">
            <div class="hero-avatar" aria-hidden="true">{{ initials }}</div>
            <div class="hero-text">
              <h1>Bonjour, <span>{{ auth.user?.firstName || auth.user?.fullName }}</span> !</h1>
              <p>{{ roleLabel }}@if (auth.user?.professionalFunction) { · {{ auth.user?.professionalFunction }} }</p>
            </div>
          </div>
          @if (auth.user?.lastLoginAt) {
            <div class="hero-pill">
              Dernière connexion · {{ auth.user?.lastLoginAt | date:'short' }}
            </div>
          }
        </div>
      </section>

      <!-- 4-Column Bento Workspace -->
      <main class="bento-container">
        <div class="bento-grid">
          <!-- Column 1: Identity & Security -->
          <aside class="card identity-sidebar">
            <div class="card-head">
              <strong>{{ auth.user?.fullName }}</strong>
              <a class="icon-link" routerLink="/change-password" title="Modifier mon mot de passe" aria-label="Modifier mon mot de passe">
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>
              </a>
            </div>
            <dl class="meta-list">
              <div><dt>RÔLE</dt><dd>{{ roleLabel || '—' }}</dd></div>
              <div><dt>FONCTION</dt><dd>{{ auth.user?.professionalFunction || 'Non définie' }}</dd></div>
              <div><dt>EMAIL</dt><dd>{{ auth.user?.email || '—' }}</dd></div>
              <div><dt>HABILITATIONS</dt><dd>{{ auth.user?.permissions?.length ?? 0 }} actives</dd></div>
              <div><dt>NOTIFICATIONS</dt><dd>{{ unreadNotificationsCount }} non lue(s)</dd></div>
            </dl>
            <a class="primary-btn" routerLink="/change-password">Modifier le mot de passe</a>
          </aside>

          <!-- Column 2: Center Chart / Permissions -->
          <section class="card center-panel">
            <div class="panel-tabs" role="tablist">
              <button type="button" role="tab" [attr.aria-selected]="centerTab === 'chart'" [class.active]="centerTab === 'chart'" (click)="centerTab = 'chart'">
                Activité par statut
              </button>
              <button type="button" role="tab" [attr.aria-selected]="centerTab === 'permissions'" [class.active]="centerTab === 'permissions'" (click)="centerTab = 'permissions'">
                Habilitations ({{ auth.user?.permissions?.length ?? 0 }})
              </button>
            </div>

            @if (centerTab === 'chart') {
              @if (chartBars.length) {
                <div class="bar-chart" role="img" aria-label="Répartition des dossiers par statut">
                  @for (bar of chartBars; track bar.label) {
                    <div class="bar-col">
                      <span class="bar-value">{{ bar.count }}</span>
                      <div class="bar-track">
                        <div class="bar-fill" [style.height.%]="bar.percent"></div>
                      </div>
                      <span class="bar-label">{{ bar.label }}</span>
                    </div>
                  }
                </div>
              } @else {
                <p class="empty-note">Aucune donnée de dossier disponible dans votre périmètre.</p>
              }
            } @else {
              <div class="perm-panel">
                <input
                  type="search"
                  class="perm-search"
                  [(ngModel)]="permissionQuery"
                  placeholder="Rechercher une permission (ex: UC-061)"
                  aria-label="Rechercher une permission"
                />
                <div class="perm-chips">
                  @for (perm of filteredPermissions; track perm) {
                    <span class="perm-chip">{{ perm }}</span>
                  }
                </div>
              </div>
            }
          </section>

          <!-- Column 3: Modules + Interactive Monthly Calendar -->
          <div class="mid-stack">
            <section class="card">
              <div class="section-title">
                <span class="title-dot"></span>
                <h2>MES MODULES</h2>
              </div>
              <div class="module-pills">
                @if (auth.hasPermission('UC-012')) { <a class="mod-pill" routerLink="/dossiers">Dossiers</a> }
                @if (auth.hasPermission('UC-008')) { <a class="mod-pill" routerLink="/clients">Clients</a> }
                @if (auth.hasPermission('UC-010')) { <a class="mod-pill" routerLink="/simulations">Simulations</a> }
                @if (auth.hasPermission('UC-038')) { <a class="mod-pill" routerLink="/credits">Crédits</a> }
                @if (auth.hasPermission('UC-043')) { <a class="mod-pill" routerLink="/impayes">Impayés</a> }
                @if (auth.user?.role === 'administrateur' && auth.hasPermission('UC-062')) {
                  <a class="mod-pill" routerLink="/admin/utilisateurs">Administration</a>
                }
              </div>
            </section>

            <section class="card agenda-card">
              <div class="section-title-row">
                <div class="section-title">
                  <span class="title-dot"></span>
                  <h2>MON AGENDA</h2>
                </div>
                <span class="count-badge">{{ agendaDossiers.length }}</span>
              </div>

              <div class="cal-header">
                <button type="button" class="cal-nav" (click)="shiftMonth(-1)" aria-label="Mois précédent">‹</button>
                <strong>{{ calendarMonthLabel }}</strong>
                <button type="button" class="cal-nav" (click)="shiftMonth(1)" aria-label="Mois suivant">›</button>
              </div>

              <div class="cal-weekdays">
                <span>L</span><span>M</span><span>M</span><span>J</span><span>V</span><span>S</span><span>D</span>
              </div>
              <div class="cal-days">
                @for (cell of calendarDays; track $index) {
                  @if (cell.day === null) {
                    <span class="cal-empty"></span>
                  } @else {
                    <button
                      type="button"
                      class="cal-day"
                      [class.today]="cell.isToday"
                      [class.selected]="selectedDate === cell.isoDate"
                      [class.has-event]="cell.hasEvent"
                      (click)="selectDate(cell.isoDate)"
                    >
                      {{ cell.day }}
                    </button>
                  }
                }
              </div>
              @if (selectedDate) {
                <button type="button" class="clear-date" (click)="selectedDate = ''">Afficher toutes les dates</button>
              }
            </section>
          </div>

          <!-- Column 4: Mes Tâches -->
          <section class="card tasks-card">
            <div class="section-title-row">
              <div class="section-title">
                <span class="title-dot"></span>
                <h2>MES TÂCHES</h2>
              </div>
              <span class="count-badge">{{ taskCountForFilter }}</span>
            </div>

            <div class="task-filters">
              <button type="button" [class.active]="taskFilter === 'all'" (click)="taskFilter = 'all'">Toutes</button>
              <button type="button" [class.active]="taskFilter === 'todo'" (click)="taskFilter = 'todo'">À faire</button>
              <button type="button" [class.active]="taskFilter === 'progress'" (click)="taskFilter = 'progress'">En cours</button>
              <button type="button" [class.active]="taskFilter === 'done'" (click)="taskFilter = 'done'">Terminées</button>
            </div>

            @if (tasksError) {
              <p class="empty-note">Impossible de charger les tâches pour le moment.</p>
            } @else if (!filteredTasks.length) {
              <p class="empty-note">Aucune tâche dans cette catégorie.</p>
            } @else {
              <div class="task-list">
                @for (t of filteredTasks.slice(0, 6); track t.id) {
                  <button type="button" class="task-item" (click)="openTaskDossier(t.reference)">
                    <strong>{{ t.reference }} · {{ t.clientName }}</strong>
                    <span>{{ statusLabel(t.status) }} · {{ t.requestedAmount | number:'1.0-0' }} MAD</span>
                  </button>
                }
              </div>
            }
          </section>
        </div>
      </main>
    </div>

    @if (usesAnalysisModal) {
      <c360-analysis-workspace [modalOnly]="true" />
    } @else {
      <c360-dossiers-page [modalOnly]="true" />
    }
  `,
  styles: [`
    :host { display: block; min-height: 100vh; background: var(--bg-canvas); color: var(--text-primary); font-family: var(--ds-font-family); }
    .profile-topbar { position: sticky; top: 0; z-index: 20; border-bottom: 1px solid var(--border-default); background: var(--bg-surface); }
    .topbar-inner { max-width: 86rem; margin: 0 auto; padding: 0.7rem 1.25rem; display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
    .brand-lockup { display: inline-flex; align-items: center; gap: 0.6rem; color: var(--text-primary); font-weight: 800; text-decoration: none; }
    .brand-mark { display: grid; place-items: center; width: 2rem; height: 2rem; border-radius: 0.5rem; background: var(--primary); color: #FFFFFF; font-size: 0.72rem; font-weight: 800; }
    .topbar-actions { display: flex; align-items: center; gap: 0.55rem; flex-wrap: wrap; }
    .icon-btn, .secondary, .quiet-button { display: inline-flex; align-items: center; justify-content: center; gap: 0.45rem; min-height: 2.3rem; padding: 0.4rem 0.85rem; border-radius: var(--radius-sm); border: 1px solid var(--border-default); background: var(--bg-surface); color: var(--text-primary); font: inherit; font-size: 0.82rem; font-weight: 600; text-decoration: none; cursor: pointer; }
    .icon-btn { width: 2.3rem; padding: 0; }
    .icon-btn svg, .secondary svg { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-width: 2; }
    .hero-banner { background: linear-gradient(135deg, #0B192C 0%, #1E3A8A 60%, #2563EB 100%); color: #FFFFFF; padding: 2rem 1.25rem; border-bottom: 3px solid #EF4444; }
    .hero-inner { max-width: 86rem; margin: 0 auto; display: flex; align-items: center; justify-content: space-between; gap: 1.25rem; flex-wrap: wrap; }
    .hero-left { display: flex; align-items: center; gap: 1.1rem; }
    .hero-avatar { width: 4.5rem; height: 4.5rem; border-radius: 999px; border: 3px solid #FFFFFF; background: #1D4ED8; color: #FFFFFF; display: grid; place-items: center; font-size: 1.4rem; font-weight: 800; box-shadow: 0 8px 20px rgba(0, 0, 0, 0.25); }
    .hero-text h1 { margin: 0; font-size: clamp(1.35rem, 2.5vw, 1.8rem); font-weight: 800; }
    .hero-text h1 span { color: #FCA5A5; }
    .hero-text p { margin: 0.25rem 0 0; font-size: 0.8rem; letter-spacing: 0.08em; opacity: 0.9; text-transform: uppercase; }
    .hero-pill { padding: 0.45rem 0.9rem; border-radius: 999px; background: rgba(255, 255, 255, 0.14); border: 1px solid rgba(255, 255, 255, 0.24); font-size: 0.78rem; font-weight: 600; }
    .bento-container { max-width: 86rem; margin: 0 auto; padding: 1.25rem; }
    .bento-grid { display: grid; grid-template-columns: 15.5rem minmax(0, 1.5fr) 17.5rem minmax(16.5rem, 1fr); gap: 1rem; align-items: start; }
    .card { min-width: 0; overflow: hidden; background: var(--bg-surface); border: 1px solid var(--border-default); border-radius: var(--radius-lg); padding: 1rem; box-shadow: var(--shadow-sm); display: grid; gap: 0.85rem; }
    .card-head { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; padding-bottom: 0.65rem; border-bottom: 1px solid var(--border-default); }
    .icon-link { display: grid; place-items: center; width: 1.9rem; height: 1.9rem; border-radius: var(--radius-sm); border: 1px solid var(--border-default); color: var(--text-secondary); }
    .icon-link svg { width: 0.95rem; height: 0.95rem; fill: none; stroke: currentColor; stroke-width: 2; }
    .meta-list { display: grid; gap: 0.65rem; margin: 0; }
    .meta-list dt { font-size: 0.68rem; font-weight: 700; letter-spacing: 0.06em; color: #EF4444; }
    .meta-list dd { margin: 0.15rem 0 0; font-size: 0.82rem; font-weight: 600; color: var(--text-primary); overflow-wrap: anywhere; }
    .primary-btn { display: inline-flex; align-items: center; justify-content: center; min-height: 2.35rem; padding: 0.45rem 0.85rem; border-radius: var(--radius-sm); background: var(--primary); color: #FFFFFF; font-size: 0.82rem; font-weight: 600; text-decoration: none; }
    .panel-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 0.4rem; padding: 0.25rem; border-radius: var(--radius-md); background: var(--bg-surface-subtle); }
    .panel-tabs button { min-height: 2.2rem; border: 0; border-radius: var(--radius-sm); background: transparent; color: var(--text-secondary); font: inherit; font-size: 0.82rem; font-weight: 600; cursor: pointer; }
    .panel-tabs button.active { background: var(--bg-surface); color: var(--text-primary); box-shadow: var(--shadow-sm); }
    .bar-chart { display: grid; grid-template-columns: repeat(auto-fit, minmax(3.2rem, 1fr)); gap: 0.85rem; align-items: end; min-height: 18rem; padding: 1.25rem 0.5rem 0.25rem; }
    .bar-col { display: grid; justify-items: center; gap: 0.45rem; height: 100%; }
    .bar-value { font-size: 0.78rem; font-weight: 700; color: var(--text-primary); }
    .bar-track { width: 100%; max-width: 3.5rem; height: 13rem; display: flex; align-items: flex-end; background: var(--bg-surface-subtle); border-radius: var(--radius-sm); overflow: hidden; }
    .bar-fill { width: 100%; min-height: 0.35rem; background: linear-gradient(180deg, #2563EB 0%, #1E40AF 100%); border-radius: var(--radius-sm) var(--radius-sm) 0 0; transition: height 250ms ease; }
    .bar-label { font-size: 0.72rem; color: var(--text-secondary); text-align: center; text-transform: capitalize; }
    .perm-panel { display: grid; gap: 0.75rem; }
    .perm-search { min-height: 2.25rem; padding: 0.4rem 0.65rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); font: inherit; font-size: 0.82rem; }
    .perm-chips { display: flex; flex-wrap: wrap; gap: 0.4rem; max-height: 17rem; overflow: auto; }
    .perm-chip { padding: 0.25rem 0.55rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface-subtle); font-size: 0.74rem; font-weight: 600; }
    .mid-stack { display: grid; gap: 1rem; }
    .section-title-row { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
    .section-title { display: flex; align-items: center; gap: 0.45rem; }
    .section-title h2 { margin: 0; font-size: 0.8rem; font-weight: 800; letter-spacing: 0.05em; color: var(--text-primary); }
    .title-dot { width: 0.5rem; height: 0.5rem; border-radius: 999px; background: var(--primary); }
    .count-badge { display: inline-grid; place-items: center; min-width: 1.45rem; height: 1.45rem; padding: 0 0.35rem; border-radius: 999px; background: #EF4444; color: #FFFFFF; font-size: 0.72rem; font-weight: 700; }
    .module-pills { display: flex; flex-wrap: wrap; gap: 0.45rem; }
    .mod-pill { padding: 0.35rem 0.7rem; border-radius: 999px; background: var(--primary-soft); color: var(--primary-text); font-size: 0.78rem; font-weight: 600; text-decoration: none; }
    .cal-header { display: flex; align-items: center; justify-content: space-between; font-size: 0.84rem; text-transform: capitalize; }
    .cal-nav { width: 1.8rem; height: 1.8rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); cursor: pointer; }
    .cal-weekdays, .cal-days { display: grid; grid-template-columns: repeat(7, 1fr); gap: 0.25rem; text-align: center; }
    .cal-weekdays span { font-size: 0.7rem; font-weight: 700; color: var(--text-muted); padding: 0.2rem 0; }
    .cal-day { position: relative; height: 2rem; border: 0; border-radius: 999px; background: transparent; color: var(--text-primary); font: inherit; font-size: 0.78rem; cursor: pointer; }
    .cal-day:hover { background: var(--bg-surface-subtle); }
    .cal-day.today { background: var(--primary); color: #FFFFFF; font-weight: 700; }
    .cal-day.selected:not(.today) { outline: 2px solid var(--primary); font-weight: 700; }
    .cal-day.has-event::after { content: ''; position: absolute; bottom: 2px; left: 50%; transform: translateX(-50%); width: 4px; height: 4px; border-radius: 999px; background: #10B981; }
    .clear-date { border: 0; background: none; color: var(--primary-text); font: inherit; font-size: 0.75rem; font-weight: 600; cursor: pointer; justify-self: start; padding: 0; }
    .task-filters { display: flex; flex-wrap: wrap; gap: 0.35rem; }
    .task-filters button { padding: 0.25rem 0.6rem; border: 1px solid var(--border-default); border-radius: 999px; background: var(--bg-surface); color: var(--text-secondary); font: inherit; font-size: 0.72rem; font-weight: 600; cursor: pointer; }
    .task-filters button.active { background: var(--primary); border-color: var(--primary); color: #FFFFFF; }
    .task-list { display: grid; gap: 0.5rem; min-width: 0; }
    .task-item { display: grid; gap: 0.15rem; width: 100%; min-width: 0; padding: 0.55rem 0.65rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface-subtle); text-align: left; font: inherit; cursor: pointer; transition: border-color 0.15s ease; }
    .task-item:hover { border-color: var(--primary); }
    .task-item strong { color: var(--text-primary); font-size: 0.78rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .task-item span { color: var(--text-secondary); font-size: 0.72rem; text-transform: capitalize; }
    .empty-note { margin: 0; color: var(--text-muted); font-size: 0.8rem; text-align: center; padding: 1rem 0; }
    @media (max-width: 1180px) { .bento-grid { grid-template-columns: 15rem minmax(0, 1fr); } }
    @media (max-width: 720px) { .bento-grid { grid-template-columns: 1fr; } }
  `],
})
export class ProfileComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly theme = inject(ThemeService);
  private readonly router = inject(Router);
  private readonly dossiers = inject(DossierApiService);
  private readonly notificationApi = inject(WorkflowNotificationApiService);
  private readonly notificationModal = inject(NotificationModalService);

  centerTab: 'chart' | 'permissions' = 'chart';
  taskFilter: 'all' | 'todo' | 'progress' | 'done' = 'all';
  permissionQuery = '';
  selectedDate = '';
  viewDate = new Date();

  agendaDossiers: DossierSummary[] = [];
  statusSummary: Record<string, number> = {};
  notifications: WorkflowNotification[] = [];
  totalUnreadNotifications: number | null = null;
  tasksError = false;

  ngOnInit(): void {
    this.loadTasks();
    if (this.auth.hasPermission('UC-058')) {
      this.notificationApi.list().subscribe({
        next: page => { this.notifications = page.content; },
        error: () => { /* non-blocking */ },
      });
      this.notificationApi.unreadCount().pipe(catchError(() => of(null))).subscribe(res => {
        if (res) this.totalUnreadNotifications = res.unreadCount;
      });
    }
  }

  loadTasks(): void {
    if (!this.auth.hasPermission('UC-012')) return;
    this.tasksError = false;
    this.dossiers.list('', '', 0, 12).subscribe({
      next: page => { this.agendaDossiers = page.content; },
      error: () => { this.tasksError = true; },
    });
    this.dossiers.summary().pipe(catchError(() => of(null))).subscribe(summary => {
      if (summary) this.statusSummary = summary;
    });
  }

  get unreadNotificationsCount(): number {
    return this.totalUnreadNotifications ?? this.notifications.filter(n => !n.read).length;
  }

  get initials(): string {
    return (this.auth.user?.fullName ?? this.auth.user?.email ?? 'C360')
      .trim().split(/[\s@._-]+/).filter(Boolean).slice(0, 2)
      .map(part => part.charAt(0).toLocaleUpperCase('fr-FR')).join('');
  }

  get roleLabel(): string {
    return this.auth.user?.role?.toLocaleUpperCase('fr-FR') ?? '';
  }

  get filteredPermissions(): string[] {
    const q = this.permissionQuery.trim().toUpperCase();
    return (this.auth.user?.permissions ?? []).filter(p => !q || p.toUpperCase().includes(q));
  }

  get taskCountForFilter(): number {
    const summaryEntries = Object.entries(this.statusSummary);
    if (!summaryEntries.length) return this.filteredTasks.length;
    const sumStatuses = (statuses: string[]) => statuses.reduce((s, st) => s + Number(this.statusSummary[st] ?? 0), 0);
    if (this.taskFilter === 'todo') return sumStatuses(['A_COMPLETER', 'COMPLEMENT_REQUIS', 'SOUMIS']);
    if (this.taskFilter === 'progress') return sumStatuses(['EN_COURS', 'EN_ANALYSE', 'EN_ATTENTE_DECISION', 'ACCEPTE']);
    if (this.taskFilter === 'done') return sumStatuses(['SIGNE', 'MIS_EN_PLACE', 'SOLDE', 'REFUSE', 'ANNULE']);
    return summaryEntries.reduce((s, [, count]) => s + Number(count ?? 0), 0);
  }

  get chartBars(): ChartBar[] {
    const summaryEntries = Object.entries(this.statusSummary).filter(([, count]) => count > 0);
    if (summaryEntries.length) {
      const max = Math.max(...summaryEntries.map(([, c]) => c), 1);
      return summaryEntries.slice(0, 6).map(([status, count]) => ({
        label: this.statusLabel(status),
        count,
        percent: Math.round((count / max) * 100),
      }));
    }
    if (!this.agendaDossiers.length) return [];
    const counts = new Map<string, number>();
    for (const d of this.agendaDossiers) {
      counts.set(d.status, (counts.get(d.status) ?? 0) + 1);
    }
    const max = Math.max(...counts.values(), 1);
    return Array.from(counts.entries()).slice(0, 6).map(([status, count]) => ({
      label: this.statusLabel(status),
      count,
      percent: Math.round((count / max) * 100),
    }));
  }

  get calendarMonthLabel(): string {
    return this.viewDate.toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' });
  }

  get calendarDays(): CalendarDay[] {
    const year = this.viewDate.getFullYear();
    const month = this.viewDate.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = (first.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayIso = new Date().toISOString().slice(0, 10);
    const eventDates = new Set(this.agendaDossiers.map(d => (d.updatedAt ?? '').slice(0, 10)));

    const cells: CalendarDay[] = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ day: null, isoDate: '', isToday: false, hasEvent: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const isoDate = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, isoDate, isToday: isoDate === todayIso, hasEvent: eventDates.has(isoDate) });
    }
    return cells;
  }

  get filteredTasks(): DossierSummary[] {
    return this.agendaDossiers.filter(d => {
      if (this.selectedDate && !(d.updatedAt ?? '').startsWith(this.selectedDate)) return false;
      if (this.taskFilter === 'todo') return ['A_COMPLETER', 'COMPLEMENT_REQUIS', 'SOUMIS'].includes(d.status);
      if (this.taskFilter === 'progress') return ['EN_COURS', 'EN_ANALYSE', 'EN_ATTENTE_DECISION', 'ACCEPTE'].includes(d.status);
      if (this.taskFilter === 'done') return ['SIGNE', 'MIS_EN_PLACE', 'REFUSE', 'ANNULE'].includes(d.status);
      return true;
    });
  }

  shiftMonth(delta: number): void {
    this.viewDate = new Date(this.viewDate.getFullYear(), this.viewDate.getMonth() + delta, 1);
  }

  selectDate(isoDate: string): void {
    this.selectedDate = this.selectedDate === isoDate ? '' : isoDate;
  }

  get usesAnalysisModal(): boolean {
    const role = this.auth.user?.role;
    return (role === 'analyste' || role === 'responsable') && this.auth.hasPermission('UC-023');
  }

  openTaskDossier(reference: string): void {
    this.notificationModal.requestOpen({
      target: 'dossier',
      reference,
      tab: 'dossier-information',
    });
  }

  statusLabel(status: string): string {
    return status.replaceAll('_', ' ').toLocaleLowerCase('fr-FR');
  }

  logout(): void {
    this.auth.logout().subscribe({
      complete: () => void this.router.navigateByUrl('/login'),
      error: () => { this.auth.clearSession(); void this.router.navigateByUrl('/login'); },
    });
  }
}
