import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subject, forkJoin, of } from 'rxjs';
import { debounceTime, distinctUntilChanged, takeUntil } from 'rxjs/operators';
import { AuthService } from '../../core/auth/auth.service';
import {
  ConsentDocumentOption,
  CreditInsurance,
  InsuranceCreditOption,
  InsuranceTypeOption,
  PostDisbursementApiService,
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
  UiFilterOption,
} from '../../shared/ui/ui-data.component';

@Component({
  selector: 'c360-assurances-workspace',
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
    DetailTabsComponent,
    HistoryTimelineComponent,
  ],
  template: `
    <c360-page-header
      eyebrow="SUIVI POST-OCTROI"
      title="Assurances emprunteur"
      description="Propositions d’assurance, consentements clients, activations et résiliations."
    >
      <div page-actions>
        @if (canPropose) {
          <button type="button" class="compact-action-btn" (click)="openCreateModal()">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            <span>Nouvelle proposition</span>
          </button>
        }
      </div>
    </c360-page-header>

    @if (error) {
      <c360-error-state [message]="error" (retry)="load()" />
    }
    @if (message) {
      <c360-toast [message]="message" tone="success" (dismiss)="message = ''" />
    }

    @if (!loading && !error) {
      <section class="kpi-grid" aria-label="Indicateurs des assurances emprunteur">
        <c360-kpi-card label="Total des contrats" [value]="items.length" />
        <c360-kpi-card label="Propositions" [value]="proposedCount" tone="warning" />
        <c360-kpi-card label="Contrats actifs" [value]="activeCount" tone="success" />
        <c360-kpi-card label="Contrats résiliés" [value]="terminatedCount" tone="danger" />
      </section>
    }

    <section class="panel table-panel">
      <c360-filter-bar
        searchPlaceholder="Référence, client, crédit ou type…"
        filterLabel="Statut"
        [options]="statusFilterOptions"
        [queryValue]="searchQuery"
        [filterValue]="statusFilter"
        (apply)="onFilterApply($event)"
      />

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Référence assurance</th>
              <th>Client</th>
              <th>Crédit</th>
              <th>Type d’assurance</th>
              <th class="num">Capital assuré</th>
              <th class="num">Taux</th>
              <th class="num">Prime mensuelle</th>
              <th>Statut</th>
              <th class="actions-col">Actions</th>
            </tr>
          </thead>
          <tbody>
            @if (loading) {
              <tr>
                <td colspan="9">
                  <c360-loading-state label="Chargement des contrats d’assurance…" />
                </td>
              </tr>
            } @else if (pagedItems.length === 0) {
              <tr>
                <td colspan="9">
                  <c360-empty-state
                    title="Aucun contrat d’assurance"
                    description="Aucune assurance emprunteur ne correspond à vos critères actuels."
                  />
                </td>
              </tr>
            } @else {
              @for (item of pagedItems; track item.id) {
                <tr>
                  <td><strong>{{ item.reference }}</strong></td>
                  <td>{{ clientNameFor(item) }}</td>
                  <td>{{ item.creditReference || item.applicationReference }}</td>
                  <td>{{ insuranceTypeLabel(item.insuranceType) }}</td>
                  <td class="num">{{ item.insuredCapital | number:'1.2-2' }} MAD</td>
                  <td class="num">{{ item.annualPremiumRate | number:'1.2-4' }} %</td>
                  <td class="num"><strong>{{ item.monthlyPremium | number:'1.2-2' }} MAD</strong></td>
                  <td class="status-col">
                    <c360-status-badge [label]="statusLabel(item.status)" [tone]="statusTone(item.status)" />
                  </td>
                  <td class="actions-col">
                    <div class="row-actions">
                      <button
                        type="button"
                        class="c360-icon-btn icon-btn"
                        title="Voir les détails"
                        aria-label="Voir les détails"
                        (click)="openDetail(item)"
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
      [title]="selected ? clientNameFor(selected) : ''"
      [eyebrow]="'ASSURANCE · ' + (selected?.reference ?? '')"
      size="lg"
      [busy]="busy"
      (dismiss)="closeDetail()"
    >
      <div modal-body class="detail-modal-body">
        @if (selected) {
          <div class="modal-status-row">
            <span class="modal-meta-text">{{ insuranceTypeLabel(selected.insuranceType) }} · {{ selected.applicationReference }}</span>
            <c360-status-badge [label]="statusLabel(selected.status)" [tone]="statusTone(selected.status)" />
          </div>

          <div class="sticky-tabs-bar">
            <c360-detail-tabs [tabs]="detailTabs" [activeId]="activeTab" (activeIdChange)="activeTab = $event" />
          </div>

          @if (activeTab === 'info') {
            <dl class="detail-grid">
              <div><dt>Référence assurance</dt><dd>{{ selected.reference }}</dd></div>
              <div><dt>Client</dt><dd>{{ clientNameFor(selected) }}</dd></div>
              <div><dt>Crédit lié</dt><dd>{{ selected.creditReference || '—' }}</dd></div>
              <div><dt>Dossier lié</dt><dd>{{ selected.applicationReference }}</dd></div>
              <div><dt>Type d’assurance</dt><dd>{{ insuranceTypeLabel(selected.insuranceType) }}</dd></div>
              <div><dt>Assureur</dt><dd>{{ selected.insurerName || 'Non renseigné' }}</dd></div>
            </dl>
          }

          @if (activeTab === 'financial') {
            <div class="financial-summary">
              <div><span>Capital assuré</span><strong>{{ selected.insuredCapital | number:'1.2-2' }} MAD</strong></div>
              <div><span>Taux annuel</span><strong>{{ selected.annualPremiumRate | number:'1.2-4' }} %</strong></div>
              <div class="highlight"><span>Prime mensuelle</span><strong>{{ selected.monthlyPremium | number:'1.2-2' }} MAD / mois</strong></div>
            </div>
            <dl class="detail-grid">
              <div><dt>Date de souscription</dt><dd>{{ selected.subscribedAt ? (selected.subscribedAt | date:'mediumDate') : 'En attente' }}</dd></div>
              <div><dt>Date d’effet</dt><dd>{{ selected.effectiveOn ? (selected.effectiveOn | date:'mediumDate') : 'Non activée' }}</dd></div>
            </dl>
          }

          @if (activeTab === 'consent') {
            <div class="doc-list">
              <div class="doc-row">
                <div>
                  <strong>Consentement client à l’assurance</strong>
                  <p class="hint">
                    @if (consentDocumentsFor(selected.reference).length > 0) {
                      {{ consentDocumentsFor(selected.reference).length }} justificatif(s) disponible(s) pour ce dossier.
                    } @else {
                      Aucun justificatif de consentement versé pour cette proposition.
                    }
                  </p>
                </div>
              </div>

              @if (consentDocumentsFor(selected.reference).length > 0) {
                <div class="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Document</th>
                        <th>Type</th>
                        <th>Date de dépôt</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (doc of consentDocumentsFor(selected.reference); track doc.fileId) {
                        <tr>
                          <td><strong>{{ doc.originalName }}</strong></td>
                          <td>{{ documentTypeLabel(doc.documentType) }}</td>
                          <td>{{ doc.uploadedAt | date:'medium' }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }

              @if (selected.status === 'PROPOSEE' && canSubscribe) {
                <div class="operation-form">
                  <label>
                    <span>Déposer un consentement signé (PDF, JPG ou PNG · 5 Mio maximum)</span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                      [disabled]="busy"
                      (change)="uploadConsent(selected, $event)"
                    />
                  </label>

                  <label>
                    <span>Document à rattacher</span>
                    <select [(ngModel)]="consentSelections[selected.reference]" name="consentFileId">
                      <option value="">Sélectionner un consentement</option>
                      @for (doc of consentDocumentsFor(selected.reference); track doc.fileId) {
                        <option [value]="doc.fileId">{{ doc.originalName }}</option>
                      }
                    </select>
                  </label>
                </div>
              }
            </div>
          }

          @if (activeTab === 'history') {
            <c360-history-timeline [events]="historyFor(selected)" />
          }
        }
      </div>
      <div modal-actions>
        @if (selected && selected.status === 'PROPOSEE' && canSubscribe) {
          @if (consentSelections[selected.reference]) {
            <button type="button" class="primary" [disabled]="busy" (click)="subscribe(selected)">
              Enregistrer le consentement
            </button>
          } @else {
            <button type="button" class="primary" [disabled]="busy" (click)="activeTab = 'consent'">
              Joindre le consentement
            </button>
          }
        }
        @if (selected && selected.status === 'SOUSCRITE' && canActivate) {
          <button type="button" class="primary" [disabled]="busy" (click)="activate(selected)">
            Activer le contrat
          </button>
        }
        @if (selected && selected.status === 'ACTIVE' && canCancel) {
          <button type="button" class="danger-btn" [disabled]="busy" (click)="openCancelModal(selected)">
            Résilier le contrat
          </button>
        }
        <button type="button" class="secondary" (click)="closeDetail()">Fermer</button>
      </div>
    </c360-modal-form>

    <!-- Create Proposal Modal -->
    <c360-modal-form
      [open]="createModalOpen"
      title="Nouvelle proposition d’assurance"
      eyebrow="SUIVI POST-OCTROI"
      size="md"
      [busy]="createSaving"
      (dismiss)="closeCreateModal()"
    >
      <form modal-body id="insurance-create-form" class="operation-form" (ngSubmit)="submitCreate()">
        <label>
          <span>Crédit actif</span>
          <select name="insuranceCredit" [(ngModel)]="proposalCredit" (ngModelChange)="onProposalCreditChange($event)" required>
            <option value="">Sélectionner un crédit</option>
            @for (credit of insuranceCredits; track credit.reference) {
              <option [value]="credit.reference">
                {{ credit.reference }} · {{ credit.clientName }} · Solde {{ credit.outstandingPrincipal | number:'1.2-2' }} {{ credit.currency }}
              </option>
            }
          </select>
        </label>

        <label>
          <span>Type d’assurance configuré</span>
          <select name="insuranceType" [(ngModel)]="proposalType" required>
            <option value="">Sélectionner un type</option>
            @for (type of insuranceTypes; track type.insuranceType) {
              <option [value]="type.insuranceType">
                {{ type.displayName }} · {{ type.annualPremiumRate }} % annuel
              </option>
            }
          </select>
        </label>

        <label>
          <span>Capital assuré (MAD)</span>
          <input type="number" name="insuredCapital" min="0.01" step="0.01" [(ngModel)]="proposalCapital" required />
        </label>

        @if (estimatedMonthlyPremium !== null) {
          <div class="financial-summary">
            <div class="highlight">
              <span>Prime mensuelle estimée</span>
              <strong>{{ estimatedMonthlyPremium | number:'1.2-2' }} MAD / mois</strong>
            </div>
          </div>
        }
        <p class="hint">Prime mensuelle = capital × taux annuel (%) / 1200.</p>

        @if (createError) {
          <p class="field-error" role="alert">{{ createError }}</p>
        }
      </form>
      <div modal-actions>
        <button type="button" class="secondary" [disabled]="createSaving" (click)="closeCreateModal()">Annuler</button>
        <button
          type="submit"
          form="insurance-create-form"
          class="primary"
          [disabled]="createSaving || !proposalCredit || !proposalType || !proposalCapital || proposalCapital <= 0"
        >
          {{ createSaving ? 'Enregistrement…' : 'Proposer l’assurance' }}
        </button>
      </div>
    </c360-modal-form>

    <!-- Cancel / Terminate Modal -->
    <c360-modal-form
      [open]="cancelModalOpen"
      title="Résilier le contrat d’assurance"
      eyebrow="RÉSILIATION"
      size="md"
      [busy]="busy"
      (dismiss)="closeCancelModal()"
    >
      <form modal-body id="insurance-cancel-form" class="operation-form" (ngSubmit)="submitCancel()">
        @if (cancelTarget) {
          <p class="hint">
            <strong>{{ cancelTarget.reference }}</strong> · {{ clientNameFor(cancelTarget) }} · {{ insuranceTypeLabel(cancelTarget.insuranceType) }}
          </p>
        }
        <label>
          <span>Motif de la résiliation</span>
          <textarea
            name="cancelReason"
            rows="3"
            [(ngModel)]="cancelReason"
            maxlength="1000"
            required
            placeholder="Saisissez le motif de la résiliation…"
          ></textarea>
        </label>
        @if (cancelError) {
          <p class="field-error" role="alert">{{ cancelError }}</p>
        }
      </form>
      <div modal-actions>
        <button type="button" class="secondary" [disabled]="busy" (click)="closeCancelModal()">Annuler</button>
        <button type="submit" form="insurance-cancel-form" class="danger-btn" [disabled]="busy || !cancelReason.trim()">
          {{ busy ? 'Traitement…' : 'Confirmer la résiliation' }}
        </button>
      </div>
    </c360-modal-form>
  `,
  styles: [`
    :host { display: block; min-width: 0; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.75rem; margin-bottom: 1rem; }
    .panel { background: var(--bg-surface); border: 1px solid var(--border-default); border-radius: var(--radius-lg); padding: 1rem 1.15rem; margin-bottom: 1rem; box-shadow: var(--shadow-sm); }
    .table-panel { display: grid; gap: 0.85rem; }
    .table-wrap { max-width: 100%; overflow: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 0.8rem; }
    th, td { padding: 0.6rem 0.65rem; border-bottom: 1px solid var(--border-default); text-align: left; white-space: nowrap; color: var(--text-primary); vertical-align: middle; overflow-wrap: normal; word-break: normal; }
    th { color: var(--text-secondary); font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.04em; background: var(--bg-surface-subtle); }
    th.num, td.num { text-align: right; font-variant-numeric: tabular-nums; }
    tbody tr:hover { background: var(--bg-surface-subtle); }
    tbody tr:last-child td { border-bottom: 0; }
    th.actions-col, td.actions-col { text-align: right; }
    .row-actions { display: inline-flex; align-items: center; justify-content: flex-end; gap: 0.4rem; }
    .filter-search { flex: 1 1 16rem; }
    .compact-action-btn { display: inline-flex; align-items: center; gap: 0.4rem; min-height: 2.4rem; padding: 0.45rem 0.9rem; border-radius: var(--radius-sm); border: 1px solid var(--primary); background: var(--primary); color: var(--text-on-primary); font-weight: 600; cursor: pointer; }
    .compact-action-btn:hover:not(:disabled) { background: var(--primary-hover); border-color: var(--primary-hover); }
    .compact-action-btn svg { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
    .detail-modal-body { display: grid; gap: 0.85rem; }
    .modal-status-row { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap; }
    .modal-meta-text { color: var(--text-secondary); font-size: 0.82rem; font-weight: 500; }
    .sticky-tabs-bar { position: sticky; top: -1.25rem; z-index: 2; background: var(--bg-surface); padding-top: 0.25rem; border-bottom: 1px solid var(--border-default); }
    .detail-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: 0.85rem; margin: 0; }
    .detail-grid dt { color: var(--text-muted); font-size: 0.75rem; font-weight: 600; margin-bottom: 0.2rem; }
    .detail-grid dd { margin: 0; color: var(--text-primary); font-size: 0.9rem; font-weight: 600; }
    .financial-summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(10rem, 100%), 1fr)); gap: 0.65rem; }
    .financial-summary > div { display: grid; gap: 0.2rem; padding: 0.7rem 0.85rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface-subtle); }
    .financial-summary span { font-size: 0.74rem; color: var(--text-secondary); }
    .financial-summary strong { color: var(--text-primary); font-size: 0.96rem; font-variant-numeric: tabular-nums; }
    .financial-summary .highlight { border-color: var(--primary); background: var(--primary-soft); }
    .financial-summary .highlight strong { color: var(--primary-text); }
    .doc-list { display: grid; gap: 0.75rem; }
    .doc-row { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.75rem 0.9rem; border: 1px solid var(--border-default); border-radius: var(--radius-md); background: var(--bg-surface-subtle); flex-wrap: wrap; }
    .doc-row strong { color: var(--text-primary); font-size: 0.88rem; }
    .operation-form { display: grid; gap: 0.85rem; }
    .operation-form label { display: grid; gap: 0.35rem; color: var(--text-secondary); font-size: 0.82rem; font-weight: 600; }
    .operation-form input, .operation-form select, .operation-form textarea { width: 100%; box-sizing: border-box; padding: 0.55rem 0.7rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); font: inherit; }
    .hint { margin: 0.2rem 0 0; color: var(--text-muted); font-size: 0.8rem; }
    .field-error { margin: 0; padding: 0.65rem 0.75rem; border-radius: var(--radius-sm); background: var(--danger-soft); color: var(--danger); font-size: 0.82rem; }
    .danger-btn { min-height: 2.4rem; padding: 0.5rem 0.9rem; border: 1px solid var(--danger); border-radius: var(--radius-sm); background: var(--danger); color: #ffffff; font-weight: 600; cursor: pointer; }
    .danger-btn:hover:not(:disabled) { opacity: 0.92; }
    .danger-btn:disabled { opacity: 0.55; cursor: not-allowed; }
    @media (max-width: 1024px) { .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 640px) { .kpi-grid { grid-template-columns: 1fr; } }
  `],
})
export class AssurancesWorkspaceComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  private readonly api = inject(PostDisbursementApiService);

  items: CreditInsurance[] = [];
  insuranceCredits: InsuranceCreditOption[] = [];
  insuranceTypes: InsuranceTypeOption[] = [];
  consentDocuments: Record<string, ConsentDocumentOption[]> = {};
  consentSelections: Record<string, string> = {};

  loading = false;
  busy = false;
  error = '';
  message = '';

  searchQuery = '';
  statusFilter = '';
  page = 0;
  readonly size = 10;

  selected: CreditInsurance | null = null;
  activeTab = 'info';

  createModalOpen = false;
  createSaving = false;
  createError = '';
  proposalCredit = '';
  proposalType = '';
  proposalCapital: number | null = null;

  cancelModalOpen = false;
  cancelTarget: CreditInsurance | null = null;
  cancelReason = '';
  cancelError = '';

  private readonly search$ = new Subject<string>();
  private readonly destroy$ = new Subject<void>();

  readonly statusFilterOptions: UiFilterOption[] = [
    { label: 'Proposée', value: 'PROPOSEE' },
    { label: 'Souscrite', value: 'SOUSCRITE' },
    { label: 'Active', value: 'ACTIVE' },
    { label: 'Résiliée', value: 'RESILIEE' },
  ];

  readonly detailTabs: DetailTab[] = [
    { id: 'info', label: 'Informations' },
    { id: 'financial', label: 'Conditions financières' },
    { id: 'consent', label: 'Consentement et documents' },
    { id: 'history', label: 'Historique' },
  ];

  get canCounselorOrHigher(): boolean {
    return ['conseiller', 'responsable', 'administrateur'].includes(this.auth.user?.role ?? '');
  }

  get canResponsibleOrAdmin(): boolean {
    return ['responsable', 'administrateur'].includes(this.auth.user?.role ?? '');
  }

  get canPropose(): boolean {
    return this.canCounselorOrHigher && this.auth.hasPermission('UC-054');
  }

  get canSubscribe(): boolean {
    return this.canCounselorOrHigher && this.auth.hasPermission('UC-055');
  }

  get canActivate(): boolean {
    return this.canResponsibleOrAdmin && this.auth.hasPermission('UC-056');
  }

  get canCancel(): boolean {
    return this.canResponsibleOrAdmin && this.auth.hasPermission('UC-057');
  }

  get proposedCount(): number {
    return this.items.filter(i => i.status === 'PROPOSEE').length;
  }

  get activeCount(): number {
    return this.items.filter(i => i.status === 'ACTIVE').length;
  }

  get terminatedCount(): number {
    return this.items.filter(i => i.status === 'RESILIEE').length;
  }

  get estimatedMonthlyPremium(): number | null {
    if (!this.proposalType || !this.proposalCapital || this.proposalCapital <= 0) return null;
    const type = this.insuranceTypes.find(t => t.insuranceType === this.proposalType);
    if (!type) return null;
    return (Number(this.proposalCapital) * Number(type.annualPremiumRate)) / 1200;
  }

  get filteredItems(): CreditInsurance[] {
    const q = this.searchQuery.trim().toLowerCase();
    return this.items.filter(item => {
      if (this.statusFilter && item.status !== this.statusFilter) return false;
      if (!q) return true;
      const client = this.clientNameFor(item).toLowerCase();
      const typeLabel = this.insuranceTypeLabel(item.insuranceType).toLowerCase();
      return item.reference.toLowerCase().includes(q)
        || (item.creditReference ?? '').toLowerCase().includes(q)
        || item.applicationReference.toLowerCase().includes(q)
        || client.includes(q)
        || typeLabel.includes(q)
        || item.insuranceType.toLowerCase().includes(q);
    });
  }

  get pagedItems(): CreditInsurance[] {
    const start = this.page * this.size;
    return this.filteredItems.slice(start, start + this.size);
  }

  get pageCount(): number {
    return Math.max(1, Math.ceil(this.filteredItems.length / this.size));
  }

  ngOnInit(): void {
    this.search$.pipe(debounceTime(350), distinctUntilChanged(), takeUntil(this.destroy$)).subscribe(term => {
      this.searchQuery = term;
      this.page = 0;
    });
    this.load();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  load(): void {
    if (!this.auth.hasPermission('UC-071')) return;
    this.loading = true;
    this.error = '';
    forkJoin({
      credits: this.api.insuranceCredits(),
      types: this.api.insuranceTypes(),
      insurances: this.api.insurances(),
    }).subscribe({
      next: res => {
        this.insuranceCredits = res.credits;
        this.insuranceTypes = res.types;
        this.items = res.insurances;
        this.loading = false;
        this.loadConsentDocuments();
        if (this.selected) {
          this.selected = this.items.find(i => i.reference === this.selected!.reference) ?? null;
        }
      },
      error: e => {
        this.loading = false;
        this.error = this.apiMessage(e);
      },
    });
  }

  private loadConsentDocuments(): void {
    for (const item of this.items) {
      if (item.status !== 'PROPOSEE') continue;
      this.api.consentDocuments(item.reference).subscribe({
        next: docs => {
          this.consentDocuments[item.reference] = docs;
          if (!this.consentSelections[item.reference] && docs.length > 0) {
            this.consentSelections[item.reference] = docs[0].fileId;
          }
        },
        error: () => {
          this.consentDocuments[item.reference] = [];
        },
      });
    }
  }

  onFilterApply(event: { query: string; filter: string }): void {
    this.searchQuery = event.query;
    this.statusFilter = event.filter;
    this.page = 0;
  }

  openDetail(item: CreditInsurance): void {
    this.selected = item;
    this.activeTab = 'info';
    if (!this.consentDocuments[item.reference]) {
      this.api.consentDocuments(item.reference).subscribe({
        next: docs => {
          this.consentDocuments[item.reference] = docs;
          if (!this.consentSelections[item.reference] && docs.length > 0) {
            this.consentSelections[item.reference] = docs[0].fileId;
          }
        },
        error: () => {
          this.consentDocuments[item.reference] = [];
        },
      });
    }
  }

  closeDetail(): void {
    this.selected = null;
  }

  openCreateModal(): void {
    this.createModalOpen = true;
    this.createError = '';
    this.proposalCredit = '';
    this.proposalType = this.insuranceTypes[0]?.insuranceType ?? '';
    this.proposalCapital = null;
  }

  closeCreateModal(): void {
    if (this.createSaving) return;
    this.createModalOpen = false;
  }

  onProposalCreditChange(creditRef: string): void {
    this.proposalCredit = creditRef;
    const credit = this.insuranceCredits.find(c => c.reference === creditRef);
    if (credit && (!this.proposalCapital || this.proposalCapital <= 0)) {
      this.proposalCapital = Number(credit.outstandingPrincipal);
    }
  }

  submitCreate(): void {
    if (!this.canPropose || this.createSaving || !this.proposalCredit || !this.proposalType || !this.proposalCapital || this.proposalCapital <= 0) return;
    this.createSaving = true;
    this.createError = '';
    this.api.proposeInsurance(this.proposalCredit, this.proposalType, Number(this.proposalCapital)).subscribe({
      next: () => {
        this.createSaving = false;
        this.createModalOpen = false;
        this.message = 'Proposition d’assurance enregistrée.';
        this.load();
      },
      error: e => {
        this.createSaving = false;
        this.createError = this.apiMessage(e);
      },
    });
  }

  consentDocumentsFor(reference: string): ConsentDocumentOption[] {
    return this.consentDocuments[reference] ?? [];
  }

  uploadConsent(item: CreditInsurance, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !this.canSubscribe) return;
    this.busy = true;
    this.error = '';
    this.api.uploadInsuranceConsent(item.reference, file).subscribe({
      next: doc => {
        this.busy = false;
        const current = this.consentDocuments[item.reference] ?? [];
        this.consentDocuments[item.reference] = [doc, ...current.filter(d => d.fileId !== doc.fileId)];
        this.consentSelections[item.reference] = doc.fileId;
        this.message = 'Consentement versé dans les pièces du dossier.';
      },
      error: e => {
        this.busy = false;
        this.error = this.apiMessage(e);
      },
    });
  }

  subscribe(item: CreditInsurance): void {
    const fileId = this.consentSelections[item.reference];
    if (!this.canSubscribe || !fileId || this.busy) return;
    this.busy = true;
    this.error = '';
    this.api.subscribeInsurance(item.reference, fileId).subscribe({
      next: updated => {
        this.busy = false;
        this.selected = updated;
        this.message = 'Consentement à l’assurance enregistré.';
        this.load();
      },
      error: e => {
        this.busy = false;
        this.error = this.apiMessage(e);
      },
    });
  }

  activate(item: CreditInsurance): void {
    if (!this.canActivate || this.busy) return;
    this.busy = true;
    this.error = '';
    this.api.activateInsurance(item.reference).subscribe({
      next: updated => {
        this.busy = false;
        this.selected = updated;
        this.message = 'Contrat d’assurance activé.';
        this.load();
      },
      error: e => {
        this.busy = false;
        this.error = this.apiMessage(e);
      },
    });
  }

  openCancelModal(item: CreditInsurance): void {
    this.cancelTarget = item;
    this.cancelReason = '';
    this.cancelError = '';
    this.cancelModalOpen = true;
  }

  closeCancelModal(): void {
    if (this.busy) return;
    this.cancelModalOpen = false;
    this.cancelTarget = null;
  }

  submitCancel(): void {
    if (!this.cancelTarget || !this.canCancel || !this.cancelReason.trim() || this.busy) return;
    this.busy = true;
    this.cancelError = '';
    this.api.cancelInsurance(this.cancelTarget.reference, this.cancelReason.trim()).subscribe({
      next: updated => {
        this.busy = false;
        this.cancelModalOpen = false;
        this.cancelTarget = null;
        this.selected = updated;
        this.message = 'Contrat d’assurance résilié.';
        this.load();
      },
      error: e => {
        this.busy = false;
        this.cancelError = this.apiMessage(e);
      },
    });
  }

  clientNameFor(item: CreditInsurance): string {
    const match = this.insuranceCredits.find(
      c => c.reference === item.creditReference || c.applicationReference === item.applicationReference,
    );
    return match?.clientName || item.applicationReference || '—';
  }

  insuranceTypeLabel(type: string): string {
    const match = this.insuranceTypes.find(t => t.insuranceType === type);
    return match?.displayName ?? type.replaceAll('_', ' ');
  }

  documentTypeLabel(type: string): string {
    return type === 'CONSENTEMENT_ASSURANCE' ? 'Consentement à l’assurance' : type.replaceAll('_', ' ');
  }

  statusLabel(status: string): string {
    const map: Record<string, string> = {
      PROPOSEE: 'Proposée',
      SOUSCRITE: 'Souscrite',
      ACTIVE: 'Active',
      RESILIEE: 'Résiliée',
    };
    return map[status] ?? status.replaceAll('_', ' ');
  }

  statusTone(status: string): 'neutral' | 'info' | 'success' | 'warning' | 'danger' {
    if (status === 'ACTIVE') return 'success';
    if (status === 'SOUSCRITE') return 'info';
    if (status === 'PROPOSEE') return 'warning';
    if (status === 'RESILIEE') return 'danger';
    return 'neutral';
  }

  historyFor(item: CreditInsurance): HistoryEvent[] {
    const events: HistoryEvent[] = [
      {
        title: 'Proposition d’assurance créée',
        date: '',
        description: `${this.insuranceTypeLabel(item.insuranceType)} · Capital ${Number(item.insuredCapital).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MAD`,
      },
    ];
    if (item.subscribedAt) {
      events.push({
        title: 'Consentement enregistré (Souscrite)',
        date: item.subscribedAt,
        description: 'Justificatif de consentement rattaché',
      });
    }
    if (item.effectiveOn) {
      events.push({
        title: 'Contrat activé',
        date: item.effectiveOn,
        description: `Prime mensuelle ${Number(item.monthlyPremium).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MAD`,
      });
    }
    if (item.status === 'RESILIEE') {
      events.push({
        title: 'Contrat résilié',
        date: '',
        description: 'Statut final : Résiliée',
      });
    }
    return events;
  }

  private apiMessage(e: unknown): string {
    return e instanceof HttpErrorResponse && typeof e.error?.message === 'string'
      ? e.error.message
      : 'Une erreur est survenue lors du traitement.';
  }
}

