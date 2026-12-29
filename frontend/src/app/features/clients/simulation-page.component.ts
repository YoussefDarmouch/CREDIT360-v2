import { HttpErrorResponse } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgForm } from '@angular/forms';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ClientApiService, ClientRecord } from '../../core/services/client-api.service';
import { CreditProduct, SimulationApiService, SimulationInput, SimulationRecord } from '../../core/services/simulation-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { ModalFormComponent } from '../../shared/ui/ui-dialog.component';
import { StatusBadgeComponent, ToastComponent } from '../../shared/ui/ui-primitives.component';
import { DetailTab, DetailTabsComponent } from '../../shared/ui/ui-workflow.component';

@Component({
  selector: 'c360-simulation-page',
  standalone: true,
  imports: [FormsModule, DatePipe, ModalFormComponent, ToastComponent, StatusBadgeComponent, DetailTabsComponent],
  template: `
    <section class="heading"><div><p class="eyebrow">ÉTUDE INDICATIVE</p><h1>Simulations de crédit</h1><p>Estimation enregistrée à partir du catalogue actif. Une simulation éligible ne vaut pas décision d’octroi.</p></div>@if (canCreateSimulation) { <div class="simulation-actions"><button class="primary" type="button" (click)="formOpen=true">Nouvelle simulation</button></div> }</section>
    @if (error) { <div class="notice error" role="alert">{{ error }}</div> }
    @if (success) { <c360-toast [message]="success" tone="success" (dismiss)="success=''" /> }
    @if (canCreateSimulation) {
    @if (formOpen) { <c360-modal-form [open]="formOpen" title="Nouvelle simulation" eyebrow="Étude indicative" size="lg" [busy]="saving" (dismiss)="formOpen=false"><section modal-body class="form-panel">
      @if (productsLoading) { <p class="state" aria-live="polite">Chargement des produits actifs…</p> }
      @else if (products.length === 0) { <p class="empty">Aucun produit actif n’est disponible dans le catalogue.</p> }
      @else {
        <form id="simulation-form" #simulationForm="ngForm" (ngSubmit)="submit(simulationForm)">
          <div class="form-grid">
            <label>Produit de crédit
              <select name="productCode" [(ngModel)]="draft.productCode" required (ngModelChange)="clearFieldErrors()">
                <option value="" disabled>Sélectionner un produit</option>
                @for (product of products; track product.code) { <option [value]="product.code">{{ product.label }}</option> }
              </select>
              @if (fieldErrors.productCode) { <small class="field-error" role="alert">{{ fieldErrors.productCode }}</small> }
            </label>
            @if (selectedProduct; as product) {
              <div class="product-summary" aria-live="polite">
                <strong>{{ product.label }}</strong><span>Taux annuel nominal : {{ product.annualRate }} %</span>
                <span>Montant : {{ product.minAmount }} à {{ product.maxAmount }} MAD</span>
                <span>Durée : {{ product.minDurationMonths }} à {{ product.maxDurationMonths }} mois</span>
              </div>
            }
            @if (auth.hasPermission('UC-008')) {
              <label>Client associé (facultatif)
              <select name="clientId" [(ngModel)]="draft.clientId" (ngModelChange)="clearFieldErrors()">
                  <option [ngValue]="null">Simulation autonome</option>
                  @for (client of clients; track client.id) { <option [ngValue]="client.id">{{ client.firstName }} {{ client.lastName }} — {{ client.nationalId }}</option> }
                </select>
              @if (fieldErrors.clientId) { <small class="field-error" role="alert">{{ fieldErrors.clientId }}</small> }
              </label>
              @if (clientsLoading) { <span class="field-note">Chargement des clients accessibles…</span> }
              @if (clientsError) { <span class="field-error" role="alert">{{ clientsError }}</span> }
            }
            <label>Montant demandé (MAD)
              <input name="principalAmount" type="number" min="0.01" step="0.01" [(ngModel)]="draft.principalAmount" (ngModelChange)="clearFieldErrors()" required [min]="selectedProduct ? number(selectedProduct.minAmount) : 0.01" [max]="selectedProduct ? number(selectedProduct.maxAmount) : null" />
              @if (fieldErrors.principalAmount) { <small class="field-error" role="alert">{{ fieldErrors.principalAmount }}</small> }
            </label>
            <label>Durée (mois)
              <input name="durationMonths" type="number" step="1" [(ngModel)]="draft.durationMonths" (ngModelChange)="clearFieldErrors()" required [min]="selectedProduct?.minDurationMonths ?? 1" [max]="selectedProduct?.maxDurationMonths ?? null" />
              @if (fieldErrors.durationMonths) { <small class="field-error" role="alert">{{ fieldErrors.durationMonths }}</small> }
            </label>
            <label>Revenu mensuel net (MAD)
              <input name="monthlyIncome" type="number" min="0.01" step="0.01" [(ngModel)]="draft.monthlyIncome" (ngModelChange)="clearFieldErrors()" required />
              @if (fieldErrors.monthlyIncome) { <small class="field-error" role="alert">{{ fieldErrors.monthlyIncome }}</small> }
            </label>
            <label>Charges mensuelles existantes (MAD)
              <input name="monthlyCharges" type="number" min="0" step="0.01" [(ngModel)]="draft.monthlyCharges" (ngModelChange)="clearFieldErrors()" required />
              @if (fieldErrors.monthlyCharges) { <small class="field-error" role="alert">{{ fieldErrors.monthlyCharges }}</small> }
              <small>Total des mensualités et charges de crédit existantes, à saisir une seule fois.</small>
            </label>
          </div>
        </form>
      }
    </section><div modal-actions><button class="secondary" type="button" [disabled]="saving" (click)="formOpen=false">Annuler</button><button class="primary" type="submit" form="simulation-form" [disabled]="saving || productsLoading || !products.length">Simuler et enregistrer</button></div></c360-modal-form> } } @else { <p class="notice" role="status">Consultation seule : la création de simulations est réservée au Conseiller et à l’Administrateur.</p> }

    <section class="panel history" aria-labelledby="history-title"><div class="section-heading"><div><p class="eyebrow">VOS ENREGISTREMENTS</p><h2 id="history-title">Historique des simulations</h2></div><button class="secondary" type="button" (click)="loadHistory()" [disabled]="historyLoading">Actualiser</button></div>
      @if (historyLoading) { <p class="state" aria-live="polite">Chargement de l’historique…</p> }
      @else if (historyError) { <p class="field-error" role="alert">{{ historyError }}</p> }
      @else if (history.length === 0) { <p class="empty">Aucune simulation enregistrée pour le moment.</p> }
      @else {
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Produit</th>
                <th>Client</th>
                <th class="num">Montant</th>
                <th>Durée</th>
                <th class="num">Mensualité</th>
                <th class="num">Endettement</th>
                <th>Résultat</th>
                <th>Date</th>
                <th class="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (item of history; track item.id) {
                <tr>
                  <td>
                    {{ item.productLabel }}
                    <small>{{ item.productCode }} · {{ formatAmount(item.annualRate) }} %</small>
                  </td>
                  <td>{{ clientNameFor(item) }}</td>
                  <td class="num">{{ formatAmount(item.principalAmount) }} MAD</td>
                  <td>{{ item.durationMonths }} mois</td>
                  <td class="num">{{ formatAmount(item.monthlyPayment) }} MAD</td>
                  <td class="num">{{ formatAmount(item.debtRatio) }} %</td>
                  <td>
                    <c360-status-badge
                      [label]="item.eligible ? 'Éligible*' : 'Non éligible'"
                      [tone]="item.eligible ? 'success' : 'danger'"
                    />
                  </td>
                  <td>{{ item.createdAt | date:'short' }}</td>
                  <td class="actions-col">
                    <button
                      type="button"
                      class="icon-btn"
                      title="Voir les détails"
                      [attr.aria-label]="'Voir les détails de la simulation ' + item.id"
                      (click)="openDetailModal(item)"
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
        <p class="footnote">* Éligibilité indicative, sans valeur de décision d’octroi.</p>
      }
    </section>

    <!-- Simulation Detail Modal -->
    <c360-modal-form
      [open]="!!selectedSimulation"
      eyebrow="ÉTUDE INDICATIVE"
      [title]="selectedSimulation?.productLabel ?? 'Détail de la simulation'"
      size="lg"
      (dismiss)="closeDetailModal()"
    >
      <div modal-body class="sim-modal-body">
        @if (selectedSimulation; as sim) {
          <div class="modal-status-row">
            <span class="modal-meta-text">
              {{ clientNameFor(sim) }} · Enregistrée le {{ sim.createdAt | date:'medium' }}
            </span>
            <c360-status-badge
              [label]="sim.eligible ? 'Éligible*' : 'Non éligible'"
              [tone]="sim.eligible ? 'success' : 'danger'"
            />
          </div>

          <c360-detail-tabs [tabs]="detailTabs" [activeId]="activeDetailTab" (activeIdChange)="activeDetailTab = $event" />

          @if (activeDetailTab === 'results') {
            <div class="sim-metrics" aria-label="Résultats estimatifs">
              <article>
                <span>Mensualité estimée</span>
                <strong>{{ formatAmount(sim.monthlyPayment) }} MAD</strong>
              </article>
              <article>
                <span>Total à rembourser</span>
                <strong>{{ formatAmount(sim.totalCost) }} MAD</strong>
              </article>
              <article>
                <span>Coût des intérêts</span>
                <strong>{{ formatAmount(sim.interestCost) }} MAD</strong>
              </article>
              <article>
                <span>Taux d’endettement</span>
                <strong>{{ formatAmount(sim.debtRatio) }} %</strong>
              </article>
            </div>

            @if (!sim.eligible && sim.ineligibilityReason) {
              <p class="notice warning" role="status">
                <strong>Motif de non-éligibilité :</strong> {{ sim.ineligibilityReason }}
              </p>
            } @else if (sim.eligible) {
              <p class="footnote">* Éligibilité indicative, sans valeur de décision d’octroi.</p>
            }
          }

          @if (activeDetailTab === 'params') {
            <dl class="sim-params-grid">
              <div><dt>Produit</dt><dd>{{ sim.productLabel }}</dd></div>
              <div><dt>Client associé</dt><dd>{{ clientNameFor(sim) }}</dd></div>
              <div><dt>Montant demandé</dt><dd>{{ formatAmount(sim.principalAmount) }} MAD</dd></div>
              <div><dt>Durée</dt><dd>{{ sim.durationMonths }} mois</dd></div>
              <div><dt>Taux nominal annuel</dt><dd>{{ formatAmount(sim.annualRate) }} %</dd></div>
              <div><dt>Revenu mensuel net</dt><dd>{{ formatAmount(sim.monthlyIncome) }} MAD</dd></div>
              <div><dt>Charges mensuelles</dt><dd>{{ formatAmount(sim.monthlyCharges) }} MAD</dd></div>
              <div><dt>Date d’enregistrement</dt><dd>{{ sim.createdAt | date:'medium' }}</dd></div>
            </dl>
          }
        }
      </div>
      <div modal-actions>
        @if (canCreateDossier) {
          <button type="button" class="primary" (click)="createDossierFromSimulation()">Créer un dossier</button>
        }
        <button type="button" class="secondary" (click)="closeDetailModal()">Fermer</button>
      </div>
    </c360-modal-form>
  `,
  styles: [`
    :host{display:block}.heading{display:flex;justify-content:space-between;align-items:flex-end;gap:1rem;flex-wrap:wrap;margin:0 0 1.3rem}.heading h1{margin:.25rem 0;color:var(--text-primary);font-size:clamp(1.5rem,3vw,2rem)}.heading p:last-child{margin:.45rem 0 0;color:var(--text-secondary)}.eyebrow{margin:0;color:var(--primary-text);font-size:.7rem;font-weight:700;letter-spacing:.1em}h2{margin:.2rem 0 1rem;color:var(--text-primary);font-size:1.2rem}.panel{margin:0 0 1rem;padding:clamp(1rem,2vw,1.5rem);border:1px solid var(--border-default);border-radius:var(--radius-lg);background:var(--bg-surface);box-shadow:var(--shadow-sm)}.form-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(14rem,1fr));gap:.9rem;margin-bottom:1rem}.form-grid label{display:block;color:var(--text-secondary);font-size:.84rem;font-weight:600}.form-grid input,.form-grid select{display:block;width:100%;min-width:0;min-height:2.55rem;margin-top:.35rem;padding:.5rem .7rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-primary);font:inherit}.form-grid small,.field-note{color:var(--text-muted);font-size:.74rem;font-weight:400}.product-summary{display:grid;gap:.3rem;padding:.75rem;border:1px solid var(--border-default);border-radius:var(--radius-md);background:var(--bg-surface-subtle);color:var(--text-secondary);font-size:.8rem}.product-summary strong{color:var(--text-primary)}.primary,.secondary{min-height:2.5rem;padding:.6rem .9rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-primary);font:inherit;font-weight:600;cursor:pointer}.secondary:hover:not(:disabled){border-color:var(--border-strong);background:var(--bg-surface-subtle)}.primary{border-color:var(--primary);background:var(--primary);color:var(--text-on-primary)}.primary:hover:not(:disabled){background:var(--primary-hover)}button:disabled{opacity:.55;cursor:not-allowed}.section-heading,.result-heading{display:flex;justify-content:space-between;align-items:center;gap:1rem}.section-heading h2{margin:.2rem 0 0}.metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(11rem,1fr));gap:.7rem;margin-top:1rem}.metrics div{display:grid;gap:.35rem;padding:.9rem;border:1px solid var(--border-default);border-radius:var(--radius-md);background:var(--bg-surface-subtle)}.metrics span{color:var(--text-secondary);font-size:.78rem}.metrics strong{color:var(--text-primary);font-size:1.12rem}.badge{display:inline-flex;padding:.3rem .55rem;border-radius:999px;background:var(--warning-soft);color:var(--warning);font-size:.72rem;font-weight:700;white-space:nowrap}.badge.eligible{background:var(--success-soft);color:var(--success)}.badge.ineligible{background:var(--danger-soft);color:var(--danger)}.table-wrap{overflow:auto;margin-top:.8rem}table{width:100%;border-collapse:collapse;text-align:left;font-size:.82rem}th,td{padding:.7rem .55rem;border-bottom:1px solid var(--border-default);white-space:nowrap}th{background:var(--bg-surface-subtle);color:var(--text-secondary);font-size:.68rem;text-transform:uppercase;letter-spacing:.04em}td{color:var(--text-primary)}td small{display:block;margin-top:.2rem;color:var(--text-muted);font-size:.72rem}td.num,th.num{text-align:right;font-variant-numeric:tabular-nums}th.actions-col,td.actions-col{text-align:right}tbody tr:hover{background:var(--bg-surface-subtle)}.icon-btn{display:inline-flex;align-items:center;justify-content:center;width:2rem;height:2rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-secondary);cursor:pointer;transition:border-color var(--transition-fast),background-color var(--transition-fast),color var(--transition-fast)}.icon-btn:hover{border-color:var(--border-strong);color:var(--text-primary);background:var(--bg-surface-subtle)}.icon-btn svg{width:1rem;height:1rem;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.sim-modal-body{display:grid;gap:.85rem}.modal-status-row{display:flex;align-items:center;justify-content:space-between;gap:.75rem;flex-wrap:wrap}.modal-meta-text{color:var(--text-secondary);font-size:.82rem;font-weight:500}.sim-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(10rem,1fr));gap:.65rem}.sim-metrics article{display:grid;gap:.25rem;padding:.75rem .85rem;border:1px solid var(--border-default);border-radius:var(--radius-md);background:var(--bg-surface-subtle)}.sim-metrics span{color:var(--text-secondary);font-size:.75rem;font-weight:600}.sim-metrics strong{color:var(--text-primary);font-size:.95rem;font-weight:700;font-variant-numeric:tabular-nums}.sim-params-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(11rem,1fr));gap:.7rem;margin:0}.sim-params-grid>div{padding:.65rem .8rem;border-radius:var(--radius-sm);background:var(--bg-surface-subtle)}.sim-params-grid dt{color:var(--text-muted);font-size:.74rem;font-weight:600;margin-bottom:.2rem}.sim-params-grid dd{margin:0;color:var(--text-primary);font-size:.88rem;font-weight:600;font-variant-numeric:tabular-nums}.notice.warning{background:var(--warning-soft);color:var(--warning)}.state,.empty{padding:1.2rem;text-align:center;color:var(--text-muted)}.field-error{color:var(--danger)}.notice{margin:0 0 1rem;padding:.75rem 1rem;border-radius:var(--radius-sm)}.notice.error{color:var(--danger);background:var(--danger-soft)}.notice.success{color:var(--success);background:var(--success-soft)}.footnote{color:var(--text-muted);font-size:.75rem}@media(max-width:640px){.section-heading,.result-heading{align-items:flex-start;flex-direction:column}.metrics{grid-template-columns:1fr 1fr}}
  `],
})
export class SimulationPageComponent implements OnInit {
  formOpen = false;
  readonly auth = inject(AuthService);
  private readonly api = inject(SimulationApiService);
  private readonly clientApi = inject(ClientApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  selectedSimulation: SimulationRecord | null = null;
  activeDetailTab = 'results';
  readonly detailTabs: DetailTab[] = [
    { id: 'results', label: 'Résultats' },
    { id: 'params', label: 'Paramètres' },
  ];

  products: CreditProduct[] = [];
  clients: ClientRecord[] = [];
  history: SimulationRecord[] = [];
  productsLoading = false;
  clientsLoading = false;
  historyLoading = false;
  saving = false;
  error = '';
  clientsError = '';
  historyError = '';
  success = '';
  fieldErrors: Partial<Record<keyof SimulationInput, string>> = {};
  draft: SimulationInput = { productCode: '', clientId: null, principalAmount: 0, durationMonths: 0, monthlyIncome: 0, monthlyCharges: 0 };

  get selectedProduct(): CreditProduct | undefined { return this.products.find(product => product.code === this.draft.productCode); }
  get canCreateSimulation(): boolean { return ['conseiller', 'administrateur'].includes(this.auth.user?.role ?? '') && this.auth.hasPermission('UC-010'); }
  get canCreateDossier(): boolean {
    return this.auth.user?.role === 'conseiller'
      && this.auth.hasPermission('UC-011')
      && !!this.selectedSimulation
      && !this.selectedSimulation.applicationId;
  }

  openDetailModal(sim: SimulationRecord): void {
    this.selectedSimulation = sim;
    this.activeDetailTab = 'results';
  }

  closeDetailModal(): void {
    this.selectedSimulation = null;
  }

  createDossierFromSimulation(): void {
    if (!this.canCreateDossier || !this.selectedSimulation) return;
    const sim = this.selectedSimulation;
    this.closeDetailModal();
    void this.router.navigate(['/dossiers/nouveau'], {
      queryParams: { simulationId: sim.id, clientId: sim.clientId ?? undefined },
    });
  }

  clientNameFor(sim: SimulationRecord): string {
    if (sim.clientId === null || sim.clientId === undefined) return 'Simulation autonome';
    const client = this.clients.find(c => c.id === sim.clientId);
    return client ? `${client.firstName} ${client.lastName}` : `Client #${sim.clientId}`;
  }

  formatAmount(value: string | number): string {
    const num = Number(value);
    if (!Number.isFinite(num)) return String(value);
    return num.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  ngOnInit(): void {
    if (this.canCreateSimulation) {
      this.productsLoading = true;
      this.api.activeProducts().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: products => { this.products = products.filter(product => product.active); this.productsLoading = false; },
        error: () => { this.productsLoading = false; this.error = 'Impossible de charger le catalogue des produits. Réessayez plus tard.'; },
      });
    }
    if (this.canCreateSimulation && this.auth.hasPermission('UC-008')) {
      this.clientsLoading = true;
      this.clientApi.search('', 0, 100).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: page => { this.clients = page.content; this.clientsLoading = false; },
        error: () => { this.clientsLoading = false; this.clientsError = 'La liste des clients accessibles n’a pas pu être chargée. La simulation autonome reste disponible.'; },
      });
    }
    this.loadHistory();
  }

  number(value: string): number { return Number(value); }
  clearFieldErrors(): void { this.fieldErrors = {}; this.error = ''; }

  submit(form: NgForm): void {
    if (!this.canCreateSimulation) return;
    this.error = ''; this.success = ''; this.fieldErrors = {};
    const productCode = String(this.draft.productCode ?? '').trim();
    const product = this.products.find(candidate => candidate.code === productCode);
    const principalAmount = this.numericValue(this.draft.principalAmount);
    const durationMonths = this.numericValue(this.draft.durationMonths);
    const monthlyIncome = this.numericValue(this.draft.monthlyIncome);
    const monthlyCharges = this.numericValue(this.draft.monthlyCharges);
    const rawClientId: unknown = this.draft.clientId;
    const clientProvided = rawClientId !== null && rawClientId !== undefined && rawClientId !== '';
    const clientId = clientProvided ? this.numericValue(rawClientId) : null;
    const issues: Partial<Record<keyof SimulationInput, string>> = {};

    if (!product) issues.productCode = 'Sélectionnez un produit actif du catalogue.';
    if (principalAmount === null || principalAmount <= 0) issues.principalAmount = 'Saisissez un montant strictement positif.';
    else if (product && principalAmount < this.number(product.minAmount)) issues.principalAmount = `Le montant minimum pour ce produit est ${product.minAmount} MAD.`;
    else if (product && principalAmount > this.number(product.maxAmount)) issues.principalAmount = `Le montant maximum pour ce produit est ${product.maxAmount} MAD.`;
    if (durationMonths === null || !Number.isInteger(durationMonths) || durationMonths <= 0) issues.durationMonths = 'Saisissez une durée entière strictement positive.';
    else if (product && durationMonths < product.minDurationMonths) issues.durationMonths = `La durée minimum pour ce produit est ${product.minDurationMonths} mois.`;
    else if (product && durationMonths > product.maxDurationMonths) issues.durationMonths = `La durée maximum pour ce produit est ${product.maxDurationMonths} mois.`;
    if (monthlyIncome === null || monthlyIncome <= 0) issues.monthlyIncome = 'Saisissez un revenu mensuel net strictement positif.';
    if (monthlyCharges === null || monthlyCharges < 0) issues.monthlyCharges = 'Saisissez des charges positives ou nulles.';
    if (clientProvided && (clientId === null || !Number.isInteger(clientId) || clientId <= 0)) issues.clientId = 'Le client sélectionné est invalide.';

    if (Object.keys(issues).length || this.saving) {
      this.fieldErrors = issues;
      form.form.markAllAsTouched();
      this.error = this.saving ? 'Une simulation est déjà en cours.' : 'Corrigez les champs indiqués avant de continuer.';
      return;
    }
    this.saving = true;
    const input: SimulationInput = { productCode, clientId, principalAmount: principalAmount!, durationMonths: durationMonths!, monthlyIncome: monthlyIncome!, monthlyCharges: monthlyCharges! };
    this.api.create(input).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.saving = false; this.formOpen = false; this.success = 'La simulation a été calculée et enregistrée. Ouvrez sa fiche dans l’historique ci-dessous.'; this.loadHistory(); },
      error: (failure: HttpErrorResponse) => { this.saving = false; this.error = this.apiError(failure); },
    });
  }

  private numericValue(value: unknown): number | null {
    if (value === null || value === undefined || value === '') return null;
    const parsed = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  loadHistory(): void {
    this.historyLoading = true; this.historyError = '';
    this.api.history().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: page => { this.history = page.content; this.historyLoading = false; },
      error: (failure: HttpErrorResponse) => { this.historyLoading = false; this.historyError = this.apiError(failure); },
    });
  }

  private apiError(error: HttpErrorResponse): string {
    if (error.status === 400) return error.error?.message ?? 'Les données de simulation ne respectent pas les règles du produit.';
    if (error.status === 403) return 'Votre permission effective ne permet pas cette opération ou l’accès au client choisi.';
    return error.error?.message ?? 'Le service de simulation est momentanément indisponible.';
  }
}
