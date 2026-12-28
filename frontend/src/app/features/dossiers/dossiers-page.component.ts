import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { combineLatest, Subscription } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { DossierApiService, DossierDetail, DossierPage, DossierSummary } from '../../core/services/dossier-api.service';
import { DossierContractSignaturesComponent } from './dossier-contract-signatures.component';
import { DossierDetailSection, DossierDetailSectionsComponent } from './dossier-detail-sections.component';
import { ModalFormComponent } from '../../shared/ui/ui-dialog.component';
import { ConfirmDialogComponent } from '../../shared/ui/ui-dialog.component';
import { ToastComponent } from '../../shared/ui/ui-primitives.component';
import { FilterBarComponent } from '../../shared/ui/ui-data.component';

@Component({
  selector: 'c360-dossiers-page',
  standalone: true,
  imports: [FormsModule, RouterLink, DatePipe, DecimalPipe, DossierContractSignaturesComponent, DossierDetailSectionsComponent, ModalFormComponent, ConfirmDialogComponent, ToastComponent, FilterBarComponent],
  template: `
    @if (reference) {
      <section class="heading"><div><p class="eyebrow">DOSSIER {{ reference }}</p><h1>{{ detail?.client?.firstName }} {{ detail?.client?.lastName }}</h1><p>{{ detail?.productLabel }} · {{ detail ? statusLabel(detail.status) : '' }}</p></div><div class="actions">@if(auth.hasPermission('UC-077')){<a class="secondary" [routerLink]="['/dossiers',reference,'garanties']">Garanties</a>}<a class="secondary" [routerLink]="backPath">Retour</a></div></section>
      @if (loading) { <p class="state" role="status">Chargement du dossier…</p> }
      @if (error) { <div class="notice error" role="alert">{{ error }} <button type="button" (click)="loadDetail()">Réessayer</button></div> }
      @if (success) { <c360-toast [message]="success" tone="success" (dismiss)="success=''" /> }
      <c360-confirm-dialog [open]="documentRemovalOpen" title="Retirer la pièce ?" message="La pièce sera retirée du dossier. Continuer ?" [busy]="saving" (cancel)="documentRemovalOpen=false; pendingDocumentId=null" (confirm)="confirmRemoveDocument()" />
      @if (detail) {
        <c360-dossier-detail-sections [sections]="sections" [activeId]="activeDetailSection" (activeIdChange)="activeDetailSection=$event" />
        @if (activeDetailSection === 'dossier-information') {
        <section class="panel summary" id="dossier-information"><div><span>Client</span><strong>{{ detail.client.firstName }} {{ detail.client.lastName }}</strong><small>{{ detail.client.nationalId }}</small></div><div><span>Produit</span><strong>{{ detail.productLabel }}</strong><small>{{ detail.annualRate }} % annuel · version {{ detail.productVersion }}</small></div><div><span>Montant demandé</span><strong>{{ detail.requestedAmount }} MAD</strong><small>{{ detail.durationMonths }} mois</small></div><div><span>Complétude</span><strong [class.good]="detail.complete">{{ detail.complete ? 'Complet' : 'À compléter' }}</strong><small>{{ detail.missingRequiredRequirementIds.length }} pièce(s) obligatoire(s) manquante(s)</small></div></section>
        }

        @if (canEdit && editing) {
          <c360-modal-form [open]="editing" title="Modifier le brouillon" eyebrow="Dossier" [busy]="saving" (dismiss)="editing=false"><form modal-body (ngSubmit)="save()" class="form-grid">
            <label>Montant demandé (MAD)<input name="amount" type="number" [min]="detail.minAmount" [max]="detail.maxAmount" step="0.01" [(ngModel)]="draft.requestedAmount" required><small>Limites figées : {{ detail.minAmount }} – {{ detail.maxAmount }} MAD</small></label>
            <label>Durée (mois)<input name="duration" type="number" [min]="detail.minDurationMonths" [max]="detail.maxDurationMonths" step="1" [(ngModel)]="draft.durationMonths" required></label>
            <label>Revenu mensuel net (MAD)<input name="income" type="number" min="0.01" step="0.01" [(ngModel)]="draft.monthlyIncome" required></label>
            <label>Charges mensuelles (MAD)<input name="charges" type="number" min="0" step="0.01" [(ngModel)]="draft.monthlyCharges" required></label>
            <div class="actions"><button class="secondary" type="button" (click)="editing=false">Annuler</button><button class="primary" type="submit" [disabled]="saving">Enregistrer</button></div>
          </form></c360-modal-form>
        }
        @if (activeDetailSection === 'dossier-documents') {
        <section class="panel" id="dossier-documents"><div class="section-head"><div><p class="eyebrow">PIÈCES JUSTIFICATIVES</p><h2>Checklist documentaire</h2></div>@if (canEdit && !editing) { <button class="secondary" type="button" (click)="beginEdit()">Modifier le brouillon</button> }</div>
          @for (requirement of detail.requirements; track requirement.id) {
            <article class="requirement"><div class="requirement-head"><div><strong>{{ requirement.label }}</strong><span class="badge" [class.good]="requirement.complete">{{ requirement.required ? 'Obligatoire' : 'Facultative' }} · {{ requirement.complete ? 'Reçue' : 'À fournir' }}</span></div>
              @if (canUpload && !editing) { <label class="upload">Ajouter un fichier<input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" (change)="upload(requirement.id,$event)"></label> }
            </div>
            @for (document of requirement.documents; track document.id) { <div class="document"><span>{{ document.originalName }} <small>({{ document.sizeBytes | number }} octets)</small></span><div>@if (auth.hasPermission('UC-017')) { <button type="button" class="text-button" (click)="download(document.id,document.originalName)">Télécharger</button> }@if (canRemove && !editing) { <button type="button" class="text-button danger" (click)="removeDocument(document.id)">Retirer</button> }</div></div> }
            </article>
          }
          @if (detail.requirements.length === 0) { <p class="empty">Aucune exigence documentaire n’est configurée pour le produit au moment de la création.</p> }
          <div class="actions">@if (canCancel) { <button class="secondary danger-outline" type="button" [disabled]="saving" (click)="cancelOpen=true; cancelReason=''">Annuler le brouillon</button> }@if (canSubmit) { <button class="primary" type="button" (click)="submit()" [disabled]="saving || !detail.complete">{{ saving ? 'Soumission…' : 'Soumettre à l’analyse' }}</button> }</div>
          @if (cancelOpen) {
            <c360-modal-form [open]="cancelOpen" title="Annuler le brouillon" eyebrow="Dossier" [busy]="saving" (dismiss)="cancelOpen=false">
              <form modal-body id="dossier-cancel-form" (ngSubmit)="confirmCancel()">
                <label class="modal-field">Motif d’annulation<textarea name="cancelReason" [(ngModel)]="cancelReason" maxlength="1000" rows="4" required placeholder="Indiquez le motif de l’annulation…"></textarea></label>
              </form>
              <div modal-actions>
                <button class="secondary" type="button" [disabled]="saving" (click)="cancelOpen=false">Fermer</button>
                <button class="danger-btn" type="submit" form="dossier-cancel-form" [disabled]="saving || !cancelReason.trim()">{{ saving ? 'Annulation…' : 'Confirmer l’annulation' }}</button>
              </div>
            </c360-modal-form>
          }
        </section>
        @if (detail.status === 'COMPLEMENT_REQUIS' && isCounselor && auth.hasPermission('UC-026')) { <section class="panel"><p class="eyebrow">COMPLÉMENTS</p><h2>Répondre aux demandes de l'analyste</h2>@for (item of detail.complements; track item.id) { <article class="requirement"><strong>{{ item.reason }}</strong>@if (item.requirementIds.length) { <p>Pièces concernées : {{ requirementLabels(item.requirementIds) }}</p> }@if (item.status === 'EN_ATTENTE') { <button class="primary" type="button" [disabled]="saving" (click)="responseOpenId=item.id">Répondre au complément</button>@if(responseOpenId===item.id){<c360-modal-form [open]="true" title="Répondre à la demande" eyebrow="Compléments dossier" [busy]="saving" (dismiss)="responseOpenId=null"><form modal-body [id]="'complement-response-'+item.id" (ngSubmit)="respond(item.id)"><label>Votre réponse<textarea [name]="'response-'+item.id" [(ngModel)]="complementResponses[item.id]" maxlength="2000" rows="4" required></textarea></label></form><div modal-actions><button class="secondary" type="button" [disabled]="saving" (click)="responseOpenId=null">Annuler</button><button class="primary" type="submit" [attr.form]="'complement-response-'+item.id" [disabled]="saving || !(complementResponses[item.id] || '').trim()">Envoyer la réponse</button></div></c360-modal-form>}} @else { <p>{{ item.responseText }} · {{ statusLabel(item.status) }}</p> }</article> }</section> }
        }
        @if (activeDetailSection === 'dossier-contract') { <c360-dossier-contract-signatures [reference]="reference" [status]="detail.status" [clientName]="(detail.client.firstName + ' ' + detail.client.lastName).trim()" [amount]="detail.requestedAmount" [durationMonths]="detail.durationMonths" (statusChanged)="onStatusChange($event)" (refreshRequested)="loadDetail()" /> }
        @if (activeDetailSection === 'dossier-analysis' && auth.hasPermission('UC-023') && detail.analyses.length) {
          <section class="panel" id="dossier-analysis"><p class="eyebrow">ANALYSE</p><h2>Historique d'analyse</h2>@for (item of detail.analyses; track item.id) { <div class="row"><strong>Révision {{ item.revisionNumber }}</strong><span>{{ item.analyzedAt | date:'short' }} · {{ item.completed ? 'Terminée' : 'En cours' }} · {{ item.eligible ? 'Éligible' : 'Non éligible' }}</span></div> }</section>
        }
        @if (activeDetailSection === 'dossier-decisions' && auth.hasPermission('UC-028') && detail.decisions.length) {
          <section class="panel" id="dossier-decisions"><p class="eyebrow">DÉCISIONS</p><h2>Historique des décisions</h2>@for (item of detail.decisions; track item.id) { <div class="row"><strong>{{ statusLabel(item.type) }}</strong><span>{{ item.decidedAt | date:'short' }} · {{ item.authorizationSnapshotAmount }} {{ item.currencyCode }}</span></div> }</section>
        }
        @if (activeDetailSection === 'dossier-history') { <section class="panel" id="dossier-history"><p class="eyebrow">HISTORIQUE</p><h2>Événements du dossier</h2>@for (item of detail.statusHistory; track $index) { <div class="row"><strong>{{ item.actionCode }}</strong><span>{{ item.newStatus }} · {{ item.occurredAt | date:'short' }}</span></div> } @if (!detail.statusHistory.length) { <p class="empty">Aucun événement d'historique à afficher.</p> }</section> }
        <p class="footnote">Les documents sont privés. La version {{ detail.version }} est utilisée pour protéger les modifications concurrentes.</p>
      }
    } @else {
      <section class="heading"><div><p class="eyebrow">ESPACE {{ roleLabel }}</p><h1>{{ listTitle }}</h1><p>{{ listDescription }}</p></div><div class="actions">@if (auth.hasPermission('UC-061')) { <button type="button" class="secondary" [disabled]="exporting" (click)="exportDossiers('xlsx')">{{ exporting ? 'Export…' : 'Exporter Excel' }}</button><button type="button" class="secondary" [disabled]="exporting" (click)="exportDossiers('csv')">{{ exporting ? 'Export…' : 'Exporter CSV' }}</button> }@if (auth.user?.role === 'conseiller' && auth.hasPermission('UC-011')) { <a class="primary" routerLink="/dossiers/nouveau">Nouveau dossier</a> }</div></section>
      @if (error) { <div class="notice error" role="alert">{{ error }}</div> }
      <section class="panel"><c360-filter-bar searchPlaceholder="R&#233;f&#233;rence ou nom du client" filterLabel="Statut" [options]="statusFilterOptions" [queryValue]="query" [filterValue]="status" (apply)="applyListFilters($event)" />
        @if (loading) { <p class="state" role="status">Chargement des dossiers…</p> }
        @else if (page && page.content.length === 0) { <p class="empty">Aucun dossier ne correspond à votre recherche.</p> }
        @else if (page) { <div class="table-wrap"><table><thead><tr><th>Référence</th><th>Client</th><th>Produit</th><th>Montant</th><th>Durée</th><th>Statut</th><th>Mis à jour</th><th></th></tr></thead><tbody>
          @for (item of page.content; track item.id) { <tr><td>{{ item.reference }}</td><td>{{ item.clientName }}</td><td>{{ item.productLabel }}</td><td>{{ item.requestedAmount }} MAD</td><td>{{ item.durationMonths }} mois</td><td><span class="badge">{{ statusLabel(item.status) }}</span></td><td>{{ item.updatedAt | date:'short' }}</td><td><a [routerLink]="['/dossiers',item.reference]">Consulter</a></td></tr> }
        </tbody></table><div class="pagination"><span>{{ page.totalElements }} dossier(s)</span><button type="button" class="secondary" [disabled]="page.number===0" (click)="changePage(page.number-1)">Précédent</button><span>Page {{ page.number+1 }} / {{ page.totalPages || 1 }}</span><button type="button" class="secondary" [disabled]="page.number+1>=page.totalPages" (click)="changePage(page.number+1)">Suivant</button></div></div> }
      </section>
    }
  `,
  styles: [`
    :host{display:block}.heading,.section-head,.requirement-head,.document,.pagination{display:flex;align-items:center;justify-content:space-between;gap:1rem}.heading{margin-bottom:1rem}.heading h1{margin:.3rem 0;color:var(--text-primary)}.heading p:last-child{margin:0;color:var(--text-secondary)}.eyebrow{margin:0;color:var(--primary-text);font-size:.7rem;font-weight:700;letter-spacing:.1em}.panel{margin-bottom:1rem;padding:clamp(1rem,2vw,1.4rem);border:1px solid var(--border-default);border-radius:var(--radius-lg);background:var(--bg-surface);box-shadow:var(--shadow-sm)}.summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(10rem,1fr));gap:.8rem}.summary>div{display:grid;gap:.3rem}.summary span,.summary small{color:var(--text-secondary);font-size:.78rem}.summary strong{color:var(--text-primary)}.good{color:var(--success)!important}.section-head{margin-bottom:.8rem}.section-head h2,.panel h2{margin:.2rem 0;color:var(--text-primary);font-size:1.15rem}.filters,.form-grid{display:flex;align-items:end;gap:.8rem;flex-wrap:wrap}.filters label,.form-grid label{display:grid;gap:.35rem;min-width:min(100%,14rem);color:var(--text-secondary);font-size:.82rem}.filters input,.filters select,.form-grid input{min-height:2.55rem;padding:.45rem .65rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-primary);font:inherit}.primary,.secondary{min-height:2.45rem;padding:.55rem .85rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-primary);font:inherit;font-weight:600;cursor:pointer;text-decoration:none}.secondary:hover:not(:disabled){border-color:var(--border-strong);background:var(--bg-surface-subtle)}.primary{border-color:var(--primary);background:var(--primary);color:var(--text-on-primary)}.primary:hover:not(:disabled){background:var(--primary-hover)}.primary:disabled,.secondary:disabled{opacity:.5;cursor:not-allowed}.table-wrap{overflow:auto;margin-top:1rem}table{width:100%;border-collapse:collapse;text-align:left;font-size:.8rem}th,td{padding:.68rem .5rem;border-bottom:1px solid var(--border-default);white-space:nowrap}th{background:var(--bg-surface-subtle);color:var(--text-secondary);font-size:.67rem;text-transform:uppercase}td a,.text-button{color:var(--primary-text);font-weight:600}.badge{display:inline-flex;margin-top:.3rem;padding:.25rem .55rem;border-radius:999px;background:var(--warning-soft);color:var(--warning);font-size:.68rem}.badge.good{background:var(--success-soft);color:var(--success)}.requirement{padding:.9rem 0;border-top:1px solid var(--border-default)}.requirement-head>div{display:grid;gap:.2rem}.upload{position:relative;overflow:hidden;display:inline-flex;padding:.45rem .7rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);color:var(--primary-text);font-size:.78rem;font-weight:600;cursor:pointer}.upload input{position:absolute;inset:0;opacity:0;cursor:pointer}.document{padding:.5rem 0;font-size:.8rem}.document small{color:var(--text-muted)}.document>div{display:flex;gap:.7rem}.text-button{padding:0;border:0;background:none;cursor:pointer}.danger{color:var(--danger)}.danger-outline{border-color:var(--danger-border);color:var(--danger)}.danger-btn{min-height:2.45rem;padding:.55rem .9rem;border:1px solid var(--danger);border-radius:var(--radius-sm);background:var(--danger);color:#fff;font:inherit;font-weight:600;cursor:pointer}.danger-btn:disabled{opacity:.5;cursor:not-allowed}.modal-field{display:grid;gap:.35rem;color:var(--text-secondary);font-size:.82rem;font-weight:600}.modal-field textarea{width:100%;padding:.55rem .7rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-primary);font:inherit}.actions{display:flex;justify-content:flex-end;gap:.5rem;margin-top:1rem}.footnote,.state,.empty{color:var(--text-muted);font-size:.78rem}.state,.empty{text-align:center;padding:1rem}.notice{margin-bottom:1rem;padding:.75rem;border-radius:var(--radius-sm)}.notice.error{background:var(--danger-soft);color:var(--danger)}.notice.success{background:var(--success-soft);color:var(--success)}.pagination{justify-content:flex-end;margin-top:.8rem;color:var(--text-secondary);font-size:.78rem}@media(max-width:650px){.heading,.section-head,.requirement-head{align-items:flex-start;flex-direction:column}.filters>*{width:100%}.pagination{flex-wrap:wrap}}
  `],
})
export class DossiersPageComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  private readonly api = inject(DossierApiService);
  private readonly route = inject(ActivatedRoute);
  private routeSub?: Subscription;
  private listSub?: Subscription;
  reference = '';
  page: DossierPage<DossierSummary> | null = null;
  detail: DossierDetail | null = null;
  loading = false;
  saving = false;
  editing = false;
  error = '';
  success = '';
  query = '';
  status = '';
  readonly statuses = ['A_COMPLETER','EN_ANALYSE','EN_COURS','COMPLEMENT_REQUIS','ACCEPTE','REFUSE','SIGNE','MIS_EN_PLACE','SOLDE','ANNULE'];
  readonly statusFilterOptions = this.statuses.map(value => ({ value, label: value.replaceAll('_', ' ').toLocaleLowerCase('fr-FR') }));
  draft = { requestedAmount: 0, durationMonths: 1, monthlyIncome: 0, monthlyCharges: 0 };
  private currentPage = 0;
  complementResponses: Record<number, string> = {};
  activeDetailSection = 'dossier-information';
  responseOpenId: number | null = null;
  documentRemovalOpen = false;
  pendingDocumentId: number | null = null;
  cancelOpen = false;
  cancelReason = '';
  exporting = false;

  get canEdit(): boolean { return this.isCounselor && !!this.detail && ['A_COMPLETER','COMPLEMENT_REQUIS'].includes(this.detail.status) && this.auth.hasPermission('UC-014'); }
  get isCounselor(): boolean { return this.auth.user?.role === 'conseiller'; }
  get isResponsibleOrAdmin(): boolean { return ['responsable', 'administrateur'].includes(this.auth.user?.role ?? ''); }
  get canCancel(): boolean { return !!this.detail && this.detail.status === 'A_COMPLETER' && this.auth.hasPermission('UC-019') && (this.isCounselor || this.isResponsibleOrAdmin); }
  get roleLabel(): string { return (this.auth.user?.role ?? '').toLocaleUpperCase('fr-FR'); }
  get listTitle(): string { return this.auth.user?.role === 'conseiller' ? 'Mes dossiers' : this.auth.user?.role === 'responsable' ? 'Dossiers à superviser' : this.auth.user?.role === 'analyste' ? 'Dossiers consultables' : 'Dossiers en supervision'; }
  get listDescription(): string { return this.auth.user?.role === 'conseiller' ? 'Rechercher et reprendre les dossiers de votre périmètre.' : 'Consultation selon votre rôle, vos permissions effectives et le périmètre métier.'; }
  get canUpload(): boolean { return this.isCounselor && !!this.detail && ['A_COMPLETER','COMPLEMENT_REQUIS'].includes(this.detail.status) && this.auth.hasPermission('UC-015'); }
  get canRemove(): boolean { return this.isCounselor && !!this.detail && ['A_COMPLETER','COMPLEMENT_REQUIS'].includes(this.detail.status) && this.auth.hasPermission('UC-016'); }
  get canSubmit(): boolean { return this.isCounselor && !!this.detail && this.detail.status === 'A_COMPLETER' && this.auth.hasPermission('UC-018'); }
  get sections(): readonly DossierDetailSection[] {
    const sections: DossierDetailSection[] = [
      { id: 'dossier-information', label: 'Informations' },
      { id: 'dossier-documents', label: 'Documents' },
    ];
    if (this.detail && this.auth.hasPermission('UC-023') && this.detail.analyses.length) sections.push({ id: 'dossier-analysis', label: 'Analyse' });
    if (this.detail && this.auth.hasPermission('UC-028') && this.detail.decisions.length) sections.push({ id: 'dossier-decisions', label: 'Décisions' });
    if (this.detail && ['ACCEPTE', 'SIGNE', 'MIS_EN_PLACE'].includes(this.detail.status)
        && (this.auth.hasPermission('UC-013') || this.auth.hasPermission('UC-034') || this.auth.hasPermission('UC-035') || this.auth.hasPermission('UC-036') || this.auth.hasPermission('UC-037'))) sections.push({ id: 'dossier-contract', label: 'Contrat / signatures' });
    sections.push({ id: 'dossier-history', label: 'Historique' });
    return sections;
  }
  get backPath(): string {
    const role = this.auth.user?.role;
    if (role === 'conseiller') return this.auth.hasPermission('UC-012') ? '/dossiers' : this.auth.hasPermission('UC-060') ? '/home/conseiller' : '/profil';
    if ((role === 'analyste' || role === 'responsable') && this.auth.hasPermission('UC-020')) return '/analyses/mes-dossiers';
    if (role === 'administrateur' && this.auth.hasPermission('UC-060')) return '/admin/dashboard';
    return '/profil';
  }

  ngOnInit(): void {
    this.routeSub = combineLatest([this.route.paramMap, this.route.queryParamMap]).subscribe(([pathParams, queryParams]) => {
      this.reference = pathParams.get('reference') ?? '';
      this.activeDetailSection = 'dossier-information';
      const requestedStatus = queryParams.get('status') ?? '';
      if (this.status !== requestedStatus) { this.status = requestedStatus; this.currentPage = 0; }
      this.error = ''; this.success = ''; this.detail = null;
      if (this.reference) this.loadDetail(); else this.search();
    });
  }
  ngOnDestroy(): void { this.routeSub?.unsubscribe(); this.listSub?.unsubscribe(); }
  search(): void {
    this.listSub?.unsubscribe();
    this.loading = true; this.error = '';
    this.listSub = this.api.list(this.query, this.status, this.currentPage, 20).subscribe({
      next: page => { this.page = page; this.loading = false; },
      error: err => { this.loading = false; this.error = this.message(err, 'La liste des dossiers n’a pas pu être chargée.'); },
    });
  }
  applyListFilters(filters: { query: string; filter: string }): void { this.query = filters.query; this.status = filters.filter; this.currentPage = 0; this.search(); }
  changePage(page: number): void { this.currentPage = page; this.search(); }
  loadDetail(): void {
    if (!this.reference) return;
    this.loading = true; this.error = '';
    this.api.get(this.reference).subscribe({ next: detail => { this.detail = detail; this.loading = false; },
      error: err => { this.loading = false; this.error = this.message(err, 'Le dossier n’a pas pu être chargé.'); } });
  }
  onStatusChange(status: string): void {
    if (!this.detail) return;
    this.detail = { ...this.detail, status };
    this.loadDetail();
  }
  beginEdit(): void {
    if (!this.detail) return;
    this.draft = { requestedAmount: Number(this.detail.requestedAmount), durationMonths: this.detail.durationMonths,
      monthlyIncome: Number(this.detail.monthlyIncome), monthlyCharges: Number(this.detail.monthlyCharges) };
    this.error = ''; this.editing = true;
  }
  save(): void {
    if (!this.detail || !this.editing) return;
    this.saving = true; this.error = ''; this.success = '';
    this.api.update(this.reference, this.detail.version, this.draft).subscribe({ next: updated => {
      this.detail = updated; this.editing = false; this.saving = false; this.success = 'Le brouillon a été enregistré.';
    }, error: err => { this.saving = false; this.error = this.message(err, 'La modification n’a pas été enregistrée. Rechargez le dossier si sa version a changé.'); } });
  }
  upload(requirementId: number, event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file || !this.detail) return;
    this.saving = true; this.error = ''; this.success = '';
    this.api.upload(this.reference, this.detail.version, requirementId, file).subscribe({ next: updated => {
      this.detail = updated; this.saving = false; this.success = 'La pièce justificative a été ajoutée.';
    }, error: err => { this.saving = false; this.error = this.message(err, 'La pièce n’a pas pu être ajoutée. Vérifiez son format et sa taille (5 Mio maximum).'); } });
  }
  removeDocument(documentId: number): void {
    if (!this.detail || this.saving) return;
    this.pendingDocumentId = documentId;
    this.documentRemovalOpen = true;
  }
  confirmRemoveDocument(): void {
    const documentId = this.pendingDocumentId;
    if (!this.detail || documentId === null || !this.documentRemovalOpen || this.saving) return;
    this.documentRemovalOpen = false;
    this.pendingDocumentId = null;
    this.saving = true; this.error = ''; this.success = '';
    this.api.removeDocument(this.reference, this.detail.version, documentId).subscribe({ next: updated => {
      this.detail = updated; this.saving = false; this.success = 'La pièce a été retirée du dossier.';
    }, error: err => { this.saving = false; this.error = this.message(err, 'La pièce n’a pas pu être retirée.'); } });
  }
  download(documentId: number, name: string): void {
    this.api.download(this.reference, documentId).subscribe({ next: blob => {
      const url = URL.createObjectURL(blob); const anchor = document.createElement('a');
      anchor.href = url; anchor.download = name; anchor.click(); URL.revokeObjectURL(url);
    }, error: err => { this.error = this.message(err, 'Le téléchargement du document a échoué.'); } });
  }
  submit(): void {
    if (!this.detail || !this.detail.complete || !this.canSubmit) return;
    this.saving = true; this.error = ''; this.success = '';
    this.api.submit(this.reference, this.detail.version).subscribe({ next: updated => {
      this.detail = updated; this.saving = false; this.success = 'Le dossier a été transmis à l’analyse.';
    }, error: err => { this.saving = false; this.error = this.message(err, 'Le dossier n’a pas pu être soumis. Vérifiez sa complétude et sa version.'); } });
  }
  respond(complementId: number): void {
    const responseText = this.complementResponses[complementId]?.trim();
    if (!responseText) return;
    this.saving = true; this.error = ''; this.success = '';
    this.api.respondComplement(this.reference, complementId, responseText).subscribe({ next: updated => {
      this.detail = updated; this.saving = false; this.responseOpenId = null; this.success = 'La réponse au complément a été transmise.';
    }, error: err => { this.saving = false; this.error = this.message(err, 'La réponse au complément n’a pas pu être transmise.'); } });
  }
  confirmCancel(): void {
    if (!this.detail || !this.canCancel || !this.cancelReason.trim() || this.saving) return;
    this.saving = true; this.error = '';
    this.api.cancel(this.detail.reference, this.detail.version, this.cancelReason.trim()).subscribe({
      next: detail => {
        this.detail = detail;
        this.saving = false;
        this.cancelOpen = false;
        this.success = 'Le brouillon a été annulé.';
      },
      error: err => { this.saving = false; this.error = this.message(err, 'L’annulation du brouillon a échoué.'); },
    });
  }
  exportDossiers(format: 'csv' | 'xlsx' = 'csv'): void {
    if (!this.auth.hasPermission('UC-061') || this.exporting) return;
    this.exporting = true; this.error = '';
    this.api.exportReport('dossiers', this.status, this.query, format).subscribe({
      next: blob => {
        this.exporting = false;
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `rapport-dossiers.${format}`;
        anchor.click();
        URL.revokeObjectURL(url);
        this.success = format === 'xlsx' ? 'Export Excel des dossiers généré.' : 'Export CSV des dossiers généré.';
      },
      error: err => { this.exporting = false; this.error = this.message(err, 'L’export des dossiers a échoué.'); },
    });
  }
  requirementLabels(ids: number[]): string { return (this.detail?.requirements ?? []).filter(r => ids.includes(r.id)).map(r => r.label).join(', '); }
  statusLabel(status: string): string { return status.replaceAll('_', ' ').toLocaleLowerCase('fr-FR'); }
  private message(error: unknown, fallback: string): string {
    return error instanceof HttpErrorResponse && typeof error.error?.message === 'string' ? error.error.message : fallback;
  }
}
