import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Subscription } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AnalysisApiService, AnalysisDashboard, DecisionAuthorization } from '../../core/services/analysis-api.service';
import { DossierDetail, DossierPage, DossierSummary, DossierApiService } from '../../core/services/dossier-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { DossierContractSignaturesComponent } from './dossier-contract-signatures.component';
import { DossierDetailSection, DossierDetailSectionsComponent } from './dossier-detail-sections.component';
import { GuaranteeApiService, GuaranteeRecord } from '../../core/services/guarantee-api.service';
import { ToastComponent } from '../../shared/ui/ui-primitives.component';
import { FilterBarComponent } from '../../shared/ui/ui-data.component';
import { ConfirmDialogComponent, ModalFormComponent } from '../../shared/ui/ui-dialog.component';

@Component({
  selector: 'c360-analysis-workspace', standalone: true,
  imports: [FormsModule, RouterLink, DatePipe, DecimalPipe, DossierContractSignaturesComponent, DossierDetailSectionsComponent, ToastComponent, FilterBarComponent, ModalFormComponent, ConfirmDialogComponent],
  template: `
    @if (reference) {
      <section class="heading"><div><p class="eyebrow">INSTRUCTION DU CRÉDIT</p><h1>{{ detail?.reference }} · {{ detail?.client?.firstName }} {{ detail?.client?.lastName }}</h1><p>{{ detail?.productLabel }} · {{ detail ? statusLabel(detail.status) : '' }}</p></div><div class="actions">@if (auth.hasPermission('UC-077')) { <a class="secondary" [routerLink]="['/dossiers',reference,'garanties']">Garanties</a> }<a class="secondary" [routerLink]="backPath">Retour</a></div></section>
      @if (loading) { <p class="state" role="status">Chargement du dossier…</p> }
      @if (error) { <p class="notice error" role="alert">{{ error }}</p> }
      @if (success) { <c360-toast [message]="success" tone="success" (dismiss)="success=''" /> }
      @if (detail) {
        <c360-dossier-detail-sections [sections]="detailSections" [activeId]="activeDetailSection" (activeIdChange)="activeDetailSection=$event" />
        @if (activeDetailSection === 'dossier-information') { <section class="cards" id="dossier-information"><article class="panel"><span>Montant demandé</span><strong>{{ detail.requestedAmount | number:'1.2-2' }} MAD</strong></article><article class="panel"><span>Durée</span><strong>{{ detail.durationMonths }} mois</strong></article><article class="panel"><span>Revenu net mensuel</span><strong>{{ detail.monthlyIncome | number:'1.2-2' }} MAD</strong></article><article class="panel"><span>Charges mensuelles</span><strong>{{ detail.monthlyCharges | number:'1.2-2' }} MAD</strong></article><article class="panel"><span>Taux nominal annuel</span><strong>{{ detail.annualRate }} %</strong></article><article class="panel"><span>Produit figé</span><strong>{{ detail.productLabel }} · v{{ detail.productVersion }}</strong></article></section> }
        @if (activeDetailSection === 'dossier-documents') {
          @if (detail.status === 'COMPLEMENT_REQUIS' && canCloseComplement && (isSupervisor || mine) && latestComplement; as lead) {
            <section class="panel review-panel" aria-label="Complément à vérifier">
              <div class="review-top">
                <div class="review-head">
                  <svg class="review-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m9 15 2 2 4-4"/></svg>
                  <h2>Complément à vérifier</h2>
                  <span class="badge" [class.info]="lead.status==='REPONDU'" [class.warn]="lead.status==='EN_ATTENTE'" [class.good]="lead.status!=='EN_ATTENTE' && lead.status!=='REPONDU'">{{ statusLabel(lead.status) }}</span>
                  <small class="review-date">{{ lead.requestedAt | date:'short' }}</small>
                </div>
                @if (lead.status === 'REPONDU') {
                  <button class="primary btn-icon" type="button" [disabled]="saving" (click)="closeComplement(lead.id)">
                    <svg class="btn-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>
                    <span>Clôturer et remettre en file</span>
                  </button>
                }
              </div>
              @for (item of detail.complements; track item.id) {
                <article class="review-body">
                  <div class="review-cols">
                    <div class="review-col">
                      <span class="col-label">Demande de l’analyste</span>
                      <p>{{ item.reason }}</p>
                    </div>
                    <div class="review-col">
                      <span class="col-label">Réponse du conseiller</span>
                      <p>{{ item.responseText || 'Réponse en attente' }}</p>
                    </div>
                  </div>
                  @if (item.requirementIds.length) {
                    <div class="req-chips">
                      @for (reqId of item.requirementIds; track reqId) {
                        <span class="req-chip">{{ requirementLabel(reqId) }}</span>
                      }
                    </div>
                  }
                </article>
              }
            </section>
          }
          <section class="panel" id="dossier-documents"><div class="section-head"><div><p class="eyebrow">PIÈCES JUSTIFICATIVES</p><h2>Consultation sécurisée</h2></div></div>
            @for (req of detail.requirements; track req.id) {
              <div class="row doc-row" [class.is-review-target]="isConcernedByComplement(req.id)">
                <div class="doc-row-info">
                  <svg class="doc-row-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>
                  <div>
                    <strong>{{ req.label }}</strong>
                    <div class="doc-meta">
                      <small>{{ req.required ? 'Obligatoire' : 'Facultative' }}</small>
                      @if (isConcernedByComplement(req.id)) {
                        <span class="badge info">À vérifier</span>
                      } @else if (req.complete) {
                        <span class="badge good">Reçue</span>
                      } @else if (req.required) {
                        <span class="badge warn">Obligatoire manquante</span>
                      } @else {
                        <span class="badge neutral">Facultative manquante</span>
                      }
                    </div>
                  </div>
                </div>
                <div class="doc-list">
                  @for (doc of req.documents; track doc.id) {
                    @if (auth.hasPermission('UC-017')) {
                      <div class="doc-file">
                        <span class="doc-filename">{{ doc.originalName }}</span>
                        <button class="icon-dl" type="button" [title]="'Télécharger ' + doc.originalName" [attr.aria-label]="'Télécharger ' + doc.originalName" (click)="download(doc.id, doc.originalName)">
                          <svg class="dl-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>
                        </button>
                      </div>
                    }
                  }
                </div>
              </div>
            }
            @if (!detail.requirements.length) { <p class="empty">Aucune exigence documentaire n'est associée à ce dossier.</p> }
          </section>
        }
        @if (activeDetailSection === 'dossier-analysis' && detail.status === 'EN_COURS' && canAnalyze && (isSupervisor || mine)) {
          <section class="panel" id="dossier-analysis">
            <p class="eyebrow">ANALYSE FINANCIÈRE</p>
            <h2>Solvabilité calculée</h2>
            @if (latestAnalysis) {
              <div class="kpi-grid">
                <article class="kpi-card"><span>Taux d’endettement</span><strong>{{ latestAnalysis.debtRatio | number:'1.2-2':'fr-FR' }} %</strong></article>
                <article class="kpi-card"><span>Mensualité estimée</span><strong>{{ latestAnalysis.estimatedMonthlyPayment | number:'1.2-2':'fr-FR' }} MAD</strong></article>
                <article class="kpi-card"><span>Capacité de remboursement</span><strong>{{ latestAnalysis.repaymentCapacity | number:'1.2-2':'fr-FR' }} MAD</strong></article>
                <article class="kpi-card" [class.kpi-ok]="latestAnalysis.eligible" [class.kpi-ko]="!latestAnalysis.eligible"><span>Éligibilité calculée</span><strong>{{ latestAnalysis.eligible ? 'Éligible' : 'Non éligible' }}</strong></article>
              </div>
            }
            <div class="obs-section">
              <div class="obs-head">
                <h3>Observations de l’analyste</h3>
                <button class="icon-edit" type="button" title="Rédiger les observations" aria-label="Rédiger les observations" (click)="analysisFormOpen=true">
                  <svg class="btn-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z"/></svg>
                </button>
              </div>
              @if (observations.trim()) {
                <p class="obs-box">{{ observations }}</p>
              } @else {
                <p class="obs-empty">Aucune observation renseignée pour le moment.</p>
              }
            </div>
            <div class="actions">
              @if (auth.hasPermission('UC-022')) {
                <button class="secondary btn-icon" type="button" [disabled]="saving" (click)="releaseConfirmOpen=true">
                  <svg class="btn-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"/></svg>
                  <span>Libérer le dossier</span>
                </button>
              }
              <button class="primary btn-icon btn-green" type="button" [disabled]="saving || !latestAnalysis" (click)="completeAnalysis()">
                <svg class="btn-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>
                <span>Terminer l’analyse</span>
              </button>
            </div>
          </section>
          <c360-confirm-dialog [open]="releaseConfirmOpen" title="Libérer le dossier ?" message="Le dossier sera remis dans la file d’attente des dossiers à traiter." confirmLabel="Libérer" [busy]="saving" (cancel)="releaseConfirmOpen=false" (confirm)="confirmRelease()" />
          @if (auth.hasPermission('UC-025')) {
            <section class="panel complement-bar">
              <div>
                <p class="eyebrow">DEMANDE DE COMPLÉMENT</p>
                <h3>Informations à compléter</h3>
                <p class="bar-desc">Choisissez les pièces et précisez les informations attendues.</p>
              </div>
              <button class="secondary btn-icon btn-orange-outline" type="button" (click)="complementFormOpen=true">
                <svg class="btn-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M9 15h6"/><path d="M12 18v-6"/></svg>
                <span>Préparer une demande</span>
              </button>
            </section>
          }
        }
        @if (activeDetailSection === 'dossier-analysis' && detail.status !== 'EN_COURS' && auth.hasPermission('UC-023') && detail.analyses.length) {
          <section class="panel" id="dossier-analysis">
            <p class="eyebrow">ANALYSE FINANCIÈRE</p>
            <h2>Résultat de la dernière analyse</h2>
            @for (item of detail.analyses; track item.id) {
              <article class="analysis-report">
                <div class="report-head">
                  <strong>Révision {{ item.revisionNumber }}</strong>
                  <span class="badge" [class.good]="item.completed" [class.info]="!item.completed">{{ item.completed ? 'Terminée' : 'En cours' }}</span>
                  <small class="report-date">{{ item.analyzedAt | date:'short' }}</small>
                </div>
                <div class="kpi-grid">
                  <article class="kpi-card"><span>Taux d’endettement</span><strong>{{ item.debtRatio | number:'1.2-2':'fr-FR' }} %</strong></article>
                  <article class="kpi-card"><span>Mensualité estimée</span><strong>{{ item.estimatedMonthlyPayment | number:'1.2-2':'fr-FR' }} MAD</strong></article>
                  <article class="kpi-card"><span>Capacité de remboursement</span><strong>{{ item.repaymentCapacity | number:'1.2-2':'fr-FR' }} MAD</strong></article>
                  <article class="kpi-card" [class.kpi-ok]="item.eligible" [class.kpi-ko]="!item.eligible"><span>Éligibilité calculée</span><strong>{{ item.eligible ? 'Éligible' : 'Non éligible' }}</strong></article>
                </div>
                <div class="obs-section">
                  <div class="obs-head"><h3>Observations de l’analyste</h3></div>
                  @if (item.observations?.trim()) {
                    <p class="obs-box">{{ item.observations }}</p>
                  } @else {
                    <p class="obs-empty">Aucune observation renseignée.</p>
                  }
                </div>
              </article>
            }
          </section>
        }
        @if (activeDetailSection === 'dossier-decisions' && detail.status !== 'EN_ATTENTE_DECISION' && auth.hasPermission('UC-028') && detail.decisions.length) { <section class="panel" id="dossier-decisions"><p class="eyebrow">DÉCISIONS</p><h2>Historique des décisions</h2>@for (item of detail.decisions; track item.id) { <div class="row"><strong>{{ statusLabel(item.type) }}</strong><span>{{ item.decidedAt | date:'short' }} · {{ item.authorizationSnapshotAmount }} {{ item.currencyCode }}</span></div> }</section> }
        @if (activeDetailSection === 'dossier-decisions' && detail.status === 'EN_ATTENTE_DECISION' && auth.hasPermission('UC-028')) {
          <section class="panel" id="dossier-decisions">
            <div class="decision-top">
              <div>
                <p class="eyebrow">DÉCISION ET HABILITATION</p>
                <h2>Autorisation financière</h2>
              </div>
              @if (authorization) {
                <span class="auth-badge" [class.is-ok]="authorization.authorized" [class.is-ko]="!authorization.authorized">
                  @if (authorization.authorized) {
                    <svg class="btn-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>
                    <span>Habilitation suffisante</span>
                  } @else {
                    <svg class="btn-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>
                    <span>Habilitation insuffisante</span>
                  }
                </span>
              }
            </div>

            @if (authorization) {
              <p class="auth-reason">
                {{ authorization.reason }}
                @if (!authorization.authorized && authorization.requiredRole) {
                  <strong> Rôle requis selon les habilitations actives : {{ authorization.requiredRole }}.</strong>
                }
              </p>
              <div class="kpi-grid">
                <article class="kpi-card"><span>Montant demandé</span><strong>{{ detail.requestedAmount | number:'1.2-2':'fr-FR' }} MAD</strong></article>
                <article class="kpi-card"><span>Plafond ({{ authorization.currentRole }})</span><strong>{{ authorization.maximumAmount !== null ? (authorization.maximumAmount | number:'1.2-2':'fr-FR') + ' MAD' : '—' }}</strong></article>
                @if (latestAnalysis) {
                  <article class="kpi-card" [class.kpi-ok]="latestAnalysis.eligible" [class.kpi-ko]="!latestAnalysis.eligible"><span>Analyse · révision {{ latestAnalysis.revisionNumber }}</span><strong>{{ latestAnalysis.eligible ? 'Éligible' : 'Non éligible' }}</strong></article>
                }
              </div>
              @if (authorizationProgressPercent !== null) {
                <div class="auth-progress">
                  <div class="auth-progress-label"><span>Utilisation du plafond</span><strong>{{ authorizationProgressPercent }} %</strong></div>
                  <div class="auth-track"><div class="auth-fill" [class.over]="!authorization.authorized" [style.width.%]="authorizationProgressPercent > 100 ? 100 : authorizationProgressPercent"></div></div>
                </div>
              }
            }

            <div class="actions">
              @if (auth.hasPermission('UC-033') && authorization?.requiredRole) {
                <button class="secondary" type="button" [disabled]="saving" (click)="escalate()">Transmettre au niveau supérieur</button>
              }
              @if (auth.hasPermission('UC-030')) {
                <button class="danger btn-icon" type="button" (click)="refusalFormOpen=true">
                  <svg class="btn-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/></svg>
                  <span>Refuser le dossier</span>
                </button>
              }
              @if (canDecide && isSupervisorOrAnalyst && auth.hasPermission('UC-029') && latestAnalysis?.eligible) {
                <button class="primary btn-icon" type="button" (click)="decisionFormOpen=true">
                  <svg class="btn-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>
                  <span>Préparer la validation</span>
                </button>
              }
            </div>
          </section>
        }
        @if (activeDetailSection === 'dossier-contract') { <c360-dossier-contract-signatures [reference]="reference" [status]="detail.status" (statusChanged)="onStatusChange($event)" (refreshRequested)="loadDetail()" /> }
        @if(analysisFormOpen){<c360-modal-form [open]="analysisFormOpen" title="Observations d’analyse" eyebrow="Instruction" [busy]="saving" (dismiss)="analysisFormOpen=false"><label modal-body class="modal-field">Observations<textarea name="observations" [(ngModel)]="observations" maxlength="10000" rows="6"></textarea></label><div modal-actions><button type="button" class="secondary" [disabled]="saving" (click)="analysisFormOpen=false">Annuler</button><button type="button" class="primary" [disabled]="saving" (click)="saveAnalysis()">Enregistrer l’analyse</button></div></c360-modal-form>}
        @if(complementFormOpen){<c360-modal-form [open]="complementFormOpen" title="Demander un complément" eyebrow="Instruction" [busy]="saving" (dismiss)="complementFormOpen=false"><div modal-body class="modal-form"><label>Motif et informations attendues<textarea name="complementReason" [(ngModel)]="complementReason" maxlength="2000" rows="4" required></textarea></label><fieldset><legend>Pièces à compléter</legend><div class="checks">@for(req of detail.requirements;track req.id){<label><input type="checkbox" [checked]="selectedRequirements.has(req.id)" (change)="toggleRequirement(req.id,$event)">{{req.label}}</label>}</div></fieldset></div><div modal-actions><button type="button" class="secondary" [disabled]="saving" (click)="complementFormOpen=false">Annuler</button><button type="button" class="primary" [disabled]="saving||!complementReason.trim()" (click)="askComplement()">Envoyer la demande</button></div></c360-modal-form>}
        @if(decisionFormOpen){<c360-modal-form [open]="decisionFormOpen" title="Valider le dossier" eyebrow="Décision financière" size="lg" [busy]="saving" (dismiss)="decisionFormOpen=false"><div modal-body class="modal-form"><div class="form-grid"><label>Montant accordé (MAD)<input type="number" min="0.01" step="0.01" [(ngModel)]="approvedAmount"></label><label>Durée accordée (mois)<input type="number" min="1" step="1" [(ngModel)]="approvedDuration"></label><label>Taux nominal annuel (%)<input type="number" min="0" step="0.000001" [(ngModel)]="approvedRate"></label></div>@if(canSelectGuarantees&&selectableGuarantees.length){<fieldset class="guarantee-selection"><legend>Garanties exigées par cette décision</legend><p>Rattachez les garanties évaluées à la présente décision.</p>@for(guarantee of selectableGuarantees;track guarantee.id){<div class="guarantee-choice"><label><input type="checkbox" [checked]="selectedGuarantees.has(guarantee.id)" (change)="toggleGuarantee(guarantee.id,$event)">{{guarantee.type}} · {{guarantee.designation}} · {{guarantee.estimatedValue}} MAD</label>@if(selectedGuarantees.has(guarantee.id)){<label>Montant garanti (MAD)<input type="number" min="0.01" step="0.01" [(ngModel)]="guaranteeAmounts[guarantee.id]"></label>}</div>}</fieldset>}</div><div modal-actions><button type="button" class="secondary" [disabled]="saving" (click)="decisionFormOpen=false">Annuler</button><button type="button" class="primary" [disabled]="saving||!authorization?.authorized||!validGuaranteeAmounts" (click)="decide('valider')">Valider selon habilitation</button></div></c360-modal-form>}
        @if(refusalFormOpen){<c360-modal-form [open]="refusalFormOpen" title="Motiver le refus" eyebrow="Décision financière" [busy]="saving" (dismiss)="refusalFormOpen=false"><label modal-body class="modal-field">Motif du refus<textarea [(ngModel)]="decisionReason" maxlength="2000" rows="4" required></textarea></label><div modal-actions><button type="button" class="secondary" [disabled]="saving" (click)="refusalFormOpen=false">Annuler</button><button type="button" class="danger" [disabled]="saving||!decisionReason.trim()" (click)="decide('refuser')">Confirmer le refus</button></div></c360-modal-form>}
        @if (activeDetailSection === 'dossier-history') { <section class="panel" id="dossier-history"><p class="eyebrow">TRAÇABILITÉ</p><h2>Analyses et décisions</h2>@for (item of detail.analyses; track item.id) { <div class="row"><strong>Analyse · révision {{ item.revisionNumber }}</strong><span>{{ item.analyzedAt | date:'short' }} · {{ item.completed ? 'Terminée' : 'En cours' }} · {{ item.eligible ? 'Éligible' : 'Non éligible' }}</span></div> }@for (item of detail.decisions; track item.id) { <div class="row"><strong>{{ statusLabel(item.type) }}</strong><span>{{ item.decidedAt | date:'short' }} · {{ item.authorizationSnapshotAmount }} {{ item.currencyCode }}</span></div> }@for (item of detail.statusHistory; track $index) { <div class="row"><strong>{{ item.actionCode }}</strong><span>{{ item.newStatus }} · {{ item.occurredAt | date:'short' }}</span></div> }@if (!detail.analyses.length && !detail.decisions.length && !detail.statusHistory.length) { <p class="empty">Aucun événement à afficher.</p> }</section> }
        <p class="footnote">Chaque mutation exige la version courante du dossier. Le serveur vérifie les permissions, l'affectation, l'état et les habilitations financières.</p>
      }
    } @else {
      <section class="heading"><div><p class="eyebrow">ESPACE {{ isSupervisor ? 'RESPONSABLE' : 'ANALYSTE' }}</p><h1>{{ view === 'dashboard' ? (isSupervisor ? 'Pilotage de la supervision' : 'Pilotage de l’instruction') : view === 'queue' ? (isSupervisor ? 'File à superviser' : 'Dossiers à traiter') : view === 'decisions' ? 'Décisions en attente' : (isSupervisor ? 'Dossiers supervisés' : 'Mes dossiers affectés') }}</h1><p>{{ isSupervisor ? 'Indicateurs et dossiers dans le périmètre de supervision.' : 'Indicateurs et dossiers affectés à votre activité d’analyse.' }}</p></div></section>
      @if (error) { <p class="notice error" role="alert">{{ error }}</p> }
      @if (view === 'dashboard') { @if (loading) { <p class="state" role="status">Chargement…</p> } @else if (dashboard) { <section class="cards"><article class="panel"><span>Dossiers non affectés</span><strong>{{ dashboard.unassigned }}</strong><a routerLink="/analyses/a-traiter">{{ isSupervisor ? 'Superviser la file' : 'Ouvrir la file' }}</a></article><article class="panel"><span>{{ isSupervisor ? 'Dossiers affectés à superviser' : 'Dossiers affectés à mon portefeuille' }}</span><strong>{{ dashboard.assignedToMe }}</strong><a routerLink="/analyses/mes-dossiers">{{ isSupervisor ? 'Consulter le portefeuille' : 'Mes dossiers' }}</a></article><article class="panel"><span>{{ isSupervisor ? 'Compléments en attente de contrôle' : 'Compléments à vérifier' }}</span><strong>{{ dashboard.awaitingComplement }}</strong></article></section><section class="panel data-distribution"><h2>Répartition par statut</h2><ul class="distribution-list">@for (entry of statusEntries; track entry[0]) { <li><div><span>{{ statusLabel(entry[0]) }}</span><strong>{{ entry[1] }}</strong></div><progress [max]="statusMax" [value]="entry[1]" [attr.aria-label]="statusLabel(entry[0]) + ' : ' + entry[1] + ' dossiers'"></progress></li> }</ul></section> } }
      @else { <section class="panel list-panel"><c360-filter-bar searchPlaceholder="R&#233;f&#233;rence, client ou CIN" filterLabel="Statut" [options]="statusFilterOptions" [queryValue]="query" [filterValue]="status" (apply)="applyListFilters($event)" />
        @if (loading) { <p class="state loading-state" role="status">Chargement des dossiers…</p> } @else if (page && page.content.length === 0) { <p class="empty">Aucun dossier à afficher.</p> } @else if (page) { <div class="table-wrap"><table><thead><tr><th>Référence</th><th>Client</th><th>Produit</th><th>Montant</th><th>Statut</th><th>Mis à jour</th><th></th></tr></thead><tbody>@for (item of page.content; track item.id) { <tr><td>{{ item.reference }}</td><td>{{ item.clientName }}</td><td>{{ item.productLabel }}</td><td>{{ item.requestedAmount | number:'1.2-2' }} MAD</td><td>{{ statusLabel(item.status) }}</td><td>{{ item.updatedAt | date:'short' }}</td><td>@if (view === 'queue' && auth.hasPermission('UC-021')) { <button class="secondary" type="button" [disabled]="saving" (click)="take(item)">Prendre en charge</button> } @else { <a [routerLink]="['/analyses/dossier',item.reference]" [queryParams]="{ from: view }">Consulter</a> }</td></tr> }</tbody></table></div> }
      </section> }
    }
  `,
  styles: [`:host{display:block;min-width:0}.heading,.section-head{display:flex;align-items:center;justify-content:space-between;gap:1rem;margin-bottom:1rem}.heading h1{margin:.3rem 0;color:var(--text-primary)}.heading p:last-child{margin:0;color:var(--text-secondary)}.eyebrow{margin:0;color:var(--primary-text);font-size:.7rem;font-weight:700;letter-spacing:.1em}.panel{min-width:0;margin:0 0 1rem;padding:1.2rem;border:1px solid var(--border-default);border-radius:var(--radius-lg);background:var(--bg-surface);box-shadow:var(--shadow-sm)}.panel h2{margin:.3rem 0 1rem;color:var(--text-primary);font-size:1.15rem}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(10rem,100%),1fr));gap:.8rem;margin-bottom:1rem}.cards>.panel,.cards>div{display:grid;gap:.35rem}.cards span,.panel>span,small{color:var(--text-secondary);font-size:.78rem}.cards strong{color:var(--text-primary);font-size:1.15rem}.metrics{padding:.8rem 0}.metrics>div{display:grid;gap:.3rem}.good{color:var(--success)!important}.filters,.form-grid{display:flex;align-items:end;gap:.8rem;flex-wrap:wrap}.panel label,.modal-field{display:grid;gap:.35rem;margin:.5rem 0;color:var(--text-secondary);font-size:.82rem}.panel input:not([type=checkbox]),.panel textarea,.filters input,.filters select,.modal-form input:not([type=checkbox]),.modal-form textarea{width:100%;min-height:2.5rem;box-sizing:border-box;padding:.5rem .65rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-primary);font:inherit}.panel textarea,.modal-form textarea{resize:vertical}.primary,.secondary,.danger{min-height:2.4rem;padding:.5rem .8rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-primary);font:inherit;font-weight:600;cursor:pointer}.secondary:hover:not(:disabled){border-color:var(--border-strong);background:var(--bg-surface-subtle)}.primary{border-color:var(--primary);background:var(--primary);color:var(--text-on-primary)}.primary:hover:not(:disabled){background:var(--primary-hover)}.danger{border-color:var(--danger);background:var(--danger);color:#fff}.primary:disabled,.secondary:disabled,.danger:disabled{opacity:.5;cursor:not-allowed}.actions{display:flex;justify-content:flex-end;gap:.6rem;margin-top:.8rem}.row,.complement{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:.7rem 0;border-top:1px solid var(--border-default)}.row>div{display:grid;gap:.2rem}.complement{display:block}.complement p{color:var(--text-secondary)}.link{display:block;padding:.35rem 0;border:0;background:none;color:var(--primary-text);font-weight:600;cursor:pointer}.doc-list{display:flex;flex-wrap:wrap;gap:.5rem;justify-content:flex-end}.doc-btn{display:inline-flex;align-items:center;gap:.45rem;padding:.35rem .65rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface-subtle)}.doc-btn:hover{border-color:var(--primary);background:var(--primary-soft)}.dl-icon{width:1rem;height:1rem;flex:0 0 1rem;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.btn-icon{display:inline-flex;align-items:center;gap:.45rem}.btn-svg{width:1rem;height:1rem;flex:0 0 1rem;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.btn-blue-outline{border-color:var(--primary);color:var(--primary-text)}.btn-blue-outline:hover:not(:disabled){background:var(--primary-soft);border-color:var(--primary)}.btn-green{border-color:var(--success);background:var(--success);color:#fff}.btn-green:hover:not(:disabled){filter:brightness(.94)}.btn-orange-outline{border-color:#C2410C;color:#C2410C}.btn-orange-outline:hover:not(:disabled){background:rgba(194,65,12,.08);border-color:#C2410C}.review-panel{padding:.9rem 1.05rem;border-color:var(--primary);background:var(--primary-soft)}.review-top{display:flex;align-items:center;justify-content:space-between;gap:.75rem;flex-wrap:wrap;margin-bottom:.6rem}.review-head{display:flex;align-items:center;gap:.55rem;flex-wrap:wrap}.review-head h2{margin:0;font-size:1rem}.review-icon{width:1.3rem;height:1.3rem;flex:0 0 1.3rem;fill:none;stroke:var(--primary-text);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.review-date{color:var(--text-secondary);font-size:.76rem}.review-body{padding-top:.55rem;border-top:1px solid rgba(37,99,235,.18);display:grid;gap:.5rem}.review-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(14rem,1fr));gap:.65rem}.review-col{padding:.55rem .7rem;border-radius:var(--radius-sm);background:var(--bg-surface);border:1px solid var(--border-default)}.review-col p{margin:.2rem 0 0;color:var(--text-primary);font-size:.83rem}.col-label{font-size:.68rem;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--text-muted)}.req-chips{display:flex;flex-wrap:wrap;gap:.35rem}.req-chip{padding:.18rem .5rem;border-radius:999px;background:var(--bg-surface);border:1px solid var(--border-default);font-size:.72rem;font-weight:600;color:var(--text-primary)}.doc-row.is-review-target{padding-left:.75rem;border-left:3px solid var(--primary);background:var(--primary-soft)}.doc-row-info{display:flex;align-items:center;gap:.65rem}.doc-row-icon{width:1.15rem;height:1.15rem;flex:0 0 1.15rem;fill:none;stroke:var(--text-muted);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.doc-meta{display:flex;align-items:center;gap:.45rem;margin-top:.15rem}.doc-file{display:inline-flex;align-items:center;gap:.45rem}.doc-filename{font-size:.8rem;color:var(--text-secondary)}.icon-dl{display:inline-grid;place-items:center;width:1.9rem;height:1.9rem;padding:0;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--primary-text);cursor:pointer}.icon-dl:hover{border-color:var(--primary);background:var(--primary-soft)}.badge.good{background:var(--success-soft);color:var(--success)}.badge.info{background:var(--primary-soft);color:var(--primary-text)}.badge.warn{background:rgba(194,65,12,.14);color:#C2410C}.badge.neutral{background:var(--bg-surface-subtle);color:var(--text-secondary)}.kpi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(11rem,1fr));gap:.75rem;margin:.5rem 0 1rem}.kpi-card{display:grid;gap:.25rem;padding:.75rem .9rem;border:1px solid var(--border-default);border-radius:var(--radius-md);background:var(--bg-surface-subtle)}.kpi-card span{color:var(--text-secondary);font-size:.75rem}.kpi-card strong{color:var(--text-primary);font-size:1.05rem}.kpi-card.kpi-ok{border-color:rgba(16,185,129,.35);background:var(--success-soft)}.kpi-card.kpi-ok strong{color:var(--success)}.kpi-card.kpi-ko{border-color:var(--danger-border);background:var(--danger-soft)}.kpi-card.kpi-ko strong{color:var(--danger)}.obs-section{margin:.75rem 0}.obs-head{display:flex;align-items:center;gap:.5rem;margin-bottom:.4rem}.obs-head h3{margin:0;font-size:.92rem;color:var(--text-primary)}.icon-edit{display:inline-grid;place-items:center;width:1.85rem;height:1.85rem;padding:0;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--primary-text);cursor:pointer}.icon-edit:hover{border-color:var(--primary);background:var(--primary-soft)}.obs-box{margin:0;padding:.75rem .9rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface-subtle);color:var(--text-primary);font-size:.86rem;line-height:1.5;white-space:pre-line}.obs-empty{margin:0;color:var(--text-muted);font-size:.84rem;font-style:italic}.complement-bar{display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap;padding:.9rem 1.1rem}.complement-bar h3{margin:.15rem 0;font-size:.98rem;color:var(--text-primary)}.bar-desc{margin:0;color:var(--text-secondary);font-size:.82rem}.analysis-report{padding-top:.75rem;border-top:1px solid var(--border-default)}.report-head{display:flex;align-items:center;gap:.6rem;flex-wrap:wrap}.report-date{color:var(--text-secondary);font-size:.78rem}.decision-top{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem;flex-wrap:wrap}.decision-top h2{margin:.2rem 0 .4rem}.auth-badge{display:inline-flex;align-items:center;gap:.4rem;padding:.35rem .7rem;border-radius:999px;font-size:.76rem;font-weight:700}.auth-badge.is-ok{background:var(--success-soft);color:var(--success)}.auth-badge.is-ko{background:var(--danger-soft);color:var(--danger)}.auth-reason{margin:.25rem 0 .75rem;color:var(--text-secondary);font-size:.86rem}.auth-progress{display:grid;gap:.3rem;margin:.25rem 0 .75rem}.auth-progress-label{display:flex;justify-content:space-between;font-size:.78rem;color:var(--text-secondary)}.auth-track{height:.5rem;border-radius:999px;background:var(--bg-surface-subtle);overflow:hidden}.auth-fill{height:100%;background:var(--primary);border-radius:999px;transition:width 220ms ease}.auth-fill.over{background:var(--danger)}.btn-red-outline{border-color:var(--danger);background:var(--danger);color:#fff}.btn-red-outline:hover:not(:disabled){background:var(--danger);border-color:var(--danger);color:#fff;filter:brightness(.92)}.checks{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(14rem,100%),1fr));gap:.3rem}.checks label{display:flex;align-items:center;gap:.4rem}.checks input[type=checkbox],.guarantee-choice input[type=checkbox]{width:1.1rem;height:1.1rem;min-height:1.1rem;flex:0 0 auto;accent-color:var(--primary)}.modal-form{display:grid;gap:.8rem}.modal-form fieldset{min-width:0;margin:0;padding:.8rem;border:1px solid var(--border-default);border-radius:var(--radius-md)}.modal-form legend{padding:0 .3rem;color:var(--text-primary);font-weight:600}.guarantee-selection{margin:.2rem 0;padding:.8rem;border:1px solid var(--border-default);border-radius:var(--radius-md);background:var(--bg-surface-subtle)}.guarantee-selection p{margin:.3rem 0;color:var(--text-secondary);font-size:.8rem}.guarantee-choice{display:grid;grid-template-columns:minmax(0,2fr) minmax(12rem,1fr);align-items:center;gap:1rem;padding:.4rem 0;border-top:1px solid var(--border-default)}.guarantee-choice label:first-child{display:flex;align-items:center;gap:.5rem}.badge{display:inline-block;padding:.25rem .55rem;border-radius:999px;background:var(--warning-soft);color:var(--warning);font-size:.72rem}.table-wrap{max-width:100%;overflow:auto}table{width:100%;border-collapse:collapse;text-align:left;font-size:.82rem}th,td{padding:.7rem .5rem;border-bottom:1px solid var(--border-default);white-space:nowrap}th{background:var(--bg-surface-subtle);color:var(--text-secondary);font-size:.68rem;text-transform:uppercase}a{color:var(--primary-text);font-weight:600}.state,.empty,.footnote{padding:.8rem;color:var(--text-muted);text-align:center;font-size:.8rem}.notice{padding:.75rem;border-radius:var(--radius-sm)}.notice.error{background:var(--danger-soft);color:var(--danger)}.notice.success{background:var(--success-soft);color:var(--success)}@media(max-width:650px){.heading,.row{align-items:flex-start;flex-direction:column}.filters>*{width:100%}.guarantee-choice{grid-template-columns:1fr}}`],
})
export class AnalysisWorkspaceComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  private readonly api = inject(AnalysisApiService);
  private readonly dossiers = inject(DossierApiService);
  private readonly guaranteeApi = inject(GuaranteeApiService);
  private readonly route = inject(ActivatedRoute);
  private listSub?: Subscription;
  readonly isSupervisor = this.auth.user?.role === 'responsable' || this.auth.user?.role === 'administrateur';
  readonly isSupervisorOrAnalyst = this.isSupervisor || this.auth.user?.role === 'analyste';
  readonly view = String(this.route.snapshot.data['view'] ?? 'dashboard');
  reference = this.route.snapshot.paramMap.get('reference') ?? '';
  dashboard: AnalysisDashboard | null = null;
  page: DossierPage<DossierSummary> | null = null;
  detail: DossierDetail | null = null;
  authorization: DecisionAuthorization | null = null;
  activeDetailSection = 'dossier-information';
  loading = false; saving = false; error = ''; success = ''; query = ''; status = '';
  analysisFormOpen = false; complementFormOpen = false; decisionFormOpen = false; refusalFormOpen = false; releaseConfirmOpen = false;
  observations = ''; complementReason = ''; decisionReason = '';
  approvedAmount = 0; approvedDuration = 0; approvedRate = 0;
  selectedRequirements = new Set<number>();
  guarantees: GuaranteeRecord[] = [];
  selectedGuarantees = new Set<number>();
  guaranteeAmounts: Record<number, number | null> = {};
  readonly statuses = ['EN_COURS','COMPLEMENT_REQUIS','EN_ATTENTE_DECISION','ACCEPTE','REFUSE'];
  readonly statusFilterOptions = this.statuses.map(value => ({ value, label: value.replaceAll('_', ' ').toLocaleLowerCase('fr-FR') }));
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
  get statusMax(): number { return Math.max(1, ...this.statusEntries.map(([, count]) => count)); }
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
  ngOnDestroy(): void { this.listSub?.unsubscribe(); }
  applyListFilters(filters: { query: string; filter: string }): void { this.query = filters.query; this.status = filters.filter; this.search(); }
  search(): void {
    this.listSub?.unsubscribe();
    this.loading = true; this.error = '';
    const request = this.view === 'queue' ? this.api.queue(this.query) : this.api.mine(this.query,
      this.view === 'decisions' ? 'EN_ATTENTE_DECISION' : this.status);
    this.listSub = request.subscribe({ next: p => { this.page = p; this.loading = false; }, error: e => this.fail(e) });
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
  confirmRelease(): void {
    if (!this.detail || this.saving) return;
    this.saving = true; this.error = ''; this.success = '';
    this.api.release(this.reference, this.detail.version).subscribe({
      next: d => {
        this.detail = d;
        this.saving = false;
        this.releaseConfirmOpen = false;
        this.success = 'Le dossier a été libéré et remis en file d’attente.';
        this.loadDetail();
      },
      error: e => { this.releaseConfirmOpen = false; this.fail(e); },
    });
  }
  toggleRequirement(id: number,event: Event): void { if ((event.target as HTMLInputElement).checked) this.selectedRequirements.add(id); else this.selectedRequirements.delete(id); }
  toggleGuarantee(id: number,event: Event): void {
    if ((event.target as HTMLInputElement).checked) { this.selectedGuarantees.add(id); this.guaranteeAmounts[id] ??= null; }
    else { this.selectedGuarantees.delete(id); delete this.guaranteeAmounts[id]; }
  }
  download(id: number,name: string): void { this.dossiers.download(this.reference,id).subscribe({ next: blob => { const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=name; a.click(); URL.revokeObjectURL(url); }, error:e=>this.fail(e) }); }
  get authorizationProgressPercent(): number | null {
    const max = Number(this.authorization?.maximumAmount ?? 0);
    const req = Number(this.detail?.requestedAmount ?? 0);
    if (!max || max <= 0 || Number.isNaN(req)) return null;
    return Math.round((req / max) * 100);
  }
  get latestComplement() {
    return this.detail?.complements?.[0] ?? null;
  }
  isConcernedByComplement(requirementId: number): boolean {
    return this.latestComplement?.requirementIds.includes(requirementId) ?? false;
  }
  requirementLabel(id: number): string {
    return this.detail?.requirements.find(r => r.id === id)?.label ?? `Pièce #${id}`;
  }
  statusLabel(value: string): string { return value.replaceAll('_',' ').toLocaleLowerCase('fr-FR'); }
  private mutate(action: (d: DossierDetail) => ReturnType<AnalysisApiService['get']>): void {
    if (!this.detail) return; this.saving=true; this.error=''; this.success='';
    action(this.detail).subscribe({ next:d=>{this.detail=d;this.saving=false;this.analysisFormOpen=false;this.complementFormOpen=false;this.decisionFormOpen=false;this.refusalFormOpen=false;this.success='La mise à jour a été enregistrée.';if(d.status==='EN_ATTENTE_DECISION')this.api.authorization(this.reference).subscribe({next:a=>this.authorization=a,error:e=>this.fail(e)});}, error:e=>this.fail(e) });
  }
  private fail(error: unknown): void { this.loading=false; this.saving=false; this.error=error instanceof HttpErrorResponse && typeof error.error?.message==='string' ? error.error.message : 'L’opération n’a pas abouti. Vérifiez vos droits et la version du dossier.'; }
}
