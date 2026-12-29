import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subject, forkJoin } from 'rxjs';
import { debounceTime, distinctUntilChanged, takeUntil } from 'rxjs/operators';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationModalRequest, NotificationModalService } from '../../core/services/notification-modal.service';
import {
  CollateralOption,
  PostDisbursementApiService,
  ReleaseCreditOption,
  ReleaseRequest,
} from '../../core/services/post-disbursement-api.service';
import { ModalFormComponent } from '../../shared/ui/ui-dialog.component';
import {
  EmptyStateComponent,
  ErrorStateComponent,
  KpiCardComponent,
  LoadingStateComponent,
  PageHeaderComponent,
  StatusBadgeComponent,
  ToastComponent,
} from '../../shared/ui/ui-primitives.component';
import {
  DetailTab,
  DetailTabsComponent,
  HistoryEvent,
  HistoryTimelineComponent,
} from '../../shared/ui/ui-workflow.component';
import {
  FilterBarComponent,
  PaginationComponent,
} from '../../shared/ui/ui-data.component';

@Component({
  selector: 'c360-mainlevees-workspace',
  standalone: true,
  imports: [
    DatePipe,
    FormsModule,
    PageHeaderComponent,
    KpiCardComponent,
    FilterBarComponent,
    PaginationComponent,
    StatusBadgeComponent,
    LoadingStateComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    ToastComponent,
    ModalFormComponent,
    DetailTabsComponent,
    HistoryTimelineComponent,
  ],
  template: `
    <c360-page-header
      eyebrow="SUIVI POST-OCTROI"
      title="Garanties et mainlevées"
      description="Suivi des garanties, demandes de mainlevée, délivrance des certificats et radiation externe."
    >
      @if (canCreate) {
        <button page-actions type="button" class="primary compact-action-btn" (click)="openCreateModal()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          Nouvelle mainlevée
        </button>
      }
    </c360-page-header>

    @if (error && !selected && !createModalOpen && !decisionModalOpen && !radiationModalOpen) {
      <c360-error-state [message]="error" [retryable]="true" (retry)="load()" />
    }

    <!-- KPI Grid -->
    @if (!loading && !error) {
      <section class="kpi-grid" aria-label="Indicateurs des mainlevées">
        <c360-kpi-card label="Total des demandes" [value]="kpis.total" />
        <c360-kpi-card label="En attente" [value]="kpis.pending" />
        <c360-kpi-card label="Validées" [value]="kpis.approved" />
        <c360-kpi-card label="Délivrées" [value]="kpis.delivered" />
      </section>
    }

    <!-- Filter Bar -->
    <c360-filter-bar (reset)="resetFilters()">
      <label class="filter-search">
        <span>Rechercher</span>
        <input
          type="search"
          [ngModel]="searchInput"
          (ngModelChange)="onSearchInput($event)"
          placeholder="Référence, client, crédit ou type de garantie…"
        />
      </label>
      <label>
        <span>Statut</span>
        <select [ngModel]="statusFilter" (ngModelChange)="onStatusChange($event)">
          <option value="">Tous les statuts</option>
          <option value="EN_ATTENTE">En attente</option>
          <option value="VALIDEE">Validée</option>
          <option value="REFUSEE">Refusée</option>
          <option value="DELIVREE">Délivrée</option>
        </select>
      </label>
    </c360-filter-bar>

    @if (successMessage) {
      <c360-toast [message]="successMessage" tone="success" (dismiss)="successMessage = ''" />
    }

    <!-- Table -->
    <section class="panel table-panel" aria-label="Demandes de mainlevée">
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Référence</th>
              <th>Client</th>
              <th>Crédit</th>
              <th>Type de garantie</th>
              <th>Date de demande</th>
              <th>Statut</th>
              <th class="actions-col">Actions</th>
            </tr>
          </thead>
          <tbody>
            @if (loading) {
              <tr>
                <td colspan="7">
                  <c360-loading-state label="Chargement des demandes de mainlevée…" />
                </td>
              </tr>
            } @else if (pagedItems.length === 0) {
              <tr>
                <td colspan="7">
                  <c360-empty-state
                    title="Aucune demande de mainlevée"
                    description="Aucune demande de mainlevée ne correspond à vos critères actuels."
                  />
                </td>
              </tr>
            } @else {
              @for (r of pagedItems; track r.id) {
                <tr>
                  <td>
                    <div class="ref-cell">
                      <strong>{{ r.reference }}</strong>
                      @if (r.triggerSource === 'CLOTURE_SYSTEME') {
                        <span class="sub-tag">Clôture auto</span>
                      }
                    </div>
                  </td>
                  <td>{{ clientNameFor(r) }}</td>
                  <td>{{ r.creditReference }}</td>
                  <td>{{ guaranteeTypeLabel(r.collateralType) }}</td>
                  <td>{{ r.createdAt | date:'mediumDate' }}</td>
                  <td>
                    <c360-status-badge [label]="statusLabel(r.status)" [tone]="statusTone(r.status)" />
                  </td>
                  <td class="actions-col">
                    <div class="row-actions">
                      <button
                        type="button"
                        class="c360-icon-btn icon-btn"
                        title="Voir les détails"
                        aria-label="Voir les détails"
                        (click)="openDetail(r)"
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              }
            }
          </tbody>
        </table>
      </div>

      @if (!loading && filteredItems.length > 0) {
        <c360-pagination
          [page]="page + 1"
          [pageCount]="pageCount"
          (pageChange)="page = $event - 1"
        />
      }
    </section>

    <!-- Detail Modal -->
    <c360-modal-form
      [open]="!!selected"
      [eyebrow]="'MAINLEVÉE · ' + (selected?.reference ?? '')"
      [title]="selected ? clientNameFor(selected) : ''"
      size="lg"
      (dismiss)="closeDetail()"
    >
      <div modal-body class="detail-modal-body">
        @if (selected) {
          <div class="modal-status-row">
            <span class="modal-meta-text">
              Crédit {{ selected.creditReference }} · {{ guaranteeTypeLabel(selected.collateralType) }}
            </span>
            <c360-status-badge [label]="statusLabel(selected.status)" [tone]="statusTone(selected.status)" />
          </div>

          <div class="sticky-tabs-bar">
            <c360-detail-tabs [tabs]="detailTabs" [activeId]="activeTab" (activeIdChange)="activeTab = $event" />
          </div>

          @if (activeTab === 'info') {
            <dl class="detail-grid">
              <div><dt>Référence mainlevée</dt><dd>{{ selected.reference }}</dd></div>
              <div><dt>Client</dt><dd>{{ clientNameFor(selected) }}</dd></div>
              <div><dt>Crédit associé</dt><dd>{{ selected.creditReference }}</dd></div>
              <div><dt>Origine</dt><dd>{{ selected.triggerSource === 'CLOTURE_SYSTEME' ? 'Clôture automatique' : 'Demande manuelle' }}</dd></div>
              <div><dt>Date de demande</dt><dd>{{ selected.createdAt | date:'medium' }}</dd></div>
              <div><dt>Date de décision</dt><dd>{{ selected.decidedAt ? (selected.decidedAt | date:'medium') : 'En attente' }}</dd></div>
              <div>
                <dt>Délivrance</dt>
                <dd>{{ selected.deliveredAt ? (selected.deliveredAt | date:'medium') + ' (' + releaseDelayDays(selected) + ' j)' : 'Non délivrée' }}</dd>
              </div>
              <div class="full-span"><dt>Motif</dt><dd>{{ selected.reason || '—' }}</dd></div>
            </dl>
          }

          @if (activeTab === 'collateral') {
            <div class="collateral-card">
              <div class="collateral-grid">
                <div><span>Type de garantie</span><strong>{{ guaranteeTypeLabel(selected.collateralType) }}</strong></div>
                <div><span>Statut de la garantie</span><strong>{{ collateralStatusLabel(selected.collateralStatus) }}</strong></div>
                <div class="full-span"><span>Description</span><strong>{{ selected.collateralDescription || '—' }}</strong></div>
              </div>
            </div>

            <div class="docs-section">
              <div class="doc-row">
                <div>
                  <strong>Certificat de mainlevée</strong>
                  <p class="hint">
                    {{ selected.certificateAvailable ? 'Document PDF officiel généré lors de la délivrance.' : 'Le certificat sera disponible après validation et délivrance.' }}
                  </p>
                </div>
                @if (selected.certificateAvailable && canDownloadCertificate) {
                  <button type="button" class="secondary" (click)="downloadCertificate(selected)">
                    Télécharger le certificat
                  </button>
                }
              </div>

              <div class="doc-row">
                <div>
                  <strong>Radiation externe</strong>
                  <p class="hint">
                    @if (selected.radiationStatus === 'CONFIRMEE') {
                      Confirmée · Référence {{ selected.radiationReference }} · {{ selected.radiationOn | date:'mediumDate' }}
                    } @else {
                      Non renseignée
                    }
                  </p>
                </div>
                @if (selected.status === 'DELIVREE' && canRadiation && selected.radiationStatus !== 'CONFIRMEE') {
                  <button type="button" class="secondary" (click)="openRadiationModal(selected)">
                    Enregistrer la radiation
                  </button>
                }
              </div>
            </div>
          }

          @if (activeTab === 'history') {
            <c360-history-timeline [events]="historyFor(selected)" />
          }
        }
      </div>
      <div modal-actions>
        @if (selected && selected.status === 'EN_ATTENTE' && canApprove) {
          <button type="button" class="primary" [disabled]="busy" (click)="openDecisionModal('approve', selected)">Valider</button>
        }
        @if (selected && selected.status === 'EN_ATTENTE' && canReject) {
          <button type="button" class="danger-btn" [disabled]="busy" (click)="openDecisionModal('reject', selected)">Refuser</button>
        }
        @if (selected && selected.status === 'VALIDEE' && canDeliver) {
          <button type="button" class="primary" [disabled]="busy" (click)="deliver(selected)">Délivrer</button>
        }
        @if (selected && selected.status === 'DELIVREE' && canRadiation && selected.radiationStatus !== 'CONFIRMEE') {
          <button type="button" class="primary" [disabled]="busy" (click)="openRadiationModal(selected)">Confirmer la radiation</button>
        }
        <button type="button" class="secondary" (click)="closeDetail()">Fermer</button>
      </div>
    </c360-modal-form>

    <!-- Create Release Modal -->
    <c360-modal-form
      [open]="createModalOpen"
      title="Nouvelle demande de mainlevée"
      eyebrow="SUIVI POST-OCTROI"
      size="md"
      [busy]="createSaving"
      (dismiss)="closeCreateModal()"
    >
      <form modal-body id="release-create-form" class="operation-form" (ngSubmit)="submitCreate()">
        <label>
          <span>Crédit soldé</span>
          <select name="releaseCredit" [ngModel]="selectedReleaseCredit" (ngModelChange)="onReleaseCreditChange($event)">
            <option value="">Sélectionner un crédit soldé</option>
            @for (credit of releaseCredits; track credit.reference) {
              <option [value]="credit.reference">{{ credit.reference }} · {{ credit.clientName }}</option>
            }
          </select>
        </label>

        <label>
          <span>Garantie active</span>
          <select name="releaseCollateral" [(ngModel)]="selectedCollateralId" [disabled]="!selectedReleaseCredit || collateralLoading">
            <option [ngValue]="null">Sélectionner une garantie</option>
            @for (collateral of collateralOptions; track collateral.id) {
              <option [ngValue]="collateral.id">{{ guaranteeTypeLabel(collateral.collateralType) }} · {{ collateral.description }}</option>
            }
          </select>
          @if (collateralLoading) {
            <small class="hint">Chargement des garanties actives…</small>
          } @else if (selectedReleaseCredit && collateralOptions.length === 0) {
            <small class="hint">Aucune garantie active disponible pour ce crédit.</small>
          }
        </label>

        <label>
          <span>Motif de la demande</span>
          <textarea name="releaseReason" rows="3" [(ngModel)]="releaseReason" maxlength="1000" required placeholder="Saisissez le motif de mainlevée…"></textarea>
        </label>

        <p class="hint">Seules les garanties actives d’un crédit soldé sont proposées.</p>

        @if (createFormError) {
          <p class="field-error" role="alert">{{ createFormError }}</p>
        }
      </form>
      <div modal-actions>
        <button type="button" class="secondary" [disabled]="createSaving" (click)="closeCreateModal()">Annuler</button>
        <button type="submit" form="release-create-form" class="primary" [disabled]="!canSubmitCreate || createSaving">
          {{ createSaving ? 'Enregistrement…' : 'Soumettre la demande' }}
        </button>
      </div>
    </c360-modal-form>

    <!-- Decision Modal -->
    <c360-modal-form
      [open]="decisionModalOpen"
      [title]="decisionType === 'approve' ? 'Valider la mainlevée' : 'Refuser la mainlevée'"
      eyebrow="DÉCISION"
      size="md"
      [busy]="busy"
      (dismiss)="closeDecisionModal()"
    >
      <form modal-body id="release-decision-form" class="operation-form" (ngSubmit)="submitDecision()">
        @if (decisionTarget) {
          <p class="hint"><strong>{{ decisionTarget.reference }}</strong> · {{ decisionTarget.creditReference }} · {{ clientNameFor(decisionTarget) }}</p>
        }
        <label>
          <span>Motif de la décision</span>
          <textarea name="decisionReason" rows="3" [(ngModel)]="decisionReason" maxlength="1000" required placeholder="Saisissez le motif…"></textarea>
        </label>
        @if (decisionError) {
          <p class="field-error" role="alert">{{ decisionError }}</p>
        }
      </form>
      <div modal-actions>
        <button type="button" class="secondary" [disabled]="busy" (click)="closeDecisionModal()">Annuler</button>
        <button type="submit" form="release-decision-form" [class]="decisionType === 'approve' ? 'primary' : 'danger-btn'" [disabled]="busy || !decisionReason.trim()">
          {{ busy ? 'Traitement…' : (decisionType === 'approve' ? 'Confirmer la validation' : 'Confirmer le refus') }}
        </button>
      </div>
    </c360-modal-form>

    <!-- Radiation Modal -->
    <c360-modal-form
      [open]="radiationModalOpen"
      title="Enregistrer la radiation externe"
      eyebrow="RADIATION DE GARANTIE"
      size="md"
      [busy]="busy"
      (dismiss)="closeRadiationModal()"
    >
      <form modal-body id="release-radiation-form" class="operation-form" (ngSubmit)="submitRadiation()">
        @if (radiationTarget) {
          <p class="hint"><strong>{{ radiationTarget.reference }}</strong> · {{ radiationTarget.creditReference }}</p>
        }
        <label>
          <span>Référence de radiation</span>
          <input name="radiationRef" [(ngModel)]="radiationReference" maxlength="150" required placeholder="Ex: RAD-2026-001" />
        </label>
        <label>
          <span>Date de radiation</span>
          <input type="date" name="radiationDate" [(ngModel)]="radiationDate" required />
        </label>
        <label>
          <span>Justificatif (PDF, JPG ou PNG)</span>
          <input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" (change)="selectRadiationFile($event)" />
        </label>
        @if (radiationError) {
          <p class="field-error" role="alert">{{ radiationError }}</p>
        }
      </form>
      <div modal-actions>
        <button type="button" class="secondary" [disabled]="busy" (click)="closeRadiationModal()">Annuler</button>
        <button type="submit" form="release-radiation-form" class="primary" [disabled]="busy || !canSubmitRadiation">
          {{ busy ? 'Enregistrement…' : 'Enregistrer la radiation' }}
        </button>
      </div>
    </c360-modal-form>
  `,
  styles: [`
    :host { display: grid; gap: 1rem; min-width: 0; }
    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); gap: 0.75rem; }
    .panel { background: var(--bg-surface); border: 1px solid var(--border-default); border-radius: var(--radius-lg); padding: 1rem; box-shadow: var(--shadow-sm); }
    .table-panel { display: grid; gap: 0.85rem; }
    .table-wrap { max-width: 100%; overflow: auto; }
    table { border-collapse: collapse; width: 100%; font-size: 0.83rem; }
    th, td { padding: 0.65rem 0.75rem; border-bottom: 1px solid var(--border-default); text-align: left; white-space: nowrap; }
    th { color: var(--text-secondary); font-size: 0.74rem; text-transform: uppercase; letter-spacing: 0.04em; background: var(--bg-surface-subtle); }
    tbody tr:hover { background: var(--bg-surface-subtle); }
    tbody tr:last-child td { border-bottom: 0; }
    th.actions-col, td.actions-col { text-align: right; }
    .ref-cell { display: flex; align-items: center; gap: 0.45rem; }
    .sub-tag { display: inline-flex; padding: 0.14rem 0.45rem; border-radius: 999px; border: 1px solid var(--border-default); background: var(--bg-surface-subtle); color: var(--text-muted); font-size: 0.68rem; font-weight: 600; }
    .row-actions { display: inline-flex; align-items: center; justify-content: flex-end; gap: 0.4rem; }
    .compact-action-btn { display: inline-flex; align-items: center; gap: 0.4rem; min-height: 2.4rem; padding: 0.45rem 0.9rem; border-radius: var(--radius-sm); border: 1px solid var(--primary); background: var(--primary); color: var(--text-on-primary); font-weight: 600; cursor: pointer; }
    .compact-action-btn:hover:not(:disabled) { background: var(--primary-hover); border-color: var(--primary-hover); }
    .compact-action-btn svg { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
    .filter-search { flex: 1 1 16rem; }
    .detail-modal-body { display: grid; gap: 0.85rem; }
    .modal-status-row { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap; }
    .modal-meta-text { color: var(--text-secondary); font-size: 0.82rem; font-weight: 500; }
    .sticky-tabs-bar { position: sticky; top: -1.25rem; z-index: 2; background: var(--bg-surface); padding-top: 0.25rem; border-bottom: 1px solid var(--border-default); }
    .detail-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: 0.85rem; margin: 0; }
    .detail-grid dt { color: var(--text-muted); font-size: 0.75rem; font-weight: 600; margin-bottom: 0.2rem; }
    .detail-grid dd { margin: 0; color: var(--text-primary); font-size: 0.9rem; font-weight: 600; }
    .detail-grid .full-span, .collateral-grid .full-span { grid-column: 1 / -1; }
    .collateral-card { padding: 0.85rem; border-radius: var(--radius-md); border: 1px solid var(--border-default); background: var(--bg-surface-subtle); }
    .collateral-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); gap: 0.75rem; }
    .collateral-grid div { display: grid; gap: 0.2rem; }
    .collateral-grid span { font-size: 0.74rem; color: var(--text-secondary); }
    .collateral-grid strong { color: var(--text-primary); font-size: 0.9rem; }
    .docs-section { display: grid; gap: 0.7rem; }
    .doc-row { display: flex; align-items: center; justify-content: space-between; gap: 0.85rem; flex-wrap: wrap; padding: 0.8rem 0.95rem; border: 1px solid var(--border-default); border-radius: var(--radius-md); background: var(--bg-surface); }
    .doc-row strong { display: block; color: var(--text-primary); font-size: 0.88rem; margin-bottom: 0.15rem; }
    .operation-form { display: grid; gap: 0.85rem; }
    .operation-form label { display: grid; gap: 0.35rem; font-size: 0.82rem; font-weight: 600; color: var(--text-secondary); }
    .operation-form input, .operation-form select, .operation-form textarea { min-height: 2.35rem; padding: 0.45rem 0.65rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); font: inherit; }
    .operation-form textarea { min-height: 5.5rem; resize: vertical; }
    .primary { border: 1px solid var(--primary); border-radius: var(--radius-sm); background: var(--primary); color: var(--text-on-primary, #ffffff); padding: 0.5rem 0.85rem; font-weight: 600; cursor: pointer; }
    .primary:hover:not(:disabled) { background: var(--primary-hover); border-color: var(--primary-hover); }
    .secondary { border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); padding: 0.5rem 0.85rem; font-weight: 600; cursor: pointer; }
    .secondary:hover:not(:disabled) { border-color: var(--border-strong); background: var(--bg-surface-subtle); }
    .danger-btn { border: 1px solid var(--danger); border-radius: var(--radius-sm); background: var(--danger); color: #ffffff; padding: 0.5rem 0.85rem; font-weight: 600; cursor: pointer; }
    .primary:disabled, .secondary:disabled, .danger-btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .hint { margin: 0; color: var(--text-muted); font-size: 0.8rem; }
    .field-error { margin: 0; padding: 0.6rem 0.75rem; border-radius: var(--radius-sm); background: var(--danger-soft); color: var(--danger); font-size: 0.82rem; }
  `],
})
export class MainleveesWorkspaceComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  private readonly api = inject(PostDisbursementApiService);
  private readonly notificationModal = inject(NotificationModalService);
  private readonly destroy$ = new Subject<void>();
  private readonly search$ = new Subject<string>();

  items: ReleaseRequest[] = [];
  releaseCredits: ReleaseCreditOption[] = [];
  collateralOptions: CollateralOption[] = [];

  loading = false;
  busy = false;
  error = '';
  successMessage = '';

  searchInput = '';
  searchTerm = '';
  statusFilter = '';
  page = 0;
  readonly size = 10;

  selected: ReleaseRequest | null = null;
  activeTab = 'info';
  readonly detailTabs: DetailTab[] = [
    { id: 'info', label: 'Informations' },
    { id: 'collateral', label: 'Garantie et documents' },
    { id: 'history', label: 'Historique' },
  ];

  createModalOpen = false;
  createSaving = false;
  collateralLoading = false;
  selectedReleaseCredit = '';
  selectedCollateralId: number | null = null;
  releaseReason = '';
  createFormError = '';

  decisionModalOpen = false;
  decisionType: 'approve' | 'reject' = 'approve';
  decisionTarget: ReleaseRequest | null = null;
  decisionReason = '';
  decisionError = '';

  radiationModalOpen = false;
  radiationTarget: ReleaseRequest | null = null;
  radiationReference = '';
  radiationDate = '';
  radiationFile: File | undefined;
  radiationError = '';

  get canCounselorOrHigher(): boolean {
    return ['conseiller', 'responsable', 'administrateur'].includes(this.auth.user?.role ?? '');
  }
  get canResponsibleOrAdmin(): boolean {
    return ['responsable', 'administrateur'].includes(this.auth.user?.role ?? '');
  }
  get canCreate(): boolean {
    return this.canCounselorOrHigher && this.auth.hasPermission('UC-050');
  }
  get canApprove(): boolean {
    return this.canResponsibleOrAdmin && this.auth.hasPermission('UC-051');
  }
  get canReject(): boolean {
    return this.canResponsibleOrAdmin && this.auth.hasPermission('UC-052');
  }
  get canDeliver(): boolean {
    return this.canResponsibleOrAdmin && this.auth.hasPermission('UC-053');
  }
  get canDownloadCertificate(): boolean {
    return this.auth.hasPermission('UC-072');
  }
  get canRadiation(): boolean {
    return this.canResponsibleOrAdmin && this.auth.hasPermission('UC-078');
  }

  get kpis(): { total: number; pending: number; approved: number; delivered: number } {
    return {
      total: this.items.length,
      pending: this.items.filter(r => r.status === 'EN_ATTENTE').length,
      approved: this.items.filter(r => r.status === 'VALIDEE').length,
      delivered: this.items.filter(r => r.status === 'DELIVREE').length,
    };
  }

  get filteredItems(): ReleaseRequest[] {
    const q = this.searchTerm.trim().toLocaleLowerCase('fr-FR');
    return this.items.filter(r => {
      if (this.statusFilter && r.status !== this.statusFilter) return false;
      if (!q) return true;
      return [
        r.reference,
        r.creditReference,
        this.clientNameFor(r),
        this.guaranteeTypeLabel(r.collateralType),
        r.collateralType ?? '',
        r.reason ?? '',
      ].some(v => v.toLocaleLowerCase('fr-FR').includes(q));
    });
  }

  get pagedItems(): ReleaseRequest[] {
    const start = this.page * this.size;
    return this.filteredItems.slice(start, start + this.size);
  }

  get pageCount(): number {
    return Math.max(1, Math.ceil(this.filteredItems.length / this.size));
  }

  get canSubmitCreate(): boolean {
    return this.selectedCollateralId !== null && !!this.releaseReason.trim();
  }

  get canSubmitRadiation(): boolean {
    return !!this.radiationReference.trim() && !!this.radiationDate && !!this.radiationFile;
  }

  ngOnInit(): void {
    this.search$.pipe(debounceTime(350), distinctUntilChanged(), takeUntil(this.destroy$)).subscribe(term => {
      this.searchTerm = term;
      this.page = 0;
    });
    this.notificationModal.requests$.pipe(takeUntil(this.destroy$)).subscribe(req => {
      if (req.target === 'mainlevees') {
        this.notificationModal.clearPending('mainlevees');
        this.openFromNotification(req);
      }
    });
    this.load();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  load(): void {
    this.loading = true;
    this.error = '';
    forkJoin({
      releases: this.api.releases(),
      credits: this.api.releaseCredits(),
    }).subscribe({
      next: res => {
        this.items = res.releases;
        this.releaseCredits = res.credits;
        if (this.selected) {
          this.selected = res.releases.find(r => r.id === this.selected?.id) ?? null;
        }
        this.loading = false;
        const pending = this.notificationModal.consumePending('mainlevees');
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

  onSearchInput(val: string): void {
    this.searchInput = val;
    this.search$.next(val);
  }

  onStatusChange(val: string): void {
    this.statusFilter = val;
    this.page = 0;
  }

  resetFilters(): void {
    this.searchInput = '';
    this.searchTerm = '';
    this.statusFilter = '';
    this.page = 0;
  }

  clientNameFor(r: ReleaseRequest): string {
    if (r.clientName?.trim()) return r.clientName.trim();
    return this.releaseCredits.find(c => c.reference === r.creditReference)?.clientName ?? '—';
  }

  guaranteeTypeLabel(type?: string | null): string {
    if (!type) return '—';
    const labels: Record<string, string> = {
      HYPOTHEQUE: 'Hypothèque',
      NANTISSEMENT: 'Nantissement',
      CAUTION_SOLIDAIRE: 'Caution solidaire',
      GAGE_VEHICULE: 'Gage véhicule',
      AUTRE: 'Autre garantie',
    };
    return labels[type] ?? type.replaceAll('_', ' ');
  }

  collateralStatusLabel(status?: string | null): string {
    if (!status) return '—';
    const labels: Record<string, string> = {
      ACTIVE: 'Active',
      LIBEREE: 'Libérée',
    };
    return labels[status] ?? status.replaceAll('_', ' ');
  }

  statusLabel(status: string): string {
    switch (status) {
      case 'EN_ATTENTE': return 'En attente';
      case 'VALIDEE': return 'Validée';
      case 'REFUSEE': return 'Refusée';
      case 'DELIVREE': return 'Délivrée';
      default: return status.replaceAll('_', ' ');
    }
  }

  statusTone(status: string): 'warning' | 'info' | 'danger' | 'success' | 'neutral' {
    switch (status) {
      case 'EN_ATTENTE': return 'warning';
      case 'VALIDEE': return 'info';
      case 'REFUSEE': return 'danger';
      case 'DELIVREE': return 'success';
      default: return 'neutral';
    }
  }

  releaseDelayDays(r: ReleaseRequest): number {
    const start = new Date(r.createdAt).getTime();
    const end = r.deliveredAt ? new Date(r.deliveredAt).getTime() : Date.now();
    return Math.max(0, Math.floor((end - start) / 86400000));
  }

  private openFromNotification(req: NotificationModalRequest): void {
    const match = this.items.find(
      r => r.reference === req.reference || r.creditReference === req.reference,
    );
    if (match) {
      this.openDetail(match);
      if (req.tab) this.activeTab = req.tab;
    }
  }

  openDetail(r: ReleaseRequest): void {
    this.selected = r;
    this.activeTab = 'info';
  }

  closeDetail(): void {
    this.selected = null;
  }

  historyFor(r: ReleaseRequest): HistoryEvent[] {
    const events: HistoryEvent[] = [
      {
        title: r.triggerSource === 'CLOTURE_SYSTEME' ? 'Suivi ouvert automatiquement à la clôture' : 'Demande de mainlevée créée',
        date: r.createdAt,
        description: r.reason ? `Motif : ${r.reason}` : `Crédit ${r.creditReference}`,
      },
    ];
    if (r.decidedAt) {
      events.push({
        title: `Décision : ${this.statusLabel(r.status)}`,
        date: r.decidedAt,
        description: r.reason ?? undefined,
      });
    }
    if (r.deliveredAt) {
      events.push({
        title: 'Certificat de mainlevée délivré',
        date: r.deliveredAt,
        description: `Délai de traitement : ${this.releaseDelayDays(r)} jour(s)`,
      });
    }
    if (r.radiationStatus === 'CONFIRMEE' && r.radiationOn) {
      events.push({
        title: 'Radiation externe confirmée',
        date: r.radiationOn,
        description: r.radiationReference ? `Référence : ${r.radiationReference}` : undefined,
      });
    }
    return events;
  }

  openCreateModal(): void {
    this.createModalOpen = true;
    this.selectedReleaseCredit = '';
    this.collateralOptions = [];
    this.selectedCollateralId = null;
    this.releaseReason = '';
    this.createFormError = '';
  }

  closeCreateModal(): void {
    if (this.createSaving) return;
    this.createModalOpen = false;
  }

  onReleaseCreditChange(reference: string): void {
    this.selectedReleaseCredit = reference;
    this.collateralOptions = [];
    this.selectedCollateralId = null;
    this.createFormError = '';
    if (!reference) return;

    this.collateralLoading = true;
    this.api.collaterals(reference).subscribe({
      next: rows => {
        this.collateralOptions = rows;
        this.collateralLoading = false;
      },
      error: err => {
        this.collateralLoading = false;
        this.createFormError = this.errorMessage(err);
      },
    });
  }

  submitCreate(): void {
    if (!this.canCreate || !this.canSubmitCreate || this.createSaving) return;
    this.createSaving = true;
    this.createFormError = '';
    this.api.requestRelease(this.selectedCollateralId!, this.releaseReason.trim()).subscribe({
      next: () => {
        this.createSaving = false;
        this.createModalOpen = false;
        this.successMessage = 'Demande de mainlevée enregistrée.';
        this.load();
      },
      error: err => {
        this.createSaving = false;
        this.createFormError = this.errorMessage(err);
      },
    });
  }

  openDecisionModal(type: 'approve' | 'reject', target: ReleaseRequest): void {
    this.decisionType = type;
    this.decisionTarget = target;
    this.decisionReason = '';
    this.decisionError = '';
    this.decisionModalOpen = true;
  }

  closeDecisionModal(): void {
    if (this.busy) return;
    this.decisionModalOpen = false;
    this.decisionTarget = null;
    this.decisionError = '';
  }

  submitDecision(): void {
    if (!this.decisionTarget || !this.decisionReason.trim() || this.busy) return;
    const approve = this.decisionType === 'approve';
    if (approve ? !this.canApprove : !this.canReject) return;

    this.busy = true;
    this.decisionError = '';
    this.api.decideRelease(this.decisionTarget.reference, approve, this.decisionReason.trim()).subscribe({
      next: () => {
        this.busy = false;
        this.decisionModalOpen = false;
        this.decisionTarget = null;
        this.successMessage = approve ? 'Demande de mainlevée validée.' : 'Demande de mainlevée refusée.';
        this.load();
      },
      error: err => {
        this.busy = false;
        this.decisionError = this.errorMessage(err);
      },
    });
  }

  deliver(r: ReleaseRequest): void {
    if (!this.canDeliver || this.busy) return;
    this.busy = true;
    this.error = '';
    this.api.deliverRelease(r.reference).subscribe({
      next: () => {
        this.busy = false;
        this.successMessage = 'Certificat de mainlevée délivré.';
        this.load();
      },
      error: err => {
        this.busy = false;
        this.error = this.errorMessage(err);
      },
    });
  }

  downloadCertificate(r: ReleaseRequest): void {
    if (!r.certificateAvailable || !this.canDownloadCertificate) return;
    this.api.releaseCertificate(r.reference).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `${r.reference}-certificat.pdf`;
        anchor.click();
        URL.revokeObjectURL(url);
      },
      error: err => {
        this.error = this.errorMessage(err);
      },
    });
  }

  openRadiationModal(r: ReleaseRequest): void {
    this.radiationTarget = r;
    this.radiationReference = '';
    this.radiationDate = '';
    this.radiationFile = undefined;
    this.radiationError = '';
    this.radiationModalOpen = true;
  }

  closeRadiationModal(): void {
    if (this.busy) return;
    this.radiationModalOpen = false;
    this.radiationTarget = null;
    this.radiationError = '';
  }

  selectRadiationFile(event: Event): void {
    this.radiationFile = (event.target as HTMLInputElement).files?.[0];
  }

  submitRadiation(): void {
    if (!this.radiationTarget || !this.canRadiation || !this.canSubmitRadiation || this.busy) return;
    this.busy = true;
    this.radiationError = '';
    this.api.recordRadiation(
      this.radiationTarget.reference,
      this.radiationReference.trim(),
      this.radiationDate,
      this.radiationFile!,
    ).subscribe({
      next: () => {
        this.busy = false;
        this.radiationModalOpen = false;
        this.radiationTarget = null;
        this.successMessage = 'Suivi de radiation externe enregistré.';
        this.load();
      },
      error: err => {
        this.busy = false;
        this.radiationError = this.errorMessage(err);
      },
    });
  }

  private errorMessage(err: unknown): string {
    return err instanceof HttpErrorResponse && typeof err.error?.message === 'string'
      ? err.error.message
      : 'Une erreur est survenue.';
  }
}

