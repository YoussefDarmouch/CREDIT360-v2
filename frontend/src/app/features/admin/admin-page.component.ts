import { Component, inject, OnInit } from '@angular/core';
import { FormsModule, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminApiService, AdminAudit, AdminDashboard, AdminUser, FinancialAuthorization, RolePermissions, SystemParameter, UserPermissions } from '../../core/services/admin-api.service';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'c360-admin-page',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule],
  template: `
    <header class="page-heading"><div><p class="eyebrow">ADMINISTRATION</p><h1>{{ title }}</h1><p>{{ description }}</p></div></header>
    @if (error) { <div class="notice error" role="alert">{{ error }}</div> }
    @if (success) { <div class="notice success" role="status">{{ success }}</div> }
    @if (loading) { <div class="loading" role="status">Chargement des données…</div> }

    @if (!loading && section === 'dashboard' && dashboard) {
      <section class="metric-grid" aria-label="Indicateurs des comptes">
        <article class="metric"><span>Utilisateurs</span><strong>{{ dashboard.totalUsers }}</strong><small>Tous les comptes</small></article>
        <article class="metric"><span>Comptes actifs</span><strong>{{ dashboard.activeUsers }}</strong><small>Accès activés</small></article>
        <article class="metric"><span>Comptes inactifs</span><strong>{{ dashboard.inactiveUsers }}</strong><small>Accès désactivés</small></article>
        @for (item of roleCounts; track item.role) { <article class="metric role-metric"><span>{{ roleLabel(item.role) }}</span><strong>{{ item.count }}</strong><small>Comptes associés</small></article> }
      </section>
      <section class="panel"><div class="panel-heading"><div><h2>Activité administrative récente</h2><p>Événements réels enregistrés dans le journal d’audit.</p></div></div>
        @if (!dashboard.recentActivity.length) { <p class="empty-state">Aucune activité administrative enregistrée.</p> }
        @else { <div class="table-wrap"><table><thead><tr><th>Date</th><th>Utilisateur</th><th>Action</th><th>Ressource</th></tr></thead><tbody>
          @for (event of dashboard.recentActivity; track event.id) { <tr><td>{{ date(event.occurredAt) }}</td><td>{{ event.actorEmail || 'Système' }}</td><td>{{ event.actionCode }}</td><td>{{ event.entityType }} · {{ event.entityReference || '—' }}</td></tr> }
        </tbody></table></div> }
      </section>
    }

    @if (!loading && section === 'users') {
      <section class="panel">
        <div class="panel-heading"><div><h2>Comptes utilisateurs</h2><p>Les mots de passe et leurs condensats ne sont jamais affichés.</p></div><button class="primary-button" type="button" (click)="openCreate()">Créer un utilisateur</button></div>
        <form class="filters" (ngSubmit)="loadUsers(0)"><input aria-label="Recherche" placeholder="Nom ou adresse e-mail" [(ngModel)]="userQuery" name="userQuery"/><select aria-label="Filtrer par rôle" [(ngModel)]="userRoleFilter" name="userRoleFilter"><option value="">Tous les rôles</option>@for (role of roles; track role) { <option [value]="role">{{ roleLabel(role) }}</option> }</select><select aria-label="Filtrer par état" [(ngModel)]="userActiveFilter" name="userActiveFilter"><option value="">Tous les états</option><option value="true">Actif</option><option value="false">Inactif</option></select><button class="quiet-button" type="submit">Filtrer</button></form>
        @if (showUserForm) {
          <form class="edit-form" [formGroup]="userForm" (ngSubmit)="saveUser()"><h3>{{ editingUser ? 'Modifier le compte' : 'Nouveau compte' }}</h3>
            @if (!editingUser) { <p class="form-step">Étape {{ userStep }} sur 3 · {{ userStep === 1 ? 'Identité professionnelle' : userStep === 2 ? 'Configuration du compte' : 'Permissions individuelles' }}</p> }
            @if (editingUser || userStep === 1) { <div class="form-grid"><label>Prénom<input formControlName="firstName" maxlength="100"/></label><label>Nom<input formControlName="lastName" maxlength="100"/></label><label>Matricule professionnel<input formControlName="professionalRegistration" maxlength="80"/></label><label>Email professionnel<input type="email" formControlName="professionalEmail" maxlength="320"/></label><label>Téléphone professionnel<input formControlName="professionalPhone" maxlength="40"/></label><label>Fonction professionnelle<input formControlName="professionalFunction" maxlength="160"/></label></div> }
            @if (editingUser || userStep === 2) { <div class="form-grid"><label>Rôle<select formControlName="roleCode" (change)="onCreateRoleChanged()">@for (role of roles; track role) { <option [value]="role">{{ roleLabel(role) }}</option> }</select></label>
              <label>État<select formControlName="active"><option [ngValue]="true">Actif</option><option [ngValue]="false">Inactif</option></select></label>
              @if (!editingUser) { <label>Mot de passe temporaire<input type="password" formControlName="temporaryPassword" autocomplete="new-password"/><small>12 caractères minimum; changement demandé à la première connexion.</small></label> }
            </div> }
            @if (editingUser && userForm.controls.roleCode.value !== editingUser.roleCode) { <p class="notice">Le changement de rôle effacera les restrictions individuelles précédentes.</p> }
            @if (!editingUser && userStep === 3) {
              @if (permissionCatalogLoading) { <p class="loading">Chargement des permissions du rôle…</p> }
              @else if (selectedCreateMatrix) {
                <p>{{ createInheritedCount }} héritées · {{ createInheritedCount - createDenied.size }} effectives · {{ createDenied.size }} restreintes</p>
                @for (domain of selectedCreateMatrix.domains; track domain.domainCode) { <fieldset class="permission-domain"><legend>{{ domain.domainCode }}</legend>
                  @for (permission of domain.permissions; track permission.permissionCode) { @if (permission.assigned) {
                    <label class="permission-row"><input type="checkbox" [checked]="!createDenied.has(permission.permissionCode)" [disabled]="!permission.customizable" (change)="toggleCreatePermission(permission.permissionCode, $event)"/><span><strong>{{ permission.permissionCode }}</strong><small>{{ permission.description }}{{ permission.customizable ? '' : ' · protégée' }}</small></span></label>
                  } }
                </fieldset> }
                <button type="button" class="quiet-button" (click)="createDenied.clear()">Restaurer les permissions du rôle</button>
              } @else { <p class="empty-state">Permissions du rôle indisponibles. Rechargez le formulaire.</p> }
            }
            <div class="form-actions">
              @if (!editingUser && userStep > 1) { <button type="button" class="quiet-button" (click)="userStep = userStep - 1">Précédent</button> }
              @if (!editingUser && userStep < 3) { <button type="button" class="primary-button" (click)="nextUserStep()">Suivant</button> }
              @else { <button class="primary-button" [disabled]="userForm.invalid || saving || (!editingUser && !selectedCreateMatrix)">{{ saving ? 'Enregistrement…' : 'Enregistrer' }}</button> }
              <button type="button" class="quiet-button" (click)="closeUserForm()">Annuler</button>
            </div>
          </form>
        }
        @if (users.length) { <div class="table-wrap"><table><thead><tr><th>Utilisateur</th><th>Matricule</th><th>Fonction</th><th>Rôle</th><th>État</th><th>Dernière connexion</th><th>Actions</th></tr></thead><tbody>
          @for (user of users; track user.id) { <tr><td><strong>{{ user.fullName }}</strong><small>{{ user.professionalEmail || user.email }}</small></td><td>{{ user.professionalRegistration || '—' }}</td><td>{{ user.professionalFunction || '—' }}</td><td>{{ roleLabel(user.roleCode) }}</td><td><span class="status" [class.off]="!user.active">{{ user.active ? 'Actif' : 'Inactif' }}</span></td><td>{{ user.lastLoginAt ? date(user.lastLoginAt) : 'Jamais' }}</td><td class="actions"><button type="button" class="table-action" (click)="editUser(user)">Modifier</button><button type="button" class="table-action" (click)="openUserPermissions(user)">Gérer les permissions</button><button type="button" class="table-action" (click)="toggleReset(user.id)">Réinitialiser</button></td></tr>
            @if (resetUserId === user.id) { <tr><td colspan="7"><form class="inline-reset" (ngSubmit)="resetPassword(user.id)"><label>Nouveau mot de passe temporaire<input type="password" [(ngModel)]="temporaryPassword" name="temporaryPassword" autocomplete="new-password" required minlength="12"/></label><button class="primary-button" [disabled]="temporaryPassword.length < 12">Confirmer</button><button class="quiet-button" type="button" (click)="toggleReset(user.id)">Annuler</button></form></td></tr> }
          }
        </tbody></table></div> } @else { <p class="empty-state">Aucun compte ne correspond à ces filtres.</p> }
        @if (managedUser) { <section class="edit-form" aria-label="Permissions individuelles"><h3>Permissions · {{ managedUser.fullName }}</h3>
          @if (managedPermissionsLoading) { <p class="loading">Chargement des permissions…</p> }
          @else if (managedPermissions) { <p>{{ roleLabel(managedPermissions.roleCode) }} · {{ managedPermissions.inheritedPermissionCodes.length }} héritées · {{ managedPermissions.inheritedPermissionCodes.length - managedDenied.size }} effectives · {{ managedDenied.size }} restreintes</p>
            @for (domain of managedPermissions.domains; track domain.domainCode) { <fieldset class="permission-domain"><legend>{{ domain.domainCode }}</legend>
              @for (permission of domain.permissions; track permission.permissionCode) { <label class="permission-row"><input type="checkbox" [checked]="!managedDenied.has(permission.permissionCode)" [disabled]="!permission.customizable" (change)="toggleManagedPermission(permission.permissionCode, $event)"/><span><strong>{{ permission.permissionCode }}</strong><small>{{ permission.description }}{{ permission.customizable ? '' : ' · protégée' }}</small></span></label> }
            </fieldset> }
            <div class="form-actions"><button type="button" class="quiet-button" (click)="managedDenied.clear(); confirmPermissionSave = false">Restaurer les permissions du rôle</button>
              @if (confirmPermissionSave) { <button type="button" class="primary-button" (click)="saveManagedPermissions()" [disabled]="saving">Confirmer la modification</button> }
              @else { <button type="button" class="primary-button" (click)="confirmPermissionSave = true">Enregistrer les restrictions</button> }
              <button type="button" class="quiet-button" (click)="managedUser = null; managedPermissions = null">Fermer</button></div>
          }
        </section> }
        @if (userPage && userPage.totalPages > 1) { <div class="pagination"><span>{{ userPage.totalElements }} comptes · page {{ userPage.number + 1 }} sur {{ userPage.totalPages }}</span><button class="quiet-button" [disabled]="userPage.number === 0" (click)="loadUsers(userPage.number - 1)">Précédent</button><button class="quiet-button" [disabled]="userPage.number + 1 >= userPage.totalPages" (click)="loadUsers(userPage.number + 1)">Suivant</button></div> }
      </section>
    }

    @if (!loading && section === 'roles') {
      <section class="panel"><div class="panel-heading"><div><h2>Rôles et permissions</h2><p>Catalogue actif regroupé par domaine. Les accès restent contrôlés par le serveur.</p></div></div>
        @if (roleMatrices.length) { <label class="role-select">Rôle à configurer<select [value]="selectedRole" (change)="selectRole($any($event.target).value)">@for (matrix of roleMatrices; track matrix.roleCode) { <option [value]="matrix.roleCode">{{ matrix.displayName }}</option> }</select></label>
          @for (domain of selectedMatrix?.domains ?? []; track domain.domainCode) { <fieldset class="permission-domain"><legend>{{ domain.domainCode }}</legend>@for (permission of domain.permissions; track permission.permissionCode) { <label class="permission-row"><input type="checkbox" [checked]="permissionSelection.has(permission.permissionCode)" [disabled]="selectedRole === 'ADMINISTRATEUR' && protectedAdminPermissions.has(permission.permissionCode)" (change)="togglePermission(permission.permissionCode, $event)"/><span><strong>{{ permission.permissionCode }}</strong><small>{{ permission.description }}</small></span></label> }</fieldset> }
          <div class="form-actions"><button class="primary-button" (click)="savePermissions()" [disabled]="saving">Enregistrer la matrice</button></div>
        } @else { <p class="empty-state">Aucun rôle actif n’a été chargé.</p> }
      </section>
    }

    @if (!loading && section === 'authorizations') {
      <section class="panel"><div class="panel-heading"><div><h2>Plafonds actifs</h2><p>Montants en MAD; les changements créent une nouvelle version et conservent l’historique.</p></div></div>
        @if (authorizations.length) { <div class="table-wrap"><table><thead><tr><th>Rôle</th><th>Autorisé à valider</th><th>Minimum</th><th>Plafond</th><th>Depuis</th><th></th></tr></thead><tbody>@for (item of authorizations; track item.id) { <tr><td>{{ roleLabel(item.roleCode) }}</td><td>{{ item.canValidate ? 'Oui' : 'Non' }}</td><td>{{ money(item.minAmount) }}</td><td>{{ money(item.maxAmount) }}</td><td>{{ date(item.effectiveFrom) }}</td><td><button class="table-action" (click)="editAuthorization(item)">Modifier</button><button class="table-action" (click)="loadHistory(item.roleCode)">Historique</button></td></tr> }</tbody></table></div>
          @if (authorizationFormOpen) { <form class="edit-form" [formGroup]="authorizationForm" (ngSubmit)="saveAuthorization()"><h3>Modifier · {{ roleLabel(selectedAuthorization?.roleCode ?? '') }}</h3><div class="form-grid"><label>Montant minimum (MAD)<input type="number" min="0" step="0.01" formControlName="minAmount"/></label><label>Plafond (MAD)<input type="number" min="0" step="0.01" formControlName="maxAmount"/></label><label class="check-label"><input type="checkbox" formControlName="canValidate"/> Autorisé à valider</label><label>Justification<input formControlName="reason" maxlength="500"/></label></div><div class="form-actions"><button class="primary-button" [disabled]="saving || authorizationForm.invalid">Enregistrer un nouveau seuil</button><button class="quiet-button" type="button" (click)="authorizationFormOpen = false">Annuler</button></div></form> }
        } @else { <p class="empty-state">Aucune habilitation financière n’est présente dans la base.</p> }
        @if (historyLoading) { <p class="loading" role="status">Chargement de l’historique…</p> }
        @if (historyRole && !historyLoading && !authorizationHistory.length) { <p class="empty-state">Aucune version antérieure pour ce rôle.</p> }
        @if (authorizationHistory.length) { <div class="history"><h3>Historique · {{ roleLabel(historyRole) }}</h3><div class="table-wrap"><table><thead><tr><th>Version appliquée</th><th>Plafond</th><th>État</th><th>Justification</th></tr></thead><tbody>@for (item of authorizationHistory; track item.id) { <tr><td>{{ date(item.effectiveFrom) }}</td><td>{{ money(item.maxAmount) }}</td><td>{{ item.active ? 'Active' : 'Archivée' }}</td><td>{{ item.changeReason || '—' }}</td></tr> }</tbody></table></div></div> }
      </section>
    }

    @if (!loading && section === 'parameters') {
      <section class="panel"><div class="panel-heading"><div><h2>Paramètres configurés</h2><p>Seuls les paramètres existants et non secrets sont présentés.</p></div></div>
        @if (parameters.length) { <div class="table-wrap"><table><thead><tr><th>Clé</th><th>Type</th><th>Valeur</th><th>Description</th><th>Version</th><th></th></tr></thead><tbody>@for (item of parameters; track item.parameterKey) { <tr><td><strong>{{ item.parameterKey }}</strong></td><td>{{ item.valueType }}</td><td><input class="parameter-input" [value]="parameterValues[item.parameterKey]" (input)="setParameterValue(item.parameterKey, $any($event.target).value)"/></td><td>{{ item.description }}</td><td>{{ item.version }}</td><td><button class="table-action" (click)="saveParameter(item)" [disabled]="saving">Enregistrer</button></td></tr> }</tbody></table></div> }
        @else { <p class="empty-state">Aucun paramètre système n’est configuré. Cette page utilise uniquement les clés déjà enregistrées en base; aucune valeur de démonstration n’est créée.</p> }
      </section>
    }

    @if (!loading && section === 'audit') {
      <section class="panel"><div class="panel-heading"><div><h2>Journal d’audit</h2><p>Consultation seule. Les détails libres ne sont pas exposés dans cette interface.</p></div></div>
        <form class="filters audit-filters" (ngSubmit)="loadAudit(0)"><input type="number" min="1" placeholder="ID utilisateur" aria-label="Utilisateur" [(ngModel)]="auditFilters.actorId" name="actorId"/><input placeholder="Action" aria-label="Action" [(ngModel)]="auditFilters.action" name="action"/><input placeholder="Type de ressource" aria-label="Type de ressource" [(ngModel)]="auditFilters.entityType" name="entityType"/><label>Du<input type="datetime-local" [(ngModel)]="auditFilters.from" name="from"/></label><label>Au<input type="datetime-local" [(ngModel)]="auditFilters.to" name="to"/></label><button class="quiet-button">Filtrer</button></form>
        @if (auditPage?.content?.length) { <div class="table-wrap"><table><thead><tr><th>Date</th><th>Utilisateur</th><th>Action</th><th>Type</th><th>Référence</th><th>Corrélation</th></tr></thead><tbody>@for (event of auditPage!.content; track event.id) { <tr><td>{{ date(event.occurredAt) }}</td><td>{{ event.actorEmail || 'Système' }}</td><td>{{ event.actionCode }}</td><td>{{ event.entityType }}</td><td>{{ event.entityReference || '—' }}</td><td>{{ event.correlationId || '—' }}</td></tr> }</tbody></table></div><div class="pagination"><span>{{ auditPage!.totalElements }} événements</span><button class="quiet-button" [disabled]="auditPage!.number === 0" (click)="loadAudit(auditPage!.number - 1)">Précédent</button><button class="quiet-button" [disabled]="auditPage!.number + 1 >= auditPage!.totalPages" (click)="loadAudit(auditPage!.number + 1)">Suivant</button></div> }
        @else { <p class="empty-state">Aucun événement ne correspond aux filtres.</p> }
      </section>
    }
  `,
  styles: [`
    .page-heading{display:flex;justify-content:space-between;align-items:end;margin:0 0 1.5rem}.page-heading h1{font-size:clamp(1.8rem,4vw,2.35rem)}.page-heading p:last-child{margin:.5rem 0 0;color:#64748b}.panel{margin-bottom:1.25rem;padding:clamp(1rem,2vw,1.5rem);border:1px solid var(--color-border);border-radius:.9rem;background:#fff;box-shadow:0 8px 26px var(--color-navy-2)08}.panel-heading{display:flex;justify-content:space-between;align-items:center;gap:1rem;margin-bottom:1.25rem}.panel-heading h2{margin:0;color:var(--color-navy);font-size:1.1rem}.panel-heading p{margin:.35rem 0 0;color:#748196;font-size:.85rem}.metric-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(10.5rem,1fr));gap:.85rem;margin-bottom:1.25rem}.metric{display:grid;gap:.35rem;padding:1.1rem;border:1px solid var(--color-border);border-radius:.8rem;background:#fff}.metric span,.metric small{color:#6b7a90;font-size:.82rem}.metric strong{color:var(--color-navy);font-size:1.8rem}.role-metric{border-left:3px solid var(--color-primary)}.table-wrap{width:100%;overflow:auto}table{width:100%;border-collapse:collapse;text-align:left;font-size:.86rem}th,td{padding:.85rem .7rem;border-bottom:1px solid var(--color-border);white-space:nowrap}th{color:var(--color-secondary);font-size:.72rem;text-transform:uppercase;letter-spacing:.04em}td{color:var(--color-text)}td small{display:block;margin-top:.2rem;color:#758298}.filters{display:flex;flex-wrap:wrap;gap:.55rem;margin:1rem 0}.filters input,.filters select,.edit-form input,.edit-form select,.role-select select,.parameter-input{height:2.7rem;padding:0 .75rem;border:1px solid var(--color-border);border-radius:.5rem;background:#fff;color:#24364c}.filters input{min-width:12rem;flex:1}.filters select{min-width:9rem}.audit-filters label{display:grid;gap:.2rem;color:#627189;font-size:.74rem}.edit-form{margin:1rem 0 1.4rem;padding:1.1rem;border:1px solid var(--color-border);border-radius:.7rem;background:#f9fafc}.edit-form h3{margin:0 0 .8rem;color:#203752}.form-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(13rem,1fr));gap:.8rem}.form-grid label,.inline-reset label{display:grid;gap:.35rem;color:var(--color-secondary);font-size:.82rem;font-weight:650}.form-grid input,.form-grid select{width:100%;margin-top:.35rem}.form-grid small{color:#77859a;font-weight:400}.check-label{display:flex!important;align-items:center;gap:.6rem}.check-label input{width:auto}.form-actions,.pagination,.inline-reset{display:flex;align-items:center;gap:.6rem;margin-top:1rem}.quiet-button,.table-action{padding:.55rem .75rem;border:1px solid #d2dae4;border-radius:.45rem;color:#344a64;background:#fff;cursor:pointer}.primary-button{padding:.65rem .9rem;margin:0}.table-action{padding:.35rem .5rem;color:var(--color-primary);border:0;background:transparent;font-size:.8rem}.actions{display:flex;gap:.15rem}.status{padding:.25rem .5rem;border-radius:99px;color:var(--color-success);background:#e8f7ef;font-size:.75rem}.status.off{color:#66758a;background:#eef1f5}.notice{margin:0 0 1rem;padding:.75rem 1rem;border-radius:.5rem}.notice.error{color:var(--color-danger);background:var(--color-danger-light)}.notice.success{color:var(--color-success);background:var(--color-success-light)}.empty-state,.loading{padding:1.7rem;text-align:center;color:var(--color-muted)}.role-select{display:flex;align-items:center;gap:.8rem;margin-bottom:1rem;color:var(--color-secondary);font-weight:700}.permission-domain{margin:1rem 0;padding:.7rem 1rem;border:1px solid var(--color-border);border-radius:.65rem}.permission-domain legend{padding:0 .4rem;color:#9c1029;font-weight:800}.permission-row{display:flex;align-items:center;gap:.7rem;padding:.65rem .2rem;border-bottom:1px solid #f0f2f5}.permission-row:last-child{border:0}.permission-row span{display:grid;gap:.15rem}.permission-row small{color:#76849a}.permission-row input{accent-color:var(--color-primary)}.history{margin-top:1.5rem}.history h3{color:#253b57}.parameter-input{min-width:10rem}.pagination{justify-content:flex-end;color:#6b7a90;font-size:.8rem}.pagination span{margin-right:auto}.inline-reset{flex-wrap:wrap;margin:0}.inline-reset label{min-width:16rem}.inline-reset input{height:2.5rem;padding:.5rem;border:1px solid var(--color-border);border-radius:.4rem}@media(max-width:640px){.panel-heading{align-items:flex-start;flex-direction:column}.filters>*{width:100%}.page-heading{align-items:flex-start}.pagination{flex-wrap:wrap}}
  `],
})
export class AdminPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(AdminApiService);
  private readonly auth = inject(AuthService);
  private readonly builder = inject(FormBuilder).nonNullable;
  section = '';
  title = '';
  description = '';
  loading = false;
  saving = false;
  error = '';
  success = '';
  readonly roles = ['CONSEILLER', 'ANALYSTE', 'RESPONSABLE', 'ADMINISTRATEUR'];
  readonly protectedAdminPermissions = new Set(['UC-064', 'UC-069']);
  dashboard: AdminDashboard | null = null;
  users: AdminUser[] = [];
  userPage: { totalElements: number; totalPages: number; number: number } | null = null;
  userQuery = '';
  userRoleFilter = '';
  userActiveFilter = '';
  showUserForm = false;
  userStep = 1;
  permissionCatalogLoading = false;
  createDenied = new Set<string>();
  managedUser: AdminUser | null = null;
  managedPermissions: UserPermissions | null = null;
  managedPermissionsLoading = false;
  managedDenied = new Set<string>();
  confirmPermissionSave = false;
  editingUser: AdminUser | null = null;
  resetUserId: number | null = null;
  temporaryPassword = '';
  roleMatrices: RolePermissions[] = [];
  selectedRole = '';
  permissionSelection = new Set<string>();
  authorizations: FinancialAuthorization[] = [];
  selectedAuthorization: FinancialAuthorization | null = null;
  authorizationFormOpen = false;
  authorizationHistory: FinancialAuthorization[] = [];
  historyRole = '';
  parameters: SystemParameter[] = [];
  parameterValues: Record<string, string> = {};
  auditPage: { content: AdminAudit[]; totalElements: number; totalPages: number; number: number } | null = null;
  auditFilters = { actorId: '', action: '', entityType: '', from: '', to: '' };
  readonly userForm = this.builder.group({
    firstName: ['', Validators.maxLength(100)],
    lastName: ['', Validators.maxLength(100)],
    professionalRegistration: ['', Validators.maxLength(80)],
    professionalEmail: ['', [Validators.required, Validators.email, Validators.maxLength(320)]],
    professionalPhone: ['', Validators.maxLength(40)],
    professionalFunction: ['', Validators.maxLength(160)],
    roleCode: ['CONSEILLER', Validators.required],
    active: [true],
    temporaryPassword: [''],
    version: [''],
  });
  readonly authorizationForm = this.builder.group({ minAmount: ['', Validators.required], maxAmount: ['', Validators.required], canValidate: [false], reason: ['', Validators.required] });

  ngOnInit(): void {
    this.route.data.subscribe(data => {
      this.section = String(data['section'] ?? '');
      const heading: Record<string, [string, string]> = {
        dashboard: ['Tableau de bord', 'Vue synthétique des comptes et de l’activité administrative.'],
        users: ['Gestion des utilisateurs', 'Consultez les comptes et gérez leur accès.'],
        roles: ['Rôles et permissions', 'La matrice suit les permissions actives stockées en base.'],
        authorizations: ['Habilitations financières', 'Consultez et versionnez les seuils exprimés en dirhams marocains.'],
        parameters: ['Paramètres système', 'Modifiez uniquement des paramètres déjà enregistrés en base.'],
        audit: ['Journaux d’audit', 'Consultez les événements sans pouvoir modifier le journal.'],
      };
      [this.title, this.description] = heading[this.section] ?? ['', ''];
      this.loadSection();
    });
  }

  get roleCounts(): { role: string; count: number }[] { return Object.entries(this.dashboard?.usersByRole ?? {}).map(([role, count]) => ({ role, count })); }
  get selectedMatrix(): RolePermissions | undefined { return this.roleMatrices.find(matrix => matrix.roleCode === this.selectedRole); }
  get selectedCreateMatrix(): RolePermissions | undefined {
    return this.roleMatrices.find(matrix => matrix.roleCode === this.userForm.controls.roleCode.value);
  }
  get createInheritedCount(): number {
    return this.selectedCreateMatrix?.domains.flatMap(domain => domain.permissions).filter(permission => permission.assigned).length ?? 0;
  }

  loadSection(): void {
    this.loading = true; this.error = ''; this.success = '';
    const finish = <T>(request: import('rxjs').Observable<T>, next: (value: T) => void): void => {
      request.pipe(finalize(() => this.loading = false)).subscribe({ next, error: e => this.fail(e) });
    };
    switch (this.section) {
      case 'dashboard': this.dashboard = null; finish(this.api.dashboard(), value => this.dashboard = value); break;
      case 'users': this.loadUsers(0); break;
      case 'roles': this.roleMatrices = []; finish(this.api.rolePermissions(), value => { this.roleMatrices = value; if (!value.some(role => role.roleCode === this.selectedRole) && value.length) this.selectRole(value[0].roleCode); }); break;
      case 'authorizations': this.authorizations = []; finish(this.api.financialAuthorizations(), value => this.authorizations = value); break;
      case 'parameters': this.parameters = []; finish(this.api.parameters(), value => { this.parameters = value; this.parameterValues = Object.fromEntries(value.map(item => [item.parameterKey, item.value])); }); break;
      case 'audit': this.loadAudit(0); break;
      default: this.loading = false;
    }
  }

  loadUsers(page: number): void {
    this.loading = true; this.error = '';
    this.api.users(this.userQuery, this.userRoleFilter, this.userActiveFilter, page).pipe(finalize(() => this.loading = false)).subscribe({
      next: result => { this.users = result.content; this.userPage = result; }, error: e => this.fail(e),
    });
  }

  openCreate(): void {
    this.editingUser = null; this.showUserForm = true; this.userStep = 1; this.createDenied = new Set();
    this.userForm.reset({ firstName: '', lastName: '', professionalRegistration: '', professionalEmail: '', professionalPhone: '', professionalFunction: '', roleCode: 'CONSEILLER', active: true, temporaryPassword: '', version: '' });
    this.permissionCatalogLoading = true;
    this.api.rolePermissions().pipe(finalize(() => this.permissionCatalogLoading = false)).subscribe({
      next: matrices => this.roleMatrices = matrices, error: e => this.fail(e),
    });
  }
  editUser(user: AdminUser): void {
    this.editingUser = user; this.showUserForm = true;
    this.userForm.reset({ firstName: user.firstName ?? '', lastName: user.lastName ?? '', professionalRegistration: user.professionalRegistration ?? '', professionalEmail: user.professionalEmail ?? user.email, professionalPhone: user.professionalPhone ?? '', professionalFunction: user.professionalFunction ?? '', roleCode: user.roleCode, active: user.active, temporaryPassword: '', version: user.version });
  }
  closeUserForm(): void { this.showUserForm = false; this.editingUser = null; this.createDenied = new Set(); }
  onCreateRoleChanged(): void { if (!this.editingUser) this.createDenied = new Set(); }
  nextUserStep(): void {
    const value = this.userForm.getRawValue();
    if (this.userStep === 1 && (!value.firstName.trim() || !value.lastName.trim() ||
        !value.professionalRegistration.trim() || !value.professionalEmail.trim() ||
        !value.professionalFunction.trim() || this.userForm.controls.professionalEmail.invalid)) {
      this.error = 'Prénom, nom, matricule, email valide et fonction sont obligatoires.'; return;
    }
    if (this.userStep === 2 && (value.temporaryPassword.length < 12 || !this.selectedCreateMatrix)) {
      this.error = 'Un mot de passe temporaire valide et les permissions du rôle sont requis.'; return;
    }
    this.error = '';
    this.userStep = Math.min(3, this.userStep + 1);
  }
  toggleCreatePermission(code: string, event: Event): void {
    const next = new Set(this.createDenied);
    if ((event.target as HTMLInputElement).checked) next.delete(code); else next.add(code);
    this.createDenied = next;
  }
  openUserPermissions(user: AdminUser): void {
    this.managedUser = user; this.managedPermissions = null; this.managedPermissionsLoading = true;
    this.confirmPermissionSave = false; this.error = '';
    this.api.userPermissions(user.id).pipe(finalize(() => this.managedPermissionsLoading = false)).subscribe({
      next: value => { this.managedPermissions = value; this.managedDenied = new Set(value.deniedPermissionCodes); },
      error: e => this.fail(e),
    });
  }
  toggleManagedPermission(code: string, event: Event): void {
    const next = new Set(this.managedDenied);
    if ((event.target as HTMLInputElement).checked) next.delete(code); else next.add(code);
    this.managedDenied = next;
    this.confirmPermissionSave = false;
  }
  saveManagedPermissions(): void {
    if (!this.managedUser || !this.managedPermissions || !this.confirmPermissionSave || this.saving) return;
    this.saving = true; this.error = '';
    this.api.updateUserPermissions(this.managedUser.id, [...this.managedDenied], this.managedPermissions.version)
      .pipe(finalize(() => this.saving = false)).subscribe({
        next: value => {
          this.managedPermissions = value; this.managedDenied = new Set(value.deniedPermissionCodes);
          this.confirmPermissionSave = false; this.success = 'Restrictions individuelles enregistrées.';
          if (this.auth.user?.id === value.userId) this.auth.refresh().subscribe({ error: e => this.fail(e) });
        }, error: e => this.fail(e),
      });
  }
  saveUser(): void {
    if (this.userForm.invalid || this.saving) return;
    const value = this.userForm.getRawValue();
    const identity = { firstName: value.firstName, lastName: value.lastName, professionalRegistration: value.professionalRegistration, professionalEmail: value.professionalEmail, professionalPhone: value.professionalPhone, professionalFunction: value.professionalFunction, roleCode: value.roleCode };
    if (!this.editingUser && (!identity.firstName.trim() || !identity.lastName.trim() || !identity.professionalRegistration.trim() || !identity.professionalFunction.trim())) {
      this.error = 'Prénom, nom, matricule et fonction sont obligatoires.'; return;
    }
    if (!this.editingUser && (this.userStep !== 3 || !this.selectedCreateMatrix)) {
      this.error = 'Terminez les trois étapes avant de créer le compte.'; return;
    }
    this.saving = true; this.error = ''; this.success = '';
    const request = this.editingUser
      ? this.api.updateUser(this.editingUser.id, { ...identity, active: value.active, version: value.version })
      : (value.temporaryPassword.length >= 12
        ? this.api.createUser({ ...identity, active: value.active, temporaryPassword: value.temporaryPassword,
          deniedPermissionCodes: [...this.createDenied] })
        : null);
    if (!request) { this.saving = false; this.error = 'Le mot de passe temporaire doit contenir au moins 12 caractères.'; return; }
    request.subscribe({ next: () => { this.success = this.editingUser ? 'Compte mis à jour.' : 'Compte créé; le changement du mot de passe sera requis à la première connexion.'; this.closeUserForm(); this.loadUsers(this.userPage?.number ?? 0); }, error: e => this.fail(e), complete: () => this.saving = false });
  }
  toggleReset(id: number): void { this.resetUserId = this.resetUserId === id ? null : id; this.temporaryPassword = ''; }
  resetPassword(id: number): void {
    if (this.temporaryPassword.length < 12) return;
    this.saving = true; this.error = ''; this.success = '';
    this.api.resetPassword(id, this.temporaryPassword).subscribe({ next: () => { this.success = 'Mot de passe réinitialisé; changement requis à la prochaine connexion.'; this.toggleReset(id); this.loadUsers(this.userPage?.number ?? 0); }, error: e => this.fail(e), complete: () => this.saving = false });
  }

  selectRole(role: string): void {
    this.selectedRole = role;
    this.permissionSelection = new Set(this.selectedMatrix?.domains.flatMap(domain => domain.permissions.filter(permission => permission.assigned).map(permission => permission.permissionCode)) ?? []);
  }
  togglePermission(code: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    const next = new Set(this.permissionSelection);
    if (checked) next.add(code); else next.delete(code);
    this.permissionSelection = next;
  }
  savePermissions(): void {
    if (!this.selectedRole) return;
    this.saving = true; this.error = ''; this.success = '';
    this.api.updateRolePermissions(this.selectedRole, [...this.permissionSelection]).subscribe({
      next: value => { this.roleMatrices = this.roleMatrices.map(role => role.roleCode === value.roleCode ? value : role); this.selectRole(value.roleCode); this.success = 'Matrice mise à jour; les sessions du rôle ont été révoquées.'; },
      error: e => this.fail(e), complete: () => this.saving = false,
    });
  }

  editAuthorization(item: FinancialAuthorization): void {
    this.selectedAuthorization = item; this.authorizationHistory = []; this.authorizationFormOpen = true;
    this.authorizationForm.reset({ minAmount: String(item.minAmount), maxAmount: String(item.maxAmount), canValidate: item.canValidate, reason: '' });
  }
  saveAuthorization(): void {
    if (!this.selectedAuthorization || this.authorizationForm.invalid || this.saving) return;
    const value = this.authorizationForm.getRawValue();
    if (Number(value.minAmount) < 0 || Number(value.maxAmount) < Number(value.minAmount)) { this.error = 'Le plafond doit être supérieur ou égal au minimum.'; return; }
    this.saving = true; this.error = ''; this.success = '';
    this.api.updateFinancialAuthorization(this.selectedAuthorization.roleCode, { minAmount: value.minAmount, maxAmount: value.maxAmount, canValidate: value.canValidate, reason: value.reason }).subscribe({
      next: () => { this.success = 'Nouvelle version de l’habilitation enregistrée.'; this.authorizationFormOpen = false; this.api.financialAuthorizations().subscribe({ next: rows => this.authorizations = rows }); },
      error: e => this.fail(e), complete: () => this.saving = false,
    });
  }
  loadHistory(role: string): void { this.historyRole = role; this.authorizationHistory = []; this.historyLoading = true; this.api.financialAuthorizationHistory(role).pipe(finalize(() => this.historyLoading = false)).subscribe({ next: rows => this.authorizationHistory = rows, error: e => this.fail(e) }); }

  setParameterValue(key: string, value: string): void { this.parameterValues = { ...this.parameterValues, [key]: value }; }
  saveParameter(parameter: SystemParameter): void {
    this.saving = true; this.error = ''; this.success = '';
    this.api.updateParameter(parameter.parameterKey, this.parameterValues[parameter.parameterKey] ?? parameter.value, parameter.version).subscribe({
      next: value => { this.parameters = this.parameters.map(item => item.parameterKey === value.parameterKey ? value : item); this.success = 'Paramètre enregistré.'; },
      error: e => this.fail(e), complete: () => this.saving = false,
    });
  }

  loadAudit(page: number): void {
    this.loading = true; this.error = '';
    this.api.audit({ ...this.auditFilters, page }).pipe(finalize(() => this.loading = false)).subscribe({ next: result => this.auditPage = result, error: e => this.fail(e) });
  }
  roleLabel(role: string): string { return ({ CONSEILLER: 'Conseiller', ANALYSTE: 'Analyste', RESPONSABLE: 'Responsable', ADMINISTRATEUR: 'Administrateur' } as Record<string, string>)[role] ?? role; }
  date(value: string): string { return new Intl.DateTimeFormat('fr-MA', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)); }
  money(value: string): string { return new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD' }).format(Number(value)); }
  private fail(error: unknown): void {
    this.loading = false; this.saving = false;
    const status = (error as { status?: number })?.status;
    this.error = status === 403 ? 'Vous n’êtes pas autorisé à effectuer cette action.'
      : status === 409 ? 'Les données ont changé ou entrent en conflit. Rechargez puis réessayez.'
        : 'Le service est momentanément indisponible. Réessayez.';
  }
  historyLoading = false;
}
