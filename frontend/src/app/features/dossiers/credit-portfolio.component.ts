import { Component, OnInit, inject } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { ToastComponent, StatusBadgeComponent } from '../../shared/ui/ui-primitives.component';
import { FilterBarComponent, UiFilterOption } from '../../shared/ui/ui-data.component';
import { ModalFormComponent, ConfirmDialogComponent } from '../../shared/ui/ui-dialog.component';
import {
  InstallmentAllocationComponent,
  InstallmentAllocationRow,
  InstallmentAllocationValue,
  sumAllocationInterest,
  sumAllocationPrincipal,
  validateInstallmentAllocations,
} from '../../shared/ui/ui-installment-allocation.component';
import { CreditLifecycleApiService, CreditRecord, InstallmentRecord } from '../../core/services/credit-lifecycle-api.service';
import { DossierApiService } from '../../core/services/dossier-api.service';

@Component({
  selector: 'c360-credit-portfolio',
  standalone: true,
  imports: [DatePipe, DecimalPipe, FormsModule, ToastComponent, StatusBadgeComponent, FilterBarComponent, ModalFormComponent, ConfirmDialogComponent, InstallmentAllocationComponent],
  template: `
    <section class="heading">
      <div>
        <p class="eyebrow">SUIVI DU CRÉDIT</p>
        <h1>Crédits mis en place</h1>
        <p>Consultation des crédits et de leurs échéanciers prévisionnels.</p>
      </div>
      @if (auth.hasPermission('UC-061')) {
        <div class="actions">
          <button type="button" class="secondary" [disabled]="exporting" (click)="exportCredits('xlsx')">{{ exporting ? 'Export…' : 'Exporter Excel' }}</button>
          <button type="button" class="secondary" [disabled]="exporting" (click)="exportCredits('csv')">{{ exporting ? 'Export…' : 'Exporter CSV' }}</button>
        </div>
      }
    </section>

    @if (error) { <div class="notice error" role="alert">{{ error }}</div> }
    @if (successMessage) { <c360-toast [message]="successMessage" tone="success" (dismiss)="successMessage=''" /> }
    <c360-confirm-dialog
      [open]="closeConfirmationOpen"
      title="Clôturer le crédit ?"
      message="Confirmez la clôture de ce crédit dont le capital restant est nul."
      [busy]="closingCredit"
      (cancel)="closeConfirmationOpen=false; creditToClose=null"
      (confirm)="confirmCloseCredit()"
    />

    @if (loading) {
      <p class="state" role="status">Chargement des crédits…</p>
    } @else {
      <div class="filters-wrap">
        <c360-filter-bar
          searchPlaceholder="Client, référence crédit ou dossier..."
          filterLabel="Statut"
          [options]="statusOptions"
          [queryValue]="searchQuery"
          [filterValue]="statusFilter"
          (apply)="onFilterApply($event)"
        />
      </div>

      @if (credits.length === 0) {
        <section class="panel empty">Aucun crédit mis en place dans votre périmètre.</section>
      } @else if (filteredCredits.length === 0) {
        <section class="panel empty">Aucun crédit ne correspond aux filtres sélectionnés.</section>
      } @else {
      <!-- Desktop Data Table -->
      <section class="panel table-panel desktop-only">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>N° Contrat</th>
                <th>Client</th>
                <th class="num-col">Capital initial</th>
                <th class="num-col">Mensualité</th>
                <th class="num-col">Capital restant</th>
                <th>Date de mise en place</th>
                <th>Durée</th>
                <th>Statut</th>
                <th class="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (credit of filteredCredits; track credit.id) {
                <tr>
                  <td>
                    <div class="contract-cell">
                      <strong>{{ credit.reference }}</strong>
                      <span class="contract-dossier">{{ credit.applicationReference }}</span>
                    </div>
                  </td>
                  <td>
                    <span class="client-name">{{ credit.clientName || '—' }}</span>
                  </td>
                  <td class="num-cell num-col">{{ credit.principalAmount | number:'1.2-2' }} {{ credit.currency }}</td>
                  <td class="num-cell num-col">{{ credit.monthlyPayment | number:'1.2-2' }} {{ credit.currency }}</td>
                  <td class="num-cell num-col outstanding-cell"><strong>{{ credit.outstandingPrincipal | number:'1.2-2' }} {{ credit.currency }}</strong></td>
                  <td>{{ credit.disbursedOn | date:'mediumDate' }}</td>
                  <td>{{ credit.durationMonths }} mois</td>
                  <td>
                    <c360-status-badge [label]="creditStatusLabel(credit.status)" [tone]="creditStatusTone(credit.status)" />
                  </td>
                  <td class="actions-col">
                    <button
                      class="icon-action"
                      type="button"
                      [attr.aria-label]="'Voir les détails du crédit ' + credit.reference"
                      [attr.aria-expanded]="selected?.id === credit.id && scheduleModalOpen"
                      title="Voir les détails"
                      (click)="loadSchedule(credit)"
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M2.5 12s3.2-6 9.5-6 9.5 6 9.5 6-3.2 6-9.5 6-9.5-6-9.5-6Z" />
                        <circle cx="12" cy="12" r="2.5" />
                      </svg>
                      <span class="sr-only">Voir les détails</span>
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      <!-- Mobile Compact Cards -->
      <div class="mobile-credit-cards mobile-only">
        @for (credit of filteredCredits; track credit.id) {
          <article class="credit-mobile-card">
            <header class="mobile-card-head">
              <div>
                <p class="eyebrow">{{ credit.reference }}</p>
                <h2>{{ credit.clientName || credit.applicationReference }}</h2>
                @if (credit.clientName) {
                  <p class="mobile-dossier-ref">{{ credit.applicationReference }}</p>
                }
              </div>
              <div class="mobile-head-right">
                <c360-status-badge [label]="creditStatusLabel(credit.status)" [tone]="creditStatusTone(credit.status)" />
                <button
                  class="icon-action"
                  type="button"
                  [attr.aria-label]="'Voir les détails du crédit ' + credit.reference"
                  [attr.aria-expanded]="selected?.id === credit.id && scheduleModalOpen"
                  title="Voir les détails"
                  (click)="loadSchedule(credit)"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M2.5 12s3.2-6 9.5-6 9.5 6 9.5 6-3.2 6-9.5 6-9.5-6-9.5-6Z" />
                    <circle cx="12" cy="12" r="2.5" />
                  </svg>
                  <span class="sr-only">Voir les détails</span>
                </button>
              </div>
            </header>
            <div class="mobile-card-grid">
              <div><span>Capital initial</span><strong>{{ credit.principalAmount | number:'1.2-2' }} {{ credit.currency }}</strong></div>
              <div><span>Mensualité</span><strong>{{ credit.monthlyPayment | number:'1.2-2' }} {{ credit.currency }}</strong></div>
              <div class="outstanding"><span>Capital restant</span><strong>{{ credit.outstandingPrincipal | number:'1.2-2' }} {{ credit.currency }}</strong></div>
              <div><span>Mise en place</span><strong>{{ credit.disbursedOn | date:'mediumDate' }} · {{ credit.durationMonths }} mois</strong></div>
            </div>
          </article>
        }
      </div>
      }

      @if (selected) {
        <c360-modal-form class="credit-details-dialog" size="xl" [open]="scheduleModalOpen" [title]="'Détails du crédit · ' + selected.applicationReference" eyebrow="Fiche de crédit" (dismiss)="closeSchedule()">
          <div modal-body class="details-body">
            <section class="detail-grid" aria-label="Informations du crédit">
              <div><span>Référence contrat</span><strong>{{ selected.reference }}</strong></div>
              <div><span>Client</span><strong>{{ selected.clientName || '—' }}</strong></div>
              <div><span>Statut</span><strong>{{ creditStatusLabel(selected.status) }}</strong></div>
              <div><span>Capital initial</span><strong>{{ selected.principalAmount | number:'1.2-2' }} {{ selected.currency }}</strong></div>
              <div><span>Capital restant</span><strong>{{ selected.outstandingPrincipal | number:'1.2-2' }} {{ selected.currency }}</strong></div>
              <div><span>Mensualité</span><strong>{{ selected.monthlyPayment | number:'1.2-2' }} {{ selected.currency }}</strong></div>
              <div><span>Taux nominal annuel</span><strong>{{ annualRateValue(selected) | number:'1.1-3' }} %</strong></div>
              <div><span>Durée</span><strong>{{ selected.durationMonths }} mois</strong></div>
              <div><span>Mise en place</span><strong>{{ selected.disbursedOn | date:'mediumDate' }}</strong></div>
            </section>
            <section class="schedule-section" aria-label="Échéancier prévisionnel">
              <div class="schedule-heading">
                <div><p class="eyebrow">PLAN DE REMBOURSEMENT</p><h3>Échéancier prévisionnel</h3></div>
                <span class="schedule-total">{{ schedule.length }} échéances</span>
              </div>
              @if (scheduleLoading) {
                <p class="state" role="status"><span class="spinner" aria-hidden="true"></span>Chargement de l’échéancier…</p>
              } @else if (schedule.length === 0) {
                <p class="empty">Aucune échéance à afficher.</p>
              } @else {
                <div class="table-wrap">
                  <table>
                    <thead><tr><th>N°</th><th>Échéance</th><th>Principal + intérêts</th><th>Principal</th><th>Intérêts</th><th>Statut</th></tr></thead>
                    <tbody>
                      @for (item of schedule; track item.number) {
                        <tr>
                          <td><span class="installment-number">{{ item.number | number:'2.0-0' }}</span></td>
                          <td><strong>{{ item.dueDate | date:'mediumDate' }}</strong></td>
                          <td><strong>{{ installmentTotal(item) | number:'1.2-2' }} MAD</strong></td>
                          <td>{{ item.principalDue | number:'1.2-2' }} MAD</td>
                          <td>{{ item.interestDue | number:'1.2-2' }} MAD</td>
                          <td><span class="installment-status" [class.paid]="item.status === 'PAYEE'" [class.partial]="item.status === 'PARTIELLEMENT_PAYEE'">{{ installmentStatusLabel(item.status) }}</span></td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </section>
          </div>
          <div modal-actions>
            @if (selected.status === 'ACTIF' && isResponsibleOrAdmin && auth.hasPermission('UC-040') && schedule.length > 0) {
              <button class="secondary" type="button" (click)="openPaymentForm()">Enregistrer un paiement simulé</button>
            }
            @if (selected.status === 'ACTIF' && isResponsibleOrAdmin && auth.hasPermission('UC-041') && canClose(selected)) {
              <button class="secondary" type="button" (click)="closeCredit(selected)">Clôturer le crédit</button>
            }
          </div>
        </c360-modal-form>

        @if (selected.status === 'ACTIF' && isResponsibleOrAdmin && auth.hasPermission('UC-040') && schedule.length > 0) {
          <c360-modal-form class="payment-dialog" [open]="paymentFormOpen" title="Enregistrer un paiement simulé" eyebrow="Suivi du crédit" size="lg" [busy]="paymentSaving" (dismiss)="closePaymentForm()">
            <form modal-body id="repayment-form" class="repayment-form" (ngSubmit)="recordPayment(selected)">
              <p class="hint">Un identifiant de suivi est généré automatiquement pour sécuriser les nouvelles tentatives.</p>
              <c360-installment-allocation
                [installments]="paymentAllocationRows"
                [allocations]="allocations"
                [currency]="selected.currency || 'MAD'"
                [showSettleNextButton]="true"
                [disabled]="paymentSaving"
                (allocationsChange)="onAllocationsChanged()"
              />
              <div class="financial-summary" aria-label="Totaux du paiement">
                <div><span>Principal affecté</span><strong>{{ paymentPrincipalTotal | number:'1.2-2' }} {{ selected.currency || 'MAD' }}</strong></div>
                <div><span>Intérêts affectés</span><strong>{{ paymentInterestTotal | number:'1.2-2' }} {{ selected.currency || 'MAD' }}</strong></div>
                <div class="highlight"><span>Total du paiement</span><strong>{{ paymentAmount | number:'1.2-2' }} {{ selected.currency || 'MAD' }}</strong></div>
              </div>
            </form>
            <div modal-actions>
              <button type="button" [disabled]="paymentSaving" (click)="closePaymentForm()">Retour aux détails</button>
              <button class="primary" type="submit" form="repayment-form" [disabled]="paymentSaving || !isPaymentValid">{{ paymentSaving ? 'Enregistrement...' : 'Enregistrer le paiement' }}</button>
            </div>
          </c360-modal-form>
        }
      }
    }
  `,
  styles: [`
    :host{display:block}
    .heading{margin-bottom:1.2rem;display:flex;align-items:flex-end;justify-content:space-between;gap:1rem;flex-wrap:wrap}
    .heading h1{margin:.35rem 0;color:var(--text-primary);font-size:clamp(1.5rem,2.2vw,1.9rem);letter-spacing:-.035em}
    .heading p:last-child{margin:.4rem 0 0;color:var(--text-secondary);font-size:.86rem}
    .eyebrow{margin:0;color:var(--primary-text);font-size:.63rem;font-weight:700;letter-spacing:.1em}
    .filters-wrap{margin-bottom:1rem}
    .panel{margin-bottom:1rem;padding:1.2rem;border:1px solid var(--border-default);border-radius:var(--radius-lg);background:var(--bg-surface);box-shadow:var(--shadow-sm)}
    .table-panel{padding:0;overflow:hidden}
    .table-panel .table-wrap{border:0;border-radius:0}
    .table-panel table{width:100%;border-collapse:collapse;font-size:.84rem;font-variant-numeric:tabular-nums}
    .table-panel th,.table-panel td{padding:.8rem .95rem;border-bottom:1px solid var(--border-default);text-align:left;white-space:nowrap}
    .table-panel th{background:var(--bg-surface-subtle);color:var(--text-secondary);font-size:.7rem;font-weight:600;letter-spacing:.05em;text-transform:uppercase}
    .table-panel th.num-col,.table-panel td.num-col{text-align:right}
    .table-panel tbody tr{transition:background-color var(--transition-fast)}
    .table-panel tbody tr:hover{background:var(--bg-surface-subtle)}
    .table-panel tbody tr:last-child td{border-bottom:0}
    .contract-cell{display:grid;gap:.15rem}
    .contract-cell strong{color:var(--text-primary);font-weight:600}
    .contract-dossier{color:var(--text-muted);font-size:.74rem}
    .client-name{color:var(--text-primary);font-weight:500}
    .num-cell{font-weight:500;color:var(--text-primary)}
    .outstanding-cell strong{color:var(--primary-text);font-weight:600}
    .actions-col{width:1%;text-align:right}
    .icon-action{display:inline-grid;place-items:center;width:2.15rem;height:2.15rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--primary-text);cursor:pointer;transition:border-color var(--transition-fast),background-color var(--transition-fast)}
    .icon-action:hover{border-color:var(--primary);background:var(--primary-soft)}
    .icon-action:focus-visible,.secondary:focus-visible{outline:2px solid var(--primary);outline-offset:2px}
    .icon-action svg{width:1.05rem;height:1.05rem;fill:none;stroke:currentColor;stroke-linecap:round;stroke-linejoin:round;stroke-width:1.8}
    .sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
    .mobile-dossier-ref{margin:.15rem 0 0;color:var(--text-muted);font-size:.75rem}
    .mobile-credit-cards{display:none;gap:.75rem}
    .mobile-only{display:none}
    .credit-mobile-card{padding:1rem;border:1px solid var(--border-default);border-radius:var(--radius-lg);background:var(--bg-surface);box-shadow:var(--shadow-sm);display:grid;gap:.85rem}
    .mobile-card-head{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem}
    .mobile-card-head h2{margin:.15rem 0 0;font-size:.95rem;color:var(--text-primary)}
    .mobile-head-right{display:flex;align-items:center;gap:.5rem;flex:none}
    .mobile-card-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.6rem}
    .mobile-card-grid>div{display:grid;gap:.15rem;padding:.55rem .65rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface-subtle)}
    .mobile-card-grid span{font-size:.68rem;color:var(--text-muted)}
    .mobile-card-grid strong{font-size:.82rem;color:var(--text-primary);font-variant-numeric:tabular-nums}
    .mobile-card-grid .outstanding{border-color:var(--info-border);background:var(--primary-soft)}
    .mobile-card-grid .outstanding strong{color:var(--primary-text)}
    .detail-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.55rem;margin-bottom:1rem}
    .detail-grid>div{display:grid;gap:.25rem;min-width:0;padding:.7rem .75rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface-subtle)}
    .detail-grid span{color:var(--text-muted);font-size:.65rem}
    .detail-grid strong{overflow:hidden;color:var(--text-primary);font-size:.76rem;font-weight:600;text-overflow:ellipsis;white-space:nowrap;font-variant-numeric:tabular-nums}
    .repayment-form{display:grid;gap:.85rem}
    .financial-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.6rem}
    .financial-summary>div{display:grid;gap:.2rem;padding:.65rem .75rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface-subtle)}
    .financial-summary span{color:var(--text-muted);font-size:.72rem;font-weight:600}
    .financial-summary strong{color:var(--text-primary);font-size:.92rem;font-weight:700;font-variant-numeric:tabular-nums}
    .financial-summary .highlight{border-color:var(--primary);background:var(--primary-soft)}
    .financial-summary .highlight strong{color:var(--primary-text)}
    @media(max-width:640px){.financial-summary{grid-template-columns:1fr}}
    .schedule-section{overflow:hidden;border:1px solid var(--border-default);border-radius:var(--radius-md)}
    .schedule-heading{display:flex;align-items:center;justify-content:space-between;gap:.8rem;padding:.75rem .85rem;border-bottom:1px solid var(--border-default);background:var(--bg-surface-subtle)}
    .schedule-heading h3{margin:.2rem 0 0;color:var(--text-primary);font-size:.88rem;letter-spacing:-.015em}
    .schedule-total{flex:none;padding:.28rem .45rem;border:1px solid var(--border-default);border-radius:999px;background:var(--bg-surface);color:var(--text-secondary);font-size:.62rem;font-weight:600}
    .table-wrap{max-height:min(42vh,25rem);overflow:auto}
    .table-panel .table-wrap{max-height:none}
    .schedule-section table{width:100%;border-collapse:separate;border-spacing:0;font-size:.69rem;font-variant-numeric:tabular-nums}
    .schedule-section th,.schedule-section td{padding:.62rem .72rem;border-bottom:1px solid var(--border-default);text-align:left;white-space:nowrap}
    .schedule-section th{position:sticky;top:0;z-index:1;background:var(--bg-surface-subtle);color:var(--text-secondary);font-size:.62rem;font-weight:700;letter-spacing:.05em;text-transform:uppercase}
    .schedule-section tbody tr:hover{background:var(--bg-surface-subtle)}
    .schedule-section tbody tr:last-child td{border-bottom:0}
    .schedule-section td{color:var(--text-secondary)}
    .schedule-section td strong{color:var(--text-primary);font-weight:600}
    .installment-number{display:grid;place-items:center;width:1.45rem;height:1.45rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface-subtle);color:var(--text-secondary);font-size:.62rem;font-weight:700}
    .installment-status{display:inline-flex;padding:.24rem .42rem;border:1px solid var(--border-default);border-radius:999px;background:var(--bg-surface-subtle);color:var(--text-secondary);font-size:.62rem;font-weight:600}
    .installment-status.paid{border-color:var(--success-border);background:var(--success-soft);color:var(--success)}
    .installment-status.partial{border-color:var(--warning-border);background:var(--warning-soft);color:var(--warning)}
    .schedule-section .empty,.schedule-section .state{margin:0;padding:1.15rem;color:var(--text-muted);text-align:center;font-size:.75rem}
    .spinner{display:inline-block;width:.8rem;height:.8rem;border:2px solid var(--border-strong);border-top-color:var(--primary);border-radius:50%;animation:credit-spin .8s linear infinite;vertical-align:middle}
    .secondary{display:inline-flex;align-items:center;justify-content:center;min-height:2.4rem;padding:.5rem .8rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-primary);font:inherit;font-size:.78rem;font-weight:600;cursor:pointer}
    .secondary:hover{border-color:var(--border-strong);background:var(--bg-surface-subtle)}
    .notice{padding:.8rem;border-radius:var(--radius-sm)}
    .notice.error{background:var(--danger-soft);color:var(--danger)}
    .empty,.state{padding:1.1rem;color:var(--text-secondary);text-align:center;font-size:.8rem}
    .details-body{display:grid;gap:.9rem}
    @keyframes credit-spin{to{transform:rotate(360deg)}}
    @media(max-width:760px){.desktop-only{display:none}.mobile-only,.mobile-credit-cards{display:grid}.detail-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.schedule-section th,.schedule-section td{padding:.55rem .6rem}}
    @media(prefers-reduced-motion:reduce){.table-panel tbody tr,.icon-action{transition:none}.spinner{animation:none}}
  `],
})
export class CreditPortfolioComponent implements OnInit {
  private readonly api = inject(CreditLifecycleApiService);
  private readonly dossierApi = inject(DossierApiService);
  readonly auth = inject(AuthService);
  exporting = false;
  searchQuery = '';
  statusFilter = '';
  readonly statusOptions: UiFilterOption[] = [
    { value: 'ACTIF', label: 'Actif' },
    { value: 'SOLDE', label: 'Soldé' },
  ];
  get isResponsibleOrAdmin(): boolean { return ['responsable', 'administrateur'].includes(this.auth.user?.role ?? ''); }
  credits: CreditRecord[] = []; loading = false; scheduleLoading = false; error = '';
  get filteredCredits(): CreditRecord[] {
    const query = this.searchQuery.trim().toLocaleLowerCase('fr-FR');
    return this.credits.filter(credit => {
      if (this.statusFilter && credit.status !== this.statusFilter) return false;
      if (!query) return true;
      return (credit.clientName ?? '').toLocaleLowerCase('fr-FR').includes(query)
        || credit.reference.toLocaleLowerCase('fr-FR').includes(query)
        || credit.applicationReference.toLocaleLowerCase('fr-FR').includes(query);
    });
  }
  onFilterApply(event: { query: string; filter: string }): void {
    this.searchQuery = event.query;
    this.statusFilter = event.filter;
  }
  creditStatusLabel(status: string): string {
    if (status === 'ACTIF') return 'Actif';
    if (status === 'SOLDE') return 'Soldé';
    return status.replaceAll('_', ' ');
  }
  creditStatusTone(status: string): 'success' | 'info' | 'warning' | 'danger' | 'neutral' {
    if (status === 'ACTIF') return 'success';
    if (status === 'SOLDE') return 'info';
    return 'neutral';
  }
  selected: CreditRecord | null = null; schedule: InstallmentRecord[] = [];
  allocations: Record<number, InstallmentAllocationValue> = {};
  private paymentPayloadKey = '';
  paymentReference = ''; paymentSaving = false; successMessage = ''; paymentFormOpen = false; scheduleModalOpen = false;
  closeConfirmationOpen = false; closingCredit = false; creditToClose: CreditRecord | null = null;

  get paymentAllocationRows(): InstallmentAllocationRow[] {
    return this.schedule.map(row => ({
      installmentNumber: row.number,
      dueDate: row.dueDate,
      principalRemaining: row.principalRemaining !== undefined
        ? Number(row.principalRemaining)
        : (row.status === 'PAYEE' ? 0 : Number(row.principalDue)),
      interestRemaining: row.interestRemaining !== undefined
        ? Number(row.interestRemaining)
        : (row.status === 'PAYEE' ? 0 : Number(row.interestDue)),
      status: row.status,
    }));
  }

  get paymentPrincipalTotal(): number {
    return sumAllocationPrincipal(this.paymentAllocationRows, this.allocations);
  }

  get paymentInterestTotal(): number {
    return sumAllocationInterest(this.paymentAllocationRows, this.allocations);
  }

  get paymentAmount(): number {
    return this.paymentPrincipalTotal + this.paymentInterestTotal;
  }

  get isPaymentValid(): boolean {
    const validation = validateInstallmentAllocations(this.paymentAllocationRows, this.allocations);
    return validation.valid && this.paymentAmount > 0;
  }

  onAllocationsChanged(): void {
    this.error = '';
  }
  ngOnInit(): void { this.load(); }
  load(): void { this.loading = true; this.error = ''; this.api.credits().subscribe({ next: value => { this.credits = value; this.loading = false; }, error: e => { this.loading = false; this.error = this.message(e); } }); }
  loadSchedule(credit: CreditRecord): void {
    if (this.selected?.id === credit.id) { this.scheduleModalOpen = true; return; }
    this.selected = credit; this.schedule = []; this.scheduleLoading = true; this.error = '';
    this.scheduleModalOpen = true;
    this.api.installments(credit.reference).subscribe({ next: rows => { this.schedule = rows; this.allocations = Object.fromEntries(rows.map(row => [row.number, { principalAmount: 0, interestAmount: 0 }])); this.scheduleLoading = false; }, error: e => { this.scheduleLoading = false; this.error = this.message(e); } });
  }
  closeSchedule(): void { this.scheduleModalOpen = false; this.selected = null; }
  openPaymentForm(): void { this.scheduleModalOpen = false; this.paymentFormOpen = true; }
  closePaymentForm(): void { this.paymentFormOpen = false; if (this.selected) this.scheduleModalOpen = true; }
  repaymentProgress(credit: CreditRecord): number { const principal = Number(credit.principalAmount); if (principal <= 0) return 0; return Math.min(100, Math.max(0, ((principal - Number(credit.outstandingPrincipal)) / principal) * 100)); }
  installmentTotal(item: InstallmentRecord): number { return Number(item.principalDue) + Number(item.interestDue); }
  annualRateValue(credit: CreditRecord): number { return Number(credit.annualRate); }
  installmentStatusLabel(status: string): string { const labels: Record<string, string> = { A_PAYER: 'À payer', PAYEE: 'Payée', PARTIELLEMENT_PAYEE: 'Partiellement payée' }; return labels[status] ?? status.replaceAll('_', ' ').toLocaleLowerCase('fr-FR'); }
  canClose(credit: CreditRecord): boolean { return Number(credit.outstandingPrincipal) === 0; }
  recordPayment(credit: CreditRecord): void {
    const validation = validateInstallmentAllocations(this.paymentAllocationRows, this.allocations);
    if (!validation.valid || this.paymentSaving) {
      this.error = validation.errorMessage || 'Saisissez au moins une affectation positive avant d’enregistrer le paiement.';
      return;
    }
    const allocations = Object.entries(this.allocations).map(([number, value]) => ({ installmentNumber: Number(number), principalAmount: Number(value.principalAmount), interestAmount: Number(value.interestAmount) })).filter(value => value.principalAmount > 0 || value.interestAmount > 0);
    if (!allocations.length) { this.error = 'Saisissez au moins une affectation positive avant d’enregistrer le paiement.'; return; }
    const payloadKey = JSON.stringify({ credit: credit.reference, allocations });
    if (payloadKey !== this.paymentPayloadKey) { this.paymentPayloadKey = payloadKey; this.paymentReference = `PAY-${crypto.randomUUID().replaceAll('-', '').slice(0, 24).toUpperCase()}`; }
    this.paymentSaving = true;
    this.api.recordRepayment(credit.reference, this.paymentReference, allocations).subscribe({ next: () => { this.paymentSaving = false; this.paymentFormOpen = false; this.successMessage = 'Paiement simulé enregistré.'; this.paymentReference = ''; this.paymentPayloadKey = ''; this.load(); this.selected = null; this.loadSchedule(credit); }, error: e => { this.paymentSaving = false; this.error = this.messageFor(e); } });
  }
  closeCredit(credit: CreditRecord): void { if (!this.isResponsibleOrAdmin || !this.auth.hasPermission('UC-041') || !this.canClose(credit) || this.closingCredit) return; this.creditToClose = credit; this.closeConfirmationOpen = true; }
  confirmCloseCredit(): void { const credit = this.creditToClose; if (!credit || !this.closeConfirmationOpen || !this.isResponsibleOrAdmin || !this.auth.hasPermission('UC-041') || !this.canClose(credit) || this.closingCredit) return; this.closingCredit = true; this.api.closeCredit(credit.reference).subscribe({ next: () => { this.closingCredit = false; this.closeConfirmationOpen = false; this.creditToClose = null; this.successMessage = 'Crédit clôturé.'; this.load(); }, error: e => { this.closingCredit = false; this.error = this.messageFor(e); } }); }
  exportCredits(format: 'csv' | 'xlsx' = 'csv'): void {
    if (!this.auth.hasPermission('UC-061') || this.exporting) return;
    this.exporting = true;
    this.error = '';
    this.dossierApi.exportReport('credits', '', '', format).subscribe({
      next: blob => {
        this.exporting = false;
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `rapport-credits.${format}`;
        anchor.click();
        URL.revokeObjectURL(url);
        this.successMessage = format === 'xlsx' ? 'Export Excel des crédits généré.' : 'Export CSV des crédits généré.';
      },
      error: e => { this.exporting = false; this.error = this.message(e); },
    });
  }
  private messageFor(error: unknown): string { return error instanceof HttpErrorResponse && typeof error.error?.message === 'string' ? error.error.message : 'L’opération sur le crédit a échoué.'; }
  private message(error: unknown): string { return error instanceof HttpErrorResponse && typeof error.error?.message === 'string' ? error.error.message : 'Les informations des crédits ne sont pas disponibles.'; }
}
