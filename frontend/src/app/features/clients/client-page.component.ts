import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ClientApiService, ClientRecord, CreateClientInput, EmploymentStatus, MaritalStatus, UpdateClientInput } from '../../core/services/client-api.service';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'c360-client-page',
  standalone: true,
  imports: [FormsModule, DatePipe],
  template: `
    <section class="heading"><div><p class="eyebrow">RÉFÉRENTIEL CLIENTS</p><h1>Clients</h1><p>Recherche et suivi des clients accessibles selon vos autorisations.</p></div>
      @if (!clientId && canCreateClient) { <button class="primary" type="button" (click)="toggleCreate()">Nouveau client</button> }
    </section>
    @if (error) { <div class="notice error" role="alert">{{ error }}</div> }
    @if (success) { <div class="notice success" role="status">{{ success }}</div> }

    @if (clientId) {
      @if (loading) { <section class="panel state" aria-live="polite">Chargement de la fiche client…</section> }
      @else if (client) {
        <section class="panel detail">
          <div class="panel-heading"><div><h2>{{ client.firstName }} {{ client.lastName }}</h2><p>Fiche client · CIN {{ client.nationalId }}</p></div><button class="secondary" type="button" (click)="backToList()">Retour à la liste</button></div>
          <dl class="details">
            <div><dt>CIN</dt><dd>{{ client.nationalId }}</dd></div><div><dt>Date de naissance</dt><dd>{{ client.birthDate || 'Non renseignée' }}</dd></div>
            <div><dt>Situation familiale</dt><dd>{{ maritalLabel(client.maritalStatus) }}</dd></div><div><dt>Personnes à charge</dt><dd>{{ client.dependentsCount ?? 'Non renseigné' }}</dd></div>
            <div><dt>Téléphone</dt><dd>{{ client.phone }}</dd></div><div><dt>Email</dt><dd>{{ client.email || 'Non renseigné' }}</dd></div>
            <div><dt>Adresse</dt><dd>{{ client.address }}</dd></div><div><dt>Ville</dt><dd>{{ client.city || 'Non renseignée' }}</dd></div>
            <div><dt>Pays</dt><dd>{{ client.country || 'Non renseigné' }}</dd></div><div><dt>Situation professionnelle</dt><dd>{{ employmentLabel(client.employmentStatus) }}</dd></div>
            <div><dt>Profession détaillée</dt><dd>{{ client.profession || 'Non renseignée' }}</dd></div>
            <div><dt>Créé le</dt><dd>{{ client.createdAt | date:'medium' }}</dd></div><div><dt>Modifié le</dt><dd>{{ client.updatedAt | date:'medium' }}</dd></div>
          </dl>
          @if (!editing && canEditClient) { <button class="primary" type="button" (click)="beginEdit()">Modifier les coordonnées</button> }
          @if (editing) {
            <form class="edit-form" (ngSubmit)="saveEdit()">
              <h3>Modifier les informations autorisées</h3><p class="locked">La CIN, le prénom, le nom et une date de naissance déjà renseignée restent protégés.</p>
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
              <div class="actions"><button class="primary" [disabled]="saving">{{ saving ? 'Enregistrement…' : 'Enregistrer' }}</button><button class="secondary" type="button" (click)="editing=false">Annuler</button></div>
            </form>
          }
        </section>
      }
    } @else {
      <section class="panel">
        <form class="search" (ngSubmit)="search()"><label for="client-query">Rechercher par CIN, nom ou prénom</label><div><input id="client-query" name="query" [(ngModel)]="query" maxlength="120" placeholder="Saisir un critère de recherche"/><button class="primary" [disabled]="loading">Rechercher</button></div></form>
        @if (createOpen && canCreateClient) {
          <form class="edit-form" (ngSubmit)="createClient()">
            <h2>Nouveau client</h2>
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
            <div class="actions"><button class="primary" [disabled]="saving">{{ saving ? 'Création…' : 'Créer le client' }}</button><button class="secondary" type="button" (click)="toggleCreate()">Annuler</button></div>
          </form>
        }
        @if (loading) { <div class="state" aria-live="polite">Chargement des clients…</div> }
        @else if (records.length === 0) { <div class="empty"><strong>Aucun client à afficher</strong><p>{{ query ? 'Aucun résultat pour cette recherche.' : 'Les clients apparaîtront ici lorsqu’ils seront enregistrés.' }}</p></div> }
        @else {
          <div class="table-wrap"><table><thead><tr><th>CIN</th><th>Nom</th><th>Téléphone</th><th>Email</th><th>Profession</th><th>Actions</th></tr></thead><tbody>
            @for (record of records; track record.id) { <tr><td>{{ record.nationalId }}</td><td>{{ record.firstName }} {{ record.lastName }}</td><td>{{ record.phone }}</td><td>{{ record.email || '—' }}</td><td>{{ record.profession }}</td><td><button class="text-action" type="button" (click)="open(record.id)">Consulter</button>@if (canEditClient) { <button class="text-action" type="button" (click)="open(record.id, true)">Modifier</button> }</td></tr> }
          </tbody></table></div>
          <div class="pagination"><span>{{ totalElements }} client(s) · Page {{ page + 1 }} sur {{ totalPages || 1 }}</span><button class="secondary" type="button" [disabled]="loading || page <= 0" (click)="changePage(page - 1)">Précédente</button><button class="secondary" type="button" [disabled]="loading || page + 1 >= totalPages" (click)="changePage(page + 1)">Suivante</button></div>
        }
      </section>
    }
  `,
  styles: [`
    :host{display:block}.heading{display:flex;justify-content:space-between;align-items:end;gap:1rem;margin:0 0 1.4rem}.heading h1{margin:.25rem 0;color:var(--color-navy);font-size:2rem}.heading p:last-child{margin:.45rem 0 0;color:var(--color-secondary)}.eyebrow{margin:0;color:var(--color-primary);font-size:.7rem;font-weight:800;letter-spacing:.1em}
    .panel{padding:clamp(1rem,2vw,1.5rem);border:1px solid var(--color-border);border-radius:.9rem;background:var(--color-surface);box-shadow:0 8px 26px #10203f0d}.search label{display:block;margin-bottom:.4rem;color:var(--color-secondary);font-size:.82rem;font-weight:700}.search>div{display:flex;gap:.6rem}.search input,.form-grid input,.form-grid select{min-width:0;min-height:2.7rem;padding:0 .75rem;border:1px solid var(--color-border);border-radius:.5rem;background:#fff;color:var(--color-text);font:inherit}.search input{flex:1}
    .primary,.secondary{min-height:2.6rem;padding:.6rem .9rem;border:1px solid var(--color-border);border-radius:.5rem;background:#fff;color:var(--color-text);font:inherit;cursor:pointer}.primary{border-color:var(--color-primary);background:var(--color-primary);color:#fff;font-weight:700}.primary:hover:not(:disabled){background:var(--color-primary-hover)}button:disabled{opacity:.55;cursor:not-allowed}.edit-form{margin:1.25rem 0;padding:1rem;border:1px solid var(--color-border);border-radius:.7rem;background:#f9fafc}.edit-form h2,.edit-form h3{margin:.1rem 0 .75rem;color:var(--color-navy)}.form-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(13rem,1fr));gap:.8rem}.form-grid label{display:grid;gap:.35rem;color:var(--color-secondary);font-size:.82rem;font-weight:650}.form-grid .wide{grid-column:1/-1}.actions{display:flex;gap:.6rem;margin-top:1rem}.table-wrap{margin-top:1.2rem;overflow:auto}table{width:100%;border-collapse:collapse;text-align:left;font-size:.86rem}th,td{padding:.75rem .65rem;border-bottom:1px solid var(--color-border);white-space:nowrap}th{color:var(--color-secondary);font-size:.7rem;text-transform:uppercase;letter-spacing:.04em}td{color:var(--color-text)}.text-action{margin-right:.45rem;padding:.25rem;border:0;background:none;color:var(--color-primary-hover);font:inherit;font-size:.8rem;font-weight:700;cursor:pointer}.pagination{display:flex;justify-content:flex-end;align-items:center;gap:.5rem;margin-top:1rem}.pagination span{margin-right:auto;color:var(--color-secondary);font-size:.8rem}.state,.empty{padding:2rem;text-align:center;color:var(--color-muted)}.empty strong{color:var(--color-text)}.empty p{margin:.4rem 0}.notice{margin:0 0 1rem;padding:.75rem 1rem;border-radius:.5rem}.notice.error{color:var(--color-danger);background:var(--color-danger-light)}.notice.success{color:#16803d;background:var(--color-success-light)}.panel-heading{display:flex;justify-content:space-between;align-items:center;gap:1rem;margin-bottom:1rem}.panel-heading h2{margin:0;color:var(--color-navy)}.panel-heading p{margin:.3rem 0 0;color:var(--color-secondary);font-size:.85rem}.details{display:grid;grid-template-columns:repeat(auto-fit,minmax(14rem,1fr));gap:.8rem;margin:1.2rem 0}.details div{padding:.8rem;border:1px solid var(--color-border);border-radius:.55rem}.details dt{color:var(--color-secondary);font-size:.76rem}.details dd{margin:.3rem 0 0;color:var(--color-text);white-space:pre-wrap;overflow-wrap:anywhere}.locked{color:var(--color-secondary);font-size:.85rem}.detail>.primary{margin-top:.4rem}@media(max-width:640px){.heading,.panel-heading{align-items:flex-start;flex-direction:column}.heading .primary{width:100%}.search>div{align-items:stretch;flex-direction:column}.pagination{justify-content:flex-start;flex-wrap:wrap}.pagination span{width:100%;margin:0}}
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

  open(id: number, edit = false): void {
    this.router.navigate(['/clients', id], { queryParams: edit ? { edit: true } : {} });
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
    this.loading = true;
    this.error = '';
    this.api.search(this.query, this.page).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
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
