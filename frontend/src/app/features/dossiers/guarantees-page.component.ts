import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, Input, OnChanges, OnInit, SimpleChanges, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { DossierApiService } from '../../core/services/dossier-api.service';
import { GuaranteeApiService, GuaranteeRecord } from '../../core/services/guarantee-api.service';
import { ModalFormComponent } from '../../shared/ui/ui-dialog.component';
import { EmptyStateComponent, LoadingStateComponent, StatusBadgeComponent, ToastComponent } from '../../shared/ui/ui-primitives.component';

@Component({
  selector: 'c360-guarantees-page',
  standalone: true,
  imports: [DatePipe, FormsModule, RouterLink, ModalFormComponent, ToastComponent, StatusBadgeComponent, EmptyStateComponent, LoadingStateComponent],
  template: `
    @if (!embedded) {
      <section class="heading">
        <div>
          <p class="eyebrow">DOSSIER {{ reference }}</p>
          <h1>Garanties</h1>
          <p>Évaluation et suivi documentaire. L’application ne certifie pas juridiquement la constitution.</p>
        </div>
        <a class="secondary" [routerLink]="['/dossiers', reference]">Retour au dossier</a>
      </section>
    }

    @if (error) { <p class="notice error" role="alert">{{ error }}</p> }
    @if (success) { <c360-toast [message]="success" tone="success" (dismiss)="success=''" /> }

    @if (canPropose) {
      <div class="top-bar">
        <button class="primary compact-add-btn" type="button" (click)="proposalOpen = true">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          <span>Proposer une garantie</span>
        </button>
      </div>
      @if (proposalOpen) {
        <c360-modal-form [open]="proposalOpen" title="Proposer une garantie" eyebrow="Garanties" [busy]="busy" (dismiss)="proposalOpen = false">
          <div modal-body class="form">
            <label>
              <span>Type</span>
              <select name="type" [(ngModel)]="newType">
                <option value="HYPOTHEQUE">Hypothèque</option>
                <option value="GAGE">Gage</option>
              </select>
            </label>
            <label>
              <span>Désignation</span>
              <input name="designation" [(ngModel)]="newDesignation" maxlength="1000" required placeholder="Ex: Appartement, véhicule…" />
            </label>
          </div>
          <div modal-actions>
            <button class="secondary" type="button" [disabled]="busy" (click)="proposalOpen = false">Annuler</button>
            <button class="primary" type="button" (click)="propose()" [disabled]="busy || !newDesignation.trim()">Ajouter</button>
          </div>
        </c360-modal-form>
      }
    }

    @if (loading) {
      <c360-loading-state label="Chargement des garanties…" />
    } @else if (!guarantees.length) {
      <c360-empty-state
        title="Aucune garantie"
        description="Aucune garantie proposée pour ce dossier."
      />
    } @else {
      <div class="guarantees-list">
        @for (g of guarantees; track g.id) {
          <article class="g-card">
            <header class="g-card-head">
              <div class="g-title-wrap">
                <span class="g-shield-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
                    <path d="m9 12 2 2 4-4" />
                  </svg>
                </span>
                <div class="g-title-text">
                  <div class="g-badges-row">
                    <span class="g-type-pill">{{ guaranteeTypeLabel(g.type) }}</span>
                    <c360-status-badge [label]="guaranteeStatusLabel(g.status)" [tone]="guaranteeStatusTone(g.status)" />
                    @if (g.required) {
                      <c360-status-badge label="Exigée" tone="warning" />
                    }
                    @if (g.constitutionConfirmed) {
                      <c360-status-badge label="Constituée" tone="success" />
                    }
                  </div>
                  <h2>{{ g.designation }}</h2>
                </div>
              </div>

              <div class="g-actions">
                @if (canPropose && g.status === 'PROPOSEE') {
                  <button
                    type="button"
                    class="icon-btn"
                    title="Modifier la proposition"
                    aria-label="Modifier la proposition"
                    (click)="openOperation(g, 'edit')"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                  </button>
                }
                @if (canAssess) {
                  <button
                    type="button"
                    class="icon-btn"
                    title="Saisir une évaluation"
                    aria-label="Saisir une évaluation"
                    (click)="openOperation(g, 'assessment')"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                      <path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z" />
                    </svg>
                  </button>
                }
                @if (canAttachExisting && g.status === 'EVALUEE' && !g.required) {
                  <button
                    type="button"
                    class="icon-btn"
                    title="Rattacher à une décision"
                    aria-label="Rattacher à une décision"
                    (click)="openOperation(g, 'requirement')"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                    </svg>
                  </button>
                }
                @if (canUpload) {
                  <button
                    type="button"
                    class="icon-btn"
                    title="Ajouter un justificatif"
                    aria-label="Ajouter un justificatif"
                    (click)="openOperation(g, 'upload')"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
                      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
                      <path d="M9 15h6" />
                      <path d="M12 18v-6" />
                    </svg>
                  </button>
                }
                @if (canConfirm && g.required && !g.constitutionConfirmed) {
                  <button
                    type="button"
                    class="icon-btn is-primary"
                    title="Confirmer la constitution documentaire"
                    aria-label="Confirmer la constitution documentaire"
                    (click)="openOperation(g, 'constitution')"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
                      <path d="m9 12 2 2 4-4" />
                    </svg>
                  </button>
                }
              </div>
            </header>

            <div class="g-metrics">
              <div class="g-metric">
                <span>Valeur estimée</span>
                <strong>{{ g.estimatedValue !== null ? (formatAmount(g.estimatedValue) + ' MAD') : 'Non évaluée' }}</strong>
              </div>
              <div class="g-metric">
                <span>Montant exigé</span>
                <strong>{{ g.required && g.securedAmount !== null ? (formatAmount(g.securedAmount) + ' MAD') : 'Non exigé' }}</strong>
              </div>
              @if (g.constitutionConfirmed) {
                <div class="g-metric">
                  <span>Constitution documentaire</span>
                  <strong>{{ g.registrationReference }} · {{ g.registeredOn | date:'dd/MM/yyyy' }}</strong>
                </div>
              }
            </div>

            <div class="g-collapsibles">
              <details class="g-details">
                <summary>
                  <span class="summary-left">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
                      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
                    </svg>
                    <span>Documents</span>
                  </span>
                  <span class="summary-count">{{ g.documents.length }}</span>
                </summary>
                @if (g.documents.length) {
                  <ul class="g-doc-list">
                    @for (d of g.documents; track d.fileId) {
                      <li>
                        <div class="g-doc-info">
                          <span class="g-doc-type">{{ d.type }}</span>
                          <strong class="g-doc-name">{{ d.name }}</strong>
                          <small>{{ d.uploadedAt | date:'dd/MM/yyyy HH:mm' }}</small>
                        </div>
                        <button
                          type="button"
                          class="icon-btn"
                          title="Télécharger le document"
                          [attr.aria-label]="'Télécharger ' + d.name"
                          (click)="download(d.fileId)"
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                            <polyline points="7 10 12 15 17 10" />
                            <line x1="12" x2="12" y1="15" y2="3" />
                          </svg>
                        </button>
                      </li>
                    }
                  </ul>
                } @else {
                  <p class="g-empty-inline">Aucun document rattaché.</p>
                }
              </details>

              <details class="g-details">
                <summary>
                  <span class="summary-left">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <circle cx="12" cy="12" r="10" />
                      <polyline points="12 6 12 12 16 14" />
                    </svg>
                    <span>Historique</span>
                  </span>
                  <span class="summary-count">{{ g.history.length }}</span>
                </summary>
                @if (g.history.length) {
                  <ol class="g-timeline">
                    @for (e of g.history; track $index) {
                      <li>
                        <span class="timeline-dot" aria-hidden="true"></span>
                        <div class="timeline-content">
                          <div class="timeline-head">
                            <strong>{{ historyEventLabel(e.event) }}</strong>
                            <time>{{ e.occurredAt | date:'dd/MM/yyyy HH:mm' }}</time>
                          </div>
                          @if (e.detail) {
                            <p>{{ e.detail }}</p>
                          }
                        </div>
                      </li>
                    }
                  </ol>
                } @else {
                  <p class="g-empty-inline">Aucun événement enregistré.</p>
                }
              </details>
            </div>
          </article>
        }
      </div>
    }

    @if (operation && activeGuarantee) {
      <c360-modal-form
        [open]="!!operation"
        [title]="operationTitle"
        [eyebrow]="'Garantie · ' + guaranteeTypeLabel(activeGuarantee.type)"
        [busy]="busy"
        (dismiss)="closeOperation()"
      >
        <div modal-body class="operation-form">
          @if (operation === 'edit') {
            <label><span>Désignation</span><input [(ngModel)]="edits[activeGuarantee.id]" maxlength="1000" required /></label>
          }
          @if (operation === 'assessment') {
            @if (!hasEvaluationProof(activeGuarantee)) {
              <p class="notice warning">Ajoutez d’abord le justificatif d’évaluation dans Documents.</p>
            }
            <label><span>Valeur estimée (MAD)</span><input type="number" min="0" step="0.01" [(ngModel)]="assessment[activeGuarantee.id].value" required /></label>
            <label><span>Date d’évaluation</span><input type="date" [(ngModel)]="assessment[activeGuarantee.id].date" required /></label>
            <label><span>Observations</span><textarea [(ngModel)]="assessment[activeGuarantee.id].observations" maxlength="2000"></textarea></label>
          }
          @if (operation === 'requirement') {
            <label>
              <span>Décision de validation</span>
              <select [(ngModel)]="requirements[activeGuarantee.id].decisionId">
                <option [ngValue]="null">Sélectionner une décision</option>
                @for (d of validationDecisions; track d.id) {
                  <option [ngValue]="d.id">{{ d.approvedAmount }} MAD · {{ d.decidedAt | date:'dd/MM/yyyy HH:mm' }}</option>
                }
              </select>
            </label>
            <label><span>Montant garanti exigé (MAD)</span><input type="number" min="0.01" step="0.01" [(ngModel)]="requirements[activeGuarantee.id].amount" required /></label>
          }
          @if (operation === 'upload') {
            <label>
              <span>Type de justificatif</span>
              <select [(ngModel)]="documentTypes[activeGuarantee.id]">
                @if (auth.user?.role === 'conseiller') { <option value="JUSTIFICATIF">Justificatif de garantie</option> }
                @if (canAssess) { <option value="EVALUATION">Évaluation</option> }
                @if (canConfirm) { <option value="CONSTITUTION">Constitution</option> }
              </select>
            </label>
            <label><span>Fichier PDF/JPG/PNG (5 Mio max)</span><input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" (change)="selectFile($event)" /></label>
          }
          @if (operation === 'constitution') {
            <label><span>Référence d’inscription</span><input [(ngModel)]="constitutions[activeGuarantee.id].reference" maxlength="150" required /></label>
            <label><span>Date d’inscription</span><input type="date" [(ngModel)]="constitutions[activeGuarantee.id].date" required /></label>
            <label>
              <span>Justificatif de constitution</span>
              <select [(ngModel)]="constitutions[activeGuarantee.id].fileId">
                <option value="">Sélectionner un document</option>
                @for (d of activeGuarantee.documents; track d.fileId) {
                  @if (d.type === 'CONSTITUTION') { <option [value]="d.fileId">{{ d.name }}</option> }
                }
              </select>
            </label>
          }
        </div>
        <div modal-actions>
          <button type="button" class="secondary" [disabled]="busy" (click)="closeOperation()">Annuler</button>
          <button type="button" class="primary" [disabled]="!operationValid || busy" (click)="submitOperation()">
            {{ busy ? 'Enregistrement…' : operationSubmitLabel }}
          </button>
        </div>
      </c360-modal-form>
    }
  `,
  styles: [`
    :host { display: grid; gap: 0.75rem; min-width: 0; width: 100%; max-width: 100%; box-sizing: border-box; }
    .heading { display: flex; gap: 1rem; align-items: center; justify-content: space-between; flex-wrap: wrap; margin-bottom: 0.25rem; }
    .heading h1 { margin: 0.2rem 0; color: var(--text-primary); }
    .heading p:last-child { margin: 0; color: var(--text-secondary); font-size: 0.85rem; }
    .eyebrow { margin: 0; color: var(--primary-text); font-size: 0.7rem; font-weight: 700; letter-spacing: 0.1em; }
    .top-bar { display: flex; justify-content: flex-end; flex-wrap: wrap; }
    .compact-add-btn { display: inline-flex; align-items: center; gap: 0.4rem; min-height: 2.2rem; padding: 0.4rem 0.8rem; font-size: 0.82rem; }
    .compact-add-btn svg { width: 0.95rem; height: 0.95rem; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }

    .guarantees-list { display: grid; gap: 0.75rem; min-width: 0; }
    .g-card { display: grid; gap: 0.75rem; padding: 12px; border: 1px solid var(--border-default); border-radius: var(--radius-lg); background: var(--bg-surface); box-shadow: var(--shadow-sm); min-width: 0; }
    .g-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap; min-width: 0; }
    .g-title-wrap { display: flex; align-items: flex-start; gap: 0.65rem; min-width: 0; flex: 1 1 14rem; }
    .g-shield-icon { display: inline-flex; align-items: center; justify-content: center; width: 2rem; height: 2rem; flex: none; border-radius: var(--radius-md); background: var(--primary-soft); color: var(--primary-text); }
    .g-shield-icon svg { width: 1.05rem; height: 1.05rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .g-title-text { display: grid; gap: 0.3rem; min-width: 0; }
    .g-title-text h2 { margin: 0; color: var(--text-primary); font-size: 14px; font-weight: 600; line-height: 1.35; overflow-wrap: anywhere; }
    .g-badges-row { display: flex; align-items: center; gap: 0.35rem; flex-wrap: wrap; }
    .g-type-pill { display: inline-flex; padding: 2px 8px; border-radius: 999px; border: 1px solid var(--border-default); background: var(--bg-surface-subtle); color: var(--text-secondary); font-size: 11px; font-weight: 600; }
    .g-actions { display: flex; align-items: center; gap: 0.35rem; flex-wrap: wrap; }
    .icon-btn { display: inline-flex; align-items: center; justify-content: center; width: 2rem; height: 2rem; min-width: 2rem; min-height: 2rem; padding: 0; flex: none; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-secondary); cursor: pointer; transition: border-color var(--transition-fast), background-color var(--transition-fast), color var(--transition-fast); }
    .icon-btn:hover { border-color: var(--border-strong); color: var(--text-primary); background: var(--bg-surface-subtle); }
    .icon-btn.is-primary { border-color: var(--primary); background: var(--primary); color: var(--text-on-primary, #ffffff); }
    .icon-btn.is-primary:hover { background: var(--primary-hover); border-color: var(--primary-hover); }
    .icon-btn svg { display: block; width: 1rem; height: 1rem; flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }

    .g-metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: 0.5rem; min-width: 0; }
    .g-metric { display: grid; gap: 2px; padding: 8px 10px; border-radius: var(--radius-sm); background: var(--bg-surface-subtle); min-width: 0; }
    .g-metric span { color: var(--text-muted); font-size: 12px; font-weight: 600; }
    .g-metric strong { color: var(--text-primary); font-size: 14px; font-weight: 600; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }

    .g-collapsibles { display: grid; gap: 0.45rem; min-width: 0; }
    .g-details { border: 1px solid var(--border-default); border-radius: var(--radius-md); background: var(--bg-surface); overflow: hidden; min-width: 0; }
    .g-details summary { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; padding: 0.55rem 0.75rem; cursor: pointer; color: var(--text-primary); font-size: 13px; font-weight: 600; list-style: none; }
    .g-details summary::-webkit-details-marker { display: none; }
    .g-details[open] summary { border-bottom: 1px solid var(--border-default); background: var(--bg-surface-subtle); }
    .summary-left { display: inline-flex; align-items: center; gap: 0.45rem; }
    .summary-left svg { width: 0.95rem; height: 0.95rem; fill: none; stroke: var(--primary-text); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .summary-count { display: inline-flex; align-items: center; justify-content: center; min-width: 1.4rem; height: 1.25rem; padding: 0 0.4rem; border-radius: 999px; background: var(--bg-surface-subtle); border: 1px solid var(--border-default); color: var(--text-secondary); font-size: 11px; font-weight: 700; }

    .g-doc-list { list-style: none; margin: 0; padding: 0.5rem 0.75rem; display: grid; gap: 0.45rem; }
    .g-doc-list li { display: flex; align-items: center; justify-content: space-between; gap: 0.65rem; padding: 0.45rem 0; border-bottom: 1px solid var(--border-default); min-width: 0; }
    .g-doc-list li:last-child { border-bottom: 0; }
    .g-doc-info { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; min-width: 0; }
    .g-doc-type { padding: 1px 6px; border-radius: 4px; background: var(--bg-surface-subtle); color: var(--text-secondary); font-size: 11px; font-weight: 700; }
    .g-doc-name { color: var(--text-primary); font-size: 13px; overflow-wrap: anywhere; }
    .g-doc-info small { color: var(--text-muted); font-size: 12px; }

    .g-timeline { list-style: none; margin: 0; padding: 0.65rem 0.75rem; display: grid; gap: 0.6rem; }
    .g-timeline li { display: grid; grid-template-columns: 12px minmax(0, 1fr); gap: 0.55rem; align-items: start; position: relative; }
    .timeline-dot { width: 8px; height: 8px; margin-top: 5px; border-radius: 50%; background: var(--primary); box-shadow: 0 0 0 3px var(--primary-soft); }
    .timeline-content { display: grid; gap: 2px; min-width: 0; }
    .timeline-head { display: flex; align-items: baseline; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap; }
    .timeline-head strong { color: var(--text-primary); font-size: 13px; font-weight: 600; }
    .timeline-head time { color: var(--text-muted); font-size: 11px; font-variant-numeric: tabular-nums; }
    .timeline-content p { margin: 0; color: var(--text-secondary); font-size: 12px; overflow-wrap: anywhere; }
    .g-empty-inline { margin: 0; padding: 0.65rem 0.75rem; color: var(--text-muted); font-size: 12px; }

    .primary, .secondary { min-height: 2.3rem; padding: 0.45rem 0.85rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); font: inherit; font-weight: 600; cursor: pointer; text-decoration: none; }
    .secondary:hover:not(:disabled) { border-color: var(--border-strong); background: var(--bg-surface-subtle); }
    .primary { background: var(--primary); border-color: var(--primary); color: var(--text-on-primary, #fff); }
    .primary:hover:not(:disabled) { background: var(--primary-hover); }
    .primary:disabled, .secondary:disabled { opacity: 0.55; cursor: not-allowed; }
    .form, .operation-form { display: grid; gap: 0.85rem; }
    .form label, .operation-form label { display: grid; gap: 0.35rem; color: var(--text-secondary); font-size: 0.82rem; font-weight: 600; }
    .form input, .form select, .operation-form input, .operation-form select, .operation-form textarea { width: 100%; min-height: 2.45rem; box-sizing: border-box; padding: 0.5rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); font: inherit; }
    .operation-form textarea { min-height: 5.5rem; resize: vertical; }
    .notice { margin: 0; padding: 0.7rem; border-radius: var(--radius-sm); font-size: 0.84rem; }
    .notice.error { background: var(--danger-soft); color: var(--danger); }
    .notice.warning { background: var(--warning-soft); color: var(--warning); }
  `],
})
export class GuaranteesPageComponent implements OnInit, OnChanges {
  readonly auth = inject(AuthService);
  private readonly api = inject(GuaranteeApiService);
  private readonly dossierApi = inject(DossierApiService);
  private readonly route = inject(ActivatedRoute);

  @Input() embedded = false;
  @Input() embeddedReference = '';
  @Input() readOnly = false;

  reference = '';
  guarantees: GuaranteeRecord[] = [];
  loading = false;
  busy = false;
  error = '';
  success = '';
  newType: 'HYPOTHEQUE' | 'GAGE' = 'HYPOTHEQUE';
  newDesignation = '';
  proposalOpen = false;
  operation: 'edit' | 'assessment' | 'requirement' | 'upload' | 'constitution' | null = null;
  activeGuarantee: GuaranteeRecord | null = null;
  uploadFile: File | null = null;
  dossierStatus = '';
  decisions: { id: number; type: string; approvedAmount: string | null; decidedByUserId: number; decidedAt: string }[] = [];
  edits: Record<number, string> = {};
  assessment: Record<number, { value: number | null; date: string; observations: string }> = {};
  requirements: Record<number, { decisionId: number | null; amount: number | null }> = {};
  constitutions: Record<number, { reference: string; date: string; fileId: string }> = {};
  documentTypes: Record<number, string> = {};

  get canPropose() { return !this.readOnly && this.auth.user?.role === 'conseiller' && this.auth.hasPermission('UC-073'); }
  get canAssess() { return !this.readOnly && ['analyste', 'responsable', 'administrateur'].includes(this.auth.user?.role ?? '') && this.auth.hasPermission('UC-074'); }
  get canRequire() { return !this.readOnly && this.auth.hasPermission('UC-075') && ['analyste', 'responsable', 'administrateur'].includes(this.auth.user?.role ?? ''); }
  get isResponsible() { return this.auth.user?.role === 'responsable'; }
  get canConfirm() { return !this.readOnly && this.isResponsible && this.auth.hasPermission('UC-076'); }
  get canUpload() { return !this.readOnly && this.auth.hasPermission('UC-077'); }
  get validationDecisions() { return this.decisions.filter(decision => decision.type === 'VALIDATION' && decision.decidedByUserId === Number(this.auth.user?.id)); }
  get canAttachExisting(): boolean { return this.canRequire && ['ACCEPTE', 'SIGNE'].includes(this.dossierStatus) && this.validationDecisions.length > 0; }
  get operationTitle(): string {
    return ({
      edit: 'Modifier la proposition',
      assessment: 'Saisir une évaluation',
      requirement: 'Rattacher à une décision',
      upload: 'Ajouter un justificatif',
      constitution: 'Confirmer la constitution documentaire',
    } as const)[this.operation!] ?? '';
  }
  get operationSubmitLabel(): string {
    return ({
      edit: 'Enregistrer',
      assessment: 'Enregistrer l’évaluation',
      requirement: 'Rattacher la garantie',
      upload: 'Importer le justificatif',
      constitution: 'Confirmer',
    } as const)[this.operation!] ?? 'Enregistrer';
  }
  get operationValid(): boolean {
    if (!this.operation || !this.activeGuarantee) return false;
    const id = this.activeGuarantee.id;
    if (this.operation === 'edit') return !!this.edits[id]?.trim();
    if (this.operation === 'assessment') return this.assessment[id]?.value !== null && this.assessment[id]?.value !== undefined && this.hasEvaluationProof(this.activeGuarantee);
    if (this.operation === 'requirement') return !!this.requirements[id]?.decisionId && Number(this.requirements[id]?.amount) > 0;
    if (this.operation === 'upload') return !!this.uploadFile;
    if (this.operation === 'constitution') {
      const value = this.constitutions[id];
      return !!value?.reference.trim() && !!value.date && !!value.fileId;
    }
    return false;
  }

  ngOnInit(): void {
    this.reference = this.embeddedReference || (this.route.snapshot.paramMap.get('reference') ?? '');
    if (this.reference) this.load();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['embeddedReference'] && !changes['embeddedReference'].firstChange) {
      this.reference = this.embeddedReference || '';
      if (this.reference) this.load();
    }
  }

  load(): void {
    this.loading = true;
    forkJoin({ guarantees: this.api.list(this.reference), dossier: this.dossierApi.get(this.reference) }).subscribe({
      next: ({ guarantees, dossier }) => {
        this.guarantees = guarantees;
        this.dossierStatus = dossier.status;
        this.decisions = dossier.decisions;
        for (const g of guarantees) {
          this.edits[g.id] = g.designation;
          this.assessment[g.id] = { value: null, date: new Date().toISOString().slice(0, 10), observations: '' };
          this.requirements[g.id] = { decisionId: null, amount: null };
          this.constitutions[g.id] = { reference: '', date: '', fileId: '' };
          this.documentTypes[g.id] = this.auth.user?.role === 'administrateur' ? 'EVALUATION' : 'JUSTIFICATIF';
        }
        this.loading = false;
      },
      error: e => this.fail(e, 'Les garanties ne peuvent pas être chargées.'),
    });
  }

  guaranteeTypeLabel(type: string): string {
    if (type === 'HYPOTHEQUE') return 'Hypothèque';
    if (type === 'GAGE') return 'Gage';
    return type.replaceAll('_', ' ');
  }

  historyEventLabel(event: string): string {
    const labels: Record<string, string> = {
      GUARANTEE_PROPOSED: 'Garantie proposée',
      GUARANTEE_UPDATED: 'Proposition modifiée',
      GUARANTEE_ASSESSED: 'Évaluation enregistrée',
      GUARANTEE_REQUIRED: 'Garantie exigée par la décision',
      GUARANTEE_DOCUMENT_UPLOADED: 'Justificatif importé',
      GUARANTEE_CONSTITUTION_CONFIRMED: 'Constitution documentaire confirmée',
      GUARANTEE_RELEASED: 'Garantie libérée',
      COLLATERAL_PROPOSED: 'Garantie proposée',
      COLLATERAL_ASSESSED: 'Évaluation enregistrée',
      COLLATERAL_REQUIRED: 'Garantie exigée par la décision',
      COLLATERAL_CONFIRMED: 'Constitution documentaire confirmée',
      COLLATERAL_RELEASED: 'Garantie libérée',
      PROPOSEE: 'Garantie proposée',
      EVALUEE: 'Évaluation enregistrée',
      CONSTITUEE: 'Constitution documentaire confirmée',
      LIBEREE: 'Garantie libérée',
    };
    const mapped = labels[event];
    if (mapped) return mapped;
    const formatted = event.replaceAll('_', ' ').toLocaleLowerCase('fr-FR');
    return formatted.charAt(0).toLocaleUpperCase('fr-FR') + formatted.slice(1);
  }

  guaranteeStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      PROPOSEE: 'Proposée',
      EVALUEE: 'Évaluée',
      CONSTITUEE: 'Constituée',
      LIBEREE: 'Libérée',
    };
    return labels[status] ?? status.replaceAll('_', ' ');
  }

  guaranteeStatusTone(status: string): 'warning' | 'info' | 'danger' | 'success' | 'neutral' {
    switch (status) {
      case 'PROPOSEE': return 'neutral';
      case 'EVALUEE': return 'info';
      case 'CONSTITUEE':
      case 'LIBEREE': return 'success';
      default: return 'neutral';
    }
  }

  formatAmount(value: string | number): string {
    const num = Number(value);
    if (!Number.isFinite(num)) return String(value);
    return num.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  propose(): void {
    if (!this.newDesignation.trim() || this.busy) return;
    this.busy = true;
    this.api.propose(this.reference, this.newType, this.newDesignation.trim()).subscribe({
      next: () => {
        this.busy = false;
        this.proposalOpen = false;
        this.newDesignation = '';
        this.success = 'Garantie proposée.';
        this.error = '';
        this.load();
      },
      error: e => {
        this.busy = false;
        this.fail(e, 'La garantie n’a pas pu être proposée.');
      },
    });
  }

  openOperation(g: GuaranteeRecord, operation: NonNullable<GuaranteesPageComponent['operation']>): void {
    this.activeGuarantee = g;
    this.operation = operation;
    this.uploadFile = null;
    this.edits[g.id] = g.designation;
    this.assessment[g.id] ??= { value: null, date: new Date().toISOString().slice(0, 10), observations: '' };
    this.requirements[g.id] ??= { decisionId: null, amount: null };
    this.constitutions[g.id] ??= { reference: '', date: '', fileId: '' };
  }

  closeOperation(): void {
    if (this.busy) return;
    this.operation = null;
    this.activeGuarantee = null;
    this.uploadFile = null;
  }

  selectFile(event: Event): void {
    this.uploadFile = (event.target as HTMLInputElement).files?.[0] ?? null;
  }

  submitOperation(): void {
    const g = this.activeGuarantee;
    if (!g || !this.operation || !this.operationValid || this.busy) return;
    if (this.operation === 'edit') { this.update(g); return; }
    if (this.operation === 'assessment') { this.assess(g); return; }
    if (this.operation === 'requirement') { this.require(g); return; }
    if (this.operation === 'constitution') { this.confirm(g); return; }
    if (this.operation === 'upload' && this.uploadFile) {
      this.busy = true;
      this.api.upload(this.reference, g.id, this.documentTypes[g.id], this.uploadFile).subscribe({
        next: () => {
          this.busy = false;
          this.closeOperation();
          this.success = 'Justificatif ajouté.';
          this.load();
        },
        error: e => {
          this.busy = false;
          this.fail(e, 'Le justificatif n’a pas été ajouté.');
        },
      });
    }
  }

  update(g: GuaranteeRecord): void {
    this.run(this.api.update(this.reference, g, this.edits[g.id].trim()), 'Garantie modifiée.');
  }

  hasEvaluationProof(g: GuaranteeRecord): boolean {
    return g.documents.some(document => document.type === 'EVALUATION');
  }

  assess(g: GuaranteeRecord): void {
    const a = this.assessment[g.id];
    if (a.value === null || !this.hasEvaluationProof(g)) return;
    this.run(this.api.assess(this.reference, g.id, a.value, a.date, a.observations), 'Évaluation enregistrée.');
  }

  require(g: GuaranteeRecord): void {
    const r = this.requirements[g.id];
    if (!r.decisionId || !r.amount) return;
    this.run(this.api.require(this.reference, g.id, r.decisionId, r.amount), 'Garantie exigée par la décision.');
  }

  confirm(g: GuaranteeRecord): void {
    const c = this.constitutions[g.id];
    this.run(this.api.confirm(this.reference, g.id, c.reference, c.date, c.fileId), 'Constitution documentaire confirmée.');
  }

  upload(g: GuaranteeRecord, event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.api.upload(this.reference, g.id, this.documentTypes[g.id], file).subscribe({
      next: () => { this.success = 'Justificatif ajouté.'; this.load(); },
      error: e => this.fail(e, 'Le justificatif n’a pas été ajouté.'),
    });
  }

  canUploadTypes(_g: GuaranteeRecord): boolean { return this.canUpload; }

  download(fileId: string): void {
    this.api.download(this.reference, fileId).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = fileId;
        anchor.click();
        URL.revokeObjectURL(url);
      },
      error: e => this.fail(e, 'Le justificatif est indisponible.'),
    });
  }

  private run<T extends GuaranteeRecord>(request: import('rxjs').Observable<T>, message: string): void {
    this.busy = true;
    request.subscribe({
      next: () => {
        this.busy = false;
        this.closeOperation();
        this.success = message;
        this.error = '';
        this.load();
      },
      error: e => {
        this.busy = false;
        this.fail(e, 'L’opération a échoué.');
      },
    });
  }

  private fail(e: unknown, fallback: string): void {
    this.loading = false;
    this.error = e instanceof HttpErrorResponse && typeof e.error?.message === 'string' ? e.error.message : fallback;
    this.success = '';
  }
}
