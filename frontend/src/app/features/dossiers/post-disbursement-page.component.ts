import { Component, OnInit, inject } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ModalFormComponent } from '../../shared/ui/ui-dialog.component';
import { ToastComponent } from '../../shared/ui/ui-primitives.component';
import { AssurancesWorkspaceComponent } from './assurances-workspace.component';
import { ImpayesWorkspaceComponent } from './impayes-workspace.component';
import { MainleveesWorkspaceComponent } from './mainlevees-workspace.component';
import { RechargesWorkspaceComponent } from './recharges-workspace.component';
import {
  CollateralOption, ConsentDocumentOption, CreditInsurance, Delinquency, InsuranceCreditOption,
  InsuranceTypeOption, PostDisbursementApiService, PostTopUpRequest, ReleaseCreditOption,
  ReleaseRequest, TopUp, TopUpApplicationOption, TopUpCreditOption, TopUpInstallment,
  TopUpSimulationResult,
} from '../../core/services/post-disbursement-api.service';

interface AllocationInput { principalAmount: number | null; interestAmount: number | null; }

@Component({
  selector: 'c360-post-disbursement-page',
  standalone: true,
  imports: [DatePipe, DecimalPipe, FormsModule, ToastComponent, ModalFormComponent, AssurancesWorkspaceComponent, ImpayesWorkspaceComponent, RechargesWorkspaceComponent, MainleveesWorkspaceComponent],
  template: `
    @if (section !== 'impayes' && section !== 'recharges' && section !== 'mainlevees' && section !== 'assurances') {
      <section class="heading">
        <p class="eyebrow">SUIVI APRÈS MISE EN PLACE</p>
        <h1>{{ title }}</h1>
        <p>Les opérations financières sont simulées et historisées dans le périmètre autorisé.</p>
      </section>
    }

    @if (section === 'impayes') {
      <c360-impayes-workspace />
    } @else if (section === 'recharges') {
      <c360-recharges-workspace />
    } @else if (section === 'mainlevees') {
      <c360-mainlevees-workspace />
    } @else if (section === 'assurances') {
      <c360-assurances-workspace />
    } @else {
      @if (error) { <div class="notice error" role="alert">{{ error }}</div> }
      @if (message) { <c360-toast [message]="message" tone="success" (dismiss)="message=''" /> }
      @if (loading) { <p role="status">Chargement des données…</p> }
      @else {

      @if (section === 'recharges') {
        @if (canResponsibleOrAdmin && auth.hasPermission('UC-046')) { <section class="panel">
          <h2>Demandes de recharge</h2>
          @if (topUps.length === 0) { <p class="empty">Aucune demande de recharge.</p> }
          @for (t of topUps; track t.id) {
            <article class="row">
              <div><strong>{{ t.existingCreditReference }} · {{ t.reference }}</strong>
                <p>Nouveau dossier {{ t.newApplicationReference }} · Financement {{ t.newFinancingAmount | number:'1.2-2' }} MAD · Règlement {{ t.outstandingBalanceSnapshot | number:'1.2-2' }} MAD</p>
                <small>État : {{ t.status }}</small>
              </div>
              <div class="action">
                @if (t.status === 'EN_ATTENTE' && canResponsibleOrAdmin && auth.hasPermission('UC-047')) { <button type="button" (click)="openOperation('topup-approve',t)">Valider la demande</button> }
                @if (t.status === 'EN_ATTENTE' && canResponsibleOrAdmin && auth.hasPermission('UC-048')) { <button class="danger" type="button" (click)="openOperation('topup-refuse',t)">Refuser la demande</button> }
                @if (t.status === 'VALIDEE' && canResponsibleOrAdmin && auth.hasPermission('UC-049')) { <button (click)="executeTopUp(t)">Exécuter en simulation</button> }
              </div>
            </article>
          }
        </section> }

        @if (canCounselorOrHigher && auth.hasPermission('UC-045')) {
          <section class="panel"><h2>{{ canResponsibleOrAdmin && auth.hasPermission('UC-046') ? 'Nouvelle recharge' : 'Simulation de recharge' }}</h2><p>Choisissez le crédit et le dossier signé, puis répartissez explicitement les montants à régulariser.</p><button type="button" (click)="openOperation('topup')">{{ canResponsibleOrAdmin && auth.hasPermission('UC-046') ? 'Préparer une demande' : 'Ouvrir le simulateur' }}</button></section>
        }
      }

      @if (section === 'mainlevees') {
        <section class="panel"><h2>Demandes de mainlevée</h2>
          @if (releases.length === 0) { <p class="empty">Aucune demande de mainlevée.</p> }
          @for (r of releases; track r.id) {
            <article class="row"><div><strong>{{ r.reference }} · {{ r.creditReference }}</strong><p>{{ r.status }}</p><small>{{ r.reason }}</small></div>
              <div class="action">
                @if(r.triggerSource==='CLOTURE_SYSTEME'){<p class="hint">Suivi ouvert automatiquement à la clôture du crédit.</p>}
                @if (r.certificateAvailable && auth.hasPermission('UC-072')) { <button class="secondary" type="button" (click)="downloadCertificate(r)">Consulter le certificat</button> }
                @if (r.status === 'EN_ATTENTE' && canResponsibleOrAdmin && auth.hasPermission('UC-051')) { <button type="button" (click)="openOperation('release-approve',r)">Valider la demande</button> }
                @if (r.status === 'EN_ATTENTE' && canResponsibleOrAdmin && auth.hasPermission('UC-052')) { <button class="danger" type="button" (click)="openOperation('release-refuse',r)">Refuser la demande</button> }
                @if (r.status === 'VALIDEE' && canResponsibleOrAdmin && auth.hasPermission('UC-053')) { <button type="button" (click)="deliver(r)">Délivrer le certificat</button> }
                @if(r.status==='DELIVREE'){<p>Certificat délivré le {{r.deliveredAt | date:'short'}} · délai {{releaseDelayDays(r)}} jour(s). Radiation externe : {{r.radiationStatus==='CONFIRMEE'?'confirmée':'non renseignée'}} @if(r.radiationReference){· {{r.radiationReference}} · {{r.radiationOn}}}</p>}
                @if(r.status==='DELIVREE'&&canResponsibleOrAdmin&&auth.hasPermission('UC-078')&&r.radiationStatus!=='CONFIRMEE'){<button type="button" class="secondary" (click)="openOperation('radiation',r)">Enregistrer la radiation externe</button>}
              </div>
            </article>
          }
        </section>
        @if (canCounselorOrHigher && auth.hasPermission('UC-050')) {
          <section class="panel"><h2>Demande de mainlevée</h2><p>La demande porte sur une garantie active d’un crédit soldé.</p><button type="button" (click)="openOperation('release-request')">Préparer la demande</button></section>
        }
      }

      @if (section === 'assurances') {
        @if (canCounselorOrHigher && auth.hasPermission('UC-054')) {
          <section class="panel"><h2>Proposition d’assurance</h2><p>La prime est calculée à partir d’un taux actif configuré par l’administration.</p><button type="button" (click)="openOperation('insurance-proposal')">Préparer une proposition</button></section>
        }
        @if (auth.hasPermission('UC-071')) {
          <section class="panel"><h2>Contrats d’assurance</h2>
            @if (insurances.length === 0) { <p class="empty">Aucune assurance dans votre périmètre.</p> }
            @for (i of insurances; track i.id) {
              <article class="row"><div><strong>{{ i.insuranceType }} · {{ i.status }}</strong>
                <p>{{ i.creditReference }} · Capital {{ i.insuredCapital | number:'1.2-2' }} MAD · Taux {{ i.annualPremiumRate }} % · Prime {{ i.monthlyPremium | number:'1.2-2' }} MAD/mois</p>
              </div><div class="action">
                @if (i.status === 'PROPOSEE' && canCounselorOrHigher && auth.hasPermission('UC-055')) { <button type="button" (click)="openOperation('insurance-consent',i)">Joindre le consentement</button> }
                @if (i.status === 'SOUSCRITE' && canResponsibleOrAdmin && auth.hasPermission('UC-056')) { <button type="button" (click)="activate(i)">Activer</button> }
                @if (i.status === 'ACTIVE' && canResponsibleOrAdmin && auth.hasPermission('UC-057')) { <button type="button" class="danger" (click)="openOperation('insurance-cancel',i)">Résilier</button> }
              </div></article>
            }
          </section>
        }
      }
    }
    }
    @if(operation){<c360-modal-form [open]="!!operation" [title]="operationTitle" [size]="operation === 'topup' ? 'xl' : 'md'" eyebrow="Suivi post-octroi" [busy]="operationBusy||topUpSaving" (dismiss)="closeOperation()"><div modal-body class="operation-form">
      @if(operation==='collection'){<label>Action<select [(ngModel)]="operationKind"><option value="RELANCE">Relance</option><option value="MISE_EN_DEMEURE">Mise en demeure (brouillon)</option><option value="PROCEDURE">Procédure manuelle</option></select></label><label>Motif<input [(ngModel)]="operationReason" maxlength="1000" required placeholder="Saisir le motif"></label>}
      @if(operation==='topup-approve'||operation==='topup-refuse'||operation==='release-approve'||operation==='release-refuse'||operation==='insurance-cancel'){<label>Motif<textarea [(ngModel)]="operationReason" maxlength="1000" rows="4" required placeholder="Saisir le motif"></textarea></label>}
      @if(operation==='radiation'){<label>Référence de radiation<input [(ngModel)]="radiationReferences[selectedRelease!.id]" maxlength="150" required></label><label>Date de radiation<input type="date" [(ngModel)]="radiationDates[selectedRelease!.id]" required></label><label>Justificatif PDF/JPG/PNG<input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" (change)="selectRadiationFile(selectedRelease!,$event)"></label>}
      @if(operation==='release-request'){<label>Crédit soldé<select [ngModel]="selectedReleaseCredit" (ngModelChange)="onReleaseCreditChange($event)"><option value="">Sélectionner un crédit soldé</option>@for(credit of releaseCredits;track credit.reference){<option [value]="credit.reference">{{credit.reference}} · {{credit.clientName}}</option>}</select></label><label>Garantie active<select [(ngModel)]="selectedCollateralId"><option [ngValue]="null">Sélectionner une garantie</option>@for(collateral of collateralOptions;track collateral.id){<option [ngValue]="collateral.id">{{collateral.collateralType}} · {{collateral.description}}</option>}</select></label><label>Motif<input [(ngModel)]="releaseReason" required maxlength="1000"></label><p class="hint">Seules les garanties actives d’un crédit soldé sont proposées.</p>}
      @if(operation==='insurance-proposal'){<label>Crédit actif<select [(ngModel)]="insuranceCredit"><option value="">Sélectionner un crédit</option>@for(credit of insuranceCredits;track credit.reference){<option [value]="credit.reference">{{credit.reference}} · {{credit.clientName}} · Solde {{credit.outstandingPrincipal | number:'1.2-2'}} {{credit.currency}}</option>}</select></label><label>Type d’assurance configuré<select [(ngModel)]="insuranceType"><option value="">Sélectionner un type</option>@for(type of insuranceTypes;track type.insuranceType){<option [value]="type.insuranceType">{{type.displayName}} · {{type.annualPremiumRate}} % annuel</option>}</select></label><label>Capital assuré (MAD)<input type="number" min="0.01" step="0.01" [(ngModel)]="insuredCapital" required></label><p class="hint">Prime mensuelle = capital × taux annuel (%) / 1200.</p>}
      @if(operation==='insurance-consent'){<p>Proposition {{selectedInsurance?.reference}} · {{selectedInsurance?.insuranceType}}</p><label>Consentement signé (PDF, JPG ou PNG · 5 Mio maximum)<input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" (change)="uploadConsent(selectedInsurance!,$event)"></label>@for(document of consentDocumentsFor(selectedInsurance!.reference);track document.fileId){<p class="hint">Consentement signé à l’assurance · {{document.originalName}} · prêt à être rattaché</p>}<label>Document à rattacher<select [(ngModel)]="consentSelections[selectedInsurance!.reference]"><option value="">Sélectionner un consentement</option>@for(document of consentDocumentsFor(selectedInsurance!.reference);track document.fileId){<option [value]="document.fileId">{{document.originalName}}</option>}</select></label>}
      @if(operation==='topup'){<label>Crédit existant<select [(ngModel)]="selectedTopUpCredit" (ngModelChange)="onTopUpCreditChange($event)"><option value="">Sélectionner un crédit actif</option>@for(credit of topUpCredits;track credit.reference){<option [value]="credit.reference">{{credit.reference}} · {{credit.clientName}} · Solde {{credit.outstandingPrincipal | number:'1.2-2'}} {{credit.currency}}</option>}</select>@if(topUpFieldError('credit')){<small class="field-error">{{topUpFieldError('credit')}}</small>}</label><label>Nouveau dossier signé du même client<select [(ngModel)]="selectedTopUpApplication" (ngModelChange)="invalidateTopUpSimulation()"><option value="">Sélectionner un dossier éligible</option>@for(application of eligibleApplications;track application.reference){<option [value]="application.reference">{{application.reference}} · {{application.productLabel}} · {{application.requestedAmount | number:'1.2-2'}} MAD · {{application.durationMonths}} mois</option>}</select>@if(topUpFieldError('application')){<small class="field-error">{{topUpFieldError('application')}}</small>}@if(!topUpLoading && selectedTopUpCredit && eligibleApplications.length===0){<small class="hint">Aucun dossier signé éligible (statut SIGNE) n’est disponible pour ce client.</small>}</label><label>Financement demandé<input [value]="selectedApplication?.requestedAmount ?? ''" readonly></label><label>Frais (MAD)<input type="number" min="0" step="0.01" [(ngModel)]="topUpFees" (ngModelChange)="invalidateTopUpSimulation()">@if(topUpFieldError('fees')){<small class="field-error">{{topUpFieldError('fees')}}</small>}</label><label>Assurance (MAD)<input type="number" min="0" step="0.01" [(ngModel)]="topUpInsurance" (ngModelChange)="invalidateTopUpSimulation()">@if(topUpFieldError('insurance')){<small class="field-error">{{topUpFieldError('insurance')}}</small>}</label>@if(topUpLoading){<p role="status">Chargement des échéances et dossiers éligibles…</p>}@if(topUpInstallments.length){<div class="alloc-head"><div><h3>Répartition explicite par échéance</h3><p class="hint">Les montants restent modifiables manuellement pour chaque échéance.</p></div><div class="alloc-actions"><button type="button" class="secondary small-btn" (click)="fillRemainingPrincipal()">Affecter le principal restant</button><button type="button" class="secondary small-btn" (click)="fillFullBalance()">Affecter la totalité du solde</button><button type="button" class="secondary small-btn" (click)="resetAllocations()">Réinitialiser les affectations</button></div></div><div class="table-wrap topup-table-wrap"><table><thead><tr><th>Échéance</th><th>Principal restant</th><th>Intérêts restants</th><th>Principal à affecter</th><th>Intérêts à affecter</th></tr></thead><tbody>@for(row of topUpInstallments;track row.installmentNumber){<tr><td>{{row.installmentNumber}} · {{row.dueDate | date:'mediumDate'}}</td><td>{{row.principalRemaining | number:'1.2-2'}} MAD</td><td>{{row.interestRemaining | number:'1.2-2'}} MAD</td><td><input type="number" min="0" [max]="row.principalRemaining" step="0.01" [(ngModel)]="allocations[row.installmentNumber].principalAmount" (ngModelChange)="invalidateTopUpSimulation()" [attr.aria-label]="'Principal à affecter, échéance '+row.installmentNumber"></td><td><input type="number" min="0" [max]="row.interestRemaining" step="0.01" [(ngModel)]="allocations[row.installmentNumber].interestAmount" (ngModelChange)="invalidateTopUpSimulation()" [attr.aria-label]="'Intérêts à affecter, échéance '+row.installmentNumber"></td></tr>}</tbody></table></div>}<div class="financial-summary"><div><span>Principal affecté</span><strong>{{principalTotal | number:'1.2-2'}} MAD</strong></div><div><span>Intérêts affectés</span><strong>{{interestTotal | number:'1.2-2'}} MAD</strong></div><div><span>Frais</span><strong>{{(topUpFees || 0) | number:'1.2-2'}} MAD</strong></div><div><span>Assurance</span><strong>{{(topUpInsurance || 0) | number:'1.2-2'}} MAD</strong></div><div><span>Financement net</span><strong>{{topUpSimulation?.netAmount ?? 'À calculer'}} {{topUpSimulation?'MAD':''}}</strong></div></div><button type="button" class="secondary" [disabled]="topUpSaving" (click)="simulateTopUp()">{{topUpSaving?'Calcul en cours…':'Calculer le financement net'}}</button>@if(topUpFormError){<p class="field-error" role="alert">{{topUpFormError}}</p>}}
    </div><div modal-actions><button type="button" class="secondary" [disabled]="operationBusy||topUpSaving" (click)="closeOperation()">Fermer</button>@if(operation==='topup'&&canResponsibleOrAdmin&&auth.hasPermission('UC-046')){<button type="button" class="primary" [disabled]="!operationValid||operationBusy||topUpSaving" (click)="submitOperation()">{{operationSubmitLabel}}</button>}@else if(operation!=='topup'&&operation!=='insurance-consent'){<button type="button" class="primary" [disabled]="!operationValid||operationBusy||topUpSaving" (click)="submitOperation()">{{operationSubmitLabel}}</button>}@else if(operation==='insurance-consent'){<button type="button" class="primary" [disabled]="!consentSelections[selectedInsurance!.reference]||operationBusy" (click)="subscribe(selectedInsurance!)">Enregistrer le consentement</button>}</div></c360-modal-form>}
  `,
  styles: [`
    :host{display:block;min-width:0}.heading{margin-bottom:1rem}.heading h1{color:var(--text-primary);margin:.2rem 0}.heading p:last-child,.hint{color:var(--text-secondary)}.eyebrow{color:var(--primary-text);font-weight:700;font-size:.7rem;letter-spacing:.1em}
    .panel{min-width:0;background:var(--bg-surface);border:1px solid var(--border-default);border-radius:var(--radius-lg);padding:1.1rem;margin-bottom:1rem;box-shadow:var(--shadow-sm)}.panel h2,.panel h3{color:var(--text-primary);font-size:1rem}.panel h3{margin-top:1.3rem}.row{display:flex;justify-content:space-between;align-items:center;gap:1rem;padding:.85rem 0;border-top:1px solid var(--border-default)}.row p,.row small{display:block;color:var(--text-secondary);margin:.25rem 0}
    .action{display:flex;align-items:end;gap:.55rem;flex-wrap:wrap}.form-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(13rem,100%),1fr));gap:.8rem}.form-grid label,.action label,.operation-form label{display:grid;gap:.35rem;color:var(--text-secondary);font-size:.8rem}.operation-form{display:grid;gap:.85rem;min-width:0}.operation-form input:not([type=checkbox]),.operation-form select,.operation-form textarea{width:100%;min-width:0;box-sizing:border-box;padding:.55rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-primary);font:inherit}.operation-form textarea{min-height:6rem;resize:vertical}.form-grid .wide{grid-column:1/-1}
    input,select{min-width:0;padding:.55rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-primary)}button{min-height:2.4rem;padding:.55rem .8rem;border:1px solid transparent;border-radius:var(--radius-sm);background:var(--primary);color:var(--text-on-primary);font:inherit;font-weight:600;cursor:pointer}button:hover:not(:disabled){background:var(--primary-hover)}button:disabled{opacity:.5;cursor:not-allowed}.secondary{border-color:var(--border-default);background:var(--bg-surface);color:var(--text-primary)}.secondary:hover:not(:disabled){border-color:var(--border-strong);background:var(--bg-surface-subtle)}.danger{background:var(--danger);color:#fff}
    .notice{padding:.75rem;border-radius:var(--radius-sm);margin-bottom:.8rem}.error,.field-error{background:var(--danger-soft);color:var(--danger)}.success{background:var(--success-soft);color:var(--success)}.empty{color:var(--text-secondary);padding:.7rem}.hint{font-size:.85rem}.check{color:var(--text-secondary)}.check input{width:1.1rem;height:1.1rem;accent-color:var(--primary)}.table-wrap{max-width:100%;overflow:auto;margin:.75rem 0}.topup-table-wrap{max-height:16rem;border:1px solid var(--border-default);border-radius:var(--radius-sm)}.topup-table-wrap thead th{position:sticky;top:0;z-index:1;background:var(--bg-surface-subtle)}.alloc-head{display:flex;align-items:flex-end;justify-content:space-between;gap:.75rem;flex-wrap:wrap}.alloc-head h3{margin:0}.alloc-actions{display:flex;flex-wrap:wrap;gap:.45rem}.small-btn{min-height:2rem;padding:.3rem .65rem;font-size:.78rem}table{border-collapse:collapse;width:100%;font-size:.82rem}th,td{padding:.6rem;border-bottom:1px solid var(--border-default);text-align:left;white-space:nowrap}th{color:var(--text-secondary);background:var(--bg-surface-subtle)}.financial-summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(9rem,100%),1fr));gap:.75rem;margin:1rem 0}.financial-summary div{display:grid;gap:.25rem;padding:.8rem;border-radius:var(--radius-sm);background:var(--bg-surface-subtle)}.financial-summary span{font-size:.75rem;color:var(--text-secondary)}.financial-summary strong{color:var(--text-primary)}.field-error{padding:.7rem;border-radius:var(--radius-sm)}
    @media(max-width:700px){.heading{display:grid}.row{align-items:flex-start;flex-direction:column}.action{width:100%}.action label{width:100%}.panel{padding:.85rem}}
  `],
})
export class PostDisbursementPageComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(PostDisbursementApiService);
  private readonly route = inject(ActivatedRoute);

  section = 'impayes';
  loading = false;
  topUpLoading = false;
  topUpSaving = false;
  error = '';
  message = '';
  includeClosed = false;
  delinquencies: Delinquency[] = [];
  topUps: TopUp[] = [];
  releases: ReleaseRequest[] = [];
  insurances: CreditInsurance[] = [];

  topUpCredits: TopUpCreditOption[] = [];
  topUpInstallments: TopUpInstallment[] = [];
  eligibleApplications: TopUpApplicationOption[] = [];
  selectedTopUpCredit = '';
  selectedTopUpApplication = '';
  allocations: Record<number, AllocationInput> = {};
  topUpFees: number | null = null;
  topUpInsurance: number | null = null;
  topUpSimulation: TopUpSimulationResult | null = null;
  topUpFormError = '';
  topUpSubmitted = false;
  topUpDecisionReasons: Record<string, string> = {};

  releaseCredits: ReleaseCreditOption[] = [];
  selectedReleaseCredit = '';
  collateralOptions: CollateralOption[] = [];
  selectedCollateralId: number | null = null;
  releaseReason = '';
  releaseDecisionReasons: Record<string, string> = {};
  radiationReferences: Record<number,string> = {};
  radiationDates: Record<number,string> = {};
  radiationFiles: Record<number,File|undefined> = {};
  operation: 'collection'|'topup'|'topup-approve'|'topup-refuse'|'release-request'|'release-approve'|'release-refuse'|'radiation'|'insurance-proposal'|'insurance-consent'|'insurance-cancel'|null = null;
  operationBusy = false;
  operationReason = '';
  operationKind = 'RELANCE';
  selectedDelinquency: Delinquency | null = null;
  selectedTopUp: TopUp | null = null;
  selectedRelease: ReleaseRequest | null = null;
  selectedInsurance: CreditInsurance | null = null;

  insuranceCredits: InsuranceCreditOption[] = [];
  insuranceTypes: InsuranceTypeOption[] = [];
  insuranceCredit = '';
  insuranceType = '';
  insuredCapital: number | null = null;
  consentDocuments: Record<string, ConsentDocumentOption[]> = {};
  consentSelections: Record<string, string> = {};
  cancelReasons: Record<string, string> = {};

  get title(): string {
    return ({ impayes: 'Impayés et recouvrement', recharges: 'Recharges de crédit', mainlevees: 'Garanties et mainlevées', assurances: 'Assurances emprunteur' } as Record<string, string>)[this.section] ?? 'Suivi post-octroi';
  }
  get canCounselorOrHigher(): boolean { return ['conseiller', 'responsable', 'administrateur'].includes(this.auth.user?.role ?? ''); }
  get canResponsibleOrAdmin(): boolean { return ['responsable', 'administrateur'].includes(this.auth.user?.role ?? ''); }
  get operationTitle(): string { return ({ collection: 'Action de recouvrement', topup: 'Préparer une recharge', 'topup-approve': 'Valider la recharge', 'topup-refuse': 'Refuser la recharge', 'release-request': 'Demander une mainlevée', 'release-approve': 'Valider la mainlevée', 'release-refuse': 'Refuser la mainlevée', radiation: 'Enregistrer une radiation', 'insurance-proposal': 'Proposer une assurance', 'insurance-consent': 'Consentement d’assurance', 'insurance-cancel': 'Résilier l’assurance' } as const)[this.operation!] ?? '' }
  get operationSubmitLabel(): string { return ({ collection: 'Enregistrer l’action', topup: 'Enregistrer la demande', 'topup-approve': 'Confirmer la validation', 'topup-refuse': 'Confirmer le refus', 'release-request': 'Soumettre la demande', 'release-approve': 'Confirmer la validation', 'release-refuse': 'Confirmer le refus', radiation: 'Enregistrer la radiation', 'insurance-proposal': 'Calculer et proposer', 'insurance-consent': 'Enregistrer le consentement', 'insurance-cancel': 'Confirmer la résiliation' } as const)[this.operation!] ?? 'Enregistrer' }
  get operationValid(): boolean {
    if (!this.operation) return false;
    if (this.operation === 'collection') return this.selectedDelinquency?.id != null && !!this.operationReason.trim();
    if (this.operation === 'topup') return this.canResponsibleOrAdmin && this.auth.hasPermission('UC-046') && this.topUpFormValid && !!this.topUpSimulation;
    if (this.operation === 'topup-approve' || this.operation === 'topup-refuse') return !!this.selectedTopUp && !!this.operationReason.trim();
    if (this.operation === 'release-request') return this.selectedCollateralId !== null && !!this.releaseReason.trim();
    if (this.operation === 'release-approve' || this.operation === 'release-refuse') return !!this.selectedRelease && !!this.operationReason.trim();
    if (this.operation === 'radiation') return !!this.selectedRelease && !!this.radiationReferences[this.selectedRelease.id]?.trim() && !!this.radiationDates[this.selectedRelease.id] && !!this.radiationFiles[this.selectedRelease.id];
    if (this.operation === 'insurance-proposal') return !!this.insuranceCredit && !!this.insuranceType && Number(this.insuredCapital) > 0;
    if (this.operation === 'insurance-consent') return !!this.selectedInsurance && !!this.consentSelections[this.selectedInsurance.reference];
    if (this.operation === 'insurance-cancel') return !!this.selectedInsurance && !!this.operationReason.trim();
    return false;
  }
  get selectedApplication(): TopUpApplicationOption | null {
    return this.eligibleApplications.find(value => value.reference === this.selectedTopUpApplication) ?? null;
  }
  get settlementTotal(): number {
    return Object.values(this.allocations).reduce((total, value) => total + Number(value.principalAmount ?? 0) + Number(value.interestAmount ?? 0), 0);
  }
  get outstandingSettlementBalance(): number {
    return this.topUpInstallments.reduce((total, row) => total + Number(row.principalRemaining) + Number(row.interestRemaining), 0);
  }
  consentDocumentsFor(reference: string): ConsentDocumentOption[] { return this.consentDocuments[reference] ?? []; }
  topUpFieldError(field: 'credit' | 'application' | 'fees' | 'insurance'): string {
    if (!this.topUpSubmitted) return '';
    if (field === 'credit' && !this.selectedTopUpCredit) return 'Sélectionnez un crédit existant.';
    if (field === 'application' && !this.selectedTopUpApplication) return 'Sélectionnez un dossier signé éligible du même client.';
    if (field === 'fees' && (this.topUpFees === null || !Number.isFinite(this.topUpFees) || this.topUpFees < 0)) return 'Saisissez un montant de frais supérieur ou égal à zéro.';
    if (field === 'insurance' && (this.topUpInsurance === null || !Number.isFinite(this.topUpInsurance) || this.topUpInsurance < 0)) return 'Saisissez un montant d’assurance supérieur ou égal à zéro.';
    return '';
  }
  allocationFieldError(row: TopUpInstallment, part: 'principal' | 'interest'): string {
    if (!this.topUpSubmitted) return '';
    const amount = this.allocations[row.installmentNumber]?.[part === 'principal' ? 'principalAmount' : 'interestAmount'];
    const remaining = part === 'principal' ? Number(row.principalRemaining) : Number(row.interestRemaining);
    const label = part === 'principal' ? 'principal' : 'intérêts';
    if (amount === null || amount === undefined || !Number.isFinite(amount)) return `Saisissez le montant de ${label} à affecter.`;
    if (amount < 0) return `Le montant de ${label} ne peut pas être négatif.`;
    if (amount > remaining) return `Le montant dépasse le ${label} restant (${remaining.toFixed(2)} MAD).`;
    return '';
  }
  get topUpFormValid(): boolean {
    if (!this.selectedTopUpCredit || !this.selectedApplication || this.topUpFees === null || this.topUpInsurance === null
      || this.topUpFees < 0 || this.topUpInsurance < 0 || this.topUpInstallments.length === 0) return false;
    const rowsValid = this.topUpInstallments.every(row => {
      const allocation = this.allocations[row.installmentNumber];
      return allocation && allocation.principalAmount !== null && allocation.interestAmount !== null
        && allocation.principalAmount >= 0 && allocation.interestAmount >= 0
        && allocation.principalAmount <= Number(row.principalRemaining)
        && allocation.interestAmount <= Number(row.interestRemaining);
    });
    const principalTotal = Object.values(this.allocations).reduce((sum, value) => sum + Number(value.principalAmount ?? 0), 0);
    const credit = this.topUpCredits.find(value => value.reference === this.selectedTopUpCredit);
    return rowsValid && !!credit && Math.abs(principalTotal - Number(credit.outstandingPrincipal)) < 0.005 && this.settlementTotal > 0;
  }

  ngOnInit(): void {
    this.section = String(this.route.snapshot.data['section'] ?? 'impayes');
    this.load();
  }

  openOperation(operation: NonNullable<PostDisbursementPageComponent['operation']>, item?: Delinquency | TopUp | ReleaseRequest | CreditInsurance): void {
    this.operation = operation;
    this.operationReason = '';
    this.operationBusy = false;
    this.selectedDelinquency = operation === 'collection' ? item as Delinquency : null;
    this.selectedTopUp = operation === 'topup-approve' || operation === 'topup-refuse' ? item as TopUp : null;
    this.selectedRelease = operation === 'release-approve' || operation === 'release-refuse' || operation === 'radiation' ? item as ReleaseRequest : null;
    this.selectedInsurance = operation === 'insurance-consent' || operation === 'insurance-cancel' ? item as CreditInsurance : null;
    if (operation === 'release-request') { this.selectedReleaseCredit = ''; this.selectedCollateralId = null; this.releaseReason = ''; }
    if (operation === 'insurance-proposal') { this.insuranceCredit = ''; this.insuranceType = ''; this.insuredCapital = null; }
    if (operation === 'topup') { this.resetTopUpForm(); this.topUpCredits = [...this.topUpCredits]; }
  }
  closeOperation(): void { if (this.operationBusy || this.topUpSaving) return; this.operation = null; this.selectedDelinquency = null; this.selectedTopUp = null; this.selectedRelease = null; this.selectedInsurance = null; }
  submitOperation(): void {
    if (!this.operation || !this.operationValid || this.operationBusy) return;
    switch (this.operation) {
      case 'collection': if (this.selectedDelinquency?.id !== null) this.collection(this.selectedDelinquency!.id!, this.operationKind, this.operationReason); break;
      case 'topup': this.requestTopUp(); break;
      case 'topup-approve': if (this.selectedTopUp) this.decideTopUp(this.selectedTopUp, true, this.operationReason); break;
      case 'topup-refuse': if (this.selectedTopUp) this.decideTopUp(this.selectedTopUp, false, this.operationReason); break;
      case 'release-request': this.requestRelease(); break;
      case 'release-approve': if (this.selectedRelease) this.decideRelease(this.selectedRelease, true, this.operationReason); break;
      case 'release-refuse': if (this.selectedRelease) this.decideRelease(this.selectedRelease, false, this.operationReason); break;
      case 'radiation': if (this.selectedRelease) this.recordRadiation(this.selectedRelease); break;
      case 'insurance-proposal': this.proposeInsurance(); break;
      case 'insurance-cancel': if (this.selectedInsurance) { this.cancelReasons[this.selectedInsurance.reference] = this.operationReason; this.cancel(this.selectedInsurance); } break;
      case 'insurance-consent': if (this.selectedInsurance) this.subscribe(this.selectedInsurance); break;
    }
  }

  load(): void {
    this.loading = true;
    this.error = '';
    if (this.section === 'impayes' || this.section === 'recharges' || this.section === 'mainlevees' || this.section === 'assurances') {
      this.loading = false;
    } else {
      forkJoin({
        credits: this.api.insuranceCredits(),
        types: this.api.insuranceTypes(),
        insurances: this.auth.hasPermission('UC-071') ? this.api.insurances() : of([]),
      }).subscribe({
        next: value => { this.insuranceCredits = value.credits; this.insuranceTypes = value.types; this.insurances = value.insurances; this.loading = false; this.loadConsentOptions(); },
        error: error => this.failAndStop(error),
      });
    }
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
    const applications$ = this.auth.hasPermission('UC-045') ? this.api.eligibleApplications(reference) : of([]);
    forkJoin({ installments: this.api.topUpInstallments(reference), applications: applications$ }).subscribe({
      next: result => {
        this.topUpInstallments = result.installments;
        this.eligibleApplications = result.applications;
        this.allocations = Object.fromEntries(result.installments.map(row => [row.installmentNumber, { principalAmount: null, interestAmount: null }]));
        this.topUpLoading = false;
      }, error: error => { this.topUpLoading = false; this.fail(error); },
    });
  }

  get principalTotal(): number {
    return this.topUpInstallments.reduce((total, row) => total + Number(this.allocations[row.installmentNumber]?.principalAmount ?? 0), 0);
  }
  get interestTotal(): number {
    return this.topUpInstallments.reduce((total, row) => total + Number(this.allocations[row.installmentNumber]?.interestAmount ?? 0), 0);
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
  invalidateTopUpSimulation(): void { this.topUpSimulation = null; this.topUpFormError = ''; }

  collection(id: number, kind: string, reason: string): void {
    if (!this.canCounselorOrHigher || !this.auth.hasPermission('UC-044')) return;
    if (!reason.trim()) { this.failMessage('Le motif de l’action est obligatoire.'); return; }
    this.run(this.api.collectionAction(id, kind, reason.trim()), 'Action de recouvrement enregistrée.');
  }

  simulateTopUp(): void {
    if (!this.validateTopUp()) return;
    this.topUpSaving = true;
    this.api.simulateTopUp(this.topUpPayload()).subscribe({
      next: value => { this.topUpSimulation = value; this.message = 'Financement net calculé par le serveur.'; this.error = ''; this.topUpSaving = false; },
      error: error => { this.topUpSaving = false; this.fail(error); },
    });
  }

  requestTopUp(): void {
    if (!this.canResponsibleOrAdmin || !this.auth.hasPermission('UC-046')) return;
    if (!this.validateTopUp()) return;
    if (!this.topUpSimulation) { this.topUpFormError = 'Calculez le financement net avant d’enregistrer la demande.'; return; }
    this.topUpSaving = true;
    this.api.requestTopUp(this.topUpPayload()).subscribe({
      next: () => { this.topUpSaving = false; this.closeOperation(); this.message = 'Demande de recharge enregistrée.'; this.resetTopUpForm(); this.load(); },
      error: error => { this.topUpSaving = false; this.fail(error); },
    });
  }

  decideTopUp(value: TopUp, approve: boolean, reason: string): void {
    if (!this.canResponsibleOrAdmin || !this.auth.hasPermission(approve ? 'UC-047' : 'UC-048')) return;
    if (!reason.trim()) { this.failMessage('Le motif de décision est obligatoire.'); return; }
    this.run(this.api.decideTopUp(value.reference, approve, reason.trim()), 'Décision enregistrée.');
  }
  executeTopUp(value: TopUp): void { if (!this.canResponsibleOrAdmin || !this.auth.hasPermission('UC-049')) return; this.run(this.api.executeTopUp(value.reference), 'Recharge simulée exécutée; le nouveau crédit est mis en place.'); }

  onReleaseCreditChange(reference: string): void {
    this.selectedReleaseCredit = reference;
    this.collateralOptions = [];
    this.selectedCollateralId = null;
    if (!reference) return;
    this.api.collaterals(reference).subscribe({ next: value => this.collateralOptions = value, error: error => this.fail(error) });
  }
  requestRelease(): void {
    if (!this.canCounselorOrHigher || !this.auth.hasPermission('UC-050')) return;
    if (this.selectedCollateralId === null || !this.releaseReason.trim()) { this.failMessage('Sélectionnez une garantie et saisissez le motif.'); return; }
    this.run(this.api.requestRelease(this.selectedCollateralId, this.releaseReason.trim()), 'Demande de mainlevée enregistrée.');
  }
  decideRelease(value: ReleaseRequest, approve: boolean, reason: string): void {
    if (!this.canResponsibleOrAdmin || !this.auth.hasPermission(approve ? 'UC-051' : 'UC-052')) return;
    if (!reason.trim()) { this.failMessage('Le motif de décision est obligatoire.'); return; }
    this.run(this.api.decideRelease(value.reference, approve, reason.trim()), 'Décision de mainlevée enregistrée.');
  }
  deliver(value: ReleaseRequest): void { if (!this.canResponsibleOrAdmin || !this.auth.hasPermission('UC-053')) return; this.run(this.api.deliverRelease(value.reference), 'Certificat de mainlevée délivré.'); }
  selectRadiationFile(value:ReleaseRequest,event:Event):void{this.radiationFiles[value.id]=(event.target as HTMLInputElement).files?.[0];}
  recordRadiation(value:ReleaseRequest):void{const file=this.radiationFiles[value.id];const reference=this.radiationReferences[value.id]?.trim();const date=this.radiationDates[value.id];if(!file||!reference||!date||!this.auth.hasPermission('UC-078'))return;this.run(this.api.recordRadiation(value.reference,reference,date,file),'Suivi de radiation externe enregistré.');}
  releaseDelayDays(value:ReleaseRequest):number{const start=new Date(value.createdAt).getTime();const end=value.deliveredAt?new Date(value.deliveredAt).getTime():Date.now();return Math.max(0,Math.floor((end-start)/86400000));}
  downloadCertificate(value: ReleaseRequest): void {
    if (!value.certificateAvailable || !this.auth.hasPermission('UC-072')) return;
    this.api.releaseCertificate(value.reference).subscribe({ next: blob => {
      const url = URL.createObjectURL(blob); const anchor = document.createElement('a');
      anchor.href = url; anchor.download = `${value.reference}-certificat.pdf`; anchor.click(); URL.revokeObjectURL(url);
    }, error: error => this.fail(error) });
  }

  proposeInsurance(): void {
    if (!this.canCounselorOrHigher || !this.auth.hasPermission('UC-054')) return;
    if (!this.insuranceCredit || !this.insuranceType || !this.insuredCapital || this.insuredCapital <= 0) { this.failMessage('Sélectionnez un crédit, un type configuré et saisissez un capital assuré positif.'); return; }
    this.run(this.api.proposeInsurance(this.insuranceCredit, this.insuranceType, this.insuredCapital), 'Proposition d’assurance calculée.');
  }
  subscribe(value: CreditInsurance): void {
    if (!this.canCounselorOrHigher || !this.auth.hasPermission('UC-055')) return;
    const fileId = this.consentSelections[value.reference];
    if (!fileId) { this.failMessage('Importez le consentement signé de cette proposition avant la souscription.'); return; }
    this.run(this.api.subscribeInsurance(value.reference, fileId), 'Consentement enregistré et assurance souscrite.');
  }
  uploadConsent(value: CreditInsurance, event: Event): void {
    if (!this.canCounselorOrHigher || !this.auth.hasPermission('UC-055')) return;
    const input=event.target as HTMLInputElement;
    const file=input.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { this.failMessage('Le consentement doit faire 5 Mio maximum.'); input.value=''; return; }
    this.error=''; this.message=''; this.operationBusy=true;
    this.api.uploadInsuranceConsent(value.reference,file).subscribe({
      next: document => {
        this.operationBusy=false;
        this.consentDocuments={...this.consentDocuments,[value.reference]:[document]};
        this.consentSelections={...this.consentSelections,[value.reference]:document.fileId};
        this.message='Consentement signé importé et rattaché à la proposition.';
        input.value='';
      }, error: error => { this.operationBusy=false; this.fail(error); },
    });
  }
  activate(value: CreditInsurance): void { if (!this.canResponsibleOrAdmin || !this.auth.hasPermission('UC-056')) return; this.run(this.api.activateInsurance(value.reference), 'Assurance activée.'); }
  cancel(value: CreditInsurance): void {
    if (!this.canResponsibleOrAdmin || !this.auth.hasPermission('UC-057')) return;
    const reason = this.cancelReasons[value.reference]?.trim();
    if (!reason) { this.failMessage('Le motif de résiliation est obligatoire.'); return; }
    this.run(this.api.cancelInsurance(value.reference, reason), 'Assurance résiliée.');
  }

  private loadConsentOptions(): void {
    if (!this.auth.hasPermission('UC-055')) return;
    for (const insurance of this.insurances.filter(value => value.status === 'PROPOSEE')) {
      this.api.consentDocuments(insurance.reference).subscribe({
        next: documents => {
          this.consentDocuments = { ...this.consentDocuments, [insurance.reference]: documents };
          if (documents.length === 1) this.consentSelections = { ...this.consentSelections, [insurance.reference]: documents[0].fileId };
        },
        error: error => this.fail(error),
      });
    }
  }
  private validateTopUp(): boolean {
    this.topUpSubmitted = true;
    this.topUpFormError = '';
    if (!this.selectedTopUpCredit) this.topUpFormError = 'Sélectionnez le crédit à recharger.';
    else if (!this.selectedTopUpApplication) this.topUpFormError = 'Sélectionnez un nouveau dossier signé du même client.';
    else if (this.topUpFees === null || this.topUpInsurance === null || this.topUpFees < 0 || this.topUpInsurance < 0) this.topUpFormError = 'Saisissez des frais et une assurance égaux ou supérieurs à zéro.';
    else if (this.topUpInstallments.length === 0) this.topUpFormError = 'Aucune échéance restante n’est disponible pour ce crédit.';
    else if (!this.topUpFormValid) this.topUpFormError = 'Les allocations doivent être renseignées, respecter les soldes restants et solder exactement le principal.';
    return !this.topUpFormError;
  }
  private topUpPayload(): PostTopUpRequest {
    const application = this.selectedApplication!;
    return {
      creditReference: this.selectedTopUpCredit,
      newApplicationReference: application.reference,
      newFinancingAmount: Number(application.requestedAmount),
      feesAmount: Number(this.topUpFees),
      insuranceAmount: Number(this.topUpInsurance),
      settlementAllocations: this.topUpInstallments.map(row => ({
        installmentNumber: row.installmentNumber,
        principalAmount: Number(this.allocations[row.installmentNumber].principalAmount),
        interestAmount: Number(this.allocations[row.installmentNumber].interestAmount),
      })).filter(value => value.principalAmount > 0 || value.interestAmount > 0),
    };
  }
  private resetTopUpForm(): void {
    this.selectedTopUpCredit = ''; this.selectedTopUpApplication = ''; this.topUpInstallments = []; this.eligibleApplications = [];
    this.allocations = {}; this.topUpFees = null; this.topUpInsurance = null; this.topUpSimulation = null; this.topUpSubmitted = false;
  }
  private run<T>(source: import('rxjs').Observable<T>, success: string): void {
    this.error = ''; this.message = '';
    this.operationBusy = true;
    source.subscribe({ next: () => { this.operationBusy = false; this.closeOperation(); this.message = success; this.load(); }, error: error => { this.operationBusy = false; this.fail(error); } });
  }
  private failAndStop(error: unknown): void { this.loading = false; this.fail(error); }
  private failMessage(message: string): void { this.error = message; this.message = ''; }
  private fail(error: unknown): void {
    this.message = '';
    this.error = error instanceof HttpErrorResponse && typeof error.error?.message === 'string'
      ? error.error.message : 'La requête post-octroi a échoué. Réessayez ou contactez votre administrateur.';
  }
}
