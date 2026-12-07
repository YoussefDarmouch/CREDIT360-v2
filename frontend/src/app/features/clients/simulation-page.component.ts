import { HttpErrorResponse } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgForm } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ClientApiService, ClientRecord } from '../../core/services/client-api.service';
import { CreditProduct, SimulationApiService, SimulationInput, SimulationRecord } from '../../core/services/simulation-api.service';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'c360-simulation-page',
  standalone: true,
  imports: [FormsModule, DatePipe],
  template: `
    <section class="heading"><div><p class="eyebrow">ÉTUDE INDICATIVE</p><h1>Simulations de crédit</h1><p>Estimation enregistrée à partir du catalogue actif. Une simulation éligible ne vaut pas décision d’octroi.</p></div></section>
    @if (error) { <div class="notice error" role="alert">{{ error }}</div> }
    @if (success) { <div class="notice success" role="status">{{ success }}</div> }
    @if (canCreateSimulation) { <section class="panel form-panel" aria-labelledby="simulation-form-title">
      <h2 id="simulation-form-title">Nouvelle simulation</h2>
      @if (productsLoading) { <p class="state" aria-live="polite">Chargement des produits actifs…</p> }
      @else if (products.length === 0) { <p class="empty">Aucun produit actif n’est disponible dans le catalogue.</p> }
      @else {
        <form #simulationForm="ngForm" (ngSubmit)="submit(simulationForm)">
          <div class="form-grid">
            <label>Produit de crédit
              <select name="productCode" [(ngModel)]="draft.productCode" required (ngModelChange)="clearResult()">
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
          <button class="primary" type="submit" [disabled]="saving || productsLoading || !products.length">{{ saving ? 'Calcul et enregistrement…' : 'Simuler et enregistrer' }}</button>
        </form>
      }
    </section> } @else { <p class="notice" role="status">Consultation seule : la création de simulations est réservée au Conseiller et à l’Administrateur.</p> }

    @if (result; as simulation) {
      <section class="panel result" aria-labelledby="result-title" aria-live="polite">
        <div class="result-heading"><div><p class="eyebrow">RÉSULTAT ENREGISTRÉ · N° {{ simulation.id }}</p><h2 id="result-title">{{ simulation.productLabel }}</h2></div>
          <span class="badge" [class.eligible]="simulation.eligible" [class.ineligible]="!simulation.eligible">{{ simulation.eligible ? 'Éligibilité indicative' : 'Non éligible' }}</span></div>
        <div class="metrics"><div><span>Mensualité estimée</span><strong>{{ simulation.monthlyPayment }} MAD</strong></div><div><span>Total à rembourser</span><strong>{{ simulation.totalCost }} MAD</strong></div><div><span>Coût des intérêts</span><strong>{{ simulation.interestCost }} MAD</strong></div><div><span>Taux d’endettement</span><strong>{{ simulation.debtRatio }} %</strong></div></div>
        @if (!simulation.eligible && simulation.ineligibilityReason) { <p class="field-error">{{ simulation.ineligibilityReason }}</p> }
      </section>
    }

    <section class="panel history" aria-labelledby="history-title"><div class="section-heading"><div><p class="eyebrow">VOS ENREGISTREMENTS</p><h2 id="history-title">Historique des simulations</h2></div><button class="secondary" type="button" (click)="loadHistory()" [disabled]="historyLoading">Actualiser</button></div>
      @if (historyLoading) { <p class="state" aria-live="polite">Chargement de l’historique…</p> }
      @else if (historyError) { <p class="field-error" role="alert">{{ historyError }}</p> }
      @else if (history.length === 0) { <p class="empty">Aucune simulation enregistrée pour le moment.</p> }
      @else { <div class="table-wrap"><table><thead><tr><th>Produit</th><th>Montant</th><th>Durée</th><th>Mensualité</th><th>Endettement</th><th>Résultat</th><th>Date</th></tr></thead><tbody>
        @for (item of history; track item.id) { <tr><td>{{ item.productLabel }}<small>{{ item.productCode }} · {{ item.annualRate }} %</small></td><td>{{ item.principalAmount }} MAD</td><td>{{ item.durationMonths }} mois</td><td>{{ item.monthlyPayment }} MAD</td><td>{{ item.debtRatio }} %</td><td><span class="badge" [class.eligible]="item.eligible" [class.ineligible]="!item.eligible">{{ item.eligible ? 'Éligible*' : 'Non éligible' }}</span></td><td>{{ item.createdAt | date:'short' }}</td></tr> }
      </tbody></table></div><p class="footnote">* Éligibilité indicative, sans valeur de décision d’octroi.</p> }
    </section>
  `,
  styles: [`
    :host{display:block}.heading{margin:0 0 1.3rem}.heading h1{margin:.25rem 0;color:var(--color-navy);font-size:2rem}.heading p:last-child{margin:.45rem 0 0;color:var(--color-secondary)}.eyebrow{margin:0;color:var(--color-primary);font-size:.7rem;font-weight:800;letter-spacing:.1em}h2{margin:.2rem 0 1rem;color:var(--color-navy);font-size:1.2rem}.panel{margin:0 0 1rem;padding:clamp(1rem,2vw,1.5rem);border:1px solid var(--color-border);border-radius:.9rem;background:var(--color-surface);box-shadow:0 8px 26px #10203f0d}.form-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(14rem,1fr));gap:.9rem;margin-bottom:1rem}.form-grid label{display:grid;align-content:start;gap:.35rem;color:var(--color-secondary);font-size:.84rem;font-weight:650}.form-grid input,.form-grid select{width:100%;min-width:0;min-height:2.65rem;padding:.5rem .7rem;border:1px solid var(--color-border);border-radius:.5rem;background:#fff;color:var(--color-text);font:inherit}.form-grid small,.field-note{color:var(--color-muted);font-size:.74rem;font-weight:400}.product-summary{display:grid;gap:.3rem;padding:.75rem;border:1px solid var(--color-border);border-radius:.55rem;background:#f9fafc;color:var(--color-secondary);font-size:.8rem}.product-summary strong{color:var(--color-navy)}.primary,.secondary{min-height:2.6rem;padding:.6rem .9rem;border:1px solid var(--color-border);border-radius:.5rem;background:#fff;color:var(--color-text);font:inherit;cursor:pointer}.primary{border-color:var(--color-primary);background:var(--color-primary);color:#fff;font-weight:700}.primary:hover:not(:disabled){background:var(--color-primary-hover)}button:disabled{opacity:.55;cursor:not-allowed}.section-heading,.result-heading{display:flex;justify-content:space-between;align-items:center;gap:1rem}.section-heading h2{margin:.2rem 0 0}.metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(11rem,1fr));gap:.7rem;margin-top:1rem}.metrics div{display:grid;gap:.35rem;padding:.9rem;border:1px solid var(--color-border);border-radius:.6rem}.metrics span{color:var(--color-secondary);font-size:.78rem}.metrics strong{color:var(--color-navy);font-size:1.12rem}.badge{display:inline-flex;padding:.3rem .55rem;border-radius:99px;background:var(--color-warning-light);color:#8a5700;font-size:.72rem;font-weight:750;white-space:nowrap}.badge.eligible{background:var(--color-success-light);color:#16803d}.badge.ineligible{background:var(--color-danger-light);color:var(--color-danger)}.table-wrap{overflow:auto;margin-top:.8rem}table{width:100%;border-collapse:collapse;text-align:left;font-size:.82rem}th,td{padding:.7rem .55rem;border-bottom:1px solid var(--color-border);white-space:nowrap}th{background:#f8fafc;color:var(--color-secondary);font-size:.68rem;text-transform:uppercase;letter-spacing:.04em}td{color:var(--color-text)}td small{display:block;margin-top:.2rem;color:var(--color-muted);font-size:.72rem}.state,.empty{padding:1.2rem;text-align:center;color:var(--color-muted)}.field-error{color:var(--color-danger)}.notice{margin:0 0 1rem;padding:.75rem 1rem;border-radius:.5rem}.notice.error{color:var(--color-danger);background:var(--color-danger-light)}.notice.success{color:#16803d;background:var(--color-success-light)}.footnote{color:var(--color-muted);font-size:.75rem}@media(max-width:640px){.section-heading,.result-heading{align-items:flex-start;flex-direction:column}.metrics{grid-template-columns:1fr 1fr}}
  `],
})
export class SimulationPageComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(SimulationApiService);
  private readonly clientApi = inject(ClientApiService);
  private readonly destroyRef = inject(DestroyRef);

  products: CreditProduct[] = [];
  clients: ClientRecord[] = [];
  history: SimulationRecord[] = [];
  result: SimulationRecord | null = null;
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
  clearResult(): void { this.result = null; this.error = ''; this.success = ''; this.fieldErrors = {}; }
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
      next: result => { this.result = result; this.saving = false; this.success = 'La simulation a été calculée et enregistrée.'; this.loadHistory(); },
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
