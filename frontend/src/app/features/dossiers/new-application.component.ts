import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, HostListener, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ClientApiService, ClientRecord } from '../../core/services/client-api.service';
import { DossierApiService } from '../../core/services/dossier-api.service';
import { NotificationModalService } from '../../core/services/notification-modal.service';
import { CreditProduct, SimulationApiService, SimulationRecord } from '../../core/services/simulation-api.service';
import {
  ErrorStateComponent,
  LoadingStateComponent,
  PageHeaderComponent,
  StatusBadgeComponent,
} from '../../shared/ui/ui-primitives.component';

interface GuaranteeDraft {
  type: 'HYPOTHEQUE' | 'GAGE';
  designation: string;
  editing?: boolean;
}

@Component({
  selector: 'c360-new-application',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    PageHeaderComponent,
    StatusBadgeComponent,
    LoadingStateComponent,
    ErrorStateComponent,
  ],
  template: `
    <div class="page-center">
      <c360-page-header
        eyebrow="MES DOSSIERS"
        title="Nouveau dossier"
        description="Créez un brouillon de demande de crédit à partir d’un client et d’une simulation enregistrée."
      >
        <a page-actions class="secondary" routerLink="/dossiers">Retour aux dossiers</a>
      </c360-page-header>

      @if (error) {
        <c360-error-state [message]="error" />
      }

      @if (loading) {
        <section class="panel">
          <c360-loading-state label="Chargement des clients, produits et simulations…" />
        </section>
      } @else {
        <form class="form-shell" (ngSubmit)="create()">
          <div class="top-sections-grid">
          <!-- Section 1: Identification du client -->
          <section class="panel section-card" aria-labelledby="sec-client">
            <header class="section-head">
              <div class="section-title-group">
                <span class="section-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                </span>
                <div>
                  <h2 id="sec-client">1. Identification du client</h2>
                  <p>Sélectionnez le client titulaire du dossier.</p>
                </div>
              </div>
              @if (selectedClient; as client) {
                <span class="selected-pill">{{ client.firstName }} {{ client.lastName }} · {{ client.nationalId }}</span>
              }
            </header>

            <div class="searchable-select" data-dropdown="client">
              <button
                type="button"
                class="select-trigger"
                [attr.aria-expanded]="clientDropdownOpen"
                [disabled]="clients.length === 0"
                (click)="toggleClientDropdown()"
              >
                <span [class.placeholder]="!selectedClient">
                  @if (selectedClient; as client) {
                    {{ client.firstName }} {{ client.lastName }} — {{ client.nationalId }}
                  } @else {
                    Rechercher et sélectionner un client…
                  }
                </span>
                <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 9 12 15 18 9" /></svg>
              </button>

              @if (clientDropdownOpen) {
                <div class="dropdown-panel" role="listbox" aria-label="Clients accessibles">
                  <div class="dropdown-search">
                    <input
                      type="search"
                      name="clientSearch"
                      [(ngModel)]="clientSearch"
                      placeholder="Filtrer par nom, prénom ou CIN…"
                      autofocus
                    />
                  </div>
                  <div class="dropdown-options">
                    @if (filteredClients.length === 0) {
                      <p class="dropdown-empty">Aucun client ne correspond à « {{ clientSearch }} ».</p>
                    } @else {
                      @for (client of filteredClients; track client.id) {
                        <button
                          type="button"
                          class="dropdown-option"
                          [class.active]="client.id === clientId"
                          (click)="selectClient(client.id)"
                        >
                          <span>{{ client.firstName }} {{ client.lastName }}</span>
                          <small>{{ client.nationalId }}</small>
                        </button>
                      }
                    }
                  </div>
                </div>
              }
            </div>

            @if (clients.length === 0) {
              <p class="validation-hint">Aucun client accessible. Créez ou recherchez un client avant de continuer.</p>
            } @else if (submitted && clientId === null) {
              <p class="validation-error" role="alert">Veuillez sélectionner un client pour poursuivre.</p>
            }
          </section>

          <!-- Section 2: Simulation de crédit -->
          <section class="panel section-card" aria-labelledby="sec-simulation">
            <header class="section-head">
              <div class="section-title-group">
                <span class="section-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <rect x="4" y="2" width="16" height="20" rx="2" />
                    <line x1="8" y1="6" x2="16" y2="6" />
                    <line x1="8" y1="10" x2="8.01" y2="10" />
                    <line x1="12" y1="10" x2="12.01" y2="10" />
                    <line x1="16" y1="10" x2="16.01" y2="10" />
                    <line x1="8" y1="14" x2="8.01" y2="14" />
                    <line x1="12" y1="14" x2="12.01" y2="14" />
                    <line x1="16" y1="14" x2="16.01" y2="14" />
                  </svg>
                </span>
                <div>
                  <h2 id="sec-simulation">2. Simulation de crédit</h2>
                  <p>Associez une simulation compatible non rattachée au client sélectionné.</p>
                </div>
              </div>
              @if (selectedSimulation; as simulation) {
                <c360-status-badge
                  [label]="simulation.eligible ? 'Éligible' : 'Non éligible'"
                  [tone]="simulation.eligible ? 'success' : 'danger'"
                />
              }
            </header>

            <div class="searchable-select" data-dropdown="simulation">
              <button
                type="button"
                class="select-trigger"
                [attr.aria-expanded]="simulationDropdownOpen"
                [disabled]="clientId === null || compatibleSimulations.length === 0"
                (click)="toggleSimulationDropdown()"
              >
                <span [class.placeholder]="!selectedSimulation">
                  @if (selectedSimulation; as sim) {
                    {{ sim.productLabel }} — {{ formatAmount(sim.principalAmount) }} MAD · {{ sim.durationMonths }} mois
                  } @else if (clientId === null) {
                    Sélectionnez d’abord un client…
                  } @else if (compatibleSimulations.length === 0) {
                    Aucune simulation compatible disponible
                  } @else {
                    Rechercher et sélectionner une simulation…
                  }
                </span>
                <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 9 12 15 18 9" /></svg>
              </button>

              @if (simulationDropdownOpen) {
                <div class="dropdown-panel" role="listbox" aria-label="Simulations compatibles">
                  <div class="dropdown-search">
                    <input
                      type="search"
                      name="simulationSearch"
                      [(ngModel)]="simulationSearch"
                      placeholder="Filtrer par produit, montant ou durée…"
                      autofocus
                    />
                  </div>
                  <div class="dropdown-options">
                    @if (filteredCompatibleSimulations.length === 0) {
                      <p class="dropdown-empty">Aucune simulation ne correspond à « {{ simulationSearch }} ».</p>
                    } @else {
                      @for (sim of filteredCompatibleSimulations; track sim.id) {
                        <button
                          type="button"
                          class="dropdown-option"
                          [class.active]="sim.id === simulationId"
                          (click)="selectSimulation(sim.id)"
                        >
                          <span>{{ sim.productLabel }}</span>
                          <small>{{ formatAmount(sim.principalAmount) }} MAD · {{ sim.durationMonths }} mois</small>
                        </button>
                      }
                    }
                  </div>
                </div>
              }
            </div>

            @if (clientId === null) {
              <p class="validation-hint">Sélectionnez d’abord un client pour afficher ses simulations compatibles.</p>
            } @else if (compatibleSimulations.length === 0) {
              <p class="validation-hint">Aucune simulation non rattachée et compatible n’est disponible pour ce client.</p>
            } @else if (submitted && simulationId === null) {
              <p class="validation-error" role="alert">Veuillez sélectionner une simulation compatible.</p>
            }

            @if (selectedSimulation; as simulation) {
              <div class="sim-summary" aria-label="Synthèse financière de la simulation">
                <div class="sim-summary-head">
                  <strong>{{ simulation.productLabel }}</strong>
                  <span class="sim-code">{{ simulation.productCode }}</span>
                </div>
                <dl class="sim-metrics">
                  <div>
                    <dt>Montant demandé</dt>
                    <dd>{{ formatAmount(simulation.principalAmount) }} MAD</dd>
                  </div>
                  <div>
                    <dt>Durée</dt>
                    <dd>{{ simulation.durationMonths }} mois</dd>
                  </div>
                  <div>
                    <dt>Taux nominal annuel</dt>
                    <dd>{{ formatAmount(simulation.annualRate) }} %</dd>
                  </div>
                  <div>
                    <dt>Mensualité indicative</dt>
                    <dd>{{ formatAmount(simulation.monthlyPayment) }} MAD</dd>
                  </div>
                  <div>
                    <dt>Éligibilité indicative</dt>
                    <dd [class.eligible]="simulation.eligible" [class.ineligible]="!simulation.eligible">
                      {{ simulation.eligible ? 'Éligible' : 'Non éligible' }}
                      @if (simulation.debtRatio) { · {{ formatAmount(simulation.debtRatio) }} % }
                    </dd>
                  </div>
                </dl>
              </div>
            }
          </section>

          </div>

          <!-- Section 3: Garanties proposées -->
          <section class="panel section-card" aria-labelledby="sec-guarantees">
            <header class="section-head">
              <div class="section-title-group">
                <span class="section-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                </span>
                <div>
                  <h2 id="sec-guarantees">3. Garanties proposées (facultatif)</h2>
                  <p>La décision financière déterminera si une garantie est exigée.</p>
                </div>
              </div>
              <button
                class="secondary add-btn"
                type="button"
                (click)="addGuarantee()"
                [disabled]="guarantees.length >= 20"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                Ajouter une garantie
              </button>
            </header>

            @if (guarantees.length === 0) {
              <p class="empty-guarantees">Aucune garantie proposée pour ce brouillon.</p>
            } @else {
              <div class="guarantee-list">
                @for (item of guarantees; track $index; let i = $index) {
                  <div class="guarantee-row" [class.editing]="item.editing">
                    @if (item.editing) {
                      <label>
                        <span>Type</span>
                        <select [name]="'guaranteeType' + i" [(ngModel)]="item.type">
                          <option value="HYPOTHEQUE">Hypothèque</option>
                          <option value="GAGE">Gage</option>
                        </select>
                      </label>
                      <label>
                        <span>Désignation du bien</span>
                        <input
                          [name]="'guaranteeDesignation' + i"
                          [(ngModel)]="item.designation"
                          maxlength="1000"
                          placeholder="Ex: Appartement T3, Véhicule utilitaire…"
                          required
                        />
                      </label>
                      <div class="row-actions">
                        <button
                          type="button"
                          class="icon-btn success"
                          title="Valider la ligne"
                          aria-label="Valider la garantie"
                          (click)="confirmGuarantee(i)"
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg>
                        </button>
                        <button
                          type="button"
                          class="icon-btn danger"
                          title="Retirer la garantie"
                          aria-label="Retirer la garantie"
                          (click)="removeGuarantee(i)"
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                            <path d="M10 11v6M14 11v6" />
                          </svg>
                        </button>
                      </div>
                    } @else {
                      <div class="guarantee-summary">
                        <span class="guarantee-type-pill">{{ item.type === 'HYPOTHEQUE' ? 'Hypothèque' : 'Gage' }}</span>
                        <strong class="guarantee-desc">{{ item.designation }}</strong>
                      </div>
                      <div class="row-actions">
                        <button
                          type="button"
                          class="icon-btn"
                          title="Modifier la garantie"
                          aria-label="Modifier la garantie"
                          (click)="editGuarantee(i)"
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          class="icon-btn danger"
                          title="Retirer la garantie"
                          aria-label="Retirer la garantie"
                          (click)="removeGuarantee(i)"
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                            <path d="M10 11v6M14 11v6" />
                          </svg>
                        </button>
                      </div>
                    }
                  </div>
                  @if (submitted && !item.designation.trim()) {
                    <p class="validation-error">La désignation de la garantie {{ i + 1 }} est obligatoire.</p>
                  }
                }
              </div>
            }
          </section>

          <!-- Action Bar -->
          <footer class="panel actions-bar">
            <div class="actions-hint">
              @if (!canCreate) {
                <span>Sélectionnez un client et une simulation compatible pour activer la création.</span>
              } @else {
                <span>Le dossier sera créé au statut <strong>Brouillon</strong>.</span>
              }
            </div>
            <div class="actions">
              <a class="secondary" routerLink="/dossiers">Annuler</a>
              <button class="primary" type="submit" [disabled]="saving || !canCreate">
                {{ saving ? 'Création…' : 'Créer le brouillon' }}
              </button>
            </div>
          </footer>
        </form>
      }
    </div>
  `,
  styles: [`
    :host { display: block; min-width: 0; width: 100%; }
    .page-center { display: grid; gap: 0.85rem; width: 100%; padding-inline: 24px; box-sizing: border-box; }
    .form-shell { display: grid; gap: 0.85rem; width: 100%; }
    .top-sections-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.85rem; align-items: start; }
    .panel { background: var(--bg-surface); border: 1px solid var(--border-default); border-radius: var(--radius-lg); padding: 0.95rem 1.05rem; box-shadow: var(--shadow-sm); min-width: 0; }
    .section-card { display: grid; gap: 0.75rem; }
    .section-head { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap; }
    .section-title-group { display: flex; align-items: center; gap: 0.65rem; }
    .section-icon { display: inline-grid; place-items: center; width: 2rem; height: 2rem; flex: none; border-radius: var(--radius-md); background: var(--primary-soft); color: var(--primary-text); border: 1px solid var(--info-border, var(--border-default)); }
    .section-icon svg { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .section-head h2 { margin: 0; color: var(--text-primary); font-size: 0.95rem; letter-spacing: -0.015em; }
    .section-head p { margin: 0.12rem 0 0; color: var(--text-secondary); font-size: 0.78rem; }
    .selected-pill { display: inline-flex; align-items: center; padding: 0.22rem 0.6rem; border-radius: 999px; border: 1px solid var(--border-default); background: var(--bg-surface-subtle); color: var(--text-primary); font-size: 0.74rem; font-weight: 600; }

    .searchable-select { position: relative; }
    .select-trigger { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; width: 100%; min-height: 2.5rem; padding: 0.45rem 0.75rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); font: inherit; font-size: 0.86rem; font-weight: 500; text-align: left; cursor: pointer; transition: border-color var(--transition-fast), box-shadow var(--transition-fast); }
    .select-trigger:hover:not(:disabled) { border-color: var(--border-strong); }
    .select-trigger:focus-visible { outline: none; border-color: var(--primary); box-shadow: 0 0 0 3px var(--primary-ring); }
    .select-trigger:disabled { opacity: 0.6; cursor: not-allowed; }
    .select-trigger .placeholder { color: var(--text-muted); font-weight: 400; }
    .select-trigger svg { width: 1rem; height: 1rem; flex: none; fill: none; stroke: var(--text-muted); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }

    .dropdown-panel { position: absolute; top: calc(100% + 0.35rem); left: 0; right: 0; z-index: 20; border: 1px solid var(--border-default); border-radius: var(--radius-md); background: var(--bg-surface); box-shadow: var(--shadow-lg, 0 12px 28px rgba(15, 23, 42, 0.16)); overflow: hidden; }
    .dropdown-search { padding: 0.55rem; border-bottom: 1px solid var(--border-default); background: var(--bg-surface-subtle); }
    .dropdown-search input { width: 100%; box-sizing: border-box; min-height: 2.2rem; padding: 0.35rem 0.65rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); font: inherit; font-size: 0.83rem; }
    .dropdown-search input:focus { outline: none; border-color: var(--primary); box-shadow: 0 0 0 3px var(--primary-ring); }
    .dropdown-options { max-height: 14rem; overflow: auto; display: grid; }
    .dropdown-option { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; width: 100%; padding: 0.55rem 0.75rem; border: 0; border-bottom: 1px solid var(--border-default); background: transparent; color: var(--text-primary); font: inherit; font-size: 0.84rem; text-align: left; cursor: pointer; }
    .dropdown-option:last-child { border-bottom: 0; }
    .dropdown-option:hover { background: var(--bg-surface-subtle); }
    .dropdown-option.active { background: var(--primary-soft); color: var(--primary-text); font-weight: 600; }
    .dropdown-option small { color: var(--text-muted); font-size: 0.76rem; font-variant-numeric: tabular-nums; }
    .dropdown-empty { margin: 0; padding: 0.8rem; color: var(--text-muted); font-size: 0.82rem; text-align: center; }

    label { display: grid; gap: 0.3rem; min-width: 0; color: var(--text-secondary); font-size: 0.8rem; font-weight: 600; }
    input, select { width: 100%; min-width: 0; box-sizing: border-box; min-height: 2.35rem; padding: 0.4rem 0.65rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); font: inherit; }
    input:focus, select:focus { outline: none; border-color: var(--primary); box-shadow: 0 0 0 3px var(--primary-ring); }
    .validation-hint { margin: 0; color: var(--text-muted); font-size: 0.78rem; }
    .validation-error { margin: 0; padding: 0.5rem 0.7rem; border-radius: var(--radius-sm); background: var(--danger-soft); color: var(--danger); font-size: 0.78rem; font-weight: 500; }

    .sim-summary { display: grid; gap: 0.6rem; padding: 0.75rem 0.85rem; border-radius: var(--radius-md); background: var(--bg-surface-subtle); }
    .sim-summary-head { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap; }
    .sim-summary-head strong { color: var(--text-primary); font-size: 0.88rem; }
    .sim-code { color: var(--text-muted); font-size: 0.72rem; font-weight: 600; }
    .sim-metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr)); gap: 0.65rem; margin: 0; }
    .sim-metrics > div { display: grid; gap: 0.12rem; }
    .sim-metrics dt { color: var(--text-muted); font-size: 0.71rem; }
    .sim-metrics dd { margin: 0; color: var(--text-primary); font-size: 0.85rem; font-weight: 600; font-variant-numeric: tabular-nums; }
    .sim-metrics dd.eligible { color: var(--success); }
    .sim-metrics dd.ineligible { color: var(--danger); }

    .add-btn { display: inline-flex; align-items: center; gap: 0.35rem; min-height: 2.15rem; padding: 0.35rem 0.75rem; font-size: 0.8rem; }
    .add-btn svg { width: 0.9rem; height: 0.9rem; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
    .empty-guarantees { margin: 0; padding: 0.7rem; border: 1px dashed var(--border-default); border-radius: var(--radius-md); color: var(--text-muted); font-size: 0.8rem; text-align: center; }
    .guarantee-list { display: grid; gap: 0.5rem; }
    .guarantee-row { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.5rem 0.75rem; border: 1px solid var(--border-default); border-radius: var(--radius-md); background: var(--bg-surface-subtle); }
    .guarantee-row.editing { display: grid; grid-template-columns: minmax(9rem, 0.7fr) minmax(13rem, 1.6fr) auto; align-items: end; background: var(--bg-surface); }
    .guarantee-summary { display: flex; align-items: center; gap: 0.6rem; min-width: 0; flex-wrap: wrap; }
    .guarantee-type-pill { display: inline-flex; padding: 0.16rem 0.5rem; border-radius: 999px; border: 1px solid var(--border-default); background: var(--bg-surface); color: var(--text-secondary); font-size: 0.7rem; font-weight: 700; }
    .guarantee-desc { color: var(--text-primary); font-size: 0.84rem; word-break: break-word; }
    .row-actions { display: inline-flex; align-items: center; gap: 0.3rem; flex: none; }
    .icon-btn { display: inline-flex; align-items: center; justify-content: center; width: 2rem; height: 2rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-secondary); cursor: pointer; }
    .icon-btn:hover { border-color: var(--border-strong); color: var(--text-primary); background: var(--bg-surface-subtle); }
    .icon-btn.success { color: var(--success); }
    .icon-btn.danger { color: var(--danger); }
    .icon-btn svg { width: 0.95rem; height: 0.95rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }

    .actions-bar { display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap; }
    .actions-hint { color: var(--text-secondary); font-size: 0.8rem; }
    .actions { display: flex; align-items: center; gap: 0.6rem; }
    .primary, .secondary { display: inline-flex; align-items: center; justify-content: center; min-height: 2.35rem; padding: 0.45rem 0.9rem; border-radius: var(--radius-sm); font: inherit; font-size: 0.84rem; font-weight: 600; text-decoration: none; cursor: pointer; }
    .primary { border: 1px solid var(--primary); background: var(--primary); color: var(--text-on-primary, #ffffff); }
    .primary:hover:not(:disabled) { background: var(--primary-hover); border-color: var(--primary-hover); }
    .primary:disabled { opacity: 0.55; cursor: not-allowed; }
    .secondary { border: 1px solid var(--border-default); background: var(--bg-surface); color: var(--text-primary); }
    .secondary:hover:not(:disabled) { border-color: var(--border-strong); background: var(--bg-surface-subtle); }
    .secondary:disabled { opacity: 0.55; cursor: not-allowed; }
    @media (max-width: 960px) {
      .top-sections-grid { grid-template-columns: 1fr; }
    }
    @media (max-width: 720px) {
      .page-center { padding-inline: 16px; }
      .guarantee-row.editing { grid-template-columns: 1fr; }
      .actions-bar { align-items: stretch; }
      .actions { justify-content: flex-end; }
    }
  `],
})
export class NewApplicationComponent implements OnInit {
  private readonly clientsApi = inject(ClientApiService);
  private readonly simulationsApi = inject(SimulationApiService);
  private readonly dossiersApi = inject(DossierApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly notificationModal = inject(NotificationModalService);

  clients: ClientRecord[] = [];
  products: CreditProduct[] = [];
  simulations: SimulationRecord[] = [];
  clientId: number | null = null;
  simulationId: number | null = null;
  clientSearch = '';
  simulationSearch = '';
  clientDropdownOpen = false;
  simulationDropdownOpen = false;
  private preselectedClientId: number | null = null;
  private preselectedSimulationId: number | null = null;

  loading = true;
  saving = false;
  submitted = false;
  error = '';
  guarantees: GuaranteeDraft[] = [];

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    if (!target || !this.host.nativeElement.contains(target)) {
      this.clientDropdownOpen = false;
      this.simulationDropdownOpen = false;
      return;
    }
    if (!target.closest('[data-dropdown="client"]')) this.clientDropdownOpen = false;
    if (!target.closest('[data-dropdown="simulation"]')) this.simulationDropdownOpen = false;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.clientDropdownOpen = false;
    this.simulationDropdownOpen = false;
  }

  get filteredClients(): ClientRecord[] {
    const q = this.clientSearch.trim().toLocaleLowerCase('fr-FR');
    if (!q) return this.clients;
    return this.clients.filter(client =>
      `${client.firstName} ${client.lastName} ${client.nationalId}`.toLocaleLowerCase('fr-FR').includes(q),
    );
  }

  get selectedClient(): ClientRecord | undefined {
    return this.clients.find(client => client.id === this.clientId);
  }

  get compatibleSimulations(): SimulationRecord[] {
    if (this.clientId === null) return [];
    return this.simulations.filter(sim => sim.clientId === this.clientId && !sim.applicationId &&
      this.products.some(product => product.code === sim.productCode && product.active &&
        Number(sim.annualRate) === Number(product.annualRate) &&
        Number(sim.principalAmount) >= Number(product.minAmount) && Number(sim.principalAmount) <= Number(product.maxAmount) &&
        sim.durationMonths >= product.minDurationMonths && sim.durationMonths <= product.maxDurationMonths));
  }

  get filteredCompatibleSimulations(): SimulationRecord[] {
    const q = this.simulationSearch.trim().toLocaleLowerCase('fr-FR');
    if (!q) return this.compatibleSimulations;
    return this.compatibleSimulations.filter(sim =>
      `${sim.productLabel} ${sim.productCode} ${sim.principalAmount} ${sim.durationMonths}`.toLocaleLowerCase('fr-FR').includes(q),
    );
  }

  get selectedSimulation(): SimulationRecord | undefined {
    return this.compatibleSimulations.find(sim => sim.id === this.simulationId);
  }

  get canCreate(): boolean {
    return this.clientId !== null && this.selectedSimulation !== undefined;
  }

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
    this.clientsApi.search('', 0, 100).subscribe({
      next: page => { this.clients = page.content; done(); },
      error: err => { this.error = this.message(err, 'Les clients accessibles n’ont pas pu être chargés.'); done(); },
    });
    this.simulationsApi.activeProducts().subscribe({
      next: items => { this.products = items.filter(item => item.active); done(); },
      error: err => { this.error = this.message(err, 'Le catalogue des produits actifs n’a pas pu être chargé.'); done(); },
    });
    this.simulationsApi.history(0, 100).subscribe({
      next: page => { this.simulations = page.content; done(); },
      error: err => { this.error = this.message(err, 'Les simulations enregistrées n’ont pas pu être chargées.'); done(); },
    });
  }

  toggleClientDropdown(): void {
    this.clientDropdownOpen = !this.clientDropdownOpen;
    if (this.clientDropdownOpen) this.simulationDropdownOpen = false;
  }

  toggleSimulationDropdown(): void {
    if (this.clientId === null || this.compatibleSimulations.length === 0) return;
    this.simulationDropdownOpen = !this.simulationDropdownOpen;
    if (this.simulationDropdownOpen) this.clientDropdownOpen = false;
  }

  selectClient(id: number): void {
    this.clientId = id;
    this.clientDropdownOpen = false;
    this.simulationId = null;
    this.simulationSearch = '';
  }

  selectSimulation(id: number): void {
    this.simulationId = id;
    this.simulationDropdownOpen = false;
  }

  formatAmount(value: string | number): string {
    const num = Number(value);
    if (!Number.isFinite(num)) return String(value);
    return num.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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
    this.submitted = true;
    if (!this.canCreate || this.clientId === null || this.simulationId === null) return;
    if (this.guarantees.some(g => !g.designation.trim())) {
      for (const g of this.guarantees) {
        if (!g.designation.trim()) g.editing = true;
      }
      return;
    }
    this.error = '';
    this.saving = true;
    this.dossiersApi.create(
      this.clientId,
      this.simulationId,
      this.guarantees.map(g => ({ type: g.type, designation: g.designation.trim() })),
    ).subscribe({
      next: dossier => {
        this.saving = false;
        this.notificationModal.requestOpen({ target: 'dossier', reference: dossier.reference, tab: 'dossier-information' });
        void this.router.navigate(['/dossiers']);
      },
      error: err => {
        this.saving = false;
        this.error = this.message(err, 'Le brouillon n’a pas pu être créé.');
      },
    });
  }

  addGuarantee(): void {
    if (this.guarantees.length < 20) {
      this.guarantees.push({ type: 'HYPOTHEQUE', designation: '', editing: true });
    }
  }

  confirmGuarantee(index: number): void {
    const item = this.guarantees[index];
    if (!item || !item.designation.trim()) {
      this.submitted = true;
      return;
    }
    item.editing = false;
  }

  editGuarantee(index: number): void {
    const item = this.guarantees[index];
    if (item) item.editing = true;
  }

  removeGuarantee(index: number): void {
    this.guarantees.splice(index, 1);
  }

  private message(error: unknown, fallback: string): string {
    return error instanceof HttpErrorResponse && typeof error.error?.message === 'string' ? error.error.message : fallback;
  }
}
