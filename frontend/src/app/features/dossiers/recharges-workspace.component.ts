import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subject, forkJoin, of } from 'rxjs';
import { debounceTime, distinctUntilChanged, takeUntil } from 'rxjs/operators';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationModalRequest, NotificationModalService } from '../../core/services/notification-modal.service';
import {
  PostDisbursementApiService,
  PostTopUpRequest,
  TopUp,
  TopUpApplicationOption,
  TopUpCreditOption,
  TopUpInstallment,
  TopUpSimulationResult,
} from '../../core/services/post-disbursement-api.service';
import { ModalFormComponent } from '../../shared/ui/ui-dialog.component';
import {
  InstallmentAllocationComponent,
  InstallmentAllocationRow,
  InstallmentAllocationValue,
  sumAllocationInterest,
  sumAllocationPrincipal,
} from '../../shared/ui/ui-installment-allocation.component';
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

interface AllocationInput {
  principalAmount: number | null;
  interestAmount: number | null;
}

@Component({
  selector: 'c360-recharges-workspace',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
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
    InstallmentAllocationComponent,
    DetailTabsComponent,
    HistoryTimelineComponent,
  ],
  template: `
    <c360-page-header
      eyebrow="SUIVI POST-OCTROI"
      title="Recharges de crédit"
      description="Suivi des demandes de recharge, affectations financières et exécution en simulation."
    >
      @if (canCreate) {
        <button page-actions type="button" class="primary compact-action-btn" (click)="openCreateModal()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          Nouvelle recharge
        </button>
      } @else if (auth.hasPermission('UC-045')) {
        <button page-actions type="button" class="primary compact-action-btn" (click)="openCreateModal()">
          Ouvrir le simulateur
        </button>
      }
    </c360-page-header>

    @if (error && !selected && !createModalOpen && !decisionModalOpen) {
      <c360-error-state [message]="error" [retryable]="true" (retry)="load()" />
    }

    <!-- KPI Grid -->
    @if (!loading && !error && canListTopUps) {
      <section class="kpi-grid" aria-label="Indicateurs des recharges">
        <c360-kpi-card label="Total des demandes" [value]="kpis.total" />
        <c360-kpi-card label="En attente" [value]="kpis.pending" />
        <c360-kpi-card label="Validées" [value]="kpis.approved" />
        <c360-kpi-card label="Exécutées" [value]="kpis.executed" />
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
          placeholder="Référence, client, crédit ou dossier…"
        />
      </label>
      <label>
        <span>Statut</span>
        <select [ngModel]="statusFilter" (ngModelChange)="onStatusChange($event)">
          <option value="">Tous les statuts</option>
          <option value="EN_ATTENTE">En attente</option>
          <option value="VALIDEE">Validée</option>
          <option value="REFUSEE">Refusée</option>
          <option value="EXECUTEE">Exécutée</option>
        </select>
      </label>
    </c360-filter-bar>

    @if (successMessage) {
      <c360-toast [message]="successMessage" tone="success" (dismiss)="successMessage = ''" />
    }

    <!-- Table -->
    <section class="panel table-panel" aria-label="Demandes de recharge">
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Référence</th>
              <th>Client</th>
              <th>Crédit existant</th>
              <th>Nouveau dossier</th>
              <th class="num">Financement demandé</th>
              <th class="num">Solde régularisé</th>
              <th class="num">Financement net</th>
              <th>Statut</th>
              <th class="actions-col">Actions</th>
            </tr>
          </thead>
          <tbody>
            @if (loading) {
              <tr>
                <td colspan="9">
                  <c360-loading-state label="Chargement des demandes de recharge…" />
                </td>
              </tr>
            } @else if (pagedItems.length === 0) {
              <tr>
                <td colspan="9">
                  <c360-empty-state
                    title="Aucune demande de recharge"
                    description="Aucune demande de recharge ne correspond à vos critères actuels."
                  />
                </td>
              </tr>
            } @else {
              @for (t of pagedItems; track t.id) {
                <tr>
                  <td><strong>{{ t.reference }}</strong></td>
                  <td>{{ clientNameFor(t) }}</td>
                  <td>{{ t.existingCreditReference }}</td>
                  <td>{{ t.newApplicationReference }}</td>
                  <td class="num">{{ t.newFinancingAmount | number:'1.2-2' }} MAD</td>
                  <td class="num">{{ settlementTotalFor(t) | number:'1.2-2' }} MAD</td>
                  <td class="num"><strong>{{ netAmountFor(t) | number:'1.2-2' }} MAD</strong></td>
                  <td>
                    <c360-status-badge [label]="statusLabel(t.status)" [tone]="statusTone(t.status)" />
                  </td>
                  <td class="actions-col">
                    <div class="row-actions">
                      <button type="button" class="c360-icon-btn icon-btn" title="Voir les détails" aria-label="Voir les détails" (click)="openDetail(t)">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" /></svg>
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
      [eyebrow]="'RECHARGE · ' + (selected?.reference ?? '')"
      [title]="selected ? clientNameFor(selected) : ''"
      size="lg"
      (dismiss)="closeDetail()"
    >
      <div modal-body class="detail-modal-body">
        @if (selected) {
          <div class="modal-status-row">
            <span class="modal-meta-text">Crédit {{ selected.existingCreditReference }} · Dossier {{ selected.newApplicationReference }}</span>
            <c360-status-badge [label]="statusLabel(selected.status)" [tone]="statusTone(selected.status)" />
          </div>

          <div class="sticky-tabs-bar">
            <c360-detail-tabs [tabs]="detailTabs" [activeId]="activeTab" (activeIdChange)="activeTab = $event" />
          </div>

          @if (activeTab === 'info') {
            <dl class="detail-grid">
              <div><dt>Référence recharge</dt><dd>{{ selected.reference }}</dd></div>
              <div><dt>Client</dt><dd>{{ clientNameFor(selected) }}</dd></div>
              <div><dt>Crédit existant</dt><dd>{{ selected.existingCreditReference }}</dd></div>
              <div><dt>Nouveau dossier</dt><dd>{{ selected.newApplicationReference }}</dd></div>
              <div><dt>Date de création</dt><dd>{{ selected.createdAt | date:'medium' }}</dd></div>
              <div><dt>Date de décision</dt><dd>{{ selected.decidedAt ? (selected.decidedAt | date:'medium') : 'En attente' }}</dd></div>
            </dl>
          }

          @if (activeTab === 'finance') {
            <div class="net-highlight">
              <span>Financement net</span>
              <strong>{{ netAmountFor(selected) | number:'1.2-2' }} MAD</strong>
            </div>

            <div class="financial-summary">
              <div><span>Financement demandé</span><strong>{{ selected.newFinancingAmount | number:'1.2-2' }} MAD</strong></div>
              <div><span>Principal affecté</span><strong>{{ principalAllocatedFor(selected) | number:'1.2-2' }} MAD</strong></div>
              <div><span>Intérêts affectés</span><strong>{{ interestAllocatedFor(selected) | number:'1.2-2' }} MAD</strong></div>
              <div><span>Solde total régularisé</span><strong>{{ settlementTotalFor(selected) | number:'1.2-2' }} MAD</strong></div>
              <div><span>Frais</span><strong>{{ selected.feesAmount | number:'1.2-2' }} MAD</strong></div>
              <div><span>Assurance</span><strong>{{ selected.insuranceAmount | number:'1.2-2' }} MAD</strong></div>
            </div>

            @if (selected.settlementAllocations?.length) {
              <div class="table-wrap topup-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Échéance</th>
                      <th class="num">Principal</th>
                      <th class="num">Intérêts</th>
                      <th class="num">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (a of selected.settlementAllocations!; track a.installmentNumber) {
                      <tr>
                        <td>Échéance N° {{ a.installmentNumber }}</td>
                        <td class="num">{{ a.principalAmount | number:'1.2-2' }} MAD</td>
                        <td class="num">{{ a.interestAmount | number:'1.2-2' }} MAD</td>
                        <td class="num"><strong>{{ (a.principalAmount + a.interestAmount) | number:'1.2-2' }} MAD</strong></td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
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
        @if (selected && selected.status === 'VALIDEE' && canExecute) {
          <button type="button" class="primary" [disabled]="busy" (click)="executeTopUp(selected)">Exécuter la recharge</button>
        }
        <button type="button" class="secondary" (click)="closeDetail()">Fermer</button>
      </div>
    </c360-modal-form>

    <!-- Create Recharge Modal -->
    <c360-modal-form
      [open]="createModalOpen"
      title="Préparer une recharge"
      eyebrow="SUIVI POST-OCTROI"
      size="xl"
      [busy]="topUpSaving"
      (dismiss)="closeCreateModal()"
    >
      <div modal-body class="operation-form">
        <label>
          <span>Crédit existant</span>
          <select [(ngModel)]="selectedTopUpCredit" (ngModelChange)="onTopUpCreditChange($event)">
            <option value="">Sélectionner un crédit actif</option>
            @for (credit of topUpCredits; track credit.reference) {
              <option [value]="credit.reference">{{ credit.reference }} · {{ credit.clientName }} · Solde {{ credit.outstandingPrincipal | number:'1.2-2' }} {{ credit.currency }}</option>
            }
          </select>
        </label>

        <label>
          <span>Nouveau dossier signé du même client</span>
          <select [(ngModel)]="selectedTopUpApplication" (ngModelChange)="invalidateTopUpSimulation()">
            <option value="">Sélectionner un dossier éligible</option>
            @for (application of eligibleApplications; track application.reference) {
              <option [value]="application.reference">{{ application.reference }} · {{ application.productLabel }} · {{ application.requestedAmount | number:'1.2-2' }} MAD · {{ application.durationMonths }} mois</option>
            }
          </select>
          @if (!topUpLoading && selectedTopUpCredit && eligibleApplications.length === 0) {
            <small class="hint">Aucun dossier signé éligible (statut SIGNE) n’est disponible pour ce client.</small>
          }
        </label>

        <div class="form-row-3">
          <label>
            <span>Financement demandé (MAD)</span>
            <input [value]="selectedApplication?.requestedAmount ?? ''" readonly />
          </label>
          <label>
            <span>Frais (MAD)</span>
            <input type="number" min="0" step="0.01" [(ngModel)]="topUpFees" (ngModelChange)="invalidateTopUpSimulation()" />
          </label>
          <label>
            <span>Assurance (MAD)</span>
            <input type="number" min="0" step="0.01" [(ngModel)]="topUpInsurance" (ngModelChange)="invalidateTopUpSimulation()" />
          </label>
        </div>

        @if (topUpLoading) {
          <p class="hint" role="status">Chargement des échéances et dossiers éligibles…</p>
        }

        @if (topUpInstallments.length) {
          <c360-installment-allocation
            [installments]="allocationRows"
            [allocations]="allocations"
            [disabled]="topUpSaving"
            (allocationsChange)="invalidateTopUpSimulation()"
          />
        }

        <div class="financial-summary">
          <div><span>Principal affecté</span><strong>{{ principalTotal | number:'1.2-2' }} MAD</strong></div>
          <div><span>Intérêts affectés</span><strong>{{ interestTotal | number:'1.2-2' }} MAD</strong></div>
          <div><span>Frais</span><strong>{{ (topUpFees || 0) | number:'1.2-2' }} MAD</strong></div>
          <div><span>Assurance</span><strong>{{ (topUpInsurance || 0) | number:'1.2-2' }} MAD</strong></div>
          <div><span>Financement net</span><strong>{{ topUpSimulation?.netAmount ?? 'À calculer' }} {{ topUpSimulation ? 'MAD' : '' }}</strong></div>
        </div>

        <button type="button" class="secondary" [disabled]="topUpSaving" (click)="simulateTopUp()">
          {{ topUpSaving ? 'Calcul en cours…' : 'Calculer le financement net' }}
        </button>

        @if (topUpFormError) {
          <p class="field-error" role="alert">{{ topUpFormError }}</p>
        }
      </div>

      <div modal-actions>
        <button type="button" [disabled]="topUpSaving" (click)="closeCreateModal()">Annuler</button>
        @if (canCreate) {
          <button type="button" class="primary" [disabled]="topUpSaving || !canSubmitCreate" (click)="submitCreate()">
            {{ topUpSaving ? 'Enregistrement…' : 'Enregistrer la demande' }}
          </button>
        }
      </div>
    </c360-modal-form>

    <!-- Decision Modal -->
    <c360-modal-form
      [open]="decisionModalOpen"
      [title]="decisionType === 'approve' ? 'Valider la recharge' : 'Refuser la recharge'"
      eyebrow="DÉCISION"
      size="sm"
      [busy]="busy"
      (dismiss)="closeDecisionModal()"
    >
      <form modal-body id="recharge-decision-form" class="operation-form" (ngSubmit)="submitDecision()">
        @if (decisionTarget) {
          <p class="hint"><strong>{{ decisionTarget.reference }}</strong> · {{ decisionTarget.existingCreditReference }}</p>
        }
        <label>
          <span>Motif de la décision</span>
          <textarea name="decisionReason" rows="3" [(ngModel)]="decisionReason" required placeholder="Saisissez le motif…"></textarea>
        </label>
        @if (error && decisionModalOpen) {
          <p class="field-error" role="alert">{{ error }}</p>
        }
      </form>
      <div modal-actions>
        <button type="button" [disabled]="busy" (click)="closeDecisionModal()">Annuler</button>
        <button type="submit" form="recharge-decision-form" class="primary" [disabled]="busy || !decisionReason.trim()">
          {{ busy ? 'Traitement…' : 'Confirmer' }}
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
    td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
    th.actions-col, td.actions-col { text-align: right; }
    .row-actions { display: inline-flex; align-items: center; gap: 0.35rem; }
    .icon-btn { display: inline-flex; align-items: center; justify-content: center; width: 2rem; height: 2rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-secondary); cursor: pointer; }
    .icon-btn:hover:not(:disabled) { border-color: var(--border-strong); color: var(--text-primary); background: var(--bg-surface-subtle); }
    .icon-btn.primary { border-color: var(--primary); background: var(--primary); color: var(--text-on-primary, #ffffff); }
    .execute-btn { min-height: 2rem; padding: 0.3rem 0.7rem; border: 1px solid var(--primary); border-radius: var(--radius-sm); background: var(--primary); color: #ffffff; font-size: 0.78rem; font-weight: 600; cursor: pointer; white-space: nowrap; }
    .execute-btn:hover:not(:disabled) { background: var(--primary-hover); border-color: var(--primary-hover); }
    .execute-btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .icon-btn.success { color: var(--success); }
    .icon-btn.danger { color: var(--danger); }
    .icon-btn svg { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .compact-action-btn { display: inline-flex; align-items: center; gap: 0.4rem; min-height: 2.4rem; padding: 0.45rem 0.9rem; border-radius: var(--radius-sm); border: 1px solid var(--primary); background: var(--primary); color: var(--text-on-primary); font-weight: 600; cursor: pointer; }
    .compact-action-btn svg { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
    .filter-search { flex: 1 1 16rem; }
    .detail-modal-body { display: grid; gap: 0.85rem; }
    .modal-status-row { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap; }
    .modal-meta-text { color: var(--text-secondary); font-size: 0.82rem; font-weight: 500; }
    .sticky-tabs-bar { position: sticky; top: -1.25rem; z-index: 2; background: var(--bg-surface); padding-top: 0.25rem; border-bottom: 1px solid var(--border-default); }
    .detail-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: 0.85rem; margin: 0; }
    .detail-grid dt { color: var(--text-muted); font-size: 0.75rem; font-weight: 600; margin-bottom: 0.2rem; }
    .detail-grid dd { margin: 0; color: var(--text-primary); font-size: 0.9rem; font-weight: 600; }
    .financial-summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr)); gap: 0.65rem; }
    .financial-summary div { display: grid; gap: 0.2rem; padding: 0.75rem; border-radius: var(--radius-sm); background: var(--bg-surface-subtle); }
    .financial-summary span { font-size: 0.74rem; color: var(--text-secondary); }
    .financial-summary strong { color: var(--text-primary); }
    .net-highlight { display: flex; align-items: center; justify-content: space-between; padding: 0.85rem 1rem; border-radius: var(--radius-md); background: var(--primary-soft, rgba(37, 99, 235, 0.08)); border: 1px solid var(--primary); }
    .net-highlight span { font-size: 0.84rem; font-weight: 700; color: var(--primary-text); text-transform: uppercase; letter-spacing: 0.04em; }
    .net-highlight strong { font-size: 1.25rem; font-weight: 800; color: var(--text-primary); font-variant-numeric: tabular-nums; }
    .operation-form { display: grid; gap: 0.85rem; }
    .operation-form label { display: grid; gap: 0.35rem; font-size: 0.82rem; font-weight: 600; color: var(--text-secondary); }
    .operation-form input, .operation-form select, .operation-form textarea { min-height: 2.35rem; padding: 0.45rem 0.65rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); font: inherit; }
    .form-row-3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: 0.75rem; }
    .topup-table-wrap { max-height: 15rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); }
    .topup-table-wrap thead th { position: sticky; top: 0; z-index: 1; background: var(--bg-surface-subtle); }
    .alloc-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap; }
    .alloc-head h3 { margin: 0; font-size: 0.95rem; }
    .alloc-actions { display: flex; flex-wrap: wrap; gap: 0.45rem; }
    .small-btn { min-height: 2rem; padding: 0.3rem 0.65rem; font-size: 0.78rem; }
    .secondary { border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); padding: 0.5rem 0.85rem; font-weight: 600; cursor: pointer; }
    .hint { margin: 0; color: var(--text-muted); font-size: 0.8rem; }
    .field-error { margin: 0; padding: 0.6rem 0.75rem; border-radius: var(--radius-sm); background: var(--danger-soft); color: var(--danger); font-size: 0.82rem; }
  `],
})
export class RechargesWorkspaceComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  private readonly api = inject(PostDisbursementApiService);
  private readonly notificationModal = inject(NotificationModalService);
  private readonly destroy$ = new Subject<void>();
  private readonly search$ = new Subject<string>();

  items: TopUp[] = [];
  topUpCredits: TopUpCreditOption[] = [];
  eligibleApplications: TopUpApplicationOption[] = [];
  topUpInstallments: TopUpInstallment[] = [];
  allocations: Record<number, InstallmentAllocationValue> = {};

  loading = false;
  busy = false;
  error = '';
  successMessage = '';

  searchInput = '';
  searchTerm = '';
  statusFilter = '';
  page = 0;
  readonly size = 10;

  selected: TopUp | null = null;
  activeTab = 'info';
  readonly detailTabs: DetailTab[] = [
    { id: 'info', label: 'Informations' },
    { id: 'finance', label: 'Répartition financière' },
    { id: 'history', label: 'Historique' },
  ];

  createModalOpen = false;
  topUpLoading = false;
  topUpSaving = false;
  selectedTopUpCredit = '';
  selectedTopUpApplication = '';
  topUpFees = 0;
  topUpInsurance = 0;
  topUpSimulation: TopUpSimulationResult | null = null;
  topUpFormError = '';

  decisionModalOpen = false;
  decisionType: 'approve' | 'reject' = 'approve';
  decisionTarget: TopUp | null = null;
  decisionReason = '';

  get canCreate(): boolean {
    return ['responsable', 'administrateur'].includes(this.auth.user?.role ?? '') && this.auth.hasPermission('UC-046');
  }
  get canApprove(): boolean {
    return ['responsable', 'administrateur'].includes(this.auth.user?.role ?? '') && this.auth.hasPermission('UC-047');
  }
  get canReject(): boolean {
    return ['responsable', 'administrateur'].includes(this.auth.user?.role ?? '') && this.auth.hasPermission('UC-048');
  }
  get canExecute(): boolean {
    return ['responsable', 'administrateur'].includes(this.auth.user?.role ?? '') && this.auth.hasPermission('UC-049');
  }

  get hasActiveFilters(): boolean {
    return !!this.searchTerm || !!this.statusFilter;
  }

  get kpis(): { total: number; pending: number; approved: number; executed: number } {
    return {
      total: this.items.length,
      pending: this.items.filter(t => t.status === 'EN_ATTENTE').length,
      approved: this.items.filter(t => t.status === 'VALIDEE').length,
      executed: this.items.filter(t => t.status === 'EXECUTEE').length,
    };
  }

  get filteredItems(): TopUp[] {
    const q = this.searchTerm.trim().toLowerCase();
    return this.items.filter(t => {
      if (this.statusFilter && t.status !== this.statusFilter) return false;
      if (!q) return true;
      return [t.reference, t.existingCreditReference, t.newApplicationReference, this.clientNameFor(t)]
        .some(v => v.toLowerCase().includes(q));
    });
  }

  get pagedItems(): TopUp[] {
    const start = this.page * this.size;
    return this.filteredItems.slice(start, start + this.size);
  }

  get pageCount(): number {
    return Math.max(1, Math.ceil(this.filteredItems.length / this.size));
  }

  get selectedApplication(): TopUpApplicationOption | undefined {
    return this.eligibleApplications.find(a => a.reference === this.selectedTopUpApplication);
  }

  get allocationRows(): InstallmentAllocationRow[] {
    return this.topUpInstallments.map(row => ({
      installmentNumber: row.installmentNumber,
      dueDate: row.dueDate,
      principalRemaining: Number(row.principalRemaining),
      interestRemaining: Number(row.interestRemaining),
    }));
  }

  get principalTotal(): number {
    return sumAllocationPrincipal(this.allocationRows, this.allocations);
  }

  get interestTotal(): number {
    return sumAllocationInterest(this.allocationRows, this.allocations);
  }

  get canSubmitCreate(): boolean {
    return !!this.selectedTopUpCredit && !!this.selectedApplication && !!this.topUpSimulation;
  }

  ngOnInit(): void {
    this.search$.pipe(debounceTime(350), distinctUntilChanged(), takeUntil(this.destroy$)).subscribe(term => {
      this.searchTerm = term;
      this.page = 0;
    });
    this.notificationModal.requests$.pipe(takeUntil(this.destroy$)).subscribe(req => {
      if (req.target === 'recharges') {
        this.notificationModal.clearPending('recharges');
        this.openFromNotification(req);
      }
    });
    this.load();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get canListTopUps(): boolean {
    return ['responsable', 'administrateur'].includes(this.auth.user?.role ?? '') && this.auth.hasPermission('UC-046');
  }

  load(): void {
    this.loading = true;
    this.error = '';
    const canListTopUps = this.canListTopUps;
    forkJoin({
      topUps: canListTopUps ? this.api.topUps() : of([]),
      credits: this.auth.hasPermission('UC-045') ? this.api.topUpCredits() : of([]),
    }).subscribe({
      next: res => {
        this.items = res.topUps;
        this.topUpCredits = res.credits;
        this.loading = false;
        const pending = this.notificationModal.consumePending('recharges');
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

  clientNameFor(t: TopUp): string {
    return this.topUpCredits.find(c => c.reference === t.existingCreditReference)?.clientName ?? 'Client';
  }

  principalAllocatedFor(t: TopUp): number {
    if (!t.settlementAllocations?.length) return Number(t.outstandingBalanceSnapshot);
    return t.settlementAllocations.reduce((sum, a) => sum + Number(a.principalAmount), 0);
  }

  interestAllocatedFor(t: TopUp): number {
    if (!t.settlementAllocations?.length) return 0;
    return t.settlementAllocations.reduce((sum, a) => sum + Number(a.interestAmount), 0);
  }

  settlementTotalFor(t: TopUp): number {
    if (!t.settlementAllocations?.length) return Number(t.outstandingBalanceSnapshot);
    return this.principalAllocatedFor(t) + this.interestAllocatedFor(t);
  }

  netAmountFor(t: TopUp): number {
    return Number(t.newFinancingAmount) - this.settlementTotalFor(t) - Number(t.feesAmount) - Number(t.insuranceAmount);
  }

  statusLabel(status: string): string {
    switch (status) {
      case 'EN_ATTENTE': return 'En attente';
      case 'VALIDEE': return 'Validée';
      case 'REFUSEE': return 'Refusée';
      case 'EXECUTEE': return 'Exécutée';
      default: return status;
    }
  }

  statusTone(status: string): 'warning' | 'info' | 'danger' | 'success' | 'neutral' {
    switch (status) {
      case 'EN_ATTENTE': return 'warning';
      case 'VALIDEE': return 'info';
      case 'REFUSEE': return 'danger';
      case 'EXECUTEE': return 'success';
      default: return 'neutral';
    }
  }

  private openFromNotification(req: NotificationModalRequest): void {
    const match = this.items.find(
      t => t.reference === req.reference
        || t.existingCreditReference === req.reference
        || t.newApplicationReference === req.reference,
    );
    if (match) {
      this.openDetail(match);
      if (req.tab) this.activeTab = req.tab;
    }
  }

  openDetail(t: TopUp): void {
    this.selected = t;
    this.activeTab = 'info';
  }

  closeDetail(): void {
    this.selected = null;
  }

  historyFor(t: TopUp): HistoryEvent[] {
    const events: HistoryEvent[] = [
      { title: 'Demande de recharge créée', date: t.createdAt, description: `Montant demandé : ${t.newFinancingAmount} MAD` },
    ];
    if (t.decidedAt) {
      events.push({ title: `Décision : ${this.statusLabel(t.status)}`, date: t.decidedAt, description: `Solde régularisé : ${t.outstandingBalanceSnapshot} MAD` });
    }
    return events;
  }

  openCreateModal(): void {
    this.createModalOpen = true;
    this.selectedTopUpCredit = '';
    this.selectedTopUpApplication = '';
    this.eligibleApplications = [];
    this.topUpInstallments = [];
    this.allocations = {};
    this.topUpFees = 0;
    this.topUpInsurance = 0;
    this.invalidateTopUpSimulation();
  }

  closeCreateModal(): void {
    if (this.topUpSaving) return;
    this.createModalOpen = false;
  }

  onTopUpCreditChange(reference: string): void {
    this.selectedTopUpCredit = reference;
    this.selectedTopUpApplication = '';
    this.eligibleApplications = [];
    this.topUpInstallments = [];
    this.allocations = {};
    this.invalidateTopUpSimulation();
    if (!reference) return;

    this.topUpLoading = true;
    forkJoin({
      installments: this.api.topUpInstallments(reference),
      applications: this.auth.hasPermission('UC-046') ? this.api.eligibleApplications(reference) : of([]),
    }).subscribe({
      next: res => {
        this.topUpInstallments = res.installments;
        this.eligibleApplications = res.applications;
        for (const row of res.installments) {
          this.allocations[row.installmentNumber] = { principalAmount: 0, interestAmount: 0 };
        }
        this.topUpLoading = false;
      },
      error: err => {
        this.topUpLoading = false;
        this.topUpFormError = this.errorMessage(err);
      },
    });
  }

  fillRemainingPrincipal(): void {
    for (const row of this.topUpInstallments) {
      this.allocations[row.installmentNumber] = { principalAmount: Number(row.principalRemaining), interestAmount: 0 };
    }
    this.invalidateTopUpSimulation();
  }

  fillFullBalance(): void {
    for (const row of this.topUpInstallments) {
      this.allocations[row.installmentNumber] = { principalAmount: Number(row.principalRemaining), interestAmount: Number(row.interestRemaining) };
    }
    this.invalidateTopUpSimulation();
  }

  resetAllocations(): void {
    for (const row of this.topUpInstallments) {
      this.allocations[row.installmentNumber] = { principalAmount: 0, interestAmount: 0 };
    }
    this.invalidateTopUpSimulation();
  }

  invalidateTopUpSimulation(): void {
    this.topUpSimulation = null;
    this.topUpFormError = '';
  }

  private buildRequest(): PostTopUpRequest {
    return {
      creditReference: this.selectedTopUpCredit,
      newApplicationReference: this.selectedTopUpApplication,
      newFinancingAmount: Number(this.selectedApplication?.requestedAmount ?? 0),
      feesAmount: Number(this.topUpFees || 0),
      insuranceAmount: Number(this.topUpInsurance || 0),
      settlementAllocations: this.topUpInstallments
        .map(row => ({
          installmentNumber: row.installmentNumber,
          principalAmount: Number(this.allocations[row.installmentNumber]?.principalAmount ?? 0),
          interestAmount: Number(this.allocations[row.installmentNumber]?.interestAmount ?? 0),
        }))
        .filter(a => a.principalAmount > 0 || a.interestAmount > 0),
    };
  }

  simulateTopUp(): void {
    const req = this.buildRequest();
    if (!req.creditReference || !req.newApplicationReference) {
      this.topUpFormError = 'Sélectionnez le crédit et le dossier signé.';
      return;
    }
    this.topUpSaving = true;
    this.topUpFormError = '';
    this.api.simulateTopUp(req).subscribe({
      next: res => {
        this.topUpSimulation = res;
        this.topUpSaving = false;
      },
      error: err => {
        this.topUpSaving = false;
        this.topUpFormError = this.errorMessage(err);
      },
    });
  }

  submitCreate(): void {
    if (!this.canSubmitCreate || this.topUpSaving) return;
    this.topUpSaving = true;
    this.api.requestTopUp(this.buildRequest()).subscribe({
      next: () => {
        this.topUpSaving = false;
        this.createModalOpen = false;
        this.successMessage = 'Demande de recharge enregistrée.';
        this.load();
      },
      error: (err: unknown) => {
        this.topUpSaving = false;
        this.topUpFormError = this.errorMessage(err);
      },
    });
  }

  openDecisionModal(type: 'approve' | 'reject', target: TopUp): void {
    this.decisionType = type;
    this.decisionTarget = target;
    this.decisionReason = '';
    this.decisionModalOpen = true;
  }

  closeDecisionModal(): void {
    if (this.busy) return;
    this.decisionModalOpen = false;
    this.decisionTarget = null;
  }

  submitDecision(): void {
    if (!this.decisionTarget || !this.decisionReason.trim() || this.busy) return;
    this.busy = true;
    this.api.decideTopUp(this.decisionTarget.reference, this.decisionType === 'approve', this.decisionReason.trim()).subscribe({
      next: () => {
        this.busy = false;
        this.decisionModalOpen = false;
        this.decisionTarget = null;
        this.successMessage = this.decisionType === 'approve' ? 'Recharge validée.' : 'Recharge refusée.';
        this.load();
      },
      error: (err: unknown) => {
        this.busy = false;
        this.error = this.errorMessage(err);
      },
    });
  }

  executeTopUp(t: TopUp): void {
    if (this.busy) return;
    this.busy = true;
    this.api.executeTopUp(t.reference).subscribe({
      next: () => {
        this.busy = false;
        this.successMessage = 'Recharge exécutée en mode simulation.';
        this.load();
      },
      error: err => {
        this.busy = false;
        this.error = this.errorMessage(err);
      },
    });
  }

  private errorMessage(err: unknown): string {
    return err instanceof HttpErrorResponse && typeof err.error?.message === 'string'
      ? err.error.message
      : 'Une erreur est survenue.';
  }
}

