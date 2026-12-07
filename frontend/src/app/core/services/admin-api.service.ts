import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { API_BASE_URL } from '../../app.config';
import { Observable } from 'rxjs';

export interface PageResult<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}
export interface AdminAudit {
  id: number;
  actorUserId: number | null;
  actorEmail: string | null;
  actionCode: string;
  entityType: string;
  entityReference: string | null;
  occurredAt: string;
  correlationId: string | null;
}
export interface AdminDashboard {
  totalUsers: number;
  activeUsers: number;
  inactiveUsers: number;
  usersByRole: Record<string, number>;
  recentActivity: AdminAudit[];
}
export interface AdminUser {
  id: number;
  email: string;
  fullName: string;
  roleCode: string;
  active: boolean;
  mustChangePassword: boolean;
  version: string;
  createdAt: string;
  firstName: string | null;
  lastName: string | null;
  professionalRegistration: string | null;
  professionalEmail: string;
  professionalPhone: string | null;
  professionalFunction: string | null;
  profilePhotoReference: string | null;
  lastLoginAt: string | null;
}
export interface ProfessionalIdentityInput {
  firstName: string;
  lastName: string;
  professionalRegistration: string;
  professionalEmail: string;
  professionalPhone: string;
  professionalFunction: string;
  roleCode: string;
}
export interface PermissionEntry { permissionCode: string; description: string; assigned: boolean; customizable: boolean; }
export interface PermissionDomain { domainCode: string; permissions: PermissionEntry[]; }
export interface RolePermissions { roleCode: string; displayName: string; domains: PermissionDomain[]; }
export interface UserPermissionEntry { permissionCode: string; description: string; inherited: boolean; denied: boolean; effective: boolean; customizable: boolean; }
export interface UserPermissionDomain { domainCode: string; permissions: UserPermissionEntry[]; }
export interface UserPermissions {
  userId: number;
  displayName: string;
  roleCode: string;
  version: string;
  inheritedPermissionCodes: string[];
  deniedPermissionCodes: string[];
  effectivePermissionCodes: string[];
  domains: UserPermissionDomain[];
}
export interface FinancialAuthorization {
  id: number;
  roleCode: string;
  minAmount: string;
  maxAmount: string;
  currencyCode: 'MAD';
  canValidate: boolean;
  active: boolean;
  effectiveFrom: string;
  effectiveTo: string | null;
  changeReason: string | null;
  version: string;
}
export interface SystemParameter {
  parameterKey: string;
  valueType: 'STRING' | 'INTEGER' | 'DECIMAL' | 'BOOLEAN' | 'JSON';
  value: string;
  description: string;
  version: number;
  changedAt: string;
}
export interface CreditProduct {
  code: string;
  label: string;
  familyCode: string;
  annualRate: string;
  minAmount: string;
  maxAmount: string;
  minDurationMonths: number;
  maxDurationMonths: number;
  active: boolean;
  version: number;
  changedAt: string;
}
export interface RequiredDocument {
  id: number;
  productCode: string;
  label: string;
  required: boolean;
  displayOrder: number;
  active: boolean;
  version: number;
}

@Injectable({ providedIn: 'root' })
export class AdminApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${inject(API_BASE_URL)}/admin`;

  dashboard(): Observable<AdminDashboard> { return this.http.get<AdminDashboard>(`${this.baseUrl}/dashboard`); }
  users(query: string, role: string, active: string, page = 0): Observable<PageResult<AdminUser>> {
    let params = new HttpParams().set('page', page).set('size', 20);
    if (query.trim()) params = params.set('q', query.trim());
    if (role) params = params.set('role', role);
    if (active) params = params.set('active', active);
    return this.http.get<PageResult<AdminUser>>(`${this.baseUrl}/utilisateurs`, { params });
  }
  createUser(request: ProfessionalIdentityInput & { active: boolean; temporaryPassword: string; deniedPermissionCodes: string[] }): Observable<AdminUser> {
    return this.http.post<AdminUser>(`${this.baseUrl}/utilisateurs`, request);
  }
  updateUser(id: number, request: ProfessionalIdentityInput & { active: boolean; version: string }): Observable<AdminUser> {
    return this.http.patch<AdminUser>(`${this.baseUrl}/utilisateurs/${id}`, request);
  }
  resetPassword(id: number, temporaryPassword: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/utilisateurs/${id}/reinitialisation-mot-de-passe`, { temporaryPassword });
  }
  userPermissions(id: number): Observable<UserPermissions> {
    return this.http.get<UserPermissions>(`${this.baseUrl}/utilisateurs/${id}/permissions`);
  }
  updateUserPermissions(id: number, deniedPermissionCodes: string[], version: string): Observable<UserPermissions> {
    return this.http.put<UserPermissions>(`${this.baseUrl}/utilisateurs/${id}/permissions`, { deniedPermissionCodes, version });
  }
  rolePermissions(): Observable<RolePermissions[]> { return this.http.get<RolePermissions[]>(`${this.baseUrl}/roles/permissions`); }
  updateRolePermissions(roleCode: string, permissionCodes: string[]): Observable<RolePermissions> {
    return this.http.put<RolePermissions>(`${this.baseUrl}/roles/${roleCode}/permissions`, { permissionCodes });
  }
  financialAuthorizations(): Observable<FinancialAuthorization[]> {
    return this.http.get<FinancialAuthorization[]>(`${this.baseUrl}/habilitations`);
  }
  financialAuthorizationHistory(roleCode: string): Observable<FinancialAuthorization[]> {
    return this.http.get<FinancialAuthorization[]>(`${this.baseUrl}/habilitations/${roleCode}/historique`);
  }
  updateFinancialAuthorization(roleCode: string, request: { minAmount: string; maxAmount: string; canValidate: boolean; reason: string }): Observable<FinancialAuthorization> {
    return this.http.put<FinancialAuthorization>(`${this.baseUrl}/habilitations/${roleCode}`, request);
  }
  parameters(): Observable<SystemParameter[]> { return this.http.get<SystemParameter[]>(`${this.baseUrl}/parametres`); }
  updateParameter(key: string, value: string, expectedVersion: number): Observable<SystemParameter> {
    return this.http.put<SystemParameter>(`${this.baseUrl}/parametres/${encodeURIComponent(key)}`, { value, expectedVersion });
  }
  audit(filters: { actorId: string; action: string; entityType: string; from: string; to: string; page: number }): Observable<PageResult<AdminAudit>> {
    let params = new HttpParams().set('page', filters.page).set('size', 20);
    if (filters.actorId) params = params.set('actorId', filters.actorId);
    if (filters.action) params = params.set('action', filters.action);
    if (filters.entityType) params = params.set('entityType', filters.entityType);
    if (filters.from) params = params.set('from', new Date(filters.from).toISOString());
    if (filters.to) params = params.set('to', new Date(filters.to).toISOString());
    return this.http.get<PageResult<AdminAudit>>(`${this.baseUrl}/audit`, { params });
  }

  creditProducts(filters: { q?: string; family?: string; active?: boolean } = {}): Observable<CreditProduct[]> {
    let params = new HttpParams();
    if (filters.q?.trim()) params = params.set('q', filters.q.trim());
    if (filters.family) params = params.set('family', filters.family);
    if (filters.active !== undefined) params = params.set('active', filters.active);
    return this.http.get<CreditProduct[]>(`${this.baseUrl}/types-credits`, { params });
  }
  creditProduct(code: string): Observable<CreditProduct> {
    return this.http.get<CreditProduct>(`${this.baseUrl}/types-credits/${encodeURIComponent(code)}`);
  }
  updateCreditProduct(code: string, request: Omit<CreditProduct, 'code' | 'version' | 'changedAt'> & { expectedVersion: number }): Observable<CreditProduct> {
    return this.http.put<CreditProduct>(`${this.baseUrl}/types-credits/${encodeURIComponent(code)}`, request);
  }
  requiredDocuments(code: string, active?: boolean): Observable<RequiredDocument[]> {
    let params = new HttpParams();
    if (active !== undefined) params = params.set('active', active);
    return this.http.get<RequiredDocument[]>(`${this.baseUrl}/types-credits/${encodeURIComponent(code)}/pieces-requises`, { params });
  }
  changeRequiredDocuments(code: string, changes: Array<{
    id: number | null; label: string; required: boolean; displayOrder: number; active: boolean; expectedVersion: number | null;
  }>): Observable<RequiredDocument[]> {
    return this.http.put<RequiredDocument[]>(`${this.baseUrl}/types-credits/${encodeURIComponent(code)}/pieces-requises`, changes);
  }
}
