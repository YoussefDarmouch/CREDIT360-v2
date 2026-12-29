import { DatePipe, DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, Input, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { combineLatest, Subscription } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { DossierApiService, DossierDetail, DossierPage, DossierSummary } from '../../core/services/dossier-api.service';
import { NotificationModalService } from '../../core/services/notification-modal.service';
import { DossierContractSignaturesComponent } from './dossier-contract-signatures.component';
import { DossierDetailSection, DossierDetailSectionsComponent } from './dossier-detail-sections.component';
import { GuaranteesPageComponent } from './guarantees-page.component';
import { ConfirmDialogComponent, ModalFormComponent } from '../../shared/ui/ui-dialog.component';
import { StatusBadgeComponent, ToastComponent } from '../../shared/ui/ui-primitives.component';
import { FilterBarComponent } from '../../shared/ui/ui-data.component';

@Component({
  selector: 'c360-dossiers-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    DatePipe,
    DecimalPipe,
    NgTemplateOutlet,
    DossierContractSignaturesComponent,
    DossierDetailSectionsComponent,
    GuaranteesPageComponent,
    ModalFormComponent,
    ConfirmDialogComponent,
    ToastComponent,
    StatusBadgeComponent,
    FilterBarComponent,
  ],
  template: `
    @if (directDetailMode) {
      <section class="heading">
        <div>
          <p class="eyebrow">DOSSIER {{ reference }}</p>
          <h1>{{ detail?.client?.firstName }} {{ detail?.client?.lastName }}</h1>
          <div class="heading-meta">
            <span>{{ detail?.productLabel }}</span>
            @if (detail) {
              <c360-status-badge [label]="statusLabel(detail.status)" [tone]="statusTone(detail.status)" />
            }
          </div>
        </div>
        <div class="actions">
          <a class="secondary" [routerLink]="backPath">Retour</a>
        </div>
      </section>

      @if (loading) { <p class="state" role="status">Chargement du dossier…</p> }
      @if (error) { <div class="notice error" role="alert">{{ error }} <button type="button" (click)="loadDetail()">Réessayer</button></div> }
      @if (success) { <c360-toast [message]="success" tone="success" (dismiss)="success=''" /> }

      @if (detail) {
        <ng-container *ngTemplateOutlet="detailTabsBody" />
        <div class="direct-footer panel">
          <ng-container *ngTemplateOutlet="detailFooterActions" />
        </div>
      }
    } @else {
      @if (!modalOnly) {
        <section class="heading">
        <div>
          <p class="eyebrow">ESPACE {{ roleLabel }}</p>
          <h1>{{ listTitle }}</h1>
          <p>{{ listDescription }}</p>
        </div>
        <div class="actions">
          @if (auth.hasPermission('UC-061')) {
            <button type="button" class="secondary" [disabled]="exporting" (click)="exportDossiers('xlsx')">{{ exporting ? 'Export…' : 'Exporter Excel' }}</button>
            <button type="button" class="secondary" [disabled]="exporting" (click)="exportDossiers('csv')">{{ exporting ? 'Export…' : 'Exporter CSV' }}</button>
          }
          @if (auth.user?.role === 'conseiller' && auth.hasPermission('UC-011')) {
            <a class="primary" routerLink="/dossiers/nouveau">Nouveau dossier</a>
          }
        </div>
      </section>

      @if (error && !modalOpen) { <div class="notice error" role="alert">{{ error }}</div> }
      @if (success && !modalOpen) { <c360-toast [message]="success" tone="success" (dismiss)="success=''" /> }

      <section class="panel">
        <c360-filter-bar
          searchPlaceholder="Référence ou nom du client"
          filterLabel="Statut"
          [options]="statusFilterOptions"
          [queryValue]="query"
          [filterValue]="status"
          (apply)="applyListFilters($event)"
        />
        @if (loading && !modalOpen) {
          <p class="state" role="status">Chargement des dossiers…</p>
        } @else if (page && page.content.length === 0) {
          <p class="empty">Aucun dossier ne correspond à votre recherche.</p>
        } @else if (page) {
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Référence</th>
                  <th>Client</th>
                  <th>Produit</th>
                  <th class="num">Montant</th>
                  <th>Durée</th>
                  <th>Statut</th>
                  <th>Mis à jour</th>
                  <th class="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (item of page.content; track item.id) {
                  <tr>
                    <td><strong>{{ item.reference }}</strong></td>
                    <td>{{ item.clientName }}</td>
                    <td>{{ item.productLabel }}</td>
                    <td class="num">{{ formatAmount(item.requestedAmount) }} MAD</td>
                    <td>{{ item.durationMonths }} mois</td>
                    <td><c360-status-badge [label]="statusLabel(item.status)" [tone]="statusTone(item.status)" /></td>
                    <td>{{ item.updatedAt | date:'short' }}</td>
                    <td class="actions-col">
                      <button
                        type="button"
                        class="icon-btn"
                        title="Consulter le dossier"
                        [attr.aria-label]="'Consulter le dossier ' + item.reference"
                        (click)="openDetailModal(item.reference)"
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
            <div class="pagination">
              <span>{{ page.totalElements }} dossier(s)</span>
              <button type="button" class="secondary" [disabled]="page.number===0" (click)="changePage(page.number-1)">Précédent</button>
              <span>Page {{ page.number+1 }} / {{ page.totalPages || 1 }}</span>
              <button type="button" class="secondary" [disabled]="page.number+1>=page.totalPages" (click)="changePage(page.number+1)">Suivant</button>
            </div>
          </div>
        }
      </section>
      }

      <!-- Large Responsive Detail Modal -->
      <c360-modal-form
        [open]="modalOpen"
        [eyebrow]="'DOSSIER · ' + reference"
        [title]="detail ? (detail.client.firstName + ' ' + detail.client.lastName) : 'Chargement du dossier…'"
        size="xl"
        (dismiss)="closeDetailModal()"
      >
        <div modal-body class="modal-detail-body">
          @if (detailLoading) {
            <p class="state" role="status">Chargement du dossier…</p>
          } @else if (error && modalOpen) {
            <div class="notice error" role="alert">{{ error }} <button type="button" class="secondary" (click)="loadDetail()">Réessayer</button></div>
          } @else if (detail) {
            @if (success) { <c360-toast [message]="success" tone="success" (dismiss)="success=''" /> }
            <ng-container *ngTemplateOutlet="detailTabsBody" />
          }
        </div>
        <div modal-actions class="modal-footer-actions">
          @if (detail) {
            <ng-container *ngTemplateOutlet="detailFooterActions" />
          }
          <button type="button" class="footer-icon-btn" title="Fermer" aria-label="Fermer" (click)="closeDetailModal()">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
          </button>
        </div>
      </c360-modal-form>
    }

    <!-- Shared Detail Tabs Body -->
    <ng-template #detailTabsBody>
      @if (detail) {
        <div class="sticky-detail-head">
          <div class="modal-status-row">
            <span class="modal-meta-text">
              {{ detail.productLabel }} · {{ formatAmount(detail.requestedAmount) }} MAD · {{ detail.durationMonths }} mois
            </span>
            <c360-status-badge [label]="statusLabel(detail.status)" [tone]="statusTone(detail.status)" />
          </div>
          <c360-dossier-detail-sections [sections]="sections" [activeId]="activeDetailSection" (activeIdChange)="activeDetailSection=$event" />
        </div>

        @if (activeDetailSection === 'dossier-information') {
          <section class="info-cards-grid" id="dossier-information" aria-label="Indicateurs du dossier">
            <article class="info-card">
              <div class="info-card-head">
                <span class="info-card-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
                </span>
                <span>Client</span>
              </div>
              <strong>{{ detail.client.firstName }} {{ detail.client.lastName }}</strong>
              <small>{{ detail.client.nationalId }}</small>
            </article>

            <article class="info-card">
              <div class="info-card-head">
                <span class="info-card-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><rect width="20" height="14" x="2" y="7" rx="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></svg>
                </span>
                <span>Produit</span>
              </div>
              <strong>{{ detail.productLabel }}</strong>
              <small>{{ formatAmount(detail.annualRate) }} % annuel · v{{ detail.productVersion }}</small>
            </article>

            <article class="info-card">
              <div class="info-card-head">
                <span class="info-card-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" /><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" /></svg>
                </span>
                <span>Montant demandé</span>
              </div>
              <strong>{{ formatAmount(detail.requestedAmount) }} MAD</strong>
              <small>{{ detail.durationMonths }} mois</small>
            </article>

            <article class="info-card">
              <div class="info-card-head">
                <span class="info-card-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" /></svg>
                </span>
                <span>Complétude</span>
              </div>
              <strong [class.good]="detail.complete">{{ detail.complete ? 'Complet' : 'À compléter' }}</strong>
              <small>{{ detail.missingRequiredRequirementIds.length }} pièce(s) obligatoire(s) manquante(s)</small>
            </article>
          </section>

          <section class="panel info-grid-panel">
            <dl class="detail-dl">
              <div><dt>Revenu mensuel net</dt><dd>{{ formatAmount(detail.monthlyIncome) }} MAD</dd></div>
              <div><dt>Charges mensuelles</dt><dd>{{ formatAmount(detail.monthlyCharges) }} MAD</dd></div>
              <div><dt>Créé le</dt><dd>{{ detail.createdAt | date:'medium' }}</dd></div>
              <div><dt>Dernière mise à jour</dt><dd>{{ detail.updatedAt | date:'medium' }}</dd></div>
            </dl>
          </section>
        }

        @if (activeDetailSection === 'dossier-documents') {
          @if (isCounselor && auth.hasPermission('UC-026') && latestComplement; as lead) {
            <section
              class="panel complement-alert"
              [class.is-pending]="lead.status === 'EN_ATTENTE'"
              [class.is-answered]="lead.status === 'REPONDU'"
              [class.is-closed]="lead.status !== 'EN_ATTENTE' && lead.status !== 'REPONDU'"
              aria-label="Suivi du complément"
            >
              <div class="complement-alert-top">
                <div class="complement-alert-head">
                  @if (lead.status === 'EN_ATTENTE') {
                    <svg class="alert-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
                  } @else if (lead.status === 'REPONDU') {
                    <svg class="alert-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>
                  } @else {
                    <svg class="alert-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>
                  }
                  <h2>{{ complementCardTitle(lead.status) }}</h2>
                  <span class="badge" [class.warn]="lead.status==='EN_ATTENTE'" [class.info]="lead.status==='REPONDU'" [class.good]="lead.status!=='EN_ATTENTE' && lead.status!=='REPONDU'">{{ statusLabel(lead.status) }}</span>
                  <small class="complement-date">{{ lead.requestedAt | date:'short' }}</small>
                </div>
                @if (lead.status === 'EN_ATTENTE') {
                  <div class="complement-top-action">
                    <button class="primary btn-send" type="button" [disabled]="saving || !allConcernedRequirementsComplete" (click)="responseOpenId=lead.id">
                      <svg class="send-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>
                      <span>Répondre au complément</span>
                    </button>
                    @if (!allConcernedRequirementsComplete) {
                      <p class="complement-hint" role="status">Veuillez compléter les pièces marquées « À corriger ».</p>
                    }
                    @if (responseOpenId === lead.id) {
                      <c360-modal-form [open]="true" title="Répondre à la demande" eyebrow="Compléments dossier" [busy]="saving" (dismiss)="responseOpenId=null">
                        <form modal-body [id]="'complement-response-'+lead.id" (ngSubmit)="respond(lead.id)">
                          <label class="modal-field">Votre réponse<textarea [name]="'response-'+lead.id" [(ngModel)]="complementResponses[lead.id]" maxlength="2000" rows="4" required></textarea></label>
                        </form>
                        <div modal-actions>
                          <button class="secondary" type="button" [disabled]="saving" (click)="responseOpenId=null">Annuler</button>
                          <button class="primary" type="submit" [attr.form]="'complement-response-'+lead.id" [disabled]="saving || !(complementResponses[lead.id] || '').trim()">Envoyer la réponse</button>
                        </div>
                      </c360-modal-form>
                    }
                  </div>
                }
              </div>
              @for (item of detail.complements; track item.id) {
                <article class="complement-item">
                  <p class="complement-reason"><strong>Demande :</strong> {{ item.reason }}</p>
                  @if (item.requirementIds.length) {
                    <p class="complement-docs"><strong>Pièces concernées :</strong> {{ requirementLabels(item.requirementIds) }}</p>
                  }
                  @if (item.responseText) {
                    <p class="complement-response"><strong>Réponse :</strong> {{ item.responseText }}</p>
                  }
                  @if (item.status === 'REPONDU') {
                    <p class="waiting-note">En attente de vérification par l’analyste.</p>
                  }
                </article>
              }
            </section>
          }

          <section class="panel" id="dossier-documents">
            <div class="section-head">
              <div><p class="eyebrow">PIÈCES JUSTIFICATIVES</p><h2>Checklist documentaire</h2></div>
              @if (canEdit && !editing) {
                <button class="secondary" type="button" (click)="beginEdit()">Modifier le brouillon</button>
              }
            </div>
            @for (requirement of detail.requirements; track requirement.id) {
              <article class="requirement" [class.is-complement-target]="isConcernedByComplement(requirement.id)">
                <div class="requirement-head">
                  <div>
                    <strong>{{ requirement.label }}</strong>
                    <div class="req-badges">
                      <span class="badge" [class.good]="requirement.complete">{{ requirement.required ? 'Obligatoire' : 'Facultative' }} · {{ requirement.complete ? 'Reçue' : 'À fournir' }}</span>
                      @if (isConcernedByComplement(requirement.id)) { <span class="badge warn">À corriger</span> }
                    </div>
                  </div>
                  @if (canUpload && !editing) {
                    <label class="upload">
                      <svg class="upload-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>
                      <span>{{ isConcernedByComplement(requirement.id) ? 'Remplacer le fichier' : 'Ajouter un fichier' }}</span>
                      <input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" (change)="upload(requirement.id,$event)">
                    </label>
                  }
                </div>
                @for (document of requirement.documents; track document.id) {
                  <div class="document">
                    <span>{{ document.originalName }} <small>({{ document.sizeBytes | number }} octets)</small></span>
                    <div>
                      @if (auth.hasPermission('UC-017')) { <button type="button" class="text-button" (click)="download(document.id,document.originalName)">Télécharger</button> }
                      @if (canRemove && !editing) { <button type="button" class="text-button danger" (click)="removeDocument(document.id)">Retirer</button> }
                    </div>
                  </div>
                }
              </article>
            }
            @if (detail.requirements.length === 0) {
              <p class="empty">Aucune exigence documentaire n’est configurée pour le produit au moment de la création.</p>
            }
          </section>
        }

        @if (activeDetailSection === 'dossier-guarantees' && auth.hasPermission('UC-077')) {
          <c360-guarantees-page [embedded]="true" [embeddedReference]="reference || detail.reference" [readOnly]="isReadOnlyConsultation" />
        }

        @if (activeDetailSection === 'dossier-contract') {
          <c360-dossier-contract-signatures
            [reference]="reference || detail.reference"
            [status]="detail.status"
            [clientName]="(detail.client.firstName + ' ' + detail.client.lastName).trim()"
            [amount]="detail.requestedAmount"
            [durationMonths]="detail.durationMonths"
            [returnUrl]="contractReturnUrl"
            (statusChanged)="onStatusChange($event)"
            (refreshRequested)="loadDetail()"
          />
        }

        @if (activeDetailSection === 'dossier-analysis' && auth.hasPermission('UC-023') && (detail.analyses.length || (isAnalystOrSupervisor && detail.status === 'EN_COURS'))) {
          <section class="panel" id="dossier-analysis">
            <div class="section-head">
              <div>
                <p class="eyebrow">ANALYSE</p>
                <h2>Instruction financière</h2>
              </div>
              @if (isAnalystOrSupervisor && detail.status === 'EN_COURS') {
                <a class="primary" [routerLink]="['/analyses/dossier', reference || detail.reference]" (click)="closeDetailModal()">
                  Ouvrir l’instruction financière
                </a>
              }
            </div>
            @for (item of detail.analyses; track item.id) {
              <div class="analysis-summary-card">
                <div class="row">
                  <strong>Révision {{ item.revisionNumber }}</strong>
                  <span>
                    <c360-status-badge [label]="item.eligible ? 'Éligible' : 'Non éligible'" [tone]="item.eligible ? 'success' : 'danger'" />
                    · {{ item.completed ? 'Terminée' : 'En cours' }} · {{ item.analyzedAt | date:'short' }}
                  </span>
                </div>
                <div class="info-cards-grid analysis-kpis">
                  <article class="info-card">
                    <div class="info-card-head"><span>Taux d’endettement</span></div>
                    <strong>{{ formatAmount(item.debtRatio) }} %</strong>
                  </article>
                  <article class="info-card">
                    <div class="info-card-head"><span>Mensualité estimée</span></div>
                    <strong>{{ formatAmount(item.estimatedMonthlyPayment) }} MAD</strong>
                  </article>
                  <article class="info-card">
                    <div class="info-card-head"><span>Capacité de remboursement</span></div>
                    <strong>{{ formatAmount(item.repaymentCapacity) }} MAD</strong>
                  </article>
                </div>
                @if (item.observations) {
                  <p class="analysis-obs"><strong>Observations :</strong> {{ item.observations }}</p>
                }
              </div>
            }
            @if (!detail.analyses.length) {
              <p class="empty">Aucune révision d’analyse enregistrée pour le moment.</p>
            }
          </section>
        }

        @if (activeDetailSection === 'dossier-decisions' && auth.hasPermission('UC-028') && detail.decisions.length) {
          <section class="panel" id="dossier-decisions">
            <p class="eyebrow">DÉCISIONS</p>
            <h2>Historique des décisions</h2>
            @for (item of detail.decisions; track item.id) {
              <div class="row">
                <strong>{{ statusLabel(item.type) }}</strong>
                <span>{{ item.decidedAt | date:'short' }} · {{ item.authorizationSnapshotAmount ? formatAmount(item.authorizationSnapshotAmount) : '—' }} {{ item.currencyCode }}</span>
              </div>
            }
          </section>
        }

        @if (activeDetailSection === 'dossier-history') {
          <section class="panel" id="dossier-history">
            <p class="eyebrow">HISTORIQUE</p>
            <h2>Événements du dossier</h2>
            @for (item of detail.statusHistory; track $index) {
              <div class="row">
                <strong>{{ statusLabel(item.actionCode) }}</strong>
                <span><c360-status-badge [label]="statusLabel(item.newStatus)" [tone]="statusTone(item.newStatus)" /> · {{ item.occurredAt | date:'short' }}</span>
              </div>
            }
            @if (!detail.statusHistory.length) { <p class="empty">Aucun événement d'historique à afficher.</p> }
          </section>
        }

        @if (directDetailMode) {
          <p class="footnote">Les documents sont privés. La version {{ detail.version }} est utilisée pour protéger les modifications concurrentes.</p>
        }
      }
    </ng-template>

    <!-- Shared Footer Actions -->
    <ng-template #detailFooterActions>
      @if (canEdit && !editing) {
        <button
          class="footer-icon-btn"
          type="button"
          title="Modifier le brouillon"
          aria-label="Modifier le brouillon"
          (click)="beginEdit()"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
            <path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z" />
          </svg>
        </button>
      }
      @if (canCancel) {
        <button
          class="footer-icon-btn danger-outline"
          type="button"
          title="Annuler le brouillon"
          aria-label="Annuler le brouillon"
          [disabled]="saving"
          (click)="cancelOpen=true; cancelReason=''"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 6h18" />
            <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
            <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
            <line x1="10" x2="10" y1="11" y2="17" />
            <line x1="14" x2="14" y1="11" y2="17" />
          </svg>
        </button>
      }
      @if (canSubmit) {
        <button
          class="footer-icon-btn primary"
          type="button"
          [title]="detail?.complete ? 'Soumettre à l’analyse' : 'Complétez les pièces obligatoires avant de soumettre'"
          aria-label="Soumettre à l’analyse"
          [disabled]="saving || !detail?.complete"
          (click)="submit()"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m22 2-7 20-4-9-9-4Z" />
            <path d="M22 2 11 13" />
          </svg>
        </button>
      }
    </ng-template>

    <!-- Shared Sub-Modals -->
    <c360-confirm-dialog
      [open]="documentRemovalOpen"
      title="Retirer la pièce ?"
      message="La pièce sera retirée du dossier. Continuer ?"
      [busy]="saving"
      (cancel)="documentRemovalOpen=false; pendingDocumentId=null"
      (confirm)="confirmRemoveDocument()"
    />

    @if (canEdit && editing && detail) {
      <c360-modal-form [open]="editing" title="Modifier le brouillon" eyebrow="Dossier" [busy]="saving" (dismiss)="editing=false">
        <form modal-body id="dossier-edit-form" (ngSubmit)="save()" class="form-grid">
          <label>Montant demandé (MAD)<input name="amount" type="number" [min]="detail.minAmount" [max]="detail.maxAmount" step="0.01" [(ngModel)]="draft.requestedAmount" required><small>Limites figées : {{ formatAmount(detail.minAmount) }} – {{ formatAmount(detail.maxAmount) }} MAD</small></label>
          <label>Durée (mois)<input name="duration" type="number" [min]="detail.minDurationMonths" [max]="detail.maxDurationMonths" step="1" [(ngModel)]="draft.durationMonths" required></label>
          <label>Revenu mensuel net (MAD)<input name="income" type="number" min="0.01" step="0.01" [(ngModel)]="draft.monthlyIncome" required></label>
          <label>Charges mensuelles (MAD)<input name="charges" type="number" min="0" step="0.01" [(ngModel)]="draft.monthlyCharges" required></label>
        </form>
        <div modal-actions>
          <button class="secondary" type="button" (click)="editing=false">Annuler</button>
          <button class="primary" type="submit" form="dossier-edit-form" [disabled]="saving">Enregistrer</button>
        </div>
      </c360-modal-form>
    }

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
  `,
  styles: [`
    :host{display:block;min-width:0}
    .heading,.section-head,.requirement-head,.document,.pagination,.row{display:flex;align-items:center;justify-content:space-between;gap:1rem}
    .heading-meta{display:flex;align-items:center;gap:.6rem;flex-wrap:wrap;margin-top:.25rem;color:var(--text-secondary)}
    .row{flex-wrap:wrap;padding:.75rem 0;border-top:1px solid var(--border-default);font-size:.86rem}
    .row strong{color:var(--text-primary);text-transform:capitalize}
    .row span{color:var(--text-secondary);display:inline-flex;align-items:center;gap:.5rem}
    .heading{margin-bottom:1rem}
    .heading h1{margin:.3rem 0;color:var(--text-primary)}
    .heading p:last-child{margin:0;color:var(--text-secondary)}
    .eyebrow{margin:0;color:var(--primary-text);font-size:.7rem;font-weight:700;letter-spacing:.1em}
    .panel{margin-bottom:1rem;padding:clamp(1rem,2vw,1.35rem);border:1px solid var(--border-default);border-radius:var(--radius-lg);background:var(--bg-surface);box-shadow:var(--shadow-sm)}
    .info-cards-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(11.5rem,1fr));gap:.6rem;margin-bottom:.75rem}
    .info-card{display:grid;gap:4px;padding:10px 12px;border:1px solid var(--border-default);border-radius:var(--radius-md);background:var(--bg-surface);min-width:0;height:auto}
    .info-card-head{display:flex;align-items:center;gap:6px;color:var(--text-secondary);font-size:12px;font-weight:600;line-height:1.3}
    .info-card-icon{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:4px;background:var(--primary-soft);color:var(--primary-text);flex:none}
    .info-card-icon svg{width:12px;height:12px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
    .info-card strong{color:var(--text-primary);font-size:14px;font-weight:600;line-height:1.35;white-space:normal;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
    .info-card small{color:var(--text-muted);font-size:12px;line-height:1.3;white-space:normal}
    .info-grid-panel{margin-bottom:.75rem;padding:10px 12px}
    .detail-dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(10.5rem,1fr));gap:.6rem;margin:0}
    .detail-dl>div{padding:8px 10px;border-radius:var(--radius-sm);background:var(--bg-surface-subtle);min-width:0}
    .detail-dl dt{color:var(--text-muted);font-size:12px;font-weight:600;line-height:1.3;margin-bottom:2px}
    .detail-dl dd{margin:0;color:var(--text-primary);font-size:14px;font-weight:600;line-height:1.35;white-space:normal;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
    .modal-detail-body{display:grid;gap:.75rem;min-width:0;max-width:100%}
    .modal-detail-body>*{min-width:0;max-width:100%}
    .modal-detail-body .panel{padding:12px;margin-bottom:.75rem}
    .modal-detail-body ::ng-deep .ui-status{padding:2px 8px;font-size:11px;line-height:1.3}
    .footer-icon-btn{display:inline-flex;align-items:center;justify-content:center;width:2.25rem;height:2.25rem;padding:0;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-primary);cursor:pointer;transition:border-color var(--transition-fast),background-color var(--transition-fast),color var(--transition-fast)}
    .footer-icon-btn:hover:not(:disabled){border-color:var(--border-strong);background:var(--bg-surface-subtle)}
    .footer-icon-btn:focus-visible{outline:2px solid var(--primary);outline-offset:2px}
    .footer-icon-btn.primary{border-color:var(--primary);background:var(--primary);color:var(--text-on-primary,#fff)}
    .footer-icon-btn.primary:hover:not(:disabled){background:var(--primary-hover);border-color:var(--primary-hover)}
    .footer-icon-btn.danger-outline{border-color:var(--danger-border,var(--danger));color:var(--danger);background:var(--bg-surface)}
    .footer-icon-btn.danger-outline:hover:not(:disabled){background:var(--danger-soft)}
    .footer-icon-btn:disabled{opacity:.45;cursor:not-allowed}
    .footer-icon-btn svg{width:1.05rem;height:1.05rem;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
    .sticky-detail-head{position:sticky;top:-1.25rem;z-index:3;background:var(--bg-surface);padding-top:.25rem;padding-bottom:.25rem;border-bottom:1px solid var(--border-default)}
    .modal-status-row{display:flex;align-items:center;justify-content:space-between;gap:.75rem;flex-wrap:wrap;margin-bottom:.6rem}
    .modal-meta-text{color:var(--text-secondary);font-size:.82rem;font-weight:500}
    .modal-footer-actions,.direct-footer{display:flex;align-items:center;justify-content:flex-end;gap:.55rem;flex-wrap:wrap}
    .good{color:var(--success)!important}
    .section-head{margin-bottom:.8rem}
    .section-head h2,.panel h2{margin:.2rem 0;color:var(--text-primary);font-size:1.1rem}
    .form-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(13rem,1fr));gap:.8rem}
    .form-grid label{display:grid;gap:.35rem;color:var(--text-secondary);font-size:.82rem}
    .form-grid input{min-height:2.45rem;padding:.45rem .65rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-primary);font:inherit}
    .primary,.secondary{display:inline-flex;align-items:center;justify-content:center;min-height:2.4rem;padding:.5rem .85rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-primary);font:inherit;font-size:.84rem;font-weight:600;cursor:pointer;text-decoration:none}
    .secondary:hover:not(:disabled){border-color:var(--border-strong);background:var(--bg-surface-subtle)}
    .primary{border-color:var(--primary);background:var(--primary);color:var(--text-on-primary,#fff)}
    .primary:hover:not(:disabled){background:var(--primary-hover)}
    .primary:disabled,.secondary:disabled{opacity:.5;cursor:not-allowed}
    .table-wrap{overflow:auto;margin-top:1rem}
    table{width:100%;border-collapse:collapse;text-align:left;font-size:.82rem}
    th,td{padding:.68rem .65rem;border-bottom:1px solid var(--border-default);white-space:nowrap}
    th{background:var(--bg-surface-subtle);color:var(--text-secondary);font-size:.7rem;text-transform:uppercase;letter-spacing:.04em}
    td.num,th.num{text-align:right;font-variant-numeric:tabular-nums}
    th.actions-col,td.actions-col{text-align:right}
    tbody tr:hover{background:var(--bg-surface-subtle)}
    .icon-btn{display:inline-flex;align-items:center;justify-content:center;width:2rem;height:2rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-secondary);cursor:pointer}
    .icon-btn:hover{border-color:var(--border-strong);color:var(--text-primary);background:var(--bg-surface-subtle)}
    .icon-btn svg{width:1rem;height:1rem;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
    td a,.text-button{color:var(--primary-text);font-weight:600}
    .badge{display:inline-flex;margin-top:.3rem;padding:.25rem .55rem;border-radius:999px;background:var(--warning-soft);color:var(--warning);font-size:.68rem}
    .badge.good{background:var(--success-soft);color:var(--success)}
    .badge.info{background:var(--primary-soft);color:var(--primary-text)}
    .badge.warn{background:rgba(194,65,12,.14);color:#C2410C}
    .requirement{padding:.9rem 0;border-top:1px solid var(--border-default)}
    .requirement-head>div{display:grid;gap:.2rem}
    .upload{position:relative;overflow:hidden;display:inline-flex;align-items:center;gap:.4rem;padding:.45rem .75rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);color:var(--primary-text);font-size:.78rem;font-weight:600;cursor:pointer}
    .upload:hover{border-color:var(--primary);background:var(--primary-soft)}
    .upload input{position:absolute;inset:0;opacity:0;cursor:pointer}
    .upload-icon,.send-icon{width:.95rem;height:.95rem;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
    .complement-alert{padding:.85rem 1rem}
    .complement-alert.is-pending{border-color:rgba(194,65,12,.35);background:var(--warning-soft)}
    .complement-alert.is-answered{border-color:var(--primary);background:var(--primary-soft)}
    .complement-alert.is-closed{border-color:rgba(16,185,129,.35);background:var(--success-soft)}
    .complement-alert-top{display:flex;align-items:center;justify-content:space-between;gap:.75rem;flex-wrap:wrap;margin-bottom:.45rem}
    .complement-alert-head{display:flex;align-items:center;gap:.55rem;flex-wrap:wrap}
    .complement-alert-head h2{margin:0;font-size:1rem}
    .complement-date{color:var(--text-secondary);font-size:.76rem}
    .complement-item{padding:.45rem 0 0;border-top:1px solid var(--border-default)}
    .complement-reason,.complement-docs,.complement-response{margin:.2rem 0;color:var(--text-primary);font-size:.82rem}
    .complement-top-action{display:grid;justify-items:end;gap:.35rem}
    .alert-icon{width:1.4rem;height:1.4rem;flex:0 0 1.4rem;fill:none;stroke:#C2410C;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
    .req-badges{display:flex;flex-wrap:wrap;gap:.4rem;margin-top:.25rem}
    .requirement.is-complement-target{padding-left:.85rem;border-left:3px solid #C2410C;background:rgba(194,65,12,.04)}
    .complement-hint{margin:0;color:#C2410C;font-size:.82rem;font-weight:600}
    .btn-send{display:inline-flex;align-items:center;gap:.45rem}
    .document{padding:.5rem 0;font-size:.8rem}
    .document small{color:var(--text-muted)}
    .document>div{display:flex;gap:.7rem}
    .text-button{padding:0;border:0;background:none;cursor:pointer}
    .danger{color:var(--danger)}
    .danger-outline{border-color:var(--danger-border);color:var(--danger)}
    .danger-btn{min-height:2.4rem;padding:.5rem .9rem;border:1px solid var(--danger);border-radius:var(--radius-sm);background:var(--danger);color:#fff;font:inherit;font-weight:600;cursor:pointer}
    .danger-btn:disabled{opacity:.5;cursor:not-allowed}
    .modal-field{display:grid;gap:.35rem;color:var(--text-secondary);font-size:.82rem;font-weight:600}
    .modal-field textarea{width:100%;padding:.55rem .7rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-primary);font:inherit}
    .actions{display:flex;justify-content:flex-end;gap:.5rem;flex-wrap:wrap}
    .analysis-summary-card{display:grid;gap:.6rem;padding-top:.5rem;border-top:1px solid var(--border-default)}.analysis-summary-card:first-of-type{border-top:0;padding-top:0}.analysis-kpis{margin-bottom:0}.analysis-obs{margin:0;padding:8px 10px;border-radius:var(--radius-sm);background:var(--bg-surface-subtle);color:var(--text-primary);font-size:13px;white-space:pre-line}
    .footnote,.state,.empty{color:var(--text-muted);font-size:.78rem}
    .state,.empty{text-align:center;padding:1rem}
    .notice{margin-bottom:1rem;padding:.75rem;border-radius:var(--radius-sm)}
    .notice.error{background:var(--danger-soft);color:var(--danger)}
    .pagination{justify-content:flex-end;margin-top:.8rem;color:var(--text-secondary);font-size:.78rem}
    @media(max-width:650px){.heading,.section-head,.requirement-head{align-items:flex-start;flex-direction:column}.pagination{flex-wrap:wrap}}
  `],
})
export class DossiersPageComponent implements OnInit, OnDestroy {
  @Input() modalOnly = false;
  readonly auth = inject(AuthService);
  private readonly api = inject(DossierApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly notificationModal = inject(NotificationModalService);
  private routeSub?: Subscription;
  private listSub?: Subscription;
  private modalReqSub?: Subscription;

  reference = '';
  directDetailMode = false;
  modalOpen = false;
  detailLoading = false;
  private mutatedInModal = false;
  private savedScrollY = 0;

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
  get isReadOnlyConsultation(): boolean { return this.auth.user?.role === 'analyste'; }
  get isAnalystOrSupervisor(): boolean { return ['analyste', 'responsable'].includes(this.auth.user?.role ?? ''); }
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
    if (this.detail && this.auth.hasPermission('UC-077')) sections.push({ id: 'dossier-guarantees', label: 'Garanties' });
    if (this.detail && this.auth.hasPermission('UC-023') && (this.detail.analyses.length || (this.isAnalystOrSupervisor && this.detail.status === 'EN_COURS'))) sections.push({ id: 'dossier-analysis', label: 'Analyse' });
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

  get contractReturnUrl(): string {
    const ref = this.reference || this.detail?.reference || '';
    if (!ref) return '';
    if (this.directDetailMode) {
      return `/dossiers/${encodeURIComponent(ref)}?tab=dossier-contract`;
    }
    const params = new URLSearchParams({
      openDossier: ref,
      tab: 'dossier-contract',
    });
    if (this.query) params.set('q', this.query);
    if (this.status) params.set('status', this.status);
    if (this.currentPage > 0) params.set('page', String(this.currentPage));
    if (this.savedScrollY > 0) params.set('scrollY', String(Math.round(this.savedScrollY)));
    return `/dossiers?${params.toString()}`;
  }

  ngOnInit(): void {
    this.modalReqSub = this.notificationModal.requests$.subscribe(req => {
      if (req.target === 'dossier' && !this.directDetailMode) {
        this.notificationModal.clearPending('dossier');
        this.openDetailModal(req.reference, req.tab);
      }
    });
    if (this.modalOnly) {
      const pending = this.notificationModal.consumePending('dossier');
      if (pending) this.openDetailModal(pending.reference, pending.tab);
      return;
    }
    this.routeSub = combineLatest([this.route.paramMap, this.route.queryParamMap]).subscribe(([pathParams, queryParams]) => {
      this.reference = pathParams.get('reference') ?? '';
      this.directDetailMode = !!this.reference;
      this.modalOpen = false;
      const requestedTab = queryParams.get('tab') ?? '';
      this.activeDetailSection = requestedTab || 'dossier-information';
      const requestedStatus = queryParams.get('status') ?? '';
      if (this.status !== requestedStatus) { this.status = requestedStatus; this.currentPage = 0; }
      const requestedQuery = queryParams.get('q');
      if (requestedQuery !== null) { this.query = requestedQuery; }
      const requestedPage = queryParams.get('page');
      if (requestedPage !== null && !Number.isNaN(Number(requestedPage))) {
        this.currentPage = Math.max(0, Number(requestedPage));
      }
      this.error = ''; this.success = ''; this.detail = null;
      if (this.directDetailMode) {
        this.loadDetail();
      } else {
        this.search();
        const openDossier = queryParams.get('openDossier') ?? '';
        const scrollYParam = queryParams.get('scrollY');
        const pending = this.notificationModal.consumePending('dossier');
        if (openDossier) {
          this.openDetailModal(openDossier, requestedTab || 'dossier-information');
          if (scrollYParam !== null && !Number.isNaN(Number(scrollYParam))) {
            this.savedScrollY = Math.max(0, Number(scrollYParam));
          }
        } else if (pending) {
          this.openDetailModal(pending.reference, pending.tab);
        }
      }
    });
  }
  ngOnDestroy(): void { this.routeSub?.unsubscribe(); this.listSub?.unsubscribe(); this.modalReqSub?.unsubscribe(); }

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

  openDetailModal(reference: string, initialTab?: string): void {
    this.savedScrollY = typeof window !== 'undefined' ? window.scrollY : 0;
    this.reference = reference;
    this.activeDetailSection = initialTab || 'dossier-information';
    this.detail = null;
    this.error = '';
    this.success = '';
    this.mutatedInModal = false;
    this.modalOpen = true;
    this.loadDetail();
  }

  closeDetailModal(): void {
    this.modalOpen = false;
    this.editing = false;
    this.cancelOpen = false;
    this.responseOpenId = null;
    this.detail = null;
    this.reference = '';
    if (this.mutatedInModal && !this.modalOnly) {
      this.mutatedInModal = false;
      this.search();
    }
    if (typeof window !== 'undefined') {
      requestAnimationFrame(() => window.scrollTo(0, this.savedScrollY));
    }
  }

  loadDetail(): void {
    if (!this.reference) return;
    if (this.modalOpen) this.detailLoading = true; else this.loading = true;
    this.error = '';
    this.api.get(this.reference).subscribe({
      next: detail => {
        this.detail = detail;
        this.loading = false;
        this.detailLoading = false;
      },
      error: err => {
        this.loading = false;
        this.detailLoading = false;
        this.error = this.message(err, 'Le dossier n’a pas pu être chargé.');
      },
    });
  }

  onStatusChange(status: string): void {
    if (!this.detail) return;
    this.detail = { ...this.detail, status };
    this.mutatedInModal = true;
    this.loadDetail();
  }

  beginEdit(): void {
    if (!this.detail) return;
    this.draft = {
      requestedAmount: Number(this.detail.requestedAmount), durationMonths: this.detail.durationMonths,
      monthlyIncome: Number(this.detail.monthlyIncome), monthlyCharges: Number(this.detail.monthlyCharges),
    };
    this.error = ''; this.editing = true;
  }

  save(): void {
    if (!this.detail || !this.editing) return;
    this.saving = true; this.error = ''; this.success = '';
    this.api.update(this.reference, this.detail.version, this.draft).subscribe({
      next: updated => {
        this.detail = updated; this.editing = false; this.saving = false;
        this.mutatedInModal = true;
        this.success = 'Le brouillon a été enregistré.';
      },
      error: err => { this.saving = false; this.error = this.message(err, 'La modification n’a pas été enregistrée. Rechargez le dossier si sa version a changé.'); },
    });
  }

  upload(requirementId: number, event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file || !this.detail) return;
    this.saving = true; this.error = ''; this.success = '';
    this.api.upload(this.reference, this.detail.version, requirementId, file).subscribe({
      next: updated => {
        this.detail = updated; this.saving = false;
        this.mutatedInModal = true;
        this.success = 'La pièce justificative a été ajoutée.';
      },
      error: err => { this.saving = false; this.error = this.message(err, 'La pièce n’a pas pu être ajoutée. Vérifiez son format et sa taille (5 Mio maximum).'); },
    });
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
    this.api.removeDocument(this.reference, this.detail.version, documentId).subscribe({
      next: updated => {
        this.detail = updated; this.saving = false;
        this.mutatedInModal = true;
        this.success = 'La pièce a été retirée du dossier.';
      },
      error: err => { this.saving = false; this.error = this.message(err, 'La pièce n’a pas pu être retirée.'); },
    });
  }

  download(documentId: number, name: string): void {
    this.api.download(this.reference, documentId).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob); const anchor = document.createElement('a');
        anchor.href = url; anchor.download = name; anchor.click(); URL.revokeObjectURL(url);
      },
      error: err => { this.error = this.message(err, 'Le téléchargement du document a échoué.'); },
    });
  }

  submit(): void {
    if (!this.detail || !this.detail.complete || !this.canSubmit) return;
    this.saving = true; this.error = ''; this.success = '';
    this.api.submit(this.reference, this.detail.version).subscribe({
      next: updated => {
        this.detail = updated; this.saving = false;
        this.mutatedInModal = true;
        this.success = 'Le dossier a été transmis à l’analyse.';
      },
      error: err => { this.saving = false; this.error = this.message(err, 'Le dossier n’a pas pu être soumis. Vérifiez sa complétude et sa version.'); },
    });
  }

  respond(complementId: number): void {
    const responseText = this.complementResponses[complementId]?.trim();
    if (!responseText) return;
    this.saving = true; this.error = ''; this.success = '';
    this.api.respondComplement(this.reference, complementId, responseText).subscribe({
      next: updated => {
        this.detail = updated; this.saving = false; this.responseOpenId = null;
        this.mutatedInModal = true;
        this.success = 'La réponse au complément a été transmise.';
      },
      error: err => { this.saving = false; this.error = this.message(err, 'La réponse au complément n’a pas pu être transmise.'); },
    });
  }

  confirmCancel(): void {
    if (!this.detail || !this.canCancel || !this.cancelReason.trim() || this.saving) return;
    this.saving = true; this.error = '';
    this.api.cancel(this.detail.reference, this.detail.version, this.cancelReason.trim()).subscribe({
      next: detail => {
        this.detail = detail;
        this.saving = false;
        this.cancelOpen = false;
        this.mutatedInModal = true;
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

  get latestComplement() { return this.detail?.complements?.[0] ?? null; }
  complementCardTitle(status: string): string {
    if (status === 'EN_ATTENTE') return 'Complément requis';
    if (status === 'REPONDU') return 'Complément transmis';
    return 'Complément clôturé';
  }
  get pendingComplement() { return (this.detail?.complements ?? []).find(c => c.status === 'EN_ATTENTE') ?? null; }
  isConcernedByComplement(requirementId: number): boolean { return this.pendingComplement?.requirementIds.includes(requirementId) ?? false; }
  get allConcernedRequirementsComplete(): boolean {
    const ids = this.pendingComplement?.requirementIds ?? [];
    if (!ids.length) return true;
    return (this.detail?.requirements ?? []).filter(r => ids.includes(r.id)).every(r => r.complete);
  }
  requirementLabels(ids: number[]): string { return (this.detail?.requirements ?? []).filter(r => ids.includes(r.id)).map(r => r.label).join(', '); }

  formatAmount(value: string | number): string {
    const num = Number(value);
    if (!Number.isFinite(num)) return String(value);
    return num.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  statusLabel(status: string): string { return status.replaceAll('_', ' ').toLocaleLowerCase('fr-FR'); }

  statusTone(status: string): 'warning' | 'info' | 'danger' | 'success' | 'neutral' {
    switch (status) {
      case 'A_COMPLETER':
      case 'COMPLEMENT_REQUIS': return 'warning';
      case 'EN_ANALYSE':
      case 'EN_COURS':
      case 'ACCEPTE':
      case 'SIGNE': return 'info';
      case 'REFUSE':
      case 'ANNULE': return 'danger';
      case 'MIS_EN_PLACE':
      case 'SOLDE': return 'success';
      default: return 'neutral';
    }
  }

  private message(error: unknown, fallback: string): string {
    return error instanceof HttpErrorResponse && typeof error.error?.message === 'string' ? error.error.message : fallback;
  }
}
