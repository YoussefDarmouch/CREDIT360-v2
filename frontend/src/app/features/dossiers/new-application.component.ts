import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ClientApiService, ClientRecord } from '../../core/services/client-api.service';
import { DossierApiService } from '../../core/services/dossier-api.service';
import { CreditProduct, SimulationApiService, SimulationRecord } from '../../core/services/simulation-api.service';

@Component({
  selector: 'c360-new-application',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="heading"><div><p class="eyebrow">MES DOSSIERS</p><h1>Nouveau dossier</h1><p>Un brouillon sera créé à partir d’une simulation enregistrée.</p></div></section>
    @if (error) { <div class="notice error" role="alert">{{ error }}</div> }
    @if (loading) { <p class="state" role="status">Chargement des clients, produits et simulations…</p> }
    @else {
      <section class="panel"><form (ngSubmit)="create()"><div class="form-grid">
        <label>Client accessible
          <select name="clientId" [(ngModel)]="clientId" (ngModelChange)="simulationId = null" required>
            <option [ngValue]="null">Sélectionner un client</option>
            @for (client of clients; track client.id) { <option [ngValue]="client.id">{{ client.firstName }} {{ client.lastName }} — {{ client.nationalId }}</option> }
          </select>
          @if (clients.length === 0) { <small>Aucun client accessible. Créez ou recherchez un client avant de continuer.</small> }
        </label>
        <label>Simulation compatible
          <select name="simulationId" [(ngModel)]="simulationId" required [disabled]="clientId === null">
            <option [ngValue]="null">Sélectionner une simulation</option>
            @for (simulation of compatibleSimulations; track simulation.id) { <option [ngValue]="simulation.id">{{ simulation.productLabel }} — {{ simulation.principalAmount }} MAD, {{ simulation.durationMonths }} mois</option> }
          </select>
          @if (clientId !== null && compatibleSimulations.length === 0) { <small>Aucune simulation non rattachée et compatible n’est disponible pour ce client.</small> }
        </label>
      </div>
      @if (selectedSimulation; as simulation) { <div class="summary"><strong>{{ simulation.productLabel }}</strong><span>Capital : {{ simulation.principalAmount }} MAD</span><span>Durée : {{ simulation.durationMonths }} mois</span><span>Taux annuel nominal : {{ simulation.annualRate }} %</span><span>Mensualité indicative : {{ simulation.monthlyPayment }} MAD</span></div> }
      <section class="guarantees"><div><h2>Garanties proposées (facultatif)</h2><p>La décision financière déterminera si une garantie est exigée.</p></div>
        @for (item of guarantees; track $index; let i = $index) { <div class="guarantee-row"><label>Type<select [name]="'guaranteeType'+i" [(ngModel)]="item.type"><option value="HYPOTHEQUE">Hypothèque</option><option value="GAGE">Gage</option></select></label><label>Désignation du bien<input [name]="'guaranteeDesignation'+i" [(ngModel)]="item.designation" maxlength="1000" required></label><button class="secondary" type="button" (click)="removeGuarantee(i)">Retirer</button></div> }
        <button class="secondary" type="button" (click)="addGuarantee()" [disabled]="guarantees.length>=20">Ajouter une garantie</button>
      </section>
      <div class="actions"><a class="secondary" routerLink="/dossiers">Annuler</a><button class="primary" type="submit" [disabled]="saving || !canCreate">{{ saving ? 'Création…' : 'Créer le brouillon' }}</button></div></form></section>
    }
  `,
  styles: [`
    :host{display:block}.heading{margin-bottom:1rem}.heading h1{margin:.3rem 0;color:var(--text-primary)}.heading p:last-child{margin:0;color:var(--text-secondary)}.eyebrow{margin:0;color:var(--primary-text);font-size:.7rem;font-weight:700;letter-spacing:.1em}.panel{padding:clamp(1rem,2vw,1.5rem);border:1px solid var(--border-default);border-radius:var(--radius-lg);background:var(--bg-surface);box-shadow:var(--shadow-sm)}.form-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(16rem,1fr));gap:1rem}.form-grid label,.guarantee-row label{display:grid;min-width:0;gap:.4rem;color:var(--text-secondary);font-size:.84rem;font-weight:600}.form-grid select,.guarantee-row select,.guarantee-row input{width:100%;min-width:0;max-width:100%;min-height:2.55rem;padding:.5rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-primary);font:inherit}.form-grid small{font-weight:400;color:var(--text-muted)}.summary{display:flex;flex-wrap:wrap;gap:.55rem 1rem;margin-top:1.2rem;padding:1rem;border-radius:var(--radius-md);background:var(--bg-surface-subtle);color:var(--text-secondary);font-size:.82rem}.summary strong{width:100%;color:var(--text-primary)}.guarantees{margin-top:1.2rem;padding:1rem;border:1px solid var(--border-default);border-radius:var(--radius-md)}.guarantees h2{margin:0;color:var(--text-primary);font-size:1rem}.guarantees p{margin:.3rem 0 .8rem;color:var(--text-secondary);font-size:.8rem}.guarantee-row{display:grid;grid-template-columns:minmax(10rem,.7fr) minmax(14rem,1.5fr) auto;gap:.8rem;align-items:end;margin:.7rem 0}.actions{display:flex;justify-content:flex-end;gap:.6rem;margin-top:1.2rem}.primary,.secondary{padding:.6rem .95rem;border-radius:var(--radius-sm);font:inherit;font-weight:600;text-decoration:none;cursor:pointer}.primary{border:1px solid var(--primary);background:var(--primary);color:var(--text-on-primary)}.primary:hover:not(:disabled){background:var(--primary-hover)}.primary:disabled{opacity:.55}.secondary{border:1px solid var(--border-default);background:var(--bg-surface);color:var(--text-primary)}.secondary:hover:not(:disabled){border-color:var(--border-strong);background:var(--bg-surface-subtle)}.notice{padding:.8rem;border-radius:var(--radius-sm);margin-bottom:1rem}.notice.error{background:var(--danger-soft);color:var(--danger)}.state{text-align:center;color:var(--text-muted);padding:1.3rem}@media(max-width:650px){.guarantee-row{grid-template-columns:1fr}}
  `],
})
export class NewApplicationComponent implements OnInit {
  private readonly clientsApi = inject(ClientApiService);
  private readonly simulationsApi = inject(SimulationApiService);
  private readonly dossiersApi = inject(DossierApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  clients: ClientRecord[] = [];
  products: CreditProduct[] = [];
  simulations: SimulationRecord[] = [];
  clientId: number | null = null;
  simulationId: number | null = null;
  private preselectedClientId: number | null = null;
  private preselectedSimulationId: number | null = null;
  loading = true;
  saving = false;
  error = '';
  guarantees: { type: 'HYPOTHEQUE' | 'GAGE'; designation: string }[] = [];

  get compatibleSimulations(): SimulationRecord[] {
    if (this.clientId === null) return [];
    return this.simulations.filter(sim => sim.clientId === this.clientId && !sim.applicationId &&
      this.products.some(product => product.code === sim.productCode && product.active &&
        Number(sim.annualRate) === Number(product.annualRate) &&
        Number(sim.principalAmount) >= Number(product.minAmount) && Number(sim.principalAmount) <= Number(product.maxAmount) &&
        sim.durationMonths >= product.minDurationMonths && sim.durationMonths <= product.maxDurationMonths));
  }
  get selectedSimulation(): SimulationRecord | undefined { return this.compatibleSimulations.find(sim => sim.id === this.simulationId); }
  get canCreate(): boolean { return this.clientId !== null && this.selectedSimulation !== undefined; }

  ngOnInit(): void {
    const qp = this.route.snapshot.queryParamMap;
    const simParam = Number(qp.get('simulationId'));
    const clientParam = Number(qp.get('clientId'));
    this.preselectedSimulationId = Number.isSafeInteger(simParam) && simParam > 0 ? simParam : null;
    this.preselectedClientId = Number.isSafeInteger(clientParam) && clientParam > 0 ? clientParam : null;

    let remaining = 3;
    const done = (): void => {
      remaining--;
      if (remaining === 0) {
        this.loading = false;
        this.applyPreselection();
      }
    };
    this.clientsApi.search('', 0, 100).subscribe({ next: page => { this.clients = page.content; done(); }, error: err => { this.error = this.message(err, 'Les clients accessibles n’ont pas pu être chargés.'); done(); } });
    this.simulationsApi.activeProducts().subscribe({ next: items => { this.products = items.filter(item => item.active); done(); }, error: err => { this.error = this.message(err, 'Le catalogue des produits actifs n’a pas pu être chargé.'); done(); } });
    this.simulationsApi.history(0, 100).subscribe({ next: page => { this.simulations = page.content; done(); }, error: err => { this.error = this.message(err, 'Les simulations enregistrées n’ont pas pu être chargées.'); done(); } });
  }

  private applyPreselection(): void {
    if (this.preselectedClientId !== null && this.clients.some(c => c.id === this.preselectedClientId)) {
      this.clientId = this.preselectedClientId;
    }
    if (this.preselectedSimulationId !== null) {
      const sim = this.simulations.find(s => s.id === this.preselectedSimulationId);
      if (sim && this.clientId === null && sim.clientId !== null && this.clients.some(c => c.id === sim.clientId)) {
        this.clientId = sim.clientId;
      }
      if (sim && this.compatibleSimulations.some(s => s.id === sim.id)) {
        this.simulationId = sim.id;
      }
    }
  }
  create(): void {
    if (!this.canCreate || this.clientId === null || this.simulationId === null || this.guarantees.some(g=>!g.designation.trim())) return;
    this.error = ''; this.saving = true;
    this.dossiersApi.create(this.clientId, this.simulationId, this.guarantees.map(g=>({...g,designation:g.designation.trim()}))).subscribe({ next: dossier => {
      this.saving = false; void this.router.navigate(['/dossiers', dossier.reference]);
    }, error: err => { this.saving = false; this.error = this.message(err, 'Le brouillon n’a pas pu être créé.'); } });
  }
  addGuarantee(): void { if(this.guarantees.length<20) this.guarantees.push({type:'HYPOTHEQUE',designation:''}); }
  removeGuarantee(index:number): void { this.guarantees.splice(index,1); }
  private message(error: unknown, fallback: string): string {
    return error instanceof HttpErrorResponse && typeof error.error?.message === 'string' ? error.error.message : fallback;
  }
}
