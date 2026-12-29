import { DatePipe, DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, Input, OnDestroy, OnInit, inject } from '@angular/core';
import { Subscription } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AnalysisApiService, AnalysisDashboard, DecisionAuthorization } from '../../core/services/analysis-api.service';
import { DossierDetail, DossierPage, DossierSummary, DossierApiService } from '../../core/services/dossier-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationModalService } from '../../core/services/notification-modal.service';
import { DossierContractSignaturesComponent } from './dossier-contract-signatures.component';
import { DossierDetailSection, DossierDetailSectionsComponent } from './dossier-detail-sections.component';
import { GuaranteesPageComponent } from './guarantees-page.component';
import { GuaranteeApiService, GuaranteeRecord } from '../../core/services/guarantee-api.service';
import { StatusBadgeComponent, ToastComponent } from '../../shared/ui/ui-primitives.component';
import { FilterBarComponent, PaginationComponent } from '../../shared/ui/ui-data.component';
import { ConfirmDialogComponent, ModalFormComponent } from '../../shared/ui/ui-dialog.component';

@Component({
  selector: 'c360-analysis-workspace', standalone: true,
  imports: [FormsModule, RouterLink, DatePipe, DecimalPipe, NgTemplateOutlet, DossierContractSignaturesComponent, DossierDetailSectionsComponent, GuaranteesPageComponent, StatusBadgeComponent, ToastComponent, FilterBarComponent, PaginationComponent, ModalFormComponent, ConfirmDialogComponent],
  template: `
    @if (modalOnly) {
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
            <p class="notice error" role="alert">{{ error }}</p>
          } @else if (detail) {
            @if (success) { <c360-toast [message]="success" tone="success" (dismiss)="success=''" /> }
            <ng-container *ngTemplateOutlet="detailTabsBody" />
          }
        </div>
        <div modal-actions>
          <button type="button" class="secondary" (click)="closeDetailModal()">Fermer</button>
        </div>
      </c360-modal-form>
    } @else if (directDetailMode) {
      <section class="heading">
        <div>
          <p class="eyebrow">INSTRUCTION DU CRÉDIT</p>
          <h1>{{ detail?.reference || reference }} · {{ detail?.client?.firstName }} {{ detail?.client?.lastName }}</h1>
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
      @if (error) { <p class="notice error" role="alert">{{ error }}</p> }
      @if (success) { <c360-toast [message]="success" tone="success" (dismiss)="success=''" /> }
      @if (detail) {
        <ng-container *ngTemplateOutlet="detailTabsBody" />
      }
    } @else {
      <section class="heading">
        <div>
          <p class="eyebrow">ESPACE {{ isSupervisor ? 'RESPONSABLE' : 'ANALYSTE' }}</p>
          <h1>{{ view === 'dashboard' ? (isSupervisor ? 'Pilotage de la supervision' : 'Pilotage de l’instruction') : view === 'queue' ? (isSupervisor ? 'File à superviser' : 'Dossiers à traiter') : view === 'decisions' ? 'Décisions en attente' : (isSupervisor ? 'Dossiers supervisés' : 'Mes dossiers affectés') }}</h1>
          <p>{{ isSupervisor ? 'Indicateurs et dossiers dans le périmètre de supervision.' : 'Indicateurs et dossiers affectés à votre activité d’analyse.' }}</p>
        </div>
      </section>
      @if (error && !modalOpen) { <p class="notice error" role="alert">{{ error }}</p> }
      @if (success && !modalOpen) { <c360-toast [message]="success" tone="success" (dismiss)="success=''" /> }
      @if (view === 'dashboard') {
        @if (loading) {
          <p class="state" role="status">Chargement…</p>
        } @else if (dashboard) {
          @if (isSupervisor) {
            <!-- RESPONSABLE Supervision KPI Cards -->
            <section class="sup-kpi-grid" aria-label="Indicateurs de supervision">
              <a class="sup-kpi-card" [routerLink]="auth.hasPermission('UC-012') ? '/dossiers' : (auth.hasPermission('UC-020') ? '/analyses/mes-dossiers' : null)">
                <div class="sup-kpi-top">
                  <span>Total des dossiers supervisés</span>
                  <span class="sup-kpi-icon is-info" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><path d="M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z"/></svg>
                  </span>
                </div>
                <strong>{{ totalDashboardDossiers }}</strong>
                <small>Tous statuts supervisés</small>
              </a>

              <a class="sup-kpi-card" [routerLink]="auth.hasPermission('UC-020') ? '/analyses/a-traiter' : null">
                <div class="sup-kpi-top">
                  <span>Dossiers non affectés</span>
                  <span class="sup-kpi-icon is-info" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M12 18v-6"/><path d="M9 15h6"/></svg>
                  </span>
                </div>
                <strong>{{ dashboard.unassigned }}</strong>
                <small>File d’attente</small>
              </a>

              <a class="sup-kpi-card" [routerLink]="auth.hasPermission('UC-020') ? '/analyses/mes-dossiers' : null">
                <div class="sup-kpi-top">
                  <span>Dossiers à superviser</span>
                  <span class="sup-kpi-icon is-primary" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
                  </span>
                </div>
                <strong>{{ dashboard.assignedToMe }}</strong>
                <small>Dossiers actifs en cours</small>
              </a>

              <a class="sup-kpi-card" [routerLink]="auth.hasPermission('UC-020') ? '/analyses/mes-dossiers' : null" [queryParams]="auth.hasPermission('UC-020') ? { status: 'COMPLEMENT_REQUIS' } : null">
                <div class="sup-kpi-top">
                  <span>Compléments à contrôler</span>
                  <span class="sup-kpi-icon is-warning" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
                  </span>
                </div>
                <strong>{{ dashboard.awaitingComplement }}</strong>
                <small>En attente de vérification</small>
              </a>

              <a class="sup-kpi-card" [routerLink]="auth.hasPermission('UC-028') ? '/analyses/decisions' : null">
                <div class="sup-kpi-top">
                  <span>Décisions en attente</span>
                  <span class="sup-kpi-icon is-success" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>
                  </span>
                </div>
                <strong>{{ pendingDecisionsCount }}</strong>
                <small>Validation financière</small>
              </a>
            </section>

            <!-- Donut Chart + Quick Actions -->
            <div class="sup-main-grid">
              <section class="panel sup-panel" aria-label="Répartition du portefeuille par statut">
                <div class="sup-panel-head">
                  <div>
                    <p class="eyebrow">PORTEFEUILLE</p>
                    <h2>Répartition par statut</h2>
                  </div>
                  <span class="sup-total-pill">{{ totalDashboardDossiers }} dossier(s)</span>
                </div>

                @if (donutSegments.length === 0) {
                  <p class="empty">Aucun dossier enregistré dans le périmètre.</p>
                } @else {
                  <div class="donut-layout">
                    <div class="donut-wrap">
                      <svg class="donut-svg" viewBox="0 0 180 180" role="img" [attr.aria-label]="'Répartition de ' + totalDashboardDossiers + ' dossiers par statut'">
                        <circle class="donut-track" cx="90" cy="90" r="68" />
                        @for (seg of donutSegments; track seg.status) {
                          <circle
                            class="donut-segment"
                            cx="90"
                            cy="90"
                            r="68"
                            [attr.stroke]="seg.color"
                            [attr.stroke-dasharray]="seg.dashArray"
                            [attr.stroke-dashoffset]="seg.dashOffset"
                          />
                        }
                      </svg>
                      <div class="donut-center">
                        <strong>{{ totalDashboardDossiers }}</strong>
                        <span>Dossiers</span>
                      </div>
                    </div>

                    <ul class="donut-legend">
                      @for (seg of donutSegments; track seg.status) {
                        <li>
                          <span class="legend-left">
                            <span class="legend-dot" [style.background]="seg.color"></span>
                            <span class="legend-label">{{ seg.label }}</span>
                          </span>
                          <span class="legend-right">
                            <strong>{{ seg.count }}</strong>
                            <small>{{ seg.percent }} %</small>
                          </span>
                        </li>
                      }
                    </ul>
                  </div>
                }
              </section>

              <section class="panel sup-panel" aria-label="Accès rapides">
                <div class="sup-panel-head">
                  <div>
                    <p class="eyebrow">ACCÈS RAPIDES</p>
                    <h2>Espaces de supervision</h2>
                  </div>
                </div>
                <div class="quick-actions-grid">
                  @for (action of supervisorQuickActions; track action.route) {
                    <a class="quick-action-tile" [routerLink]="action.route">
                      <span class="qa-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24"><path [attr.d]="action.icon" /></svg>
                      </span>
                      <span class="qa-text">
                        <strong>{{ action.label }}</strong>
                        <small>{{ action.hint }}</small>
                      </span>
                      <svg class="qa-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
                    </a>
                  }
                </div>
              </section>
            </div>

            <!-- Priority Monitoring Table -->
            @if (auth.hasPermission('UC-020') && auth.hasPermission('UC-028')) {
              <section class="panel sup-panel" aria-label="Suivi prioritaire">
                <div class="sup-panel-head">
                  <div>
                    <p class="eyebrow">SUIVI PRIORITAIRE</p>
                    <h2>Dossiers nécessitant une attention</h2>
                  </div>
                  <a class="secondary compact-link" routerLink="/analyses/decisions">Voir tout</a>
                </div>
                @if (priorityLoading) {
                  <p class="state" role="status">Chargement des dossiers prioritaires…</p>
                } @else if (priorityDossiers.length === 0) {
                  <p class="empty">Aucun dossier prioritaire en attente.</p>
                } @else {
                  <div class="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Référence</th>
                          <th>Client</th>
                          <th>Produit</th>
                          <th class="num">Montant</th>
                          <th>Statut</th>
                          <th class="actions-col">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        @for (item of priorityDossiers; track item.id) {
                          <tr>
                            <td><strong>{{ item.reference }}</strong></td>
                            <td><span class="client-semibold">{{ item.clientName }}</span></td>
                            <td>{{ item.productLabel }}</td>
                            <td class="num">{{ item.requestedAmount | number:'1.2-2':'fr-FR' }} MAD</td>
                            <td><c360-status-badge [label]="statusLabel(item.status)" [tone]="statusTone(item.status)" /></td>
                            <td class="actions-col">
                              <button
                                type="button"
                                class="icon-btn"
                                title="Voir les détails"
                                [attr.aria-label]="'Voir les détails du dossier ' + item.reference"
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
                  </div>
                }
              </section>
            }

            <!-- Modal for Priority Monitoring -->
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
                  <p class="notice error" role="alert">{{ error }}</p>
                } @else if (detail) {
                  @if (success) { <c360-toast [message]="success" tone="success" (dismiss)="success=''" /> }
                  <ng-container *ngTemplateOutlet="detailTabsBody" />
                }
              </div>
              <div modal-actions>
                <button type="button" class="secondary" (click)="closeDetailModal()">Fermer</button>
              </div>
            </c360-modal-form>
          } @else {
            <!-- ANALYSTE Instruction KPI Cards -->
            <section class="sup-kpi-grid" aria-label="Indicateurs de l’instruction">
              <a class="sup-kpi-card" [routerLink]="auth.hasPermission('UC-020') ? '/analyses/a-traiter' : null">
                <div class="sup-kpi-top">
                  <span>Dossiers non affectés</span>
                  <span class="sup-kpi-icon is-info" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M12 18v-6"/><path d="M9 15h6"/></svg>
                  </span>
                </div>
                <strong>{{ dashboard.unassigned }}</strong>
                <small>Dossiers à traiter</small>
              </a>

              <a class="sup-kpi-card" [routerLink]="auth.hasPermission('UC-020') ? '/analyses/mes-dossiers' : null">
                <div class="sup-kpi-top">
                  <span>Dossiers affectés</span>
                  <span class="sup-kpi-icon is-primary" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
                  </span>
                </div>
                <strong>{{ dashboard.assignedToMe }}</strong>
                <small>En cours : {{ inProgressAnalysisCount }}</small>
              </a>

              <a class="sup-kpi-card" [routerLink]="auth.hasPermission('UC-020') ? '/analyses/mes-dossiers' : null" [queryParams]="auth.hasPermission('UC-020') ? { status: 'COMPLEMENT_REQUIS' } : null">
                <div class="sup-kpi-top">
                  <span>Compléments à vérifier</span>
                  <span class="sup-kpi-icon is-warning" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
                  </span>
                </div>
                <strong>{{ dashboard.awaitingComplement }}</strong>
                <small>Retour conseiller</small>
              </a>

              <a class="sup-kpi-card" [routerLink]="auth.hasPermission('UC-028') ? '/analyses/decisions' : null">
                <div class="sup-kpi-top">
                  <span>Décisions en attente</span>
                  <span class="sup-kpi-icon is-success" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>
                  </span>
                </div>
                <strong>{{ pendingDecisionsCount }}</strong>
                <small>Validation selon habilitation</small>
              </a>
            </section>

            <!-- Donut Chart + Quick Actions -->
            <div class="sup-main-grid">
              <section class="panel sup-panel" aria-label="Répartition du portefeuille par statut">
                <div class="sup-panel-head">
                  <div>
                    <p class="eyebrow">PORTEFEUILLE</p>
                    <h2>Répartition par statut</h2>
                  </div>
                  <span class="sup-total-pill">{{ totalDashboardDossiers }} dossier(s)</span>
                </div>

                @if (donutSegments.length === 0) {
                  <p class="empty">Aucun dossier enregistré dans votre périmètre.</p>
                } @else {
                  <div class="donut-layout">
                    <div class="donut-wrap">
                      <svg class="donut-svg" viewBox="0 0 180 180" role="img" [attr.aria-label]="'Répartition de ' + totalDashboardDossiers + ' dossiers par statut'">
                        <circle class="donut-track" cx="90" cy="90" r="68" />
                        @for (seg of donutSegments; track seg.status) {
                          <circle
                            class="donut-segment"
                            cx="90"
                            cy="90"
                            r="68"
                            [attr.stroke]="seg.color"
                            [attr.stroke-dasharray]="seg.dashArray"
                            [attr.stroke-dashoffset]="seg.dashOffset"
                          />
                        }
                      </svg>
                      <div class="donut-center">
                        <strong>{{ totalDashboardDossiers }}</strong>
                        <span>Dossiers</span>
                      </div>
                    </div>

                    <ul class="donut-legend">
                      @for (seg of donutSegments; track seg.status) {
                        <li>
                          <span class="legend-left">
                            <span class="legend-dot" [style.background]="seg.color"></span>
                            <span class="legend-label">{{ seg.label }}</span>
                          </span>
                          <span class="legend-right">
                            <strong>{{ seg.count }}</strong>
                            <small>{{ seg.percent }} %</small>
                          </span>
                        </li>
                      }
                    </ul>
                  </div>
                }
              </section>

              <section class="panel sup-panel" aria-label="Accès rapides">
                <div class="sup-panel-head">
                  <div>
                    <p class="eyebrow">ACCÈS RAPIDES</p>
                    <h2>Espaces d’instruction</h2>
                  </div>
                </div>
                <div class="quick-actions-grid">
                  @for (action of analystQuickActions; track action.route) {
                    <a class="quick-action-tile" [routerLink]="action.route">
                      <span class="qa-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24"><path [attr.d]="action.icon" /></svg>
                      </span>
                      <span class="qa-text">
                        <strong>{{ action.label }}</strong>
                        <small>{{ action.hint }}</small>
                      </span>
                      <svg class="qa-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
                    </a>
                  }
                </div>
              </section>
            </div>
          }
        }
      } @else {
        <section class="panel list-panel">
          <c360-filter-bar searchPlaceholder="Référence, client ou CIN" filterLabel="Statut" [options]="statusFilterOptions" [queryValue]="query" [filterValue]="status" (apply)="applyListFilters($event)" />
          @if (loading) {
            <p class="state loading-state" role="status">Chargement des dossiers…</p>
          } @else if (page && page.content.length === 0) {
            <p class="empty">Aucun dossier à afficher.</p>
          } @else if (page) {
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Référence</th>
                    <th>Client</th>
                    <th>Produit</th>
                    <th class="num">Montant</th>
                    <th>Statut</th>
                    <th>Mis à jour</th>
                    <th class="actions-col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  @for (item of page.content; track item.id) {
                    <tr>
                      <td><strong>{{ item.reference }}</strong></td>
                      <td><span class="client-semibold">{{ item.clientName }}</span></td>
                      <td>{{ item.productLabel }}</td>
                      <td class="num">{{ item.requestedAmount | number:'1.2-2':'fr-FR' }} MAD</td>
                      <td><c360-status-badge [label]="statusLabel(item.status)" [tone]="statusTone(item.status)" /></td>
                      <td>{{ item.updatedAt | date:'short' }}</td>
                      <td class="actions-col">
                        @if (view === 'queue' && auth.hasPermission('UC-021')) {
                          <button class="secondary" type="button" [disabled]="saving" (click)="take(item)">Prendre en charge</button>
                        } @else {
                          <button
                            type="button"
                            class="icon-btn"
                            title="Voir les détails"
                            [attr.aria-label]="'Voir les détails du dossier ' + item.reference"
                            (click)="openDetailModal(item.reference)"
                          >
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
                              <circle cx="12" cy="12" r="3" />
                            </svg>
                          </button>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            @if (page.totalElements > 0) {
              <c360-pagination
                [page]="page.number + 1"
                [pageCount]="page.totalPages || 1"
                (pageChange)="changePage($event - 1)"
              />
            }
          }
        </section>

        <!-- Dossier Details Modal -->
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
              <p class="notice error" role="alert">{{ error }}</p>
            } @else if (detail) {
              @if (success) { <c360-toast [message]="success" tone="success" (dismiss)="success=''" /> }
              <ng-container *ngTemplateOutlet="detailTabsBody" />
            }
          </div>
          <div modal-actions>
            <button type="button" class="secondary" (click)="closeDetailModal()">Fermer</button>
          </div>
        </c360-modal-form>
      }
    }

    <ng-template #detailTabsBody>
      @if (detail) {
        <div class="sticky-detail-head">
          <div class="modal-status-row">
            <span class="modal-meta-text">
              {{ detail.productLabel }} · {{ detail.requestedAmount | number:'1.2-2':'fr-FR' }} MAD · {{ detail.durationMonths }} mois
            </span>
            <c360-status-badge [label]="statusLabel(detail.status)" [tone]="statusTone(detail.status)" />
          </div>
          <c360-dossier-detail-sections [sections]="detailSections" [activeId]="activeDetailSection" (activeIdChange)="activeDetailSection=$event" />
        </div>
        @if (activeDetailSection === 'dossier-information') {
          <section class="info-cards-grid" id="dossier-information" aria-label="Informations du dossier">
            <article class="info-card">
              <div class="info-card-head">
                <span class="info-card-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg></span>
                <span>Montant demandé</span>
              </div>
              <strong>{{ detail.requestedAmount | number:'1.2-2':'fr-FR' }} MAD</strong>
              <small>{{ detail.durationMonths }} mois</small>
            </article>
            <article class="info-card">
              <div class="info-card-head">
                <span class="info-card-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg></span>
                <span>Revenu net mensuel</span>
              </div>
              <strong>{{ detail.monthlyIncome | number:'1.2-2':'fr-FR' }} MAD</strong>
              <small>Charges : {{ detail.monthlyCharges | number:'1.2-2':'fr-FR' }} MAD</small>
            </article>
            <article class="info-card">
              <div class="info-card-head">
                <span class="info-card-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><line x1="19" x2="5" y1="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/></svg></span>
                <span>Taux nominal annuel</span>
              </div>
              <strong>{{ detail.annualRate }} %</strong>
              <small>Produit v{{ detail.productVersion }}</small>
            </article>
            <article class="info-card">
              <div class="info-card-head">
                <span class="info-card-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect width="20" height="14" x="2" y="7" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg></span>
                <span>Produit figé</span>
              </div>
              <strong>{{ detail.productLabel }}</strong>
              <small>{{ detail.client.firstName }} {{ detail.client.lastName }}</small>
            </article>
          </section>
        }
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
                <div class="decision-badges">
                  <span class="auth-badge" [class.is-ok]="hasSufficientAuthorization" [class.is-ko]="!hasSufficientAuthorization">
                    @if (hasSufficientAuthorization) {
                      <svg class="btn-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>
                      <span>Habilitation suffisante</span>
                    } @else {
                      <svg class="btn-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>
                      <span>Habilitation insuffisante</span>
                    }
                  </span>
                  @if (isAnalysisIneligible) {
                    <span class="auth-badge is-ko">
                      <svg class="btn-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/></svg>
                      <span>Dossier non éligible</span>
                    </span>
                  }
                </div>
              }
            </div>

            @if (authorization) {
              <p class="auth-reason">
                @if (isAnalysisIneligible) {
                  @if (hasSufficientAuthorization) {
                    Le montant demandé respecte votre plafond d’habilitation, mais l’analyse financière conclut à la non-éligibilité du dossier. La validation est impossible ; seul un refus motivé peut être prononcé.
                  } @else {
                    Le dossier est non éligible selon l’analyse financière et le montant demandé n’est pas couvert par votre plafond d’habilitation. La validation est impossible.
                  }
                } @else {
                  {{ authorization.reason }}
                  @if (!authorization.authorized && authorization.requiredRole) {
                    <strong> Rôle requis selon les habilitations actives : {{ authorization.requiredRole }}.</strong>
                  }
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
                  <div class="auth-track"><div class="auth-fill" [class.over]="!hasSufficientAuthorization" [style.width.%]="authorizationProgressPercent > 100 ? 100 : authorizationProgressPercent"></div></div>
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
        @if (activeDetailSection === 'dossier-guarantees' && auth.hasPermission('UC-077')) {
          <c360-guarantees-page [embedded]="true" [embeddedReference]="reference || detail.reference" />
        }
        @if (activeDetailSection === 'dossier-contract') { <c360-dossier-contract-signatures [reference]="reference" [status]="detail.status" (statusChanged)="onStatusChange($event)" (refreshRequested)="loadDetail()" /> }
        @if(analysisFormOpen){<c360-modal-form [open]="analysisFormOpen" title="Observations d’analyse" eyebrow="Instruction" [busy]="saving" (dismiss)="analysisFormOpen=false"><label modal-body class="modal-field">Observations<textarea name="observations" [(ngModel)]="observations" maxlength="10000" rows="6"></textarea></label><div modal-actions><button type="button" class="secondary" [disabled]="saving" (click)="analysisFormOpen=false">Annuler</button><button type="button" class="primary" [disabled]="saving" (click)="saveAnalysis()">Enregistrer l’analyse</button></div></c360-modal-form>}
        @if(complementFormOpen){<c360-modal-form [open]="complementFormOpen" title="Demander un complément" eyebrow="Instruction" [busy]="saving" (dismiss)="complementFormOpen=false"><div modal-body class="modal-form"><label>Motif et informations attendues<textarea name="complementReason" [(ngModel)]="complementReason" maxlength="2000" rows="4" required></textarea></label><fieldset><legend>Pièces à compléter</legend><div class="checks">@for(req of detail.requirements;track req.id){<label><input type="checkbox" [checked]="selectedRequirements.has(req.id)" (change)="toggleRequirement(req.id,$event)">{{req.label}}</label>}</div></fieldset></div><div modal-actions><button type="button" class="secondary" [disabled]="saving" (click)="complementFormOpen=false">Annuler</button><button type="button" class="primary" [disabled]="saving||!complementReason.trim()" (click)="askComplement()">Envoyer la demande</button></div></c360-modal-form>}
        @if(decisionFormOpen){<c360-modal-form [open]="decisionFormOpen" title="Valider le dossier" eyebrow="Décision financière" size="lg" [busy]="saving" (dismiss)="decisionFormOpen=false"><div modal-body class="modal-form"><div class="form-grid"><label>Montant accordé (MAD)<input type="number" min="0.01" step="0.01" [(ngModel)]="approvedAmount"></label><label>Durée accordée (mois)<input type="number" min="1" step="1" [(ngModel)]="approvedDuration"></label><label>Taux nominal annuel (%)<input type="number" min="0" step="0.000001" [(ngModel)]="approvedRate"></label></div>@if(canSelectGuarantees&&selectableGuarantees.length){<fieldset class="guarantee-selection"><legend>Garanties exigées par cette décision</legend><p>Rattachez les garanties évaluées à la présente décision.</p>@for(guarantee of selectableGuarantees;track guarantee.id){<div class="guarantee-choice"><label><input type="checkbox" [checked]="selectedGuarantees.has(guarantee.id)" (change)="toggleGuarantee(guarantee.id,$event)">{{guarantee.type}} · {{guarantee.designation}} · {{guarantee.estimatedValue}} MAD</label>@if(selectedGuarantees.has(guarantee.id)){<label>Montant garanti (MAD)<input type="number" min="0.01" step="0.01" [(ngModel)]="guaranteeAmounts[guarantee.id]"></label>}</div>}</fieldset>}</div><div modal-actions><button type="button" class="secondary" [disabled]="saving" (click)="decisionFormOpen=false">Annuler</button><button type="button" class="primary" [disabled]="saving||!authorization?.authorized||!validGuaranteeAmounts" (click)="decide('valider')">Valider selon habilitation</button></div></c360-modal-form>}
        @if(refusalFormOpen){<c360-modal-form [open]="refusalFormOpen" title="Motiver le refus" eyebrow="Décision financière" [busy]="saving" (dismiss)="refusalFormOpen=false"><label modal-body class="modal-field">Motif du refus<textarea [(ngModel)]="decisionReason" maxlength="2000" rows="4" required></textarea></label><div modal-actions><button type="button" class="secondary" [disabled]="saving" (click)="refusalFormOpen=false">Annuler</button><button type="button" class="danger" [disabled]="saving||!decisionReason.trim()" (click)="decide('refuser')">Confirmer le refus</button></div></c360-modal-form>}
        @if (activeDetailSection === 'dossier-history') { <section class="panel" id="dossier-history"><p class="eyebrow">TRAÇABILITÉ</p><h2>Analyses et décisions</h2>@for (item of detail.analyses; track item.id) { <div class="row"><strong>Analyse · révision {{ item.revisionNumber }}</strong><span>{{ item.analyzedAt | date:'short' }} · {{ item.completed ? 'Terminée' : 'En cours' }} · {{ item.eligible ? 'Éligible' : 'Non éligible' }}</span></div> }@for (item of detail.decisions; track item.id) { <div class="row"><strong>{{ statusLabel(item.type) }}</strong><span>{{ item.decidedAt | date:'short' }} · {{ item.authorizationSnapshotAmount }} {{ item.currencyCode }}</span></div> }@for (item of detail.statusHistory; track $index) { <div class="row"><strong>{{ item.actionCode }}</strong><span>{{ item.newStatus }} · {{ item.occurredAt | date:'short' }}</span></div> }@if (!detail.analyses.length && !detail.decisions.length && !detail.statusHistory.length) { <p class="empty">Aucun événement à afficher.</p> }</section> }
        @if (directDetailMode) {
          <p class="footnote">Chaque mutation exige la version courante du dossier. Le serveur vérifie les permissions, l'affectation, l'état et les habilitations financières.</p>
        }
      }
    </ng-template>
  `,
  styles: [`:host{display:block;min-width:0}.heading,.section-head{display:flex;align-items:center;justify-content:space-between;gap:1rem;margin-bottom:1rem}.heading h1{margin:.3rem 0;color:var(--text-primary)}.heading p:last-child{margin:0;color:var(--text-secondary)}.eyebrow{margin:0;color:var(--primary-text);font-size:.7rem;font-weight:700;letter-spacing:.1em}.panel{min-width:0;margin:0 0 1rem;padding:1.2rem;border:1px solid var(--border-default);border-radius:var(--radius-lg);background:var(--bg-surface);box-shadow:var(--shadow-sm)}.panel h2{margin:.3rem 0 1rem;color:var(--text-primary);font-size:1.15rem}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(10rem,100%),1fr));gap:.8rem;margin-bottom:1rem}.cards>.panel,.cards>div{display:grid;gap:.35rem}.cards span,.panel>span,small{color:var(--text-secondary);font-size:.78rem}.cards strong{color:var(--text-primary);font-size:1.15rem}.metrics{padding:.8rem 0}.metrics>div{display:grid;gap:.3rem}.good{color:var(--success)!important}.filters,.form-grid{display:flex;align-items:end;gap:.8rem;flex-wrap:wrap}.panel label,.modal-field{display:grid;gap:.35rem;margin:.5rem 0;color:var(--text-secondary);font-size:.82rem}.panel input:not([type=checkbox]),.panel textarea,.filters input,.filters select,.modal-form input:not([type=checkbox]),.modal-form textarea{width:100%;min-height:2.5rem;box-sizing:border-box;padding:.5rem .65rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-primary);font:inherit}.panel textarea,.modal-form textarea{resize:vertical}.primary,.secondary,.danger{min-height:2.4rem;padding:.5rem .8rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-primary);font:inherit;font-weight:600;cursor:pointer}.secondary:hover:not(:disabled){border-color:var(--border-strong);background:var(--bg-surface-subtle)}.primary{border-color:var(--primary);background:var(--primary);color:var(--text-on-primary)}.primary:hover:not(:disabled){background:var(--primary-hover)}.danger{border-color:var(--danger);background:var(--danger);color:#fff}.primary:disabled,.secondary:disabled,.danger:disabled{opacity:.5;cursor:not-allowed}.actions{display:flex;justify-content:flex-end;gap:.6rem;margin-top:.8rem}.row,.complement{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:.7rem 0;border-top:1px solid var(--border-default)}.row>div{display:grid;gap:.2rem}.complement{display:block}.complement p{color:var(--text-secondary)}.link{display:block;padding:.35rem 0;border:0;background:none;color:var(--primary-text);font-weight:600;cursor:pointer}.doc-list{display:flex;flex-wrap:wrap;gap:.5rem;justify-content:flex-end}.doc-btn{display:inline-flex;align-items:center;gap:.45rem;padding:.35rem .65rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface-subtle)}.doc-btn:hover{border-color:var(--primary);background:var(--primary-soft)}.dl-icon{width:1rem;height:1rem;flex:0 0 1rem;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.btn-icon{display:inline-flex;align-items:center;gap:.45rem}.btn-svg{width:1rem;height:1rem;flex:0 0 1rem;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.btn-blue-outline{border-color:var(--primary);color:var(--primary-text)}.btn-blue-outline:hover:not(:disabled){background:var(--primary-soft);border-color:var(--primary)}.btn-green{border-color:var(--success);background:var(--success);color:#fff}.btn-green:hover:not(:disabled){filter:brightness(.94)}.btn-orange-outline{border-color:#C2410C;color:#C2410C}.btn-orange-outline:hover:not(:disabled){background:rgba(194,65,12,.08);border-color:#C2410C}.review-panel{padding:.9rem 1.05rem;border-color:var(--primary);background:var(--primary-soft)}.review-top{display:flex;align-items:center;justify-content:space-between;gap:.75rem;flex-wrap:wrap;margin-bottom:.6rem}.review-head{display:flex;align-items:center;gap:.55rem;flex-wrap:wrap}.review-head h2{margin:0;font-size:1rem}.review-icon{width:1.3rem;height:1.3rem;flex:0 0 1.3rem;fill:none;stroke:var(--primary-text);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.review-date{color:var(--text-secondary);font-size:.76rem}.review-body{padding-top:.55rem;border-top:1px solid rgba(37,99,235,.18);display:grid;gap:.5rem}.review-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(14rem,1fr));gap:.65rem}.review-col{padding:.55rem .7rem;border-radius:var(--radius-sm);background:var(--bg-surface);border:1px solid var(--border-default)}.review-col p{margin:.2rem 0 0;color:var(--text-primary);font-size:.83rem}.col-label{font-size:.68rem;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--text-muted)}.req-chips{display:flex;flex-wrap:wrap;gap:.35rem}.req-chip{padding:.18rem .5rem;border-radius:999px;background:var(--bg-surface);border:1px solid var(--border-default);font-size:.72rem;font-weight:600;color:var(--text-primary)}.doc-row.is-review-target{padding-left:.75rem;border-left:3px solid var(--primary);background:var(--primary-soft)}.doc-row-info{display:flex;align-items:center;gap:.65rem}.doc-row-icon{width:1.15rem;height:1.15rem;flex:0 0 1.15rem;fill:none;stroke:var(--text-muted);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.doc-meta{display:flex;align-items:center;gap:.45rem;margin-top:.15rem}.doc-file{display:inline-flex;align-items:center;gap:.45rem}.doc-filename{font-size:.8rem;color:var(--text-secondary)}.icon-dl{display:inline-grid;place-items:center;width:1.9rem;height:1.9rem;padding:0;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--primary-text);cursor:pointer}.icon-dl:hover{border-color:var(--primary);background:var(--primary-soft)}.badge.good{background:var(--success-soft);color:var(--success)}.badge.info{background:var(--primary-soft);color:var(--primary-text)}.badge.warn{background:rgba(194,65,12,.14);color:#C2410C}.badge.neutral{background:var(--bg-surface-subtle);color:var(--text-secondary)}.kpi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(11rem,1fr));gap:.75rem;margin:.5rem 0 1rem}.kpi-card{display:grid;gap:.25rem;padding:.75rem .9rem;border:1px solid var(--border-default);border-radius:var(--radius-md);background:var(--bg-surface-subtle)}.kpi-card span{color:var(--text-secondary);font-size:.75rem}.kpi-card strong{color:var(--text-primary);font-size:1.05rem}.kpi-card.kpi-ok{border-color:rgba(16,185,129,.35);background:var(--success-soft)}.kpi-card.kpi-ok strong{color:var(--success)}.kpi-card.kpi-ko{border-color:var(--danger-border);background:var(--danger-soft)}.kpi-card.kpi-ko strong{color:var(--danger)}.obs-section{margin:.75rem 0}.obs-head{display:flex;align-items:center;gap:.5rem;margin-bottom:.4rem}.obs-head h3{margin:0;font-size:.92rem;color:var(--text-primary)}.icon-edit{display:inline-grid;place-items:center;width:1.85rem;height:1.85rem;padding:0;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--primary-text);cursor:pointer}.icon-edit:hover{border-color:var(--primary);background:var(--primary-soft)}.obs-box{margin:0;padding:.75rem .9rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface-subtle);color:var(--text-primary);font-size:.86rem;line-height:1.5;white-space:pre-line}.obs-empty{margin:0;color:var(--text-muted);font-size:.84rem;font-style:italic}.complement-bar{display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap;padding:.9rem 1.1rem}.complement-bar h3{margin:.15rem 0;font-size:.98rem;color:var(--text-primary)}.bar-desc{margin:0;color:var(--text-secondary);font-size:.82rem}.analysis-report{padding-top:.75rem;border-top:1px solid var(--border-default)}.report-head{display:flex;align-items:center;gap:.6rem;flex-wrap:wrap}.report-date{color:var(--text-secondary);font-size:.78rem}.decision-top{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem;flex-wrap:wrap}.decision-top h2{margin:.2rem 0 .4rem}.decision-badges{display:flex;align-items:center;gap:.45rem;flex-wrap:wrap}.auth-badge{display:inline-flex;align-items:center;gap:.4rem;padding:.35rem .7rem;border-radius:999px;font-size:.76rem;font-weight:700}.auth-badge.is-ok{background:var(--success-soft);color:var(--success)}.auth-badge.is-ko{background:var(--danger-soft);color:var(--danger)}.auth-reason{margin:.25rem 0 .75rem;color:var(--text-secondary);font-size:.86rem}.auth-progress{display:grid;gap:.3rem;margin:.25rem 0 .75rem}.auth-progress-label{display:flex;justify-content:space-between;font-size:.78rem;color:var(--text-secondary)}.auth-track{height:.5rem;border-radius:999px;background:var(--bg-surface-subtle);overflow:hidden}.auth-fill{height:100%;background:var(--primary);border-radius:999px;transition:width 220ms ease}.auth-fill.over{background:var(--danger)}.btn-red-outline{border-color:var(--danger);background:var(--danger);color:#fff}.btn-red-outline:hover:not(:disabled){background:var(--danger);border-color:var(--danger);color:#fff;filter:brightness(.92)}.checks{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(14rem,100%),1fr));gap:.3rem}.checks label{display:flex;align-items:center;gap:.4rem}.checks input[type=checkbox],.guarantee-choice input[type=checkbox]{width:1.1rem;height:1.1rem;min-height:1.1rem;flex:0 0 auto;accent-color:var(--primary)}.modal-form{display:grid;gap:.8rem}.modal-form fieldset{min-width:0;margin:0;padding:.8rem;border:1px solid var(--border-default);border-radius:var(--radius-md)}.modal-form legend{padding:0 .3rem;color:var(--text-primary);font-weight:600}.guarantee-selection{margin:.2rem 0;padding:.8rem;border:1px solid var(--border-default);border-radius:var(--radius-md);background:var(--bg-surface-subtle)}.guarantee-selection p{margin:.3rem 0;color:var(--text-secondary);font-size:.8rem}.guarantee-choice{display:grid;grid-template-columns:minmax(0,2fr) minmax(12rem,1fr);align-items:center;gap:1rem;padding:.4rem 0;border-top:1px solid var(--border-default)}.guarantee-choice label:first-child{display:flex;align-items:center;gap:.5rem}.badge{display:inline-block;padding:.25rem .55rem;border-radius:999px;background:var(--warning-soft);color:var(--warning);font-size:.72rem}.table-wrap{max-width:100%;overflow:auto;margin-top:.8rem}table{width:100%;border-collapse:collapse;text-align:left;font-size:.82rem}th,td{padding:.72rem .65rem;border-bottom:1px solid var(--border-default);white-space:nowrap}th{background:var(--bg-surface-subtle);color:var(--text-secondary);font-size:.69rem;text-transform:uppercase;letter-spacing:.04em}td.num,th.num{text-align:right;font-variant-numeric:tabular-nums}th.actions-col,td.actions-col{text-align:right}tbody tr:hover{background:var(--bg-surface-subtle)}.client-semibold{font-weight:600;color:var(--text-primary)}.icon-btn{display:inline-flex;align-items:center;justify-content:center;width:2rem;height:2rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-secondary);cursor:pointer;transition:border-color var(--transition-fast),background-color var(--transition-fast),color var(--transition-fast)}.icon-btn:hover{border-color:var(--border-strong);color:var(--text-primary);background:var(--bg-surface-subtle)}.icon-btn svg{width:1rem;height:1rem;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.heading-meta{display:flex;align-items:center;gap:.6rem;flex-wrap:wrap;margin-top:.25rem;color:var(--text-secondary)}.modal-detail-body{display:grid;gap:.75rem;min-width:0;max-width:100%}.modal-detail-body>*{min-width:0;max-width:100%}.sticky-detail-head{position:sticky;top:-1.25rem;z-index:3;background:var(--bg-surface);padding-top:.25rem;padding-bottom:.25rem;border-bottom:1px solid var(--border-default)}.modal-status-row{display:flex;align-items:center;justify-content:space-between;gap:.75rem;flex-wrap:wrap;margin-bottom:.6rem}.modal-meta-text{color:var(--text-secondary);font-size:.82rem;font-weight:500}.info-cards-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(11.5rem,1fr));gap:.6rem;margin-bottom:.75rem}.info-card{display:grid;gap:4px;padding:10px 12px;border:1px solid var(--border-default);border-radius:var(--radius-md);background:var(--bg-surface);min-width:0}.info-card-head{display:flex;align-items:center;gap:6px;color:var(--text-secondary);font-size:12px;font-weight:600;line-height:1.3}.info-card-icon{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:4px;background:var(--primary-soft);color:var(--primary-text);flex:none}.info-card-icon svg{width:12px;height:12px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.info-card strong{color:var(--text-primary);font-size:14px;font-weight:600;line-height:1.35;white-space:normal;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}.info-card small{color:var(--text-muted);font-size:12px;line-height:1.3}
.sup-kpi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(11.5rem,1fr));gap:.75rem;margin-bottom:1rem}
.sup-kpi-card{display:grid;gap:.3rem;padding:.9rem 1rem;border:1px solid var(--border-default);border-radius:var(--radius-lg);background:var(--bg-surface);box-shadow:var(--shadow-sm);text-decoration:none;color:inherit;transition:border-color var(--transition-fast),transform var(--transition-fast),box-shadow var(--transition-fast)}
.sup-kpi-card:hover{border-color:var(--primary);transform:translateY(-1px);box-shadow:var(--shadow-md)}
.sup-kpi-top{display:flex;align-items:center;justify-content:space-between;gap:.5rem}
.sup-kpi-top>span:first-child{color:var(--text-secondary);font-size:12px;font-weight:600}
.sup-kpi-icon{display:inline-flex;align-items:center;justify-content:center;width:1.9rem;height:1.9rem;border-radius:var(--radius-sm);flex:none}
.sup-kpi-icon svg{width:1rem;height:1rem;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.sup-kpi-icon.is-info{background:var(--primary-soft);color:var(--primary-text)}
.sup-kpi-icon.is-primary{background:var(--info-soft,var(--primary-soft));color:var(--info,var(--primary-text))}
.sup-kpi-icon.is-warning{background:var(--warning-soft);color:var(--warning)}
.sup-kpi-icon.is-success{background:var(--success-soft);color:var(--success)}
.sup-kpi-card strong{color:var(--text-primary);font-size:1.35rem;font-weight:700;line-height:1.2;font-variant-numeric:tabular-nums}
.sup-kpi-card small{color:var(--text-muted);font-size:12px}
.sup-main-grid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:.85rem;margin-bottom:1rem;align-items:stretch}
.sup-panel{margin:0 0 1rem;padding:1rem 1.1rem}
.sup-main-grid .sup-panel{margin-bottom:0;display:grid;gap:.85rem;align-content:start}
.sup-panel-head{display:flex;align-items:center;justify-content:space-between;gap:.75rem;flex-wrap:wrap}
.sup-panel-head h2{margin:.15rem 0 0;font-size:1rem}
.sup-total-pill{display:inline-flex;padding:.24rem .6rem;border-radius:999px;border:1px solid var(--border-default);background:var(--bg-surface-subtle);color:var(--text-secondary);font-size:12px;font-weight:600}
.donut-layout{display:grid;grid-template-columns:160px minmax(0,1fr);gap:1.1rem;align-items:center}
.donut-wrap{position:relative;width:160px;height:160px;margin-inline:auto}
.donut-svg{width:100%;height:100%;transform:rotate(-90deg)}
.donut-track{fill:none;stroke:var(--bg-surface-subtle);stroke-width:18}
.donut-segment{fill:none;stroke-width:18;stroke-linecap:butt;transition:stroke-dashoffset .3s ease}
.donut-center{position:absolute;inset:0;display:grid;place-content:center;text-align:center;pointer-events:none}
.donut-center strong{color:var(--text-primary);font-size:1.35rem;font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums}
.donut-center span{color:var(--text-muted);font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.05em}
.donut-legend{list-style:none;margin:0;padding:0;display:grid;gap:.45rem}
.donut-legend li{display:flex;align-items:center;justify-content:space-between;gap:.5rem;font-size:13px}
.legend-left{display:inline-flex;align-items:center;gap:.45rem;min-width:0}
.legend-dot{width:10px;height:10px;border-radius:50%;flex:none}
.legend-label{color:var(--text-primary);font-weight:500;text-transform:capitalize}
.legend-right{display:inline-flex;align-items:baseline;gap:.4rem;font-variant-numeric:tabular-nums}
.legend-right strong{color:var(--text-primary);font-size:13px;font-weight:700}
.legend-right small{color:var(--text-muted);font-size:11px}
.quick-actions-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.55rem}
.quick-action-tile{display:flex;align-items:center;gap:.65rem;padding:.65rem .75rem;border:1px solid var(--border-default);border-radius:var(--radius-md);background:var(--bg-surface-subtle);text-decoration:none;color:inherit;transition:border-color var(--transition-fast),background-color var(--transition-fast)}
.quick-action-tile:hover{border-color:var(--primary);background:var(--primary-soft)}
.qa-icon{display:inline-flex;align-items:center;justify-content:center;width:2rem;height:2rem;border-radius:var(--radius-sm);background:var(--bg-surface);border:1px solid var(--border-default);color:var(--primary-text);flex:none}
.qa-icon svg{width:1rem;height:1rem;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.qa-text{display:grid;gap:1px;min-width:0;flex:1 1 auto}
.qa-text strong{color:var(--text-primary);font-size:13px;font-weight:600;line-height:1.25}
.qa-text small{color:var(--text-muted);font-size:11px;line-height:1.25}
.qa-arrow{width:1rem;height:1rem;flex:none;fill:none;stroke:var(--text-muted);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.compact-link{display:inline-flex;align-items:center;min-height:2rem;padding:.3rem .75rem;font-size:12px;text-decoration:none}
@media(max-width:1024px){.sup-kpi-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.sup-main-grid{grid-template-columns:1fr}}
@media(max-width:600px){.sup-kpi-grid,.quick-actions-grid,.donut-layout{grid-template-columns:1fr}}a{color:var(--primary-text);font-weight:600}.state,.empty,.footnote{padding:.8rem;color:var(--text-muted);text-align:center;font-size:.8rem}.notice{padding:.75rem;border-radius:var(--radius-sm)}.notice.error{background:var(--danger-soft);color:var(--danger)}.notice.success{background:var(--success-soft);color:var(--success)}@media(max-width:650px){.heading,.row{align-items:flex-start;flex-direction:column}.filters>*{width:100%}.guarantee-choice{grid-template-columns:1fr}}`],
})
export class AnalysisWorkspaceComponent implements OnInit, OnDestroy {
  @Input() modalOnly = false;
  readonly auth = inject(AuthService);
  private readonly api = inject(AnalysisApiService);
  private readonly dossiers = inject(DossierApiService);
  private readonly guaranteeApi = inject(GuaranteeApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly notificationModal = inject(NotificationModalService);
  private listSub?: Subscription;
  private modalReqSub?: Subscription;
  readonly isSupervisor = this.auth.user?.role === 'responsable' || this.auth.user?.role === 'administrateur';
  readonly isSupervisorOrAnalyst = this.isSupervisor || this.auth.user?.role === 'analyste';
  readonly view = String(this.route.snapshot.data['view'] ?? 'dashboard');
  reference = this.route.snapshot.paramMap.get('reference') ?? '';
  readonly directDetailMode = !!this.reference;
  modalOpen = false;
  detailLoading = false;
  private currentPage = 0;
  private mutatedInModal = false;
  private savedScrollY = 0;
  dashboard: AnalysisDashboard | null = null;
  priorityDossiers: DossierSummary[] = [];
  priorityLoading = false;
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
  get mine(): boolean { return !!this.detail && this.detail.assignedAnalystUserId !== null && Number(this.detail.assignedAnalystUserId) === Number(this.auth.user?.id); }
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
    if (this.auth.hasPermission('UC-077')) sections.push({ id: 'dossier-guarantees', label: 'Garanties' });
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
    const requestedTab = this.route.snapshot.queryParamMap.get('tab');
    if (requestedTab) this.activeDetailSection = requestedTab;
    const requestedStatus = this.route.snapshot.queryParamMap.get('status') ?? '';
    if (this.view === 'mine' && requestedStatus) this.status = requestedStatus;
    this.loading = true;
    if (this.directDetailMode) this.loadDetail();
    else if (this.view === 'dashboard') {
      this.loadDashboardData();
      const pending = this.notificationModal.consumePending('dossier');
      if (pending) this.openDetailModal(pending.reference, pending.tab);
    }
    else {
      this.search();
      const pending = this.notificationModal.consumePending('dossier');
      if (pending) this.openDetailModal(pending.reference, pending.tab);
    }
  }
  ngOnDestroy(): void { this.listSub?.unsubscribe(); this.modalReqSub?.unsubscribe(); }
  applyListFilters(filters: { query: string; filter: string }): void { this.query = filters.query; this.status = filters.filter; this.currentPage = 0; this.search(); }
  changePage(page: number): void { this.currentPage = page; this.search(); }
  private loadDashboardData(): void {
    this.api.dashboard().subscribe({ next: d => { this.dashboard = d; this.loading = false; }, error: e => this.fail(e) });
    if (this.isSupervisor && this.auth.hasPermission('UC-020') && this.auth.hasPermission('UC-028')) {
      this.loadPriorityDossiers();
    }
  }
  search(): void {
    this.listSub?.unsubscribe();
    this.loading = true; this.error = '';
    const request = this.view === 'queue'
      ? this.api.queue(this.query, this.currentPage, 20)
      : this.api.mine(this.query, this.view === 'decisions' ? 'EN_ATTENTE_DECISION' : this.status, this.currentPage, 20);
    this.listSub = request.subscribe({ next: p => { this.page = p; this.loading = false; }, error: e => this.fail(e) });
  }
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
    this.analysisFormOpen = false;
    this.complementFormOpen = false;
    this.decisionFormOpen = false;
    this.refusalFormOpen = false;
    this.releaseConfirmOpen = false;
    this.detail = null;
    this.reference = '';
    if (this.mutatedInModal && !this.modalOnly) {
      this.mutatedInModal = false;
      if (this.view === 'dashboard') {
        this.loadDashboardData();
      } else {
        this.search();
      }
    }
    if (typeof window !== 'undefined') {
      requestAnimationFrame(() => window.scrollTo(0, this.savedScrollY));
    }
  }
  take(item: DossierSummary): void {
    this.saving = true; this.error = '';
    this.api.get(item.reference).subscribe({ next: detail => this.api.take(item.reference, detail.version).subscribe({
      next: () => { this.saving = false; this.search(); }, error: e => this.fail(e),
    }), error: e => this.fail(e) });
  }
  get inProgressAnalysisCount(): number {
    return this.dashboard?.dossiersByStatus?.['EN_COURS'] ?? 0;
  }

  get pendingDecisionsCount(): number {
    return this.dashboard?.dossiersByStatus?.['EN_ATTENTE_DECISION'] ?? 0;
  }

  get totalDashboardDossiers(): number {
    return Object.values(this.dashboard?.dossiersByStatus ?? {}).reduce((sum, count) => sum + Number(count || 0), 0);
  }

  get donutSegments(): { status: string; label: string; count: number; percent: number; color: string; dashArray: string; dashOffset: number }[] {
    const entries = this.statusEntries.filter(([, count]) => count > 0);
    const total = this.totalDashboardDossiers;
    if (!total || !entries.length) return [];
    const circumference = 2 * Math.PI * 68;
    let offset = 0;
    return entries.map(([status, count]) => {
      const length = (count / total) * circumference;
      const segment = {
        status,
        label: this.statusLabel(status),
        count,
        percent: Math.round((count / total) * 100),
        color: this.statusChartColor(status),
        dashArray: `${length} ${circumference - length}`,
        dashOffset: -offset,
      };
      offset += length;
      return segment;
    });
  }

  get analystQuickActions(): { label: string; hint: string; route: string; icon: string }[] {
    const actions: { label: string; hint: string; route: string; icon: string }[] = [];
    if (this.auth.hasPermission('UC-020')) {
      actions.push({ label: 'Dossiers à traiter', hint: 'File d’attente', route: '/analyses/a-traiter', icon: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z' });
      actions.push({ label: 'Mes dossiers affectés', hint: 'Instruction en cours', route: '/analyses/mes-dossiers', icon: 'M22 12h-4l-3 9L9 3l-3 9H2' });
    }
    if (this.auth.hasPermission('UC-028')) {
      actions.push({ label: 'Décisions en attente', hint: 'Validation / refus', route: '/analyses/decisions', icon: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z' });
    }
    if (this.auth.hasPermission('UC-012')) {
      actions.push({ label: 'Dossiers consultables', hint: 'Consultation seule', route: '/dossiers', icon: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z' });
    }
    if (this.auth.hasPermission('UC-010')) {
      actions.push({ label: 'Simulations', hint: 'Historique indicatif', route: '/simulations', icon: 'M4 2h16v20H4z' });
    }
    if (this.auth.hasPermission('UC-038')) {
      actions.push({ label: 'Crédits mis en place', hint: 'Suivi portefeuille', route: '/credits', icon: 'M3 5v14a2 2 0 0 0 2 2h15' });
    }
    return actions;
  }

  get supervisorQuickActions(): { label: string; hint: string; route: string; icon: string }[] {
    const actions: { label: string; hint: string; route: string; icon: string }[] = [];
    if (this.auth.hasPermission('UC-020')) {
      actions.push({ label: 'Superviser la file', hint: 'Dossiers non affectés', route: '/analyses/a-traiter', icon: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z' });
      actions.push({ label: 'Consulter le portefeuille', hint: 'Dossiers affectés', route: '/analyses/mes-dossiers', icon: 'M22 12h-4l-3 9L9 3l-3 9H2' });
    }
    if (this.auth.hasPermission('UC-028')) {
      actions.push({ label: 'Décisions financières', hint: 'Dossiers à valider', route: '/analyses/decisions', icon: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z' });
    }
    if (this.auth.hasPermission('UC-050')) {
      actions.push({ label: 'Garanties et mainlevées', hint: 'Suivi et certificats', route: '/mainlevees', icon: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z' });
    }
    if (this.auth.hasPermission('UC-045')) {
      actions.push({ label: 'Recharges de crédit', hint: 'Demandes et exécution', route: '/recharges', icon: 'M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8' });
    }
    if (this.auth.hasPermission('UC-043')) {
      actions.push({ label: 'Impayés et recouvrement', hint: 'Retards et relances', route: '/impayes', icon: 'm21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z' });
    }
    return actions;
  }

  private loadPriorityDossiers(): void {
    this.priorityLoading = true;
    this.api.mine('', '', 0, 8).subscribe({
      next: p => {
        const order: Record<string, number> = { EN_ATTENTE_DECISION: 0, COMPLEMENT_REQUIS: 1, EN_COURS: 2, EN_ANALYSE: 3 };
        this.priorityDossiers = [...p.content]
          .filter(d => !['SOLDE', 'ANNULE', 'REFUSE'].includes(d.status))
          .sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9))
          .slice(0, 6);
        this.priorityLoading = false;
      },
      error: () => {
        this.priorityLoading = false;
      },
    });
  }

  private statusChartColor(status: string): string {
    switch (status) {
      case 'A_COMPLETER':
      case 'COMPLEMENT_REQUIS': return '#F59E0B';
      case 'EN_ANALYSE':
      case 'EN_COURS': return '#3B82F6';
      case 'EN_ATTENTE_DECISION': return '#6366F1';
      case 'ACCEPTE':
      case 'SIGNE': return '#0EA5E9';
      case 'MIS_EN_PLACE':
      case 'SOLDE': return '#10B981';
      case 'REFUSE':
      case 'ANNULE': return '#EF4444';
      default: return '#64748B';
    }
  }

  loadDetail(): void {
    if (this.modalOpen) this.detailLoading = true; else this.loading = true;
    this.api.get(this.reference).subscribe({ next: d => {
      this.detail = d; this.loading = false; this.detailLoading = false; this.observations = d.analyses?.[0]?.observations ?? '';
      this.approvedAmount = Number(d.requestedAmount); this.approvedDuration = d.durationMonths; this.approvedRate = Number(d.annualRate);
      if (d.status === 'EN_ATTENTE_DECISION') this.api.authorization(this.reference).subscribe({ next: a => this.authorization = a, error: e => this.fail(e) });
      if (this.auth.hasPermission('UC-077')) this.guaranteeApi.list(this.reference).subscribe({ next: guarantees => this.guarantees = guarantees, error: e => this.fail(e) });
    }, error: e => this.fail(e) });
  }
  statusTone(status: string): 'warning' | 'info' | 'danger' | 'success' | 'neutral' {
    switch (status) {
      case 'A_COMPLETER':
      case 'COMPLEMENT_REQUIS': return 'warning';
      case 'EN_ANALYSE':
      case 'EN_COURS':
      case 'EN_ATTENTE_DECISION':
      case 'ACCEPTE':
      case 'SIGNE': return 'info';
      case 'REFUSE':
      case 'ANNULE': return 'danger';
      case 'MIS_EN_PLACE':
      case 'SOLDE': return 'success';
      default: return 'neutral';
    }
  }
  onStatusChange(status: string): void {
    if (!this.detail) return;
    this.detail = { ...this.detail, status };
    this.mutatedInModal = true;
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
        this.mutatedInModal = true;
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
  get isAnalysisIneligible(): boolean {
    return !!this.latestAnalysis && !this.latestAnalysis.eligible;
  }
  get hasSufficientAuthorization(): boolean {
    if (!this.authorization || !this.detail) return false;
    if (this.authorization.authorized) return true;
    if (!this.isAnalysisIneligible) return false;
    const amount = Number(this.detail.requestedAmount);
    const min = this.authorization.minimumAmount !== null ? Number(this.authorization.minimumAmount) : null;
    const max = this.authorization.maximumAmount !== null ? Number(this.authorization.maximumAmount) : null;
    return min !== null && max !== null && Number.isFinite(amount) && amount >= min && amount <= max;
  }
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
    action(this.detail).subscribe({ next:d=>{this.detail=d;this.saving=false;this.mutatedInModal=true;this.analysisFormOpen=false;this.complementFormOpen=false;this.decisionFormOpen=false;this.refusalFormOpen=false;this.success='La mise à jour a été enregistrée.';if(d.status==='EN_ATTENTE_DECISION')this.api.authorization(this.reference).subscribe({next:a=>this.authorization=a,error:e=>this.fail(e)});}, error:e=>this.fail(e) });
  }
  private fail(error: unknown): void { this.loading=false; this.detailLoading=false; this.saving=false; this.error=error instanceof HttpErrorResponse && typeof error.error?.message==='string' ? error.error.message : 'L’opération n’a pas abouti. Vérifiez vos droits et la version du dossier.'; }
}
