import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Subject, Subscription } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationModalRequest, NotificationModalService } from '../../core/services/notification-modal.service';
import { Delinquency, PostDisbursementApiService } from '../../core/services/post-disbursement-api.service';
import { ModalFormComponent } from '../../shared/ui/ui-dialog.component';
import {
  EmptyStateComponent, ErrorStateComponent, KpiCardComponent, LoadingStateComponent,
  PageHeaderComponent, StatusBadgeComponent, ToastComponent,
} from '../../shared/ui/ui-primitives.component';
import { DetailTab, DetailTabsComponent, HistoryEvent, HistoryTimelineComponent } from '../../shared/ui/ui-workflow.component';

type AgeFilter = '' | 'LT30' | 'GE30' | 'GE60' | 'GE90';

@Component({
  selector: 'c360-impayes-workspace',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
    FormsModule,
    PageHeaderComponent,
    KpiCardComponent,
    StatusBadgeComponent,
    EmptyStateComponent,
    LoadingStateComponent,
    ErrorStateComponent,
    ToastComponent,
    ModalFormComponent,
    DetailTabsComponent,
    HistoryTimelineComponent,
  ],
  template: `
    @if (successMessage) {
      <c360-toast [message]="successMessage" tone="success" (dismiss)="successMessage = ''" />
    }

    <c360-page-header
      eyebrow="SUIVI APRÈS MISE EN PLACE"
      title="Impayés et recouvrement"
      description="Suivi des échéances en retard, indicateurs d’ancienneté et actions de recouvrement dans votre périmètre."
    />

    @if (error && !selected) {
      <c360-error-state [message]="error" [retryable]="true" (retry)="load()" />
    }

      <!-- KPI Summary -->
      @if (!loading && !error) {
        <section class="kpi-grid" aria-label="Indicateurs des impayés">
          <c360-kpi-card label="Crédits en retard" [value]="kpis.creditsCount" />
          <c360-kpi-card label="Échéances impayées" [value]="kpis.installmentsCount" />
          <c360-kpi-card label="Montant total impayé" [value]="(kpis.totalAmount | number:'1.2-2') + ' MAD'" />
          <c360-kpi-card label="Retards 30 jours et +" [value]="kpis.late30" />
          <c360-kpi-card label="Retards 60 jours et +" [value]="kpis.late60" />
          <c360-kpi-card label="Retards 90 jours et +" [value]="kpis.late90" />
        </section>
      }

      <!-- Dynamic FilterBar -->
      <section class="filter-bar" aria-label="Filtres des impayés">
        <label class="filter-search">
          <span>Rechercher</span>
          <input
            type="search"
            [ngModel]="searchQuery"
            (ngModelChange)="onSearchInput($event)"
            placeholder="Client, crédit ou dossier…"
            aria-label="Rechercher par client ou référence du crédit"
          />
        </label>
        <label class="filter-select">
          <span>Statut</span>
          <select [ngModel]="statusFilter" (ngModelChange)="statusFilter = $event">
            <option value="">Tous les statuts</option>
            @for (status of availableStatuses; track status) {
              <option [value]="status">{{ statusLabel(status) }}</option>
            }
          </select>
        </label>
        <label class="filter-select">
          <span>Ancienneté</span>
          <select [ngModel]="ageFilter" (ngModelChange)="ageFilter = $event">
            <option value="">Toutes les durées</option>
            <option value="LT30">Moins de 30 jours</option>
            <option value="GE30">30 jours et plus</option>
            <option value="GE60">60 jours et plus</option>
            <option value="GE90">90 jours et plus</option>
          </select>
        </label>
        <label class="filter-check">
          <input type="checkbox" [ngModel]="includeClosed" (ngModelChange)="onIncludeClosedChange($event)" />
          <span>Inclure les retards régularisés</span>
        </label>
        <button type="button" class="secondary reset-btn" (click)="resetFilters()">Réinitialiser</button>
      </section>

      <!-- Delinquencies Table -->
      <section class="panel table-panel">
        @if (loading) {
          <c360-loading-state label="Chargement des impayés…" />
        } @else {
          <div class="table-wrap" role="region" aria-label="Tableau des impayés" tabindex="0">
            <table>
              <thead>
                <tr>
                  <th scope="col">Référence crédit</th>
                  <th scope="col">Client</th>
                  <th scope="col">Échéance</th>
                  <th scope="col">Date d’échéance</th>
                  <th scope="col" class="num">Principal restant</th>
                  <th scope="col" class="num">Intérêts restants</th>
                  <th scope="col" class="num">Montant restant</th>
                  <th scope="col">Retard</th>
                  <th scope="col">Statut</th>
                  <th scope="col" class="actions-col">Actions</th>
                </tr>
              </thead>
              @if (filteredDelinquencies.length > 0) {
                <tbody>
                  @for (d of filteredDelinquencies; track d.installmentId) {
                    <tr>
                      <td>
                        <div class="ref-cell">
                          <strong>{{ d.creditReference }}</strong>
                          <small>{{ d.applicationReference }}</small>
                        </div>
                      </td>
                      <td>{{ d.clientName }}</td>
                      <td>N° {{ d.installmentNumber }}</td>
                      <td>{{ d.dueDate | date:'mediumDate' }}</td>
                      <td class="num">{{ d.principalRemaining | number:'1.2-2' }} MAD</td>
                      <td class="num">{{ d.interestRemaining | number:'1.2-2' }} MAD</td>
                      <td class="num strong-num">{{ totalRemaining(d) | number:'1.2-2' }} MAD</td>
                      <td>{{ d.daysLate }} jour(s)</td>
                      <td><c360-status-badge [label]="statusLabel(d.status)" [tone]="statusTone(d)" /></td>
                      <td class="actions-col">
                        <div class="row-actions">
                          <button
                            type="button"
                            class="icon-action"
                            title="Consulter le détail"
                            [attr.aria-label]="'Consulter l’impayé ' + d.creditReference + ' échéance ' + d.installmentNumber"
                            (click)="openDetail(d)"
                          >
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                              <path d="M2.5 12s3.2-6 9.5-6 9.5 6 9.5 6-3.2 6-9.5 6-9.5-6-9.5-6Z" />
                              <circle cx="12" cy="12" r="2.5" />
                            </svg>
                          </button>
                          @if (canRecordAction(d)) {
                            <button
                              type="button"
                              class="icon-action primary-icon"
                              title="Enregistrer une action de recouvrement"
                              [attr.aria-label]="'Enregistrer une action de recouvrement pour ' + d.creditReference"
                              (click)="openActionModal(d)"
                            >
                              <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M12 5v14M5 12h14" />
                              </svg>
                            </button>
                          }
                        </div>
                      </td>
                    </tr>
                  }
                </tbody>
              }
            </table>
          </div>

          @if (filteredDelinquencies.length === 0) {
            <div class="empty-wrap">
              <c360-empty-state
                title="Aucun impayé"
                description="Aucune échéance en retard dans votre périmètre."
              />
            </div>
          }
        }
      </section>

    <!-- Overdue Payment Details Modal -->
    <c360-modal-form
      [open]="!!selected"
      [eyebrow]="'IMPAYÉ · ' + (selected?.creditReference ?? '')"
      [title]="selected?.clientName ?? ''"
      size="xl"
      (dismiss)="closeDetail()"
    >
      <div modal-body class="detail-modal-body">
        @if (selected) {
          <div class="modal-status-row">
            <span class="modal-meta-text">Dossier {{ selected.applicationReference }} · Échéance N° {{ selected.installmentNumber }} · {{ selected.daysLate }} jour(s) de retard</span>
            <c360-status-badge [label]="statusLabel(selected.status)" [tone]="statusTone(selected)" />
          </div>
          @if (error) {
            <c360-error-state [message]="error" />
          }

          <div class="sticky-tabs-bar">
            <c360-detail-tabs [tabs]="detailTabs" [activeId]="activeTab" (activeIdChange)="activeTab = $event" />
          </div>

          @if (activeTab === 'general') {
            <dl class="detail-grid">
              <div><dt>Référence crédit</dt><dd>{{ selected.creditReference }}</dd></div>
              <div><dt>Dossier associé</dt><dd>{{ selected.applicationReference }}</dd></div>
              <div><dt>Client</dt><dd>{{ selected.clientName }}</dd></div>
              <div><dt>Niveau d’alerte</dt><dd>{{ selected.level }}</dd></div>
              <div><dt>Statut</dt><dd><c360-status-badge [label]="statusLabel(selected.status)" [tone]="statusTone(selected)" /></dd></div>
              <div><dt>Jours de retard</dt><dd>{{ selected.daysLate }} jour(s)</dd></div>
            </dl>
          }

          @if (activeTab === 'installment') {
            <dl class="detail-grid">
              <div><dt>Échéance concernée</dt><dd>N° {{ selected.installmentNumber }}</dd></div>
              <div><dt>Date d’échéance</dt><dd>{{ selected.dueDate | date:'longDate' }}</dd></div>
              <div><dt>Principal restant</dt><dd>{{ selected.principalRemaining | number:'1.2-2' }} MAD</dd></div>
              <div><dt>Intérêts restants</dt><dd>{{ selected.interestRemaining | number:'1.2-2' }} MAD</dd></div>
              <div><dt>Montant restant total</dt><dd><strong>{{ totalRemaining(selected) | number:'1.2-2' }} MAD</strong></dd></div>
            </dl>
          }

          @if (activeTab === 'actions') {
            <div class="tab-actions-head">
              <div>
                <h3>Actions de recouvrement</h3>
                <p>Suivi des relances, mises en demeure et procédures engagées.</p>
              </div>
              @if (canRecordAction(selected)) {
                <button type="button" class="primary compact-action-btn" (click)="openActionModal(selected)">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                  Ajouter une action
                </button>
              }
            </div>
            @if (selected.actions.length === 0) {
              <div class="compact-empty">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2m-6 9 2 2 4-4" /></svg>
                <div>
                  <strong>Aucune action enregistrée</strong>
                  <p>Aucune action de recouvrement n’a encore été saisie pour cette échéance.</p>
                </div>
              </div>
            } @else {
              <div class="table-wrap">
                <table>
                  <thead><tr><th>Date</th><th>Type d’action</th><th>Motif</th><th>Document</th></tr></thead>
                  <tbody>
                    @for (act of selected.actions; track act.id) {
                      <tr>
                        <td>{{ act.occurredAt | date:'medium' }}</td>
                        <td><c360-status-badge [label]="actionTypeLabel(act.type ?? act.actionType ?? '')" tone="info" /></td>
                        <td>{{ act.reason }}</td>
                        <td>
                          @if ((act.type ?? act.actionType) === 'MISE_EN_DEMEURE') {
                            <button type="button" class="secondary small-btn" (click)="downloadActionDocument(act.id)">Télécharger</button>
                          } @else {
                            <span>—</span>
                          }
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          }

          @if (activeTab === 'history') {
            @if (historyEvents.length === 0) {
              <c360-empty-state title="Aucun événement" description="L’historique des actions de recouvrement apparaîtra ici." />
            } @else {
              <c360-history-timeline [events]="historyEvents" />
            }
          }
        }
      </div>

      <div modal-actions>
        <button type="button" (click)="closeDetail()">Fermer</button>
      </div>
    </c360-modal-form>

    <!-- Collection Action Modal -->
    <c360-modal-form
      [open]="actionModalOpen"
      title="Enregistrer une action de recouvrement"
      eyebrow="Recouvrement"
      size="md"
      [busy]="actionSaving"
      (dismiss)="closeActionModal()"
    >
      <form modal-body id="impaye-action-form" class="modal-form" (ngSubmit)="submitAction()">
        @if (actionTarget) {
          <p class="modal-context">
            <strong>{{ actionTarget.clientName }}</strong> · {{ actionTarget.creditReference }} · Échéance N° {{ actionTarget.installmentNumber }} ({{ totalRemaining(actionTarget) | number:'1.2-2' }} MAD)
          </p>
        }
        <label>
          <span>Type d’action</span>
          <select name="actionKind" [(ngModel)]="actionKind" required>
            <option value="RELANCE">Relance client</option>
            <option value="MISE_EN_DEMEURE">Mise en demeure</option>
            <option value="PROCEDURE">Procédure de recouvrement</option>
          </select>
        </label>
        <label>
          <span>Motif et compte rendu</span>
          <textarea
            name="actionReason"
            [(ngModel)]="actionReason"
            rows="4"
            required
            placeholder="Décrivez l’action effectuée et la réponse du client…"
          ></textarea>
        </label>
      </form>
      <div modal-actions>
        <button type="button" class="secondary" [disabled]="actionSaving" (click)="closeActionModal()">Annuler</button>
        <button type="submit" form="impaye-action-form" class="primary" [disabled]="actionSaving || !actionReason.trim()">
          {{ actionSaving ? 'Enregistrement…' : 'Enregistrer l’action' }}
        </button>
      </div>
    </c360-modal-form>
  `,
  styles: [`
    :host { display: block; width: 100%; min-width: 0; }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
      gap: 0.75rem;
      margin-bottom: 1rem;
    }
    .filter-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: end;
      gap: 0.75rem;
      padding: 0.9rem 1rem;
      margin-bottom: 1rem;
      border: 1px solid var(--border-default);
      border-radius: var(--radius-lg);
      background: var(--bg-surface);
      box-shadow: var(--shadow-sm);
    }
    .filter-search, .filter-select {
      display: grid;
      gap: 0.3rem;
      color: var(--text-secondary);
      font-size: 0.75rem;
      font-weight: 600;
    }
    .filter-search { flex: 1 1 16rem; min-width: 12rem; }
    .filter-select { min-width: 11rem; }
    .filter-search input, .filter-select select {
      height: 2.375rem;
      padding: 0 0.7rem;
      border: 1px solid var(--border-default);
      border-radius: var(--radius-sm);
      background: var(--bg-surface);
      color: var(--text-primary);
    }
    .filter-check {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      min-height: 2.375rem;
      color: var(--text-secondary);
      font-size: 0.82rem;
      font-weight: 500;
      cursor: pointer;
    }
    .reset-btn { min-height: 2.375rem; padding: 0 0.9rem; margin-left: auto; }

    .panel {
      border: 1px solid var(--border-default);
      border-radius: var(--radius-lg);
      background: var(--bg-surface);
      box-shadow: var(--shadow-sm);
    }
    .table-panel { overflow: hidden; }
    .table-wrap { width: 100%; overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 0.83rem; font-variant-numeric: tabular-nums; }
    th, td { padding: 0.75rem 0.9rem; border-bottom: 1px solid var(--border-default); text-align: left; white-space: nowrap; }
    th { background: var(--bg-surface-subtle); color: var(--text-secondary); font-size: 0.7rem; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; }
    tbody tr { transition: background-color var(--transition-fast); }
    tbody tr:hover { background: var(--bg-surface-subtle); }
    tbody tr:last-child td { border-bottom: 0; }
    .num { text-align: right; }
    .strong-num { color: var(--primary-text); font-weight: 600; }
    .ref-cell { display: grid; gap: 0.15rem; }
    .ref-cell strong { color: var(--text-primary); }
    .ref-cell small { color: var(--text-muted); font-size: 0.72rem; }
    .actions-col { width: 1%; text-align: right; }
    .row-actions { display: inline-flex; align-items: center; gap: 0.35rem; }
    .icon-action {
      display: inline-grid;
      place-items: center;
      width: 2rem;
      height: 2rem;
      border: 1px solid var(--border-default);
      border-radius: var(--radius-sm);
      background: var(--bg-surface);
      color: var(--primary-text);
      cursor: pointer;
      transition: border-color var(--transition-fast), background-color var(--transition-fast);
    }
    .icon-action:hover { border-color: var(--primary); background: var(--primary-soft); }
    .icon-action.primary-icon { border-color: var(--primary); background: var(--primary); color: var(--text-on-primary); }
    .icon-action.primary-icon:hover { background: var(--primary-hover); }
    .icon-action svg { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.8; }
    .empty-wrap { padding: 1.25rem; }

    .detail-header-actions { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
    .detail-header-actions svg { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.8; }
    .detail-panel { padding: 1.25rem; display: grid; gap: 1.25rem; }
    .detail-modal-body { display: grid; gap: 0.85rem; }
    .modal-status-row { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap; }
    .modal-meta-text { color: var(--text-secondary); font-size: 0.82rem; font-weight: 500; }
    .compact-action-btn { display: inline-flex; align-items: center; gap: 0.4rem; white-space: nowrap; }
    .compact-action-btn svg { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
    .compact-empty { display: flex; align-items: center; gap: 0.85rem; padding: 1rem 1.1rem; border: 1px dashed var(--border-default); border-radius: var(--radius-md); background: var(--bg-surface-subtle); }
    .compact-empty svg { width: 1.5rem; height: 1.5rem; flex: 0 0 1.5rem; fill: none; stroke: var(--text-muted); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
    .compact-empty strong { display: block; color: var(--text-primary); font-size: 0.88rem; }
    .compact-empty p { margin: 0.15rem 0 0; color: var(--text-muted); font-size: 0.8rem; }
    .sticky-tabs-bar { position: sticky; top: -1.25rem; z-index: 2; background: var(--bg-surface); padding-top: 0.25rem; border-bottom: 1px solid var(--border-default); }
    .detail-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
      gap: 1rem 1.5rem;
      margin: 0;
    }
    .detail-grid dt { color: var(--text-muted); font-size: 0.75rem; font-weight: 600; margin-bottom: 0.25rem; }
    .detail-grid dd { margin: 0; color: var(--text-primary); font-size: 0.92rem; font-weight: 600; }
    .tab-actions-head { display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap; margin-bottom: 0.75rem; }
    .tab-actions-head h3 { margin: 0; color: var(--text-primary); font-size: 1rem; }
    .tab-actions-head p { margin: 0.2rem 0 0; color: var(--text-secondary); font-size: 0.82rem; }

    .modal-form { display: grid; gap: 0.9rem; }
    .modal-context { margin: 0; padding: 0.65rem 0.85rem; border-radius: var(--radius-sm); background: var(--bg-surface-subtle); color: var(--text-secondary); font-size: 0.84rem; }
    .modal-form label { display: grid; gap: 0.35rem; color: var(--text-secondary); font-size: 0.82rem; font-weight: 600; }
    .modal-form select, .modal-form textarea {
      width: 100%;
      padding: 0.55rem 0.7rem;
      border: 1px solid var(--border-default);
      border-radius: var(--radius-sm);
      background: var(--bg-surface);
      color: var(--text-primary);
      font: inherit;
    }

    @media (max-width: 760px) {
      .filter-bar { align-items: stretch; }
      .filter-search, .filter-select, .reset-btn { width: 100%; margin-left: 0; }
    }
  `],
})
export class ImpayesWorkspaceComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(PostDisbursementApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly notificationModal = inject(NotificationModalService);
  private readonly searchInput$ = new Subject<string>();
  private loadSub?: Subscription;

  delinquencies: Delinquency[] = [];
  loading = false;
  error = '';
  successMessage = '';

  searchQuery = '';
  debouncedQuery = '';
  statusFilter = '';
  ageFilter: AgeFilter = '';
  includeClosed = false;

  selected: Delinquency | null = null;
  activeTab = 'general';
  readonly detailTabs: DetailTab[] = [
    { id: 'general', label: 'Informations' },
    { id: 'installment', label: 'Échéance' },
    { id: 'actions', label: 'Recouvrement' },
    { id: 'history', label: 'Historique' },
  ];

  actionModalOpen = false;
  actionSaving = false;
  actionTarget: Delinquency | null = null;
  actionKind = 'RELANCE';
  actionReason = '';

  ngOnInit(): void {
    this.searchInput$
      .pipe(debounceTime(350), takeUntilDestroyed(this.destroyRef))
      .subscribe(value => {
        this.debouncedQuery = value.trim().toLocaleLowerCase('fr-FR');
      });
    this.notificationModal.requests$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(req => {
        if (req.target === 'impayes') {
          this.notificationModal.clearPending('impayes');
          this.openFromNotification(req);
        }
      });
    this.load();
  }

  get canRecordRole(): boolean {
    return ['conseiller', 'responsable', 'administrateur'].includes(this.auth.user?.role ?? '');
  }

  canRecordAction(item: Delinquency): boolean {
    return item.id !== null && this.canRecordRole && this.auth.hasPermission('UC-044');
  }

  get availableStatuses(): string[] {
    return [...new Set(this.delinquencies.map(d => d.status).filter(Boolean))];
  }

  get kpis(): {
    creditsCount: number;
    installmentsCount: number;
    totalAmount: number;
    late30: number;
    late60: number;
    late90: number;
  } {
    const active = this.delinquencies.filter(d => d.status !== 'REGULARISEE' && d.status !== 'REGULARISE');
    return {
      creditsCount: new Set(active.map(d => d.creditReference)).size,
      installmentsCount: active.length,
      totalAmount: active.reduce((sum, d) => sum + this.totalRemaining(d), 0),
      late30: active.filter(d => d.daysLate >= 30).length,
      late60: active.filter(d => d.daysLate >= 60).length,
      late90: active.filter(d => d.daysLate >= 90).length,
    };
  }

  get filteredDelinquencies(): Delinquency[] {
    return this.delinquencies.filter(d => {
      if (this.debouncedQuery) {
        const match = d.clientName.toLocaleLowerCase('fr-FR').includes(this.debouncedQuery)
          || d.creditReference.toLocaleLowerCase('fr-FR').includes(this.debouncedQuery)
          || d.applicationReference.toLocaleLowerCase('fr-FR').includes(this.debouncedQuery);
        if (!match) return false;
      }
      if (this.statusFilter && d.status !== this.statusFilter) return false;
      if (this.ageFilter === 'LT30' && d.daysLate >= 30) return false;
      if (this.ageFilter === 'GE30' && d.daysLate < 30) return false;
      if (this.ageFilter === 'GE60' && d.daysLate < 60) return false;
      if (this.ageFilter === 'GE90' && d.daysLate < 90) return false;
      return true;
    });
  }

  get historyEvents(): HistoryEvent[] {
    if (!this.selected) return [];
    return this.selected.actions.map(act => ({
      title: this.actionTypeLabel(act.type ?? act.actionType ?? ''),
      date: act.occurredAt,
      description: act.reason,
    }));
  }

  onSearchInput(value: string): void {
    this.searchQuery = value;
    this.searchInput$.next(value);
  }

  onIncludeClosedChange(checked: boolean): void {
    this.includeClosed = checked;
    this.load();
  }

  resetFilters(): void {
    this.searchQuery = '';
    this.debouncedQuery = '';
    this.statusFilter = '';
    this.ageFilter = '';
    if (this.includeClosed) {
      this.includeClosed = false;
      this.load();
    }
  }

  load(): void {
    this.loadSub?.unsubscribe();
    this.loading = true;
    this.error = '';
    this.loadSub = this.api.delinquencies(this.includeClosed).subscribe({
      next: rows => {
        this.delinquencies = rows;
        this.loading = false;
        if (this.selected) {
          this.selected = rows.find(r => r.installmentId === this.selected!.installmentId) ?? null;
        }
        const pending = this.notificationModal.consumePending('impayes');
        if (pending) {
          this.openFromNotification(pending);
        }
      },
      error: err => {
        this.loading = false;
        this.error = this.errorMessage(err);
      },
    });
  }

  private openFromNotification(req: NotificationModalRequest): void {
    const match = this.delinquencies.find(
      d => d.creditReference === req.reference || d.applicationReference === req.reference,
    );
    if (match) {
      this.openDetail(match);
      if (req.tab) this.activeTab = req.tab;
    }
  }

  openDetail(item: Delinquency): void {
    this.selected = item;
    this.activeTab = 'general';
  }

  closeDetail(): void {
    this.selected = null;
  }

  openActionModal(item: Delinquency): void {
    if (!this.canRecordAction(item)) return;
    this.actionTarget = item;
    this.actionKind = 'RELANCE';
    this.actionReason = '';
    this.actionModalOpen = true;
  }

  closeActionModal(): void {
    if (this.actionSaving) return;
    this.actionModalOpen = false;
    this.actionTarget = null;
  }

  submitAction(): void {
    const target = this.actionTarget;
    if (!target || target.id === null || !this.actionReason.trim() || this.actionSaving) return;
    this.actionSaving = true;
    this.error = '';
    this.api.collectionAction(target.id, this.actionKind, this.actionReason.trim()).subscribe({
      next: () => {
        this.actionSaving = false;
        this.actionModalOpen = false;
        this.actionTarget = null;
        this.successMessage = 'Action de recouvrement enregistrée.';
        this.load();
      },
      error: err => {
        this.actionSaving = false;
        this.error = this.errorMessage(err);
      },
    });
  }

  totalRemaining(item: Delinquency): number {
    return Number(item.principalRemaining) + Number(item.interestRemaining);
  }

  statusLabel(status: string): string {
    const labels: Record<string, string> = {
      SANS_ALERTE: 'Sans alerte',
      OUVERT: 'Ouvert',
      EN_COURS: 'En cours',
      REGULARISE: 'Régularisé',
      CLOTURE: 'Clôturé',
    };
    return labels[status] ?? status.replaceAll('_', ' ');
  }

  statusTone(item: Delinquency): 'neutral' | 'success' | 'warning' | 'danger' | 'info' {
    if (item.status === 'REGULARISE' || item.status === 'CLOTURE') return 'success';
    if (item.daysLate >= 90) return 'danger';
    if (item.daysLate >= 30) return 'warning';
    return 'info';
  }

  actionTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      RELANCE: 'Relance client',
      MISE_EN_DEMEURE: 'Mise en demeure',
      PROCEDURE: 'Procédure de recouvrement',
    };
    return labels[type] ?? (type ? type.replaceAll('_', ' ') : 'Action');
  }

  downloadActionDocument(actionId: number): void {
    this.api.collectionActionDocument(actionId).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `mise-en-demeure-${actionId}.pdf`;
        anchor.click();
        URL.revokeObjectURL(url);
      },
      error: err => {
        this.error = err instanceof HttpErrorResponse && typeof err.error?.message === 'string'
          ? err.error.message
          : 'Impossible de télécharger le courrier.';
      },
    });
  }

  private errorMessage(err: unknown): string {
    return err instanceof HttpErrorResponse && typeof err.error?.message === 'string'
      ? err.error.message
      : 'Impossible de charger les impayés. Réessayez ou contactez votre administrateur.';
  }
}

