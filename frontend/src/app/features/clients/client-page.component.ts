import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ClientApiService, ClientRecord, CreateClientInput, EmploymentStatus, MaritalStatus, UpdateClientInput } from '../../core/services/client-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { ModalFormComponent } from '../../shared/ui/ui-dialog.component';
import { ToastComponent } from '../../shared/ui/ui-primitives.component';
import { FilterBarComponent } from '../../shared/ui/ui-data.component';

@Component({
  selector: 'c360-client-page',
  standalone: true,
  imports: [FormsModule, DatePipe, ModalFormComponent, ToastComponent, FilterBarComponent],
  template: `
    @if (!clientId) {
      <section class="heading"><div><p class="eyebrow">RÉFÉRENTIEL CLIENTS</p><h1>Clients</h1><p>Recherche et suivi des clients accessibles selon vos autorisations.</p></div>
        @if (canCreateClient) { <button class="primary" type="button" (click)="toggleCreate()">Nouveau client</button> }
      </section>
    }
    @if (error) { <div class="notice error" role="alert">{{ error }}</div> }
    @if (success) { <c360-toast [message]="success" tone="success" (dismiss)="success=''" /> }

    @if (clientId) {
      @if (loading) { <section class="panel state" aria-live="polite">Chargement de la fiche client…</section> }
      @else if (client) {
        <section class="detail-page">
          <header class="detail-header"><div><p class="eyebrow">FICHE CLIENT</p><h1>{{ client.firstName }} {{ client.lastName }}</h1><p>CIN {{ client.nationalId }}</p></div><div class="detail-actions"><button class="secondary" type="button" (click)="backToList()"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m15 18-6-6 6-6M9 12h11"/></svg>Retour à la liste</button>@if (canEditClient) { <button class="primary" type="button" (click)="beginEdit()"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m4 16.5-.8 4.3 4.3-.8L19 8.5 15.5 5 4 16.5Z"/><path d="m13.8 6.7 3.5 3.5"/></svg>Modifier</button> }</div></header>
          <section class="detail-section"><h2>Identité</h2><dl class="details">
            <div><dt>Date de naissance</dt><dd>{{ client.birthDate ? (client.birthDate | date:'longDate') : 'Non renseignée' }}</dd></div>
            <div><dt>Situation familiale</dt><dd>{{ maritalLabel(client.maritalStatus) }}</dd></div><div><dt>Personnes à charge</dt><dd>{{ client.dependentsCount ?? 'Non renseigné' }}</dd></div>
          </dl></section>
          <section class="detail-section"><h2>Coordonnées</h2><dl class="details">
            <div><dt>Téléphone</dt><dd>{{ client.phone }}</dd></div><div><dt>Email</dt><dd>{{ client.email || 'Non renseigné' }}</dd></div>
            <div class="wide"><dt>Adresse</dt><dd>{{ client.address }}</dd></div><div><dt>Ville</dt><dd>{{ client.city || 'Non renseignée' }}</dd></div><div><dt>Pays</dt><dd>{{ client.country || 'Non renseigné' }}</dd></div>
          </dl></section>
          <section class="detail-section"><h2>Situation professionnelle</h2><dl class="details">
            <div><dt>Situation</dt><dd>{{ employmentLabel(client.employmentStatus) }}</dd></div><div><dt>Profession</dt><dd>{{ client.profession || 'Non renseignée' }}</dd></div>
          </dl></section>
          <section class="detail-meta"><span>Créé le {{ client.createdAt | date:'medium' }}</span><span>Modifié le {{ client.updatedAt | date:'medium' }}</span></section>
          @if (editing) {
            <c360-modal-form [open]="editing" title="Modifier les coordonnées" eyebrow="Fiche client" size="lg" [busy]="saving" (dismiss)="editing=false"><form modal-body id="client-edit-form" class="edit-form" (ngSubmit)="saveEdit()">
              <p class="locked">La CIN, le prénom, le nom et une date de naissance déjà renseignée restent protégés.</p>
              <div class="form-grid">
                @if (!client.birthDate) { <label>Date de naissance à compléter<input name="editBirthDate" type="date" [(ngModel)]="editDraft.birthDate" [max]="today" /></label> }
                @else { <label>Date de naissance<input type="date" [value]="client.birthDate" readonly /></label> }
                <label>Situation familiale<select name="editMaritalStatus" [(ngModel)]="editDraft.maritalStatus"><option [ngValue]="null">Non renseignée</option><option value="CELIBATAIRE">Célibataire</option><option value="MARIE">Marié(e)</option><option value="DIVORCE">Divorcé(e)</option><option value="VEUF">Veuf / veuve</option></select></label>
                <label>Personnes à charge<input name="editDependents" type="number" min="0" [(ngModel)]="editDraft.dependentsCount" /></label>
                <label>Téléphone<input name="editPhone" [(ngModel)]="editDraft.phone" required maxlength="40" /></label><label>Email<input name="editEmail" type="email" [(ngModel)]="editDraft.email" maxlength="320" /></label>
                <label class="wide">Adresse<input name="editAddress" [(ngModel)]="editDraft.address" required maxlength="1000" /></label><label>Ville<input name="editCity" [(ngModel)]="editDraft.city" maxlength="100" /></label><label>Pays<input name="editCountry" [(ngModel)]="editDraft.country" maxlength="100" /></label>
                <label>Situation professionnelle<select name="editEmploymentStatus" [(ngModel)]="editDraft.employmentStatus"><option value="">Non renseignée</option><option value="SALARIE">Salarié(e)</option><option value="FONCTIONNAIRE">Fonctionnaire</option><option value="INDEPENDANT">Indépendant(e)</option><option value="COMMERCANT">Commerçant(e)</option><option value="PROFESSION_LIBERALE">Profession libérale</option><option value="RETRAITE">Retraité(e)</option><option value="SANS_EMPLOI">Sans emploi</option><option value="AUTRE">Autre</option></select></label>
                <label>Profession détaillée<input name="editProfession" [(ngModel)]="editDraft.profession" [required]="!!editDraft.employmentStatus && professionRequired(editDraft.employmentStatus)" maxlength="160" /></label>
              </div>
            </form><div modal-actions><button class="secondary" type="button" [disabled]="saving" (click)="editing=false">Annuler</button><button class="primary" type="submit" form="client-edit-form" [disabled]="saving">Enregistrer</button></div></c360-modal-form>
          }
        </section>
      }
    } @else {
      <c360-filter-bar class="client-filters" searchPlaceholder="CIN, nom ou prénom" [queryValue]="query" (apply)="applyClientFilters($event)" />
      <section class="panel">
        @if (createOpen && canCreateClient) {
          <c360-modal-form [open]="createOpen" title="Nouveau client" eyebrow="Référentiel clients" size="lg" [busy]="saving" (dismiss)="createOpen=false"><form modal-body id="client-create-form" class="edit-form" (ngSubmit)="createClient()">
            <section class="form-section"><h3>Informations personnelles</h3><div class="form-grid">
              <label>CIN<input name="nationalId" [(ngModel)]="createDraft.nationalId" required maxlength="40" /></label><label>Prénom<input name="firstName" [(ngModel)]="createDraft.firstName" required maxlength="120" /></label><label>Nom<input name="lastName" [(ngModel)]="createDraft.lastName" required maxlength="120" /></label>
              <label>Date de naissance<input name="birthDate" type="date" [(ngModel)]="createDraft.birthDate" required [max]="today" /></label>
              <label>Situation familiale<select name="maritalStatus" [(ngModel)]="createDraft.maritalStatus"><option [ngValue]="null">Non renseignée</option><option value="CELIBATAIRE">Célibataire</option><option value="MARIE">Marié(e)</option><option value="DIVORCE">Divorcé(e)</option><option value="VEUF">Veuf / veuve</option></select></label>
              <label>Personnes à charge<input name="dependentsCount" type="number" min="0" [(ngModel)]="createDraft.dependentsCount" /></label>
            </div></section>
            <section class="form-section"><h3>Coordonnées</h3><div class="form-grid">
              <label>Téléphone<input name="phone" [(ngModel)]="createDraft.phone" required maxlength="40" /></label><label>Email<input name="email" type="email" [(ngModel)]="createDraft.email" maxlength="320" /></label>
              <label class="wide">Adresse<input name="address" [(ngModel)]="createDraft.address" required maxlength="1000" /></label><label>Ville<input name="city" [(ngModel)]="createDraft.city" required maxlength="100" /></label><label>Pays<input name="country" [value]="createDraft.country" [(ngModel)]="createDraft.country" required maxlength="100" /></label>
            </div></section>
            <section class="form-section"><h3>Informations professionnelles</h3><div class="form-grid">
              <label>Situation professionnelle<select name="employmentStatus" [(ngModel)]="createDraft.employmentStatus" required><option value="">Sélectionner</option><option value="SALARIE">Salarié(e)</option><option value="FONCTIONNAIRE">Fonctionnaire</option><option value="INDEPENDANT">Indépendant(e)</option><option value="COMMERCANT">Commerçant(e)</option><option value="PROFESSION_LIBERALE">Profession libérale</option><option value="RETRAITE">Retraité(e)</option><option value="SANS_EMPLOI">Sans emploi</option><option value="AUTRE">Autre</option></select></label>
              <label>Profession détaillée<input name="profession" [(ngModel)]="createDraft.profession" [required]="professionRequired(createDraft.employmentStatus)" maxlength="160" /></label>
            </div></section>
          </form><div modal-actions><button class="secondary" type="button" [disabled]="saving" (click)="createOpen=false">Annuler</button><button class="primary" type="submit" form="client-create-form" [disabled]="saving">Créer le client</button></div></c360-modal-form>
        }
        @if (detailModalOpen) {
          <c360-modal-form
            [open]="detailModalOpen"
            [title]="client ? client.firstName + ' ' + client.lastName : 'Fiche client'"
            [eyebrow]="client ? 'CIN ' + client.nationalId : 'FICHE CLIENT'"
            size="lg"
            [busy]="detailLoading"
            (dismiss)="closeDetailModal()"
          >
            <div modal-body>
              @if (detailLoading) {
                <div class="state" aria-live="polite">Chargement de la fiche client…</div>
              } @else if (client) {
                <section class="detail-section modal-detail-section"><h2>Identité</h2><dl class="details">
                  <div><dt>Date de naissance</dt><dd>{{ client.birthDate ? (client.birthDate | date:'longDate') : 'Non renseignée' }}</dd></div>
                  <div><dt>Situation familiale</dt><dd>{{ maritalLabel(client.maritalStatus) }}</dd></div><div><dt>Personnes à charge</dt><dd>{{ client.dependentsCount ?? 'Non renseigné' }}</dd></div>
                </dl></section>
                <section class="detail-section modal-detail-section"><h2>Coordonnées</h2><dl class="details">
                  <div><dt>Téléphone</dt><dd>{{ client.phone }}</dd></div><div><dt>Email</dt><dd>{{ client.email || 'Non renseigné' }}</dd></div>
                  <div class="wide"><dt>Adresse</dt><dd>{{ client.address }}</dd></div><div><dt>Ville</dt><dd>{{ client.city || 'Non renseignée' }}</dd></div><div><dt>Pays</dt><dd>{{ client.country || 'Non renseigné' }}</dd></div>
                </dl></section>
                <section class="detail-section modal-detail-section"><h2>Situation professionnelle</h2><dl class="details">
                  <div><dt>Situation</dt><dd>{{ employmentLabel(client.employmentStatus) }}</dd></div><div><dt>Profession</dt><dd>{{ client.profession || 'Non renseignée' }}</dd></div>
                </dl></section>
                <section class="detail-meta modal-detail-meta"><span>Créé le {{ client.createdAt | date:'medium' }}</span><span>Modifié le {{ client.updatedAt | date:'medium' }}</span></section>
              }
            </div>
            <div modal-actions>
              <button class="secondary" type="button" (click)="closeDetailModal()">Fermer</button>
              @if (client && canEditClient) {
                <button class="primary" type="button" (click)="detailModalOpen=false; beginEdit()">Modifier</button>
              }
            </div>
          </c360-modal-form>
        }
        @if (editing && client) {
          <c360-modal-form [open]="editing" title="Modifier les coordonnées" eyebrow="Fiche client" size="lg" [busy]="saving" (dismiss)="editing=false"><form modal-body id="client-edit-form" class="edit-form" (ngSubmit)="saveEdit()">
            <p class="locked">La CIN, le prénom, le nom et une date de naissance déjà renseignée restent protégés.</p>
            <div class="form-grid">
              @if (!client.birthDate) { <label>Date de naissance à compléter<input name="editBirthDate" type="date" [(ngModel)]="editDraft.birthDate" [max]="today" /></label> }
              @else { <label>Date de naissance<input type="date" [value]="client.birthDate" readonly /></label> }
              <label>Situation familiale<select name="editMaritalStatus" [(ngModel)]="editDraft.maritalStatus"><option [ngValue]="null">Non renseignée</option><option value="CELIBATAIRE">Célibataire</option><option value="MARIE">Marié(e)</option><option value="DIVORCE">Divorcé(e)</option><option value="VEUF">Veuf / veuve</option></select></label>
              <label>Personnes à charge<input name="editDependents" type="number" min="0" [(ngModel)]="editDraft.dependentsCount" /></label>
              <label>Téléphone<input name="editPhone" [(ngModel)]="editDraft.phone" required maxlength="40" /></label><label>Email<input name="editEmail" type="email" [(ngModel)]="editDraft.email" maxlength="320" /></label>
              <label class="wide">Adresse<input name="editAddress" [(ngModel)]="editDraft.address" required maxlength="1000" /></label><label>Ville<input name="editCity" [(ngModel)]="editDraft.city" maxlength="100" /></label><label>Pays<input name="editCountry" [(ngModel)]="editDraft.country" maxlength="100" /></label>
              <label>Situation professionnelle<select name="editEmploymentStatus" [(ngModel)]="editDraft.employmentStatus"><option value="">Non renseignée</option><option value="SALARIE">Salarié(e)</option><option value="FONCTIONNAIRE">Fonctionnaire</option><option value="INDEPENDANT">Indépendant(e)</option><option value="COMMERCANT">Commerçant(e)</option><option value="PROFESSION_LIBERALE">Profession libérale</option><option value="RETRAITE">Retraité(e)</option><option value="SANS_EMPLOI">Sans emploi</option><option value="AUTRE">Autre</option></select></label>
              <label>Profession détaillée<input name="editProfession" [(ngModel)]="editDraft.profession" [required]="!!editDraft.employmentStatus && professionRequired(editDraft.employmentStatus)" maxlength="160" /></label>
            </div>
          </form><div modal-actions><button class="secondary" type="button" [disabled]="saving" (click)="editing=false">Annuler</button><button class="primary" type="submit" form="client-edit-form" [disabled]="saving">Enregistrer</button></div></c360-modal-form>
        }
        @if (loading) { <div class="state" aria-live="polite">Chargement des clients…</div> }
        @else if (records.length === 0) { <div class="empty"><strong>Aucun client à afficher</strong><p>{{ query ? 'Aucun résultat pour cette recherche.' : 'Les clients apparaîtront ici lorsqu’ils seront enregistrés.' }}</p></div> }
        @else {
          <div class="table-wrap"><table><thead><tr><th>CIN</th><th>Nom</th><th>Téléphone</th><th>Email</th><th>Profession</th><th>Actions</th></tr></thead><tbody>
            @for (record of records; track record.id) { <tr><td>{{ record.nationalId }}</td><td>{{ record.firstName }} {{ record.lastName }}</td><td>{{ record.phone }}</td><td>{{ record.email || '—' }}</td><td>{{ record.profession }}</td><td class="table-actions"><button class="icon-action" type="button" [attr.aria-label]="'Consulter la fiche de ' + record.firstName + ' ' + record.lastName" title="Consulter" (click)="open(record.id)"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2.5 12s3.2-6 9.5-6 9.5 6 9.5 6-3.2 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.5"/></svg></button>@if (canEditClient) { <button class="icon-action" type="button" [attr.aria-label]="'Modifier la fiche de ' + record.firstName + ' ' + record.lastName" title="Modifier" (click)="open(record.id, true)"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m4 16.5-.8 4.3 4.3-.8L19 8.5 15.5 5 4 16.5Z"/><path d="m13.8 6.7 3.5 3.5"/></svg></button> }</td></tr> }
          </tbody></table></div>
          <div class="pagination"><span>{{ totalElements }} client(s) · Page {{ page + 1 }} sur {{ totalPages || 1 }}</span><button class="secondary" type="button" [disabled]="loading || page <= 0" (click)="changePage(page - 1)">Précédente</button><button class="secondary" type="button" [disabled]="loading || page + 1 >= totalPages" (click)="changePage(page + 1)">Suivante</button></div>
        }
      </section>
    }
  `,
  styles: [`
    :host { display: block; min-width: 0; }
    .heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 1rem; margin: 0 0 1rem; }
    .heading h1, .detail-header h1 { margin: .2rem 0; color: var(--text-primary); font-size: clamp(1.45rem, 2vw, 1.8rem); letter-spacing: -.035em; }
    .heading p:last-child, .detail-header p:last-child { margin: .35rem 0 0; color: var(--text-secondary); }
    .eyebrow { margin: 0; color: var(--primary-text); font-size: .68rem; font-weight: 700; letter-spacing: .1em; }
    .client-filters { display: block; margin: 0 0 .75rem; }
    .panel { min-width: 0; padding: clamp(1rem, 1.6vw, 1.4rem); border: 1px solid var(--border-default); border-radius: var(--radius-lg); background: var(--bg-surface); box-shadow: var(--shadow-sm); }
    .primary, .secondary { display: inline-flex; min-height: 2.45rem; align-items: center; justify-content: center; gap: .45rem; padding: .55rem .85rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); font: inherit; font-size: .84rem; font-weight: 600; text-decoration: none; cursor: pointer; }
    .primary { border-color: var(--primary); background: var(--primary); color: var(--text-on-primary); }
    .primary:hover:not(:disabled) { background: var(--primary-hover); }
    .secondary:hover:not(:disabled) { border-color: var(--border-strong); background: var(--bg-surface-subtle); }
    button:disabled { opacity: .55; cursor: not-allowed; }
    .edit-form { display: grid; gap: 1rem; margin: 0; padding: 0; border: 0; background: transparent; }
    .form-section { padding: 0 0 1rem; border: 0; border-bottom: 1px solid var(--border-default); }
    .form-section:last-child { padding-bottom: 0; border-bottom: 0; }
    .form-section h3 { margin: 0 0 .7rem; color: var(--text-primary); font-size: .9rem; }
    .form-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .8rem 1rem; }
    .form-grid label { display: grid; min-width: 0; gap: .35rem; color: var(--text-secondary); font-size: .8rem; font-weight: 600; }
    .form-grid input, .form-grid select { width: 100%; min-width: 0; min-height: 2.55rem; padding: 0 .7rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); font: inherit; }
    .form-grid input:focus, .form-grid select:focus { border-color: var(--primary); outline: 2px solid var(--primary-ring); }
    .form-grid .wide { grid-column: 1 / -1; }
    .table-wrap { width: 100%; max-width: 100%; margin-top: 0; overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; text-align: left; font-size: .82rem; }
    th, td { padding: .7rem .65rem; border-bottom: 1px solid var(--border-default); white-space: nowrap; }
    th { background: var(--bg-surface-subtle); color: var(--text-secondary); font-size: .68rem; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; }
    td { color: var(--text-primary); }
    tbody tr:hover { background: var(--bg-surface-subtle); }
    .table-actions { display: flex; align-items: center; gap: .35rem; }
    .icon-action { display: inline-grid; width: 2rem; height: 2rem; flex: 0 0 auto; place-items: center; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--primary-text); cursor: pointer; }
    .icon-action:hover { border-color: var(--primary); background: var(--primary-soft); color: var(--primary-text); }
    .icon-action svg, .detail-actions svg { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.7; }
    .pagination { display: flex; align-items: center; justify-content: flex-end; gap: .5rem; margin-top: .85rem; }
    .pagination span { margin-right: auto; color: var(--text-secondary); font-size: .78rem; }
    .state, .empty { padding: 2rem; color: var(--text-secondary); text-align: center; }
    .empty strong { color: var(--text-primary); }
    .empty p { margin: .4rem 0; }
    .notice { margin: 0 0 1rem; padding: .75rem 1rem; border-radius: var(--radius-sm); }
    .notice.error { background: var(--danger-soft); color: var(--danger); }
    .notice.success { background: var(--success-soft); color: var(--success); }
    .detail-page { display: grid; min-width: 0; gap: 0; overflow: hidden; border: 1px solid var(--border-default); border-radius: var(--radius-lg); background: var(--bg-surface); box-shadow: var(--shadow-sm); }
    .detail-header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1.15rem 1.35rem; border-bottom: 1px solid var(--border-default); background: var(--bg-surface); }
    .detail-header > div:first-child { min-width: 0; }
    .detail-header h1 { overflow-wrap: anywhere; }
    .detail-actions { display: flex; flex: 0 0 auto; gap: .5rem; }
    .detail-actions svg { width: .95rem; height: .95rem; }
    .detail-section { padding: 1.1rem 1.35rem; border-bottom: 1px solid var(--border-default); }
    .detail-section h2 { margin: 0 0 .8rem; color: var(--text-primary); font-size: .94rem; }
    .details { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .8rem 1.4rem; margin: 0; }
    .details > div { min-width: 0; }
    .details .wide { grid-column: 1 / -1; }
    .details dt { color: var(--text-secondary); font-size: .73rem; }
    .details dd { margin: .2rem 0 0; color: var(--text-primary); font-size: .88rem; font-weight: 600; white-space: pre-wrap; overflow-wrap: anywhere; }
    .detail-meta { display: flex; justify-content: flex-end; gap: 1.2rem; padding: .75rem 1.35rem; color: var(--text-muted); font-size: .72rem; }
    .modal-detail-section { padding: 0.9rem 0; }
    .modal-detail-section:first-child { padding-top: 0; }
    .modal-detail-meta { padding: 0.75rem 0 0; }
    .locked { margin: 0; color: var(--text-secondary); font-size: .82rem; }
    @media (max-width: 820px) { .form-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 640px) { .heading, .detail-header { align-items: flex-start; flex-direction: column; } .heading .primary, .detail-actions { width: 100%; } .detail-actions > button { flex: 1; } .form-grid, .details { grid-template-columns: repeat(2, minmax(0, 1fr)); } .pagination { justify-content: flex-start; flex-wrap: wrap; } .pagination span { width: 100%; margin: 0; } .detail-section { padding: 1rem; } .detail-meta { align-items: flex-start; flex-direction: column; gap: .25rem; padding: .75rem 1rem; } }
    @media (max-width: 420px) { .form-grid, .details { grid-template-columns: minmax(0, 1fr); } .form-grid .wide, .details .wide { grid-column: auto; } }
  `],
})
export class ClientPageComponent implements OnInit {
  readonly auth = inject(AuthService);
  get canCreateClient(): boolean { return ['conseiller', 'administrateur'].includes(this.auth.user?.role ?? '') && this.auth.hasPermission('UC-007'); }
  get canEditClient(): boolean { return ['conseiller', 'administrateur'].includes(this.auth.user?.role ?? '') && this.auth.hasPermission('UC-009'); }
  private readonly api = inject(ClientApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private listSub?: Subscription;

  records: ClientRecord[] = [];
  client: ClientRecord | null = null;
  clientId: number | null = null;
  query = '';
  page = 0;
  totalPages = 0;
  totalElements = 0;
  loading = false;
  saving = false;
  error = '';
  success = '';
  createOpen = false;
  editing = false;
  createDraft: CreateClientInput = this.emptyCreateDraft();
  editDraft: UpdateClientInput = this.emptyUpdateDraft();
  readonly today = new Date().toISOString().slice(0, 10);

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const id = params.get('id');
      this.clientId = id ? Number(id) : null;
      this.error = '';
      this.success = '';
      this.editing = false;
      if (this.clientId !== null && Number.isFinite(this.clientId)) this.loadDetail(this.clientId);
      else this.loadList();
    });
  }

  search(): void { this.page = 0; this.loadList(); }
  applyClientFilters(filters: { query: string; filter: string }): void { this.query = filters.query.slice(0, 120); this.search(); }
  changePage(page: number): void { this.page = page; this.loadList(); }

  toggleCreate(): void {
    this.createOpen = !this.createOpen;
    this.error = '';
    if (this.createOpen) this.createDraft = this.emptyCreateDraft();
  }

  createClient(): void {
    this.error = '';
    this.success = '';
    this.saving = true;
    const request = { ...this.createDraft, nationalId: this.createDraft.nationalId.trim(), email: this.createDraft.email?.trim() || null,
      maritalStatus: this.createDraft.maritalStatus || null, profession: this.createDraft.profession?.trim() || null };
    this.api.create(request).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: client => {
        this.saving = false;
        this.createOpen = false;
        this.success = 'Le client a été créé.';
        this.query = client.nationalId;
        this.page = 0;
        this.loadList();
      },
      error: error => { this.saving = false; this.error = this.errorMessage(error, 'La création du client a échoué.'); },
    });
  }

  detailModalOpen = false;
  detailLoading = false;

  open(id: number, edit = false): void {
    this.error = '';
    this.client = null;
    this.detailLoading = true;
    this.detailModalOpen = !edit;
    this.api.get(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: client => {
        this.client = client;
        this.detailLoading = false;
        if (edit && this.canEditClient) {
          this.detailModalOpen = false;
          this.beginEdit();
        } else {
          this.detailModalOpen = true;
        }
      },
      error: error => {
        this.detailLoading = false;
        this.detailModalOpen = false;
        this.error = this.errorMessage(error, 'Impossible de consulter cette fiche.');
      },
    });
  }

  closeDetailModal(): void {
    this.detailModalOpen = false;
  }

  beginEdit(): void {
    if (!this.client) return;
    this.editDraft = { phone: this.client.phone, email: this.client.email, address: this.client.address,
      profession: this.client.profession, birthDate: this.client.birthDate, maritalStatus: this.client.maritalStatus,
      dependentsCount: this.client.dependentsCount, city: this.client.city ?? '', country: this.client.country ?? '',
      employmentStatus: this.client.employmentStatus ?? '' };
    this.editing = true;
    this.error = '';
  }

  saveEdit(): void {
    if (!this.client) return;
    this.error = '';
    this.success = '';
    this.saving = true;
    const current = this.client;
    const request = { ...this.editDraft, email: this.editDraft.email?.trim() || null,
      birthDate: this.editDraft.birthDate || null, maritalStatus: this.editDraft.maritalStatus || null,
      dependentsCount: this.editDraft.dependentsCount ?? null, city: this.editDraft.city?.trim() || null,
      country: this.editDraft.country?.trim() || null, employmentStatus: this.editDraft.employmentStatus || null,
      profession: this.editDraft.profession?.trim() || null };
    this.api.update(current.id, current.version, request).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: updated => { this.client = updated; this.records = this.records.map(record => record.id === updated.id ? updated : record);
        this.editing = false; this.saving = false; this.success = 'Les coordonnées ont été mises à jour.'; },
      error: error => { this.saving = false; this.error = this.errorMessage(error, 'La modification du client a échoué.'); },
    });
  }

  backToList(): void { void this.router.navigate(['/clients']); }

  professionRequired(status: EmploymentStatus | '' | null): boolean { return status !== 'RETRAITE' && status !== 'SANS_EMPLOI'; }

  maritalLabel(value: MaritalStatus | null): string {
    return value ? ({ CELIBATAIRE: 'Célibataire', MARIE: 'Marié(e)', DIVORCE: 'Divorcé(e)', VEUF: 'Veuf / veuve' } as const)[value] : 'Non renseignée';
  }

  employmentLabel(value: EmploymentStatus | null): string {
    return value ? ({ SALARIE: 'Salarié(e)', FONCTIONNAIRE: 'Fonctionnaire', INDEPENDANT: 'Indépendant(e)',
      COMMERCANT: 'Commerçant(e)', PROFESSION_LIBERALE: 'Profession libérale', RETRAITE: 'Retraité(e)',
      SANS_EMPLOI: 'Sans emploi', AUTRE: 'Autre' } as const)[value] : 'Non renseignée';
  }

  private loadList(): void {
    this.listSub?.unsubscribe();
    this.loading = true;
    this.error = '';
    this.listSub = this.api.search(this.query, this.page).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => { this.records = result.content; this.totalElements = result.totalElements; this.totalPages = result.totalPages; this.page = result.number; this.loading = false; },
      error: error => { this.records = []; this.loading = false; this.error = this.errorMessage(error, 'Impossible de charger les clients.'); },
    });
  }

  private loadDetail(id: number): void {
    this.loading = true;
    this.client = null;
    this.error = '';
    this.api.get(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: client => {
        this.client = client;
        this.loading = false;
        if (this.route.snapshot.queryParamMap.get('edit') === 'true' && this.canEditClient) this.beginEdit();
      },
      error: error => { this.loading = false; this.error = this.errorMessage(error, 'Impossible de consulter cette fiche.'); },
    });
  }

  private errorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 403) return 'Vous n’avez pas l’autorisation d’effectuer cette action.';
      if (error.status === 404) return 'Client introuvable ou hors de votre périmètre.';
      if (error.status === 409) return error.error?.message ?? 'La fiche a changé ou cette CIN est déjà utilisée. Rechargez les données.';
      return error.error?.message ?? fallback;
    }
    return fallback;
  }

  private emptyCreateDraft(): CreateClientInput {
    return { nationalId: '', firstName: '', lastName: '', birthDate: '', maritalStatus: null, dependentsCount: null,
      phone: '', email: null, address: '', city: '', country: 'Maroc', employmentStatus: '' as EmploymentStatus, profession: null };
  }
  private emptyUpdateDraft(): UpdateClientInput {
    return { phone: '', email: null, address: '', profession: null, birthDate: null, maritalStatus: null,
      dependentsCount: null, city: '', country: '', employmentStatus: '' };
  }
}
