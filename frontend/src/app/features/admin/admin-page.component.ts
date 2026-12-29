import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { debounceTime, finalize, Subject, Subscription } from 'rxjs';
import { AdminApiService, AdminAudit, AdminDashboard, AdminUser, FinancialAuthorization, RolePermissions, SystemParameter, UserPermissions } from '../../core/services/admin-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { ModalFormComponent } from '../../shared/ui/ui-dialog.component';
import { StatusBadgeComponent, ToastComponent } from '../../shared/ui/ui-primitives.component';

@Component({
  selector: 'c360-admin-page',
  standalone: true,
  imports: [DatePipe, FormsModule, ReactiveFormsModule, RouterLink, ModalFormComponent, ToastComponent, StatusBadgeComponent],
  template: `
    <header class="page-heading"><div><p class="eyebrow">ADMINISTRATION</p><h1>{{ title }}</h1><p>{{ description }}</p></div></header>
    @if (error) { <div class="notice error" role="alert">{{ error }}</div> }
    @if (success) { <c360-toast [message]="success" tone="success" (dismiss)="success=''" /> }
    @if (loading) { <div class="loading" role="status">Chargement des données…</div> }

    @if (!loading && section === 'dashboard' && dashboard) {
      <section class="sup-kpi-grid" aria-label="Indicateurs des comptes">
        <a class="sup-kpi-card" [routerLink]="canAccess('UC-062') ? '/admin/utilisateurs' : null">
          <div class="sup-kpi-top">
            <span>Utilisateurs</span>
            <span class="sup-kpi-icon is-info" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            </span>
          </div>
          <strong>{{ dashboard.totalUsers }}</strong>
          <small>Tous les comptes</small>
        </a>

        <a class="sup-kpi-card" [routerLink]="canAccess('UC-062') ? '/admin/utilisateurs' : null" [queryParams]="canAccess('UC-062') ? { active: 'true' } : null">
          <div class="sup-kpi-top">
            <span>Comptes actifs</span>
            <span class="sup-kpi-icon is-success" aria-hidden="true">
              <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>
            </span>
          </div>
          <strong>{{ dashboard.activeUsers }}</strong>
          <small>Accès activés</small>
        </a>

        <a class="sup-kpi-card" [routerLink]="canAccess('UC-062') ? '/admin/utilisateurs' : null" [queryParams]="canAccess('UC-062') ? { active: 'false' } : null">
          <div class="sup-kpi-top">
            <span>Comptes inactifs</span>
            <span class="sup-kpi-icon is-warning" aria-hidden="true">
              <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
            </span>
          </div>
          <strong>{{ dashboard.inactiveUsers }}</strong>
          <small>Accès désactivés</small>
        </a>

        <a class="sup-kpi-card" [routerLink]="canAccess('UC-068') ? '/admin/audit' : null">
          <div class="sup-kpi-top">
            <span>Événements récents</span>
            <span class="sup-kpi-icon is-primary" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>
            </span>
          </div>
          <strong>{{ dashboard.recentActivity.length }}</strong>
          <small>Journal d’audit</small>
        </a>
      </section>

      <div class="sup-main-grid">
        <section class="panel sup-panel" aria-label="Répartition par rôle">
          <div class="sup-panel-head">
            <div>
              <p class="eyebrow">COMPTES</p>
              <h2>Répartition par rôle</h2>
            </div>
            <span class="sup-total-pill">{{ dashboard.totalUsers }} compte(s)</span>
          </div>
          @if (!roleDonutSegments.length) {
            <p class="empty-state">Aucun compte enregistré.</p>
          } @else {
            <div class="donut-layout">
              <div class="donut-wrap">
                <svg class="donut-svg" viewBox="0 0 180 180" role="img" [attr.aria-label]="'Répartition de ' + dashboard.totalUsers + ' comptes par rôle'">
                  <circle class="donut-track" cx="90" cy="90" r="68" />
                  @for (seg of roleDonutSegments; track seg.role) {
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
                  <strong>{{ dashboard.totalUsers }}</strong>
                  <span>Comptes</span>
                </div>
              </div>
              <ul class="donut-legend">
                @for (seg of roleDonutSegments; track seg.role) {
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

        <section class="panel sup-panel" aria-label="Accès rapides d’administration">
          <div class="sup-panel-head">
            <div>
              <p class="eyebrow">ACCÈS RAPIDES</p>
              <h2>Modules d’administration</h2>
            </div>
          </div>
          <div class="quick-actions-grid">
            @for (action of adminQuickActions; track action.route) {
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

      <section class="panel sup-panel">
        <div class="sup-panel-head">
          <div>
            <p class="eyebrow">JOURNAL D’AUDIT</p>
            <h2>Activité administrative récente</h2>
          </div>
          @if (canAccess('UC-068')) {
            <a class="quiet-button compact-link" routerLink="/admin/audit">Voir tout</a>
          }
        </div>
        @if (!dashboard.recentActivity.length) {
          <p class="empty-state">Aucune activité administrative enregistrée.</p>
        } @else {
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Utilisateur</th>
                  <th>Action</th>
                  <th>Ressource</th>
                </tr>
              </thead>
              <tbody>
                @for (event of dashboard.recentActivity; track event.id) {
                  <tr>
                    <td>{{ event.occurredAt | date:'dd/MM/yyyy HH:mm' }}</td>
                    <td><strong>{{ event.actorEmail || 'Système' }}</strong></td>
                    <td><c360-status-badge [label]="event.actionCode" tone="info" /></td>
                    <td>{{ event.entityType }} · {{ event.entityReference || '—' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    }

    @if (!loading && section === 'users') {
      <section class="panel">
        <div class="panel-heading"><div><h2>Comptes utilisateurs</h2><p>Les mots de passe et leurs condensats ne sont jamais affichés.</p></div><button class="primary-button" type="button" (click)="openCreate()">Créer un utilisateur</button></div>
        <form class="filters" (ngSubmit)="loadUsers(0)"><input aria-label="Recherche" placeholder="Nom ou adresse e-mail" [(ngModel)]="userQuery" (ngModelChange)="onUserQueryChange()" name="userQuery"/><select aria-label="Filtrer par rôle" [(ngModel)]="userRoleFilter" (ngModelChange)="loadUsers(0)" name="userRoleFilter"><option value="">Tous les rôles</option>@for (role of roles; track role) { <option [value]="role">{{ roleLabel(role) }}</option> }</select><select aria-label="Filtrer par état" [(ngModel)]="userActiveFilter" (ngModelChange)="loadUsers(0)" name="userActiveFilter"><option value="">Tous les états</option><option value="true">Actif</option><option value="false">Inactif</option></select><button class="quiet-button" type="button" (click)="resetUserFilters()">Réinitialiser</button></form>
        @if (showUserForm) {
          <c360-modal-form [open]="showUserForm" [title]="editingUser ? 'Modifier le compte' : 'Créer un utilisateur'" size="lg" eyebrow="Administration" [busy]="saving" (dismiss)="closeUserForm()"><form modal-body id="user-edit-form" class="edit-form" [formGroup]="userForm" (ngSubmit)="saveUser()">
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
          </form><div modal-actions>
              @if (!editingUser && userStep > 1) { <button type="button" class="quiet-button" (click)="userStep = userStep - 1">Précédent</button> }
              @if (!editingUser && userStep < 3) { <button type="button" class="primary-button" (click)="nextUserStep()">Suivant</button> }
              @else { <button type="submit" form="user-edit-form" class="primary-button" [disabled]="userForm.invalid || saving || (!editingUser && !selectedCreateMatrix)">{{ saving ? 'Enregistrement…' : 'Enregistrer' }}</button> }
              <button type="button" class="quiet-button" (click)="closeUserForm()">Annuler</button>
          </div></c360-modal-form>
        }
        @if (users.length) { <div class="table-wrap"><table><thead><tr><th>Utilisateur</th><th>Matricule</th><th>Fonction</th><th>Rôle</th><th>État</th><th>Dernière connexion</th><th>Actions</th></tr></thead><tbody>
          @for (user of users; track user.id) { <tr><td><strong>{{ user.fullName }}</strong><small>{{ user.professionalEmail || user.email }}</small></td><td>{{ user.professionalRegistration || '—' }}</td><td>{{ user.professionalFunction || '—' }}</td><td>{{ roleLabel(user.roleCode) }}</td><td><span class="status" [class.off]="!user.active">{{ user.active ? 'Actif' : 'Inactif' }}</span></td><td>{{ user.lastLoginAt ? date(user.lastLoginAt) : 'Jamais' }}</td><td class="actions"><button type="button" class="table-action" (click)="editUser(user)">Modifier</button><button type="button" class="table-action" (click)="openUserPermissions(user)">Gérer les permissions</button><button type="button" class="table-action" (click)="toggleReset(user.id)">Réinitialiser</button></td></tr>
            @if (resetUserId === user.id) { <tr><td colspan="7"><c360-modal-form [open]="true" title="Réinitialiser le mot de passe" size="sm" eyebrow="Administration" [busy]="saving" (dismiss)="toggleReset(user.id)"><form modal-body id="reset-user-form" class="inline-reset" (ngSubmit)="resetPassword(user.id)"><label>Nouveau mot de passe temporaire<input type="password" [(ngModel)]="temporaryPassword" name="temporaryPassword" autocomplete="new-password" required minlength="12"/></label></form><div modal-actions><button class="primary-button" type="submit" form="reset-user-form" [disabled]="temporaryPassword.length < 12 || saving">Confirmer</button><button class="quiet-button" type="button" [disabled]="saving" (click)="toggleReset(user.id)">Annuler</button></div></c360-modal-form></td></tr> }
          }
        </tbody></table></div> } @else { <p class="empty-state">Aucun compte ne correspond à ces filtres.</p> }
        @if (managedUser) { <c360-modal-form [open]="true" [title]="'Permissions · ' + managedUser.fullName" size="lg" eyebrow="Administration" [busy]="saving" (dismiss)="managedUser=null; managedPermissions=null"><section modal-body class="edit-form" aria-label="Permissions individuelles">
          @if (managedPermissionsLoading) { <p class="loading">Chargement des permissions…</p> }
          @else if (managedPermissions) { <p>{{ roleLabel(managedPermissions.roleCode) }} · {{ managedPermissions.inheritedPermissionCodes.length }} héritées · {{ managedPermissions.inheritedPermissionCodes.length - managedDenied.size }} effectives · {{ managedDenied.size }} restreintes</p>
            @for (domain of managedPermissions.domains; track domain.domainCode) { <fieldset class="permission-domain"><legend>{{ domain.domainCode }}</legend>
              @for (permission of domain.permissions; track permission.permissionCode) { <label class="permission-row"><input type="checkbox" [checked]="!managedDenied.has(permission.permissionCode)" [disabled]="!permission.customizable" (change)="toggleManagedPermission(permission.permissionCode, $event)"/><span><strong>{{ permission.permissionCode }}</strong><small>{{ permission.description }}{{ permission.customizable ? '' : ' · protégée' }}</small></span></label> }
            </fieldset> }
          }
        </section>@if (managedPermissions && !managedPermissionsLoading) { <div modal-actions><button type="button" class="quiet-button" (click)="managedDenied.clear(); confirmPermissionSave = false">Restaurer les permissions du rôle</button>
              @if (confirmPermissionSave) { <button type="button" class="primary-button" (click)="saveManagedPermissions()" [disabled]="saving">Confirmer la modification</button> }
              @else { <button type="button" class="primary-button" (click)="confirmPermissionSave = true">Enregistrer les restrictions</button> }
              <button type="button" class="quiet-button" (click)="managedUser = null; managedPermissions = null">Fermer</button></div> }</c360-modal-form> }
        @if (userPage && userPage.totalPages > 1) { <div class="pagination"><span>{{ userPage.totalElements }} comptes · page {{ userPage.number + 1 }} sur {{ userPage.totalPages }}</span><button class="quiet-button" [disabled]="userPage.number === 0" (click)="loadUsers(userPage.number - 1)">Précédent</button><button class="quiet-button" [disabled]="userPage.number + 1 >= userPage.totalPages" (click)="loadUsers(userPage.number + 1)">Suivant</button></div> }
      </section>
    }

    @if (!loading && section === 'roles') {
      <section class="panel"><div class="panel-heading"><div><h2>Rôles et permissions</h2><p>Catalogue actif regroupé par domaine. Les accès restent contrôlés par le serveur.</p></div></div>
        @if (roleMatrices.length) { <p class="empty-state">{{ roleMatrices.length }} rôles configurables dans le catalogue actif.</p><button class="primary-button" type="button" (click)="roleEditorOpen=true">Gérer les permissions</button>
          @if(roleEditorOpen){<c360-modal-form [open]="roleEditorOpen" title="Configurer une matrice de rôle" size="lg" eyebrow="Rôles et permissions" [busy]="saving" (dismiss)="roleEditorOpen=false"><div modal-body>
          <label class="role-select">Rôle à configurer<select [value]="selectedRole" (change)="selectRole($any($event.target).value)">@for (matrix of roleMatrices; track matrix.roleCode) { <option [value]="matrix.roleCode">{{ matrix.displayName }}</option> }</select></label>
          @for (domain of selectedMatrix?.domains ?? []; track domain.domainCode) { <fieldset class="permission-domain"><legend>{{ domain.domainCode }}</legend>@for (permission of domain.permissions; track permission.permissionCode) { <label class="permission-row"><input type="checkbox" [checked]="permissionSelection.has(permission.permissionCode)" [disabled]="selectedRole === 'ADMINISTRATEUR' && protectedAdminPermissions.has(permission.permissionCode)" (change)="togglePermission(permission.permissionCode, $event)"/><span><strong>{{ permission.permissionCode }}</strong><small>{{ permission.description }}</small></span></label> }</fieldset> }
          </div><div modal-actions><button class="quiet-button" type="button" [disabled]="saving" (click)="roleEditorOpen=false">Annuler</button><button class="primary-button" type="button" (click)="savePermissions()" [disabled]="saving">Enregistrer la matrice</button></div></c360-modal-form>}
        } @else { <p class="empty-state">Aucun rôle actif n’a été chargé.</p> }
      </section>
    }

    @if (!loading && section === 'authorizations') {
      <section class="panel"><div class="panel-heading"><div><h2>Plafonds actifs</h2><p>Montants en MAD; les changements créent une nouvelle version et conservent l’historique.</p></div></div>
        @if (authorizations.length) { <div class="table-wrap"><table><thead><tr><th>Rôle</th><th>Autorisé à valider</th><th>Minimum</th><th>Plafond</th><th>Depuis</th><th></th></tr></thead><tbody>@for (item of authorizations; track item.id) { <tr><td>{{ roleLabel(item.roleCode) }}</td><td>{{ item.canValidate ? 'Oui' : 'Non' }}</td><td>{{ money(item.minAmount) }}</td><td>{{ money(item.maxAmount) }}</td><td>{{ date(item.effectiveFrom) }}</td><td><button class="table-action" (click)="editAuthorization(item)">Modifier</button><button class="table-action" (click)="loadHistory(item.roleCode)">Historique</button></td></tr> }</tbody></table></div>
          @if (authorizationFormOpen) { <c360-modal-form [open]="authorizationFormOpen" [title]="'Modifier le seuil · ' + roleLabel(selectedAuthorization?.roleCode ?? '')" size="md" eyebrow="Habilitations financières" [busy]="saving" (dismiss)="authorizationFormOpen=false"><form modal-body class="edit-form" [formGroup]="authorizationForm" (ngSubmit)="saveAuthorization()"><div class="form-grid"><label>Montant minimum (MAD)<input type="number" min="0" step="0.01" formControlName="minAmount"/></label><label>Plafond (MAD)<input type="number" min="0" step="0.01" formControlName="maxAmount"/></label><label class="check-label"><input type="checkbox" formControlName="canValidate"/> Autorisé à valider</label><label>Justification<input formControlName="reason" maxlength="500"/></label></div><div modal-actions><button class="primary-button" [disabled]="saving || authorizationForm.invalid">Enregistrer un nouveau seuil</button><button class="quiet-button" type="button" (click)="authorizationFormOpen = false">Annuler</button></div></form></c360-modal-form> }
        } @else { <p class="empty-state">Aucune habilitation financière n’est présente dans la base.</p> }
        @if (historyLoading) { <p class="loading" role="status">Chargement de l’historique…</p> }
        @if (historyRole && !historyLoading && !authorizationHistory.length) { <p class="empty-state">Aucune version antérieure pour ce rôle.</p> }
        @if (authorizationHistory.length) { <div class="history"><h3>Historique · {{ roleLabel(historyRole) }}</h3><div class="table-wrap"><table><thead><tr><th>Version appliquée</th><th>Plafond</th><th>État</th><th>Justification</th></tr></thead><tbody>@for (item of authorizationHistory; track item.id) { <tr><td>{{ date(item.effectiveFrom) }}</td><td>{{ money(item.maxAmount) }}</td><td>{{ item.active ? 'Active' : 'Archivée' }}</td><td>{{ item.changeReason || '—' }}</td></tr> }</tbody></table></div></div> }
      </section>
    }

    @if (!loading && section === 'parameters') {
      <section class="panel"><div class="panel-heading"><div><h2>Paramètres configurés</h2><p>Seuls les paramètres existants et non secrets sont présentés.</p></div></div>
        @if (parameters.length) { <div class="table-wrap"><table><thead><tr><th>Clé</th><th>Type</th><th>Valeur</th><th>Description</th><th>Version</th><th></th></tr></thead><tbody>@for (item of parameters; track item.parameterKey) { <tr><td><strong>{{ item.parameterKey }}</strong></td><td>{{ item.valueType }}</td><td>{{ item.value }}</td><td>{{ item.description }}</td><td>{{ item.version }}</td><td><button class="table-action" type="button" (click)="editParameter(item)">Modifier</button></td></tr> }</tbody></table></div> }
        @if (parameterFormOpen && selectedParameter) { <c360-modal-form [open]="parameterFormOpen" [title]="'Modifier · ' + selectedParameter.parameterKey" eyebrow="Paramètres système" [busy]="saving" (dismiss)="parameterFormOpen=false"><form modal-body id="parameter-edit-form" (ngSubmit)="saveParameter(selectedParameter)"><label>Nouvelle valeur<input class="parameter-input" name="parameterValue" [value]="parameterValues[selectedParameter.parameterKey]" (input)="setParameterValue(selectedParameter.parameterKey, $any($event.target).value)" required/></label><p>{{ selectedParameter.description }}</p></form><div modal-actions><button class="quiet-button" type="button" [disabled]="saving" (click)="parameterFormOpen=false">Annuler</button><button class="primary-button" type="submit" form="parameter-edit-form" [disabled]="saving">Enregistrer</button></div></c360-modal-form> }
        @else { <p class="empty-state">Aucun paramètre système n’est configuré. Cette page utilise uniquement les clés déjà enregistrées en base; aucune valeur de démonstration n’est créée.</p> }
      </section>
    }

    @if (!loading && section === 'audit') {
      <section class="panel"><div class="panel-heading"><div><h2>Journal d’audit</h2><p>Consultation seule. Les détails libres ne sont pas exposés dans cette interface.</p></div></div>
        <form class="filters audit-filters" (ngSubmit)="loadAudit(0)"><input type="number" min="1" placeholder="ID utilisateur" aria-label="Utilisateur" [(ngModel)]="auditFilters.actorId" (ngModelChange)="onAuditTextChange()" name="actorId"/><input placeholder="Action" aria-label="Action" [(ngModel)]="auditFilters.action" (ngModelChange)="onAuditTextChange()" name="action"/><input placeholder="Type de ressource" aria-label="Type de ressource" [(ngModel)]="auditFilters.entityType" (ngModelChange)="onAuditTextChange()" name="entityType"/><label>Du<input type="datetime-local" [(ngModel)]="auditFilters.from" (ngModelChange)="onAuditDateChange()" name="from"/></label><label>Au<input type="datetime-local" [(ngModel)]="auditFilters.to" (ngModelChange)="onAuditDateChange()" name="to"/></label><button class="quiet-button" type="button" (click)="resetAuditFilters()">Réinitialiser</button></form>
        @if (auditPage?.content?.length) { <div class="table-wrap"><table><thead><tr><th>Date</th><th>Utilisateur</th><th>Action</th><th>Type</th><th>Référence</th><th>Corrélation</th></tr></thead><tbody>@for (event of auditPage!.content; track event.id) { <tr><td>{{ date(event.occurredAt) }}</td><td>{{ event.actorEmail || 'Système' }}</td><td>{{ event.actionCode }}</td><td>{{ event.entityType }}</td><td>{{ event.entityReference || '—' }}</td><td>{{ event.correlationId || '—' }}</td></tr> }</tbody></table></div><div class="pagination"><span>{{ auditPage!.totalElements }} événements</span><button class="quiet-button" [disabled]="auditPage!.number === 0" (click)="loadAudit(auditPage!.number - 1)">Précédent</button><button class="quiet-button" [disabled]="auditPage!.number + 1 >= auditPage!.totalPages" (click)="loadAudit(auditPage!.number + 1)">Suivant</button></div> }
        @else { <p class="empty-state">Aucun événement ne correspond aux filtres.</p> }
      </section>
    }
  `,
  styles: [`
    .page-heading{display:flex;justify-content:space-between;align-items:end;margin:0 0 1.5rem}.page-heading h1{font-size:clamp(1.5rem,3vw,2rem);color:var(--text-primary)}.page-heading p:last-child{margin:.5rem 0 0;color:var(--text-secondary)}.panel{margin-bottom:1.25rem;padding:clamp(1rem,2vw,1.5rem);border:1px solid var(--border-default);border-radius:var(--radius-lg);background:var(--bg-surface);box-shadow:var(--shadow-sm)}.panel-heading{display:flex;justify-content:space-between;align-items:center;gap:1rem;margin-bottom:1.25rem}.panel-heading h2{margin:0;color:var(--text-primary);font-size:1.1rem}.panel-heading p{margin:.35rem 0 0;color:var(--text-secondary);font-size:.85rem}.metric-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(10.5rem,1fr));gap:.85rem;margin-bottom:1.25rem}.metric{display:grid;gap:.35rem;padding:1.1rem;border:1px solid var(--border-default);border-radius:var(--radius-md);background:var(--bg-surface)}.metric span,.metric small{color:var(--text-muted);font-size:.82rem}.metric strong{color:var(--text-primary);font-size:1.8rem}.role-metric{border-left:3px solid var(--primary)}.table-wrap{width:100%;overflow:auto}table{width:100%;border-collapse:collapse;text-align:left;font-size:.86rem}th,td{padding:.85rem .7rem;border-bottom:1px solid var(--border-default);white-space:nowrap}th{color:var(--text-secondary);font-size:.72rem;text-transform:uppercase;letter-spacing:.04em}td{color:var(--text-primary)}td small{display:block;margin-top:.2rem;color:var(--text-muted)}.filters{display:flex;flex-wrap:wrap;gap:.55rem;margin:1rem 0;align-items:end}.filters input,.filters select,.edit-form input,.edit-form select,.role-select select,.parameter-input{height:2.5rem;padding:0 .75rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-primary)}.filters input{min-width:12rem;flex:1}.filters select{min-width:9rem}.audit-filters label{display:grid;gap:.2rem;color:var(--text-secondary);font-size:.74rem}.edit-form{margin:1rem 0 1.4rem;padding:1.1rem;border:1px solid var(--border-default);border-radius:var(--radius-md);background:var(--bg-surface-subtle)}.edit-form h3{margin:0 0 .8rem;color:var(--text-primary)}.form-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(13rem,1fr));gap:.8rem}.form-grid label,.inline-reset label{display:grid;gap:.35rem;color:var(--text-secondary);font-size:.82rem;font-weight:600}.form-grid input,.form-grid select{width:100%;margin-top:.35rem}.form-grid small{color:var(--text-muted);font-weight:400}.check-label{display:flex!important;align-items:center;gap:.6rem}.check-label input{width:auto}.form-actions,.pagination,.inline-reset{display:flex;align-items:center;gap:.6rem;margin-top:1rem}.quiet-button,.table-action{padding:.5rem .75rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);color:var(--text-primary);background:var(--bg-surface);cursor:pointer;font-weight:600}.quiet-button:hover:not(:disabled){border-color:var(--border-strong);background:var(--bg-surface-subtle)}.primary-button{padding:.65rem .9rem;margin:0}.table-action{padding:.35rem .55rem;color:var(--primary-text);border:0;background:transparent;font-size:.8rem}.table-action:hover{background:var(--primary-soft)}.actions{display:flex;gap:.15rem}.status{padding:.25rem .55rem;border-radius:999px;color:var(--success);background:var(--success-soft);font-size:.75rem;font-weight:600}.status.off{color:var(--text-secondary);background:var(--bg-surface-subtle)}.notice{margin:0 0 1rem;padding:.75rem 1rem;border-radius:var(--radius-sm)}.notice.error{color:var(--danger);background:var(--danger-soft)}.notice.success{color:var(--success);background:var(--success-soft)}.empty-state,.loading{padding:1.7rem;text-align:center;color:var(--text-muted)}.role-select{display:flex;align-items:center;gap:.8rem;margin-bottom:1rem;color:var(--text-secondary);font-weight:700}.permission-domain{margin:1rem 0;padding:.7rem 1rem;border:1px solid var(--border-default);border-radius:var(--radius-md)}.permission-domain legend{padding:0 .4rem;color:var(--primary-text);font-weight:700}.permission-row{display:flex;align-items:center;gap:.7rem;padding:.65rem .2rem;border-bottom:1px solid var(--border-default)}.permission-row:last-child{border:0}.permission-row span{display:grid;gap:.15rem}.permission-row small{color:var(--text-muted)}.permission-row input{accent-color:var(--primary)}.history{margin-top:1.5rem}.history h3{color:var(--text-primary)}.parameter-input{min-width:10rem}.pagination{justify-content:flex-end;color:var(--text-muted);font-size:.8rem}.pagination span{margin-right:auto}.inline-reset{flex-wrap:wrap;margin:0}.inline-reset label{min-width:16rem}.inline-reset input{height:2.5rem;padding:.5rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-primary)}@media(max-width:640px){.panel-heading{align-items:flex-start;flex-direction:column}.filters>*{width:100%}.page-heading{align-items:flex-start}.pagination{flex-wrap:wrap}}
    .sup-kpi-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.75rem;margin-bottom:1rem}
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
    @media(max-width:600px){.sup-kpi-grid,.quick-actions-grid,.donut-layout{grid-template-columns:1fr}}
  `],
})
export class AdminPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly api = inject(AdminApiService);
  private readonly auth = inject(AuthService);
  private readonly builder = inject(FormBuilder).nonNullable;
  private readonly userSearch$ = new Subject<void>();
  private readonly auditSearch$ = new Subject<void>();
  private usersSub?: Subscription;
  private auditSub?: Subscription;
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
  roleEditorOpen = false;
  parameterFormOpen = false;
  selectedParameter: SystemParameter | null = null;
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
    this.userSearch$.pipe(debounceTime(350), takeUntilDestroyed(this.destroyRef)).subscribe(() => this.loadUsers(0));
    this.auditSearch$.pipe(debounceTime(350), takeUntilDestroyed(this.destroyRef)).subscribe(() => this.loadAudit(0));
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
  get roleCountMax(): number { return Math.max(1, ...this.roleCounts.map(item => item.count)); }

  canAccess(permission: string): boolean {
    return typeof this.auth.hasPermission === 'function' ? this.auth.hasPermission(permission) : true;
  }

  get roleDonutSegments(): { role: string; label: string; count: number; percent: number; color: string; dashArray: string; dashOffset: number }[] {
    const items = this.roleCounts.filter(item => item.count > 0);
    const total = items.reduce((sum, item) => sum + item.count, 0);
    if (!total || !items.length) return [];
    const circumference = 2 * Math.PI * 68;
    let offset = 0;
    const palette: Record<string, string> = {
      CONSEILLER: '#3B82F6',
      ANALYSTE: '#10B981',
      RESPONSABLE: '#6366F1',
      ADMINISTRATEUR: '#F59E0B',
    };
    return items.map(item => {
      const length = (item.count / total) * circumference;
      const segment = {
        role: item.role,
        label: this.roleLabel(item.role),
        count: item.count,
        percent: Math.round((item.count / total) * 100),
        color: palette[item.role] ?? '#64748B',
        dashArray: `${length} ${circumference - length}`,
        dashOffset: -offset,
      };
      offset += length;
      return segment;
    });
  }

  get adminQuickActions(): { label: string; hint: string; route: string; icon: string }[] {
    const actions: { label: string; hint: string; route: string; icon: string }[] = [];
    if (this.canAccess('UC-062')) actions.push({ label: 'Utilisateurs', hint: 'Comptes et accès', route: '/admin/utilisateurs', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2' });
    if (this.canAccess('UC-064')) actions.push({ label: 'Rôles et permissions', hint: 'Matrice de droits', route: '/admin/roles', icon: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z' });
    if (this.canAccess('UC-066')) actions.push({ label: 'Habilitations financières', hint: 'Plafonds en MAD', route: '/admin/habilitations', icon: 'M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6' });
    if (this.canAccess('UC-069')) actions.push({ label: 'Produits de crédit', hint: 'Catalogue actif', route: '/admin/types-credits', icon: 'M3 5v14a2 2 0 0 0 2 2h15' });
    if (this.canAccess('UC-067')) actions.push({ label: 'Paramètres système', hint: 'Configuration', route: '/admin/parametres', icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z' });
    if (this.canAccess('UC-068')) actions.push({ label: 'Journaux d’audit', hint: 'Traçabilité', route: '/admin/audit', icon: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z' });
    return actions;
  }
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
      case 'users': {
        const activeParam = this.route.snapshot?.queryParamMap?.get('active');
        if (activeParam === 'true' || activeParam === 'false') { this.userActiveFilter = activeParam; }
        this.loadUsers(0);
        break;
      }
      case 'roles': this.roleMatrices = []; finish(this.api.rolePermissions(), value => { this.roleMatrices = value; if (!value.some(role => role.roleCode === this.selectedRole) && value.length) this.selectRole(value[0].roleCode); }); break;
      case 'authorizations': this.authorizations = []; finish(this.api.financialAuthorizations(), value => this.authorizations = value); break;
      case 'parameters': this.parameters = []; finish(this.api.parameters(), value => { this.parameters = value; this.parameterValues = Object.fromEntries(value.map(item => [item.parameterKey, item.value])); }); break;
      case 'audit': this.loadAudit(0); break;
      default: this.loading = false;
    }
  }

  loadUsers(page: number): void {
    this.usersSub?.unsubscribe();
    this.loading = true; this.error = '';
    this.usersSub = this.api.users(this.userQuery, this.userRoleFilter, this.userActiveFilter, page).pipe(finalize(() => this.loading = false)).subscribe({
      next: result => { this.users = result.content; this.userPage = result; }, error: e => this.fail(e),
    });
  }

  onUserQueryChange(): void { this.userSearch$.next(); }
  resetUserFilters(): void { this.userQuery = ''; this.userRoleFilter = ''; this.userActiveFilter = ''; this.loadUsers(0); }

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
      next: value => { this.roleMatrices = this.roleMatrices.map(role => role.roleCode === value.roleCode ? value : role); this.selectRole(value.roleCode); this.roleEditorOpen = false; this.success = 'Matrice mise à jour; les sessions du rôle ont été révoquées.'; },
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
  editParameter(parameter: SystemParameter): void { this.selectedParameter = parameter; this.parameterValues = { ...this.parameterValues, [parameter.parameterKey]: parameter.value }; this.parameterFormOpen = true; }
  saveParameter(parameter: SystemParameter): void {
    this.saving = true; this.error = ''; this.success = '';
    this.api.updateParameter(parameter.parameterKey, this.parameterValues[parameter.parameterKey] ?? parameter.value, parameter.version).subscribe({
      next: value => { this.parameters = this.parameters.map(item => item.parameterKey === value.parameterKey ? value : item); this.parameterFormOpen = false; this.selectedParameter = null; this.success = 'Paramètre enregistré.'; },
      error: e => this.fail(e), complete: () => this.saving = false,
    });
  }

  loadAudit(page: number): void {
    this.auditSub?.unsubscribe();
    this.loading = true; this.error = '';
    this.auditSub = this.api.audit({ ...this.auditFilters, page }).pipe(finalize(() => this.loading = false)).subscribe({ next: result => this.auditPage = result, error: e => this.fail(e) });
  }
  onAuditTextChange(): void { this.auditSearch$.next(); }
  onAuditDateChange(): void {
    const valid = (v: string) => !v || !Number.isNaN(Date.parse(v));
    if (valid(this.auditFilters.from) && valid(this.auditFilters.to)) this.loadAudit(0);
  }
  resetAuditFilters(): void {
    this.auditFilters = { actorId: '', action: '', entityType: '', from: '', to: '' };
    this.loadAudit(0);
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
