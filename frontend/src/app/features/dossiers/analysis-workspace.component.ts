import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AnalysisApiService, AnalysisDashboard, DecisionAuthorization } from '../../core/services/analysis-api.service';
import { DossierDetail, DossierPage, DossierSummary, DossierApiService } from '../../core/services/dossier-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { DossierContractSignaturesComponent } from './dossier-contract-signatures.component';
import { DossierDetailSection, DossierDetailSectionsComponent } from './dossier-detail-sections.component';
import { GuaranteeApiService, GuaranteeRecord } from '../../core/services/guarantee-api.service';

@Component({
  selector: 'c360-analysis-workspace', standalone: true,
  imports: [FormsModule, RouterLink, DatePipe, DecimalPipe, DossierContractSignaturesComponent, DossierDetailSectionsComponent],
  template: `
    @if (reference) {
      <section class="heading"><div><p class="eyebrow">INSTRUCTION DU CRÉDIT</p><h1>{{ detail?.reference }} · {{ detail?.client?.firstName }} {{ detail?.client?.lastName }}</h1><p>{{ detail?.productLabel }} · {{ detail ? statusLabel(detail.status) : '' }}</p></div><div class="actions">@if (auth.hasPermission('UC-077')) { <a class="secondary" [routerLink]="['/dossiers',reference,'garanties']">Garanties</a> }<a class="secondary" [routerLink]="backPath">Retour</a></div></section>
      @if (loading) { <p class="state" role="status">Chargement du dossier…</p> }
      @if (error) { <p class="notice error" role="alert">{{ error }}</p> }
      @if (success) { <p class="notice success" role="status">{{ success }}</p> }
      @if (detail) {
        <c360-dossier-detail-sections [sections]="detailSections" />
        <section class="cards" id="dossier-information"><article class="panel"><span>Montant demandé</span><strong>{{ detail.requestedAmount | number:'1.2-2' }} MAD</strong></article><article class="panel"><span>Durée</span><strong>{{ detail.durationMonths }} mois</strong></article><article class="panel"><span>Revenu net mensuel</span><strong>{{ detail.monthlyIncome | number:'1.2-2' }} MAD</strong></article><article class="panel"><span>Charges mensuelles</span><strong>{{ detail.monthlyCharges | number:'1.2-2' }} MAD</strong></article><article class="panel"><span>Taux nominal annuel</span><strong>{{ detail.annualRate }} %</strong></article><article class="panel"><span>Produit figé</span><strong>{{ detail.productLabel }} · v{{ detail.productVersion }}</strong></article></section>
        <section class="panel" id="dossier-documents"><div class="section-head"><div><p class="eyebrow">PIÈCES JUSTIFICATIVES</p><h2>Consultation sécurisée</h2></div></div>
          @for (req of detail.requirements; track req.id) { <div class="row"><div><strong>{{ req.label }}</strong><small>{{ req.required ? 'Obligatoire' : 'Facultative' }} · {{ req.complete ? 'Reçue' : 'Manquante' }}</small></div><div>@for (doc of req.documents; track doc.id) { @if (auth.hasPermission('UC-017')) { <button class="link" type="button" (click)="download(doc.id, doc.originalName)">{{ doc.originalName }} · télécharger</button> } }</div></div> }
          @if (!detail.requirements.length) { <p class="empty">Aucune exigence documentaire n'est associée à ce dossier.</p> }
        </section>
        @if (detail.status === 'EN_COURS' && canAnalyze && (isSupervisor || mine)) {
          <section class="panel" id="dossier-analysis"><p class="eyebrow">ANALYSE FINANCIÈRE</p><h2>Solvabilité calculée</h2>
            @if (latestAnalysis) { <div class="cards metrics"><div><span>Taux d'endettement</span><strong>{{ latestAnalysis.debtRatio }} %</strong></div><div><span>Mensualité estimée</span><strong>{{ latestAnalysis.estimatedMonthlyPayment }} MAD</strong></div><div><span>Capacité de remboursement</span><strong>{{ latestAnalysis.repaymentCapacity }} MAD</strong></div><div><span>Éligibilité calculée</span><strong [class.good]="latestAnalysis.eligible">{{ latestAnalysis.eligible ? 'Éligible' : 'Non éligible' }}</strong></div></div> }
            <label>Observations d'analyse<textarea name="observations" [(ngModel)]="observations" maxlength="10000" rows="4"></textarea></label>
            <div class="actions"><button class="secondary" type="button" [disabled]="saving" (click)="saveAnalysis()">Enregistrer l'analyse</button><button class="primary" type="button" [disabled]="saving || !latestAnalysis" (click)="completeAnalysis()">Terminer l'analyse</button></div>
          </section>
          @if (auth.hasPermission('UC-025')) { <section class="panel"><p class="eyebrow">DEMANDE DE COMPLÉMENT</p><h2>Informations à compléter</h2><label>Motif<textarea name="complementReason" [(ngModel)]="complementReason" maxlength="2000" rows="3"></textarea></label><div class="checks">@for (req of detail.requirements; track req.id) { <label><input type="checkbox" [checked]="selectedRequirements.has(req.id)" (change)="toggleRequirement(req.id,$event)">{{ req.label }}</label> }</div><button class="secondary" type="button" [disabled]="saving || !complementReason.trim()" (click)="askComplement()">Demander un complément</button></section> }
        }
        @if (detail.status !== 'EN_COURS' && auth.hasPermission('UC-023') && detail.analyses.length) { <section class="panel" id="dossier-analysis"><p class="eyebrow">ANALYSE FINANCIÈRE</p><h2>Résultat de la dernière analyse</h2>@for (item of detail.analyses; track item.id) { <div class="row"><strong>Révision {{ item.revisionNumber }}</strong><span>{{ item.analyzedAt | date:'short' }} · {{ item.completed ? 'Terminée' : 'En cours' }} · {{ item.eligible ? 'Éligible' : 'Non éligible' }} · endettement {{ item.debtRatio }} %</span></div> }</section> }
        @if (detail.status !== 'EN_ATTENTE_DECISION' && auth.hasPermission('UC-028') && detail.decisions.length) { <section class="panel" id="dossier-decisions"><p class="eyebrow">DÉCISIONS</p><h2>Historique des décisions</h2>@for (item of detail.decisions; track item.id) { <div class="row"><strong>{{ statusLabel(item.type) }}</strong><span>{{ item.decidedAt | date:'short' }} · {{ item.authorizationSnapshotAmount }} {{ item.currencyCode }}</span></div> }</section> }        @if (detail.status === 'COMPLEMENT_REQUIS' && canCloseComplement && (isSupervisor || mine)) { <section class="panel"><p class="eyebrow">COMPLÉMENTS REÇUS</p><h2>Vérifier les réponses</h2>@for (item of detail.complements; track item.id) { <article class="complement"><strong>{{ item.reason }}</strong><p>{{ item.responseText || 'Réponse en attente' }}</p><span class="badge">{{ statusLabel(item.status) }}</span>@if (item.status === 'REPONDU') { <button class="secondary" type="button" [disabled]="saving" (click)="closeComplement(item.id)">Clôturer et remettre en file</button> }</article> }</section> }
        @if (detail.status === 'EN_ATTENTE_DECISION' && auth.hasPermission('UC-028')) {
          <section class="panel" id="dossier-decisions"><p class="eyebrow">DÉCISION ET HABILITATION</p><h2>Autorisation financière</h2>@if (authorization) { <p>{{ authorization.reason }}@if (!authorization.authorized && authorization.requiredRole) { <strong> Rôle requis selon les habilitations actives : {{ authorization.requiredRole }}.</strong> }</p><p>Plage configurée pour {{ authorization.currentRole }} : {{ authorization.minimumAmount ?? '—' }} à {{ authorization.maximumAmount ?? '—' }} MAD.</p> }
            @if (latestAnalysis) { <p>Analyse : {{ latestAnalysis.eligible ? 'éligible' : 'non éligible' }} · révision {{ latestAnalysis.revisionNumber }}</p> }
            @if (canDecide && isSupervisorOrAnalyst && auth.hasPermission('UC-029') && latestAnalysis?.eligible) { <div class="form-grid"><label>Montant accordé (MAD)<input type="number" min="0.01" step="0.01" [(ngModel)]="approvedAmount"></label><label>Durée accordée (mois)<input type="number" min="1" step="1" [(ngModel)]="approvedDuration"></label><label>Taux nominal annuel (%)<input type="number" min="0" step="0.000001" [(ngModel)]="approvedRate"></label></div>
              @if (canSelectGuarantees && selectableGuarantees.length) { <section class="guarantee-selection"><h3>Garanties exigées par cette décision</h3><p>Sélectionnez les garanties évaluées à rattacher à cette validation et indiquez le montant garanti pour chacune.</p>@for (guarantee of selectableGuarantees; track guarantee.id) { <div class="guarantee-choice"><label><input type="checkbox" [checked]="selectedGuarantees.has(guarantee.id)" (change)="toggleGuarantee(guarantee.id,$event)">{{ guarantee.type }} · {{ guarantee.designation }} · Valeur évaluée : {{ guarantee.estimatedValue }} MAD</label>@if (selectedGuarantees.has(guarantee.id)) { <label>Montant garanti exigé (MAD)<input type="number" min="0.01" step="0.01" [name]="'securedAmount'+guarantee.id" [(ngModel)]="guaranteeAmounts[guarantee.id]"></label> }</div> }</section> }
              <button class="primary" type="button" [disabled]="saving || !authorization?.authorized || !validGuaranteeAmounts" (click)="decide('valider')">Valider selon mon habilitation</button> }
            @if (auth.hasPermission('UC-030')) { <label>Motif de refus<textarea [(ngModel)]="decisionReason" maxlength="2000" rows="2"></textarea></label><button class="danger" type="button" [disabled]="saving || !decisionReason.trim()" (click)="decide('refuser')">Refuser</button> }
            @if (auth.hasPermission('UC-033') && authorization?.requiredRole) { <button class="secondary" type="button" [disabled]="saving" (click)="escalate()">Transmettre au niveau supérieur</button> }
          </section>
        }
        <c360-dossier-contract-signatures [reference]="reference" [status]="detail.status" (statusChanged)="onStatusChange($event)" (refreshRequested)="loadDetail()" />
        <section class="panel" id="dossier-history"><p class="eyebrow">TRAÇABILITÉ</p><h2>Analyses et décisions</h2>@for (item of detail.analyses; track item.id) { <div class="row"><strong>Analyse · révision {{ item.revisionNumber }}</strong><span>{{ item.analyzedAt | date:'short' }} · {{ item.completed ? 'Terminée' : 'En cours' }} · {{ item.eligible ? 'Éligible' : 'Non éligible' }}</span></div> }@for (item of detail.decisions; track item.id) { <div class="row"><strong>{{ statusLabel(item.type) }}</strong><span>{{ item.decidedAt | date:'short' }} · {{ item.authorizationSnapshotAmount }} {{ item.currencyCode }}</span></div> }@for (item of detail.statusHistory; track $index) { <div class="row"><strong>{{ item.actionCode }}</strong><span>{{ item.newStatus }} · {{ item.occurredAt | date:'short' }}</span></div> }@if (!detail.analyses.length && !detail.decisions.length && !detail.statusHistory.length) { <p class="empty">Aucun événement à afficher.</p> }</section>
        <p class="footnote">Chaque mutation exige la version courante du dossier. Le serveur vérifie les permissions, l'affectation, l'état et les habilitations financières.</p>
      }
    } @else {
      <section class="heading"><div><p class="eyebrow">ESPACE {{ isSupervisor ? 'RESPONSABLE' : 'ANALYSTE' }}</p><h1>{{ view === 'dashboard' ? (isSupervisor ? 'Pilotage de la supervision' : 'Pilotage de l’instruction') : view === 'queue' ? (isSupervisor ? 'File à superviser' : 'Dossiers à traiter') : view === 'decisions' ? 'Décisions en attente' : (isSupervisor ? 'Dossiers supervisés' : 'Mes dossiers affectés') }}</h1><p>{{ isSupervisor ? 'Indicateurs et dossiers dans le périmètre de supervision.' : 'Indicateurs et dossiers affectés à votre activité d’analyse.' }}</p></div></section>
      @if (error) { <p class="notice error" role="alert">{{ error }}</p> }
      @if (view === 'dashboard') { @if (loading) { <p class="state" role="status">Chargement…</p> } @else if (dashboard) { <section class="cards"><article class="panel"><span>Dossiers non affectés</span><strong>{{ dashboard.unassigned }}</strong><a routerLink="/analyses/a-traiter">{{ isSupervisor ? 'Superviser la file' : 'Ouvrir la file' }}</a></article><article class="panel"><span>{{ isSupervisor ? 'Dossiers affectés à superviser' : 'Dossiers affectés à mon portefeuille' }}</span><strong>{{ dashboard.assignedToMe }}</strong><a routerLink="/analyses/mes-dossiers">{{ isSupervisor ? 'Consulter le portefeuille' : 'Mes dossiers' }}</a></article><article class="panel"><span>{{ isSupervisor ? 'Compléments en attente de contrôle' : 'Compléments à vérifier' }}</span><strong>{{ dashboard.awaitingComplement }}</strong></article></section><section class="panel"><h2>Répartition par statut</h2><div class="cards">@for (entry of statusEntries; track entry[0]) { <div><span>{{ statusLabel(entry[0]) }}</span><strong>{{ entry[1] }}</strong></div> }</div></section> } }
      @else { <section class="panel"><form class="filters" (ngSubmit)="search()"><label>Recherche<input name="q" [(ngModel)]="query" placeholder="Référence, client ou CIN"></label><label>Statut<select name="status" [(ngModel)]="status"><option value="">Tous les statuts</option>@for (s of statuses; track s) { <option [value]="s">{{ statusLabel(s) }}</option> }</select></label><button class="primary" type="submit">Rechercher</button></form>
        @if (loading) { <p class="state" role="status">Chargement des dossiers…</p> } @else if (page && page.content.length === 0) { <p class="empty">Aucun dossier à afficher.</p> } @else if (page) { <div class="table-wrap"><table><thead><tr><th>Référence</th><th>Client</th><th>Produit</th><th>Montant</th><th>Statut</th><th>Mis à jour</th><th></th></tr></thead><tbody>@for (item of page.content; track item.id) { <tr><td>{{ item.reference }}</td><td>{{ item.clientName }}</td><td>{{ item.productLabel }}</td><td>{{ item.requestedAmount | number:'1.2-2' }} MAD</td><td>{{ statusLabel(item.status) }}</td><td>{{ item.updatedAt | date:'short' }}</td><td>@if (view === 'queue' && auth.hasPermission('UC-021')) { <button class="secondary" type="button" [disabled]="saving" (click)="take(item)">Prendre en charge</button> } @else { <a [routerLink]="['/analyses/dossier',item.reference]" [queryParams]="{ from: view }">Consulter</a> }</td></tr> }</tbody></table></div> }
      </section> }
    }
  `,
  styles: [`:host{display:block}.heading,.section-head{display:flex;align-items:center;justify-content:space-between;gap:1rem;margin-bottom:1rem}.heading h1{margin:.3rem 0;color:var(--color-navy)}.heading p:last-child{margin:0;color:var(--color-secondary)}.eyebrow{margin:0;color:var(--color-primary);font-size:.7rem;font-weight:800;letter-spacing:.1em}.panel{margin:0 0 1rem;padding:1.2rem;border:1px solid var(--color-border);border-radius:.85rem;background:var(--color-surface);box-shadow:0 8px 26px #10203f0d}.panel h2{margin:.3rem 0 1rem;color:var(--color-navy);font-size:1.15rem}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(10rem,1fr));gap:.8rem;margin-bottom:1rem}.cards>.panel,.cards>div{display:grid;gap:.35rem}.cards span,.panel>span,small{color:var(--color-secondary);font-size:.78rem}.cards strong{color:var(--color-navy);font-size:1.15rem}.metrics{padding:.8rem 0}.metrics>div{display:grid;gap:.3rem}.good{color:var(--color-success)!important}.filters,.form-grid{display:flex;align-items:end;gap:.8rem;flex-wrap:wrap}.panel label{display:grid;gap:.35rem;margin:.5rem 0;color:var(--color-secondary);font-size:.82rem}.panel input:not([type=checkbox]),.panel textarea,.filters input,.filters select{width:100%;min-height:2.5rem;padding:.5rem .65rem;border:1px solid var(--color-border);border-radius:.45rem;background:white;color:var(--color-text);font:inherit}.panel textarea{resize:vertical}.primary,.secondary,.danger{min-height:2.4rem;padding:.5rem .8rem;border:1px solid var(--color-border);border-radius:.48rem;background:white;color:var(--color-text);font:inherit;font-weight:700;cursor:pointer}.primary{border-color:var(--color-primary);background:var(--color-primary);color:#fff}.danger{border-color:var(--color-danger);background:var(--color-danger);color:white}.primary:disabled,.secondary:disabled,.danger:disabled{opacity:.5;cursor:not-allowed}.actions{display:flex;justify-content:flex-end;gap:.6rem;margin-top:.8rem}.row,.complement{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:.7rem 0;border-top:1px solid var(--color-border)}.row>div{display:grid;gap:.2rem}.complement{display:block}.complement p{color:var(--color-secondary)}.link{display:block;padding:.35rem 0;border:0;background:none;color:var(--color-primary);font-weight:700;cursor:pointer}.checks{display:grid;grid-template-columns:repeat(auto-fit,minmax(14rem,1fr));gap:.3rem}.checks label{display:flex;align-items:center;gap:.4rem}.guarantee-selection{flex:1 1 100%;margin:.7rem 0;padding:.8rem;border:1px solid var(--color-border);border-radius:.6rem;background:#f8fafc}.guarantee-selection h3{margin:.2rem 0;color:var(--color-navy);font-size:.95rem}.guarantee-selection p{margin:.3rem 0;color:var(--color-secondary);font-size:.8rem}.guarantee-choice{display:grid;grid-template-columns:minmax(0,2fr) minmax(12rem,1fr);align-items:center;gap:1rem;padding:.4rem 0;border-top:1px solid var(--color-border)}.guarantee-choice label:first-child{display:flex;align-items:center;gap:.5rem}.badge{display:inline-block;padding:.25rem .5rem;border-radius:99px;background:var(--color-warning-light);font-size:.72rem}.table-wrap{overflow:auto}table{width:100%;border-collapse:collapse;text-align:left;font-size:.82rem}th,td{padding:.7rem .5rem;border-bottom:1px solid var(--color-border);white-space:nowrap}th{background:#f8fafc;color:var(--color-secondary);font-size:.68rem;text-transform:uppercase}a{color:var(--color-primary);font-weight:700}.state,.empty,.footnote{padding:.8rem;color:var(--color-muted);text-align:center;font-size:.8rem}.notice{padding:.75rem;border-radius:.5rem}.notice.error{background:var(--color-danger-light);color:var(--color-danger)}.notice.success{background:var(--color-success-light);color:var(--color-success)}@media(max-width:650px){.heading,.row{align-items:flex-start;flex-direction:column}.filters>*{width:100%}.guarantee-choice{grid-template-columns:1fr}}`],
})
export class AnalysisWorkspaceComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(AnalysisApiService);
  private readonly dossiers = inject(DossierApiService);
  private readonly guaranteeApi = inject(GuaranteeApiService);
  private readonly route = inject(ActivatedRoute);
  readonly isSupervisor = this.auth.user?.role === 'responsable' || this.auth.user?.role === 'administrateur';
  readonly isSupervisorOrAnalyst = this.isSupervisor || this.auth.user?.role === 'analyste';
  readonly view = String(this.route.snapshot.data['view'] ?? 'dashboard');
  reference = this.route.snapshot.paramMap.get('reference') ?? '';
  dashboard: AnalysisDashboard | null = null;
  page: DossierPage<DossierSummary> | null = null;
  detail: DossierDetail | null = null;
  authorization: DecisionAuthorization | null = null;
  loading = false; saving = false; error = ''; success = ''; query = ''; status = '';
  observations = ''; complementReason = ''; decisionReason = '';
  approvedAmount = 0; approvedDuration = 0; approvedRate = 0;
  selectedRequirements = new Set<number>();
  guarantees: GuaranteeRecord[] = [];
  selectedGuarantees = new Set<number>();
  guaranteeAmounts: Record<number, number | null> = {};
  readonly statuses = ['EN_COURS','COMPLEMENT_REQUIS','EN_ATTENTE_DECISION','ACCEPTE','REFUSE'];
  get mine(): boolean { return !!this.detail && this.detail.assignedAnalystUserId === this.auth.user?.id; }
  get latestAnalysis() { return this.detail?.analyses?.[0] ?? null; }
  get canAnalyze(): boolean { return this.auth.hasPermission('UC-023') && this.auth.hasPermission('UC-024'); }
  get canCloseComplement(): boolean { return this.auth.hasPermission('UC-027'); }
  get canDecide(): boolean { return !!this.authorization?.authorized && this.detail?.status === 'EN_ATTENTE_DECISION'; }
  get canSelectGuarantees(): boolean {
    return this.auth.hasPermission('UC-075') && this.auth.hasPermission('UC-077')
      && ['analyste', 'responsable', 'administrateur'].includes(this.auth.user?.role ?? '');
  }
  get selectableGuarantees(): GuaranteeRecord[] {
    return this.guarantees.filter(guarantee => guarantee.status === 'EVALUEE' && !guarantee.required);
  }
  get validGuaranteeAmounts(): boolean {
    return [...this.selectedGuarantees].every(id => (this.guaranteeAmounts[id] ?? 0) > 0);
  }
  get statusEntries(): [string, number][] { return Object.entries(this.dashboard?.dossiersByStatus ?? {}); }
  get detailSections(): readonly DossierDetailSection[] {
    if (!this.detail) return [];
    const sections: DossierDetailSection[] = [
      { id: 'dossier-information', label: 'Informations' },
      { id: 'dossier-documents', label: 'Documents' },
    ];
    if (this.auth.hasPermission('UC-023') && (this.detail.analyses.length || (this.detail.status === 'EN_COURS' && this.canAnalyze && (this.isSupervisor || this.mine)))) sections.push({ id: 'dossier-analysis', label: 'Analyse' });
    if (this.auth.hasPermission('UC-028') && (this.detail.status === 'EN_ATTENTE_DECISION' || this.detail.decisions.length)) sections.push({ id: 'dossier-decisions', label: 'Décisions' });
    if (['ACCEPTE', 'SIGNE', 'MIS_EN_PLACE'].includes(this.detail.status)
        && (this.auth.hasPermission('UC-013') || this.auth.hasPermission('UC-034') || this.auth.hasPermission('UC-035') || this.auth.hasPermission('UC-036') || this.auth.hasPermission('UC-037'))) sections.push({ id: 'dossier-contract', label: 'Contrat / signatures' });
    sections.push({ id: 'dossier-history', label: 'Historique' });
    return sections;
  }
  get backPath(): string {
    const source = this.route.snapshot.queryParamMap.get('from');
    if (source === 'decisions' && this.auth.hasPermission('UC-028')) return '/analyses/decisions';
    if (source === 'mes-dossiers' && this.auth.hasPermission('UC-020')) return '/analyses/mes-dossiers';
    if (source === 'a-traiter' && this.auth.hasPermission('UC-020')) return '/analyses/a-traiter';
    if (this.detail?.status === 'EN_ATTENTE_DECISION' && this.auth.hasPermission('UC-028')) return '/analyses/decisions';
    if (this.mine && this.auth.hasPermission('UC-020')) return '/analyses/mes-dossiers';
    if (this.auth.hasPermission('UC-020')) return '/analyses/a-traiter';
    const role = this.auth.user?.role;
    return role && this.auth.hasPermission('UC-060') ? `/home/${role}` : '/profil';
  }

  ngOnInit(): void {
    this.loading = true;
    if (this.reference) this.loadDetail();
    else if (this.view === 'dashboard') this.api.dashboard().subscribe({ next: d => { this.dashboard = d; this.loading = false; }, error: e => this.fail(e) });
    else this.search();
  }
  search(): void {
    this.loading = true; this.error = '';
    const request = this.view === 'queue' ? this.api.queue(this.query) : this.api.mine(this.query,
      this.view === 'decisions' ? 'EN_ATTENTE_DECISION' : this.status);
    request.subscribe({ next: p => { this.page = p; this.loading = false; }, error: e => this.fail(e) });
  }
  take(item: DossierSummary): void {
    this.saving = true; this.error = '';
    this.api.get(item.reference).subscribe({ next: detail => this.api.take(item.reference, detail.version).subscribe({
      next: () => { this.saving = false; this.search(); }, error: e => this.fail(e),
    }), error: e => this.fail(e) });
  }
  loadDetail(): void {
    this.loading = true; this.api.get(this.reference).subscribe({ next: d => {
      this.detail = d; this.loading = false; this.observations = d.analyses?.[0]?.observations ?? '';
      this.approvedAmount = Number(d.requestedAmount); this.approvedDuration = d.durationMonths; this.approvedRate = Number(d.annualRate);
      if (d.status === 'EN_ATTENTE_DECISION') this.api.authorization(this.reference).subscribe({ next: a => this.authorization = a, error: e => this.fail(e) });
      if (this.auth.hasPermission('UC-077')) this.guaranteeApi.list(this.reference).subscribe({ next: guarantees => this.guarantees = guarantees, error: e => this.fail(e) });
    }, error: e => this.fail(e) });
  }
  onStatusChange(status: string): void {
    if (!this.detail) return;
    this.detail = { ...this.detail, status };
    this.loadDetail();
  }
  saveAnalysis(): void { this.mutate(d => this.api.analyze(this.reference,d.version,this.observations)); }
  completeAnalysis(): void { this.mutate(d => this.api.complete(this.reference,d.version)); }
  askComplement(): void { this.mutate(d => this.api.requestComplement(this.reference,d.version,this.complementReason,[...this.selectedRequirements])); }
  closeComplement(id: number): void { this.mutate(d => this.api.closeComplement(this.reference,id,d.version)); }
  decide(type: 'valider'|'refuser'): void {
    if (type === 'valider' && !this.validGuaranteeAmounts) { this.error = 'Indiquez un montant garanti positif pour chaque garantie sélectionnée.'; return; }
    const body = type === 'valider' ? { approvedAmount:this.approvedAmount, approvedDurationMonths:this.approvedDuration, approvedAnnualRate:this.approvedRate,
      requiredGuarantees: [...this.selectedGuarantees].map(guaranteeId => ({ guaranteeId, securedAmount: this.guaranteeAmounts[guaranteeId]! })) }
      : { reason:this.decisionReason };
    this.mutate(d => this.api.decide(this.reference,d.version,type,body));
  }
  escalate(): void { this.mutate(d => this.api.escalate(this.reference,d.version)); }
  toggleRequirement(id: number,event: Event): void { if ((event.target as HTMLInputElement).checked) this.selectedRequirements.add(id); else this.selectedRequirements.delete(id); }
  toggleGuarantee(id: number,event: Event): void {
    if ((event.target as HTMLInputElement).checked) { this.selectedGuarantees.add(id); this.guaranteeAmounts[id] ??= null; }
    else { this.selectedGuarantees.delete(id); delete this.guaranteeAmounts[id]; }
  }
  download(id: number,name: string): void { this.dossiers.download(this.reference,id).subscribe({ next: blob => { const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=name; a.click(); URL.revokeObjectURL(url); }, error:e=>this.fail(e) }); }
  statusLabel(value: string): string { return value.replaceAll('_',' ').toLocaleLowerCase('fr-FR'); }
  private mutate(action: (d: DossierDetail) => ReturnType<AnalysisApiService['get']>): void {
    if (!this.detail) return; this.saving=true; this.error=''; this.success='';
    action(this.detail).subscribe({ next:d=>{this.detail=d;this.saving=false;this.success='La mise à jour a été enregistrée.';if(d.status==='EN_ATTENTE_DECISION')this.api.authorization(this.reference).subscribe({next:a=>this.authorization=a,error:e=>this.fail(e)});}, error:e=>this.fail(e) });
  }
  private fail(error: unknown): void { this.loading=false; this.saving=false; this.error=error instanceof HttpErrorResponse && typeof error.error?.message==='string' ? error.error.message : 'L’opération n’a pas abouti. Vérifiez vos droits et la version du dossier.'; }
}
