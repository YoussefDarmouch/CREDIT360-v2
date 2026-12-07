import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../app.config';
import { DossierDetail, DossierPage, DossierSummary } from './dossier-api.service';

export interface AnalysisDashboard { unassigned: number; assignedToMe: number; awaitingComplement: number; dossiersByStatus: Record<string, number>; }
export interface AnalysisSnapshot { id: number; revisionNumber: number; debtRatio: string; estimatedMonthlyPayment: string; repaymentCapacity: string; eligible: boolean; observations: string | null; completed: boolean; analyzedAt: string; }
export interface Complement { id: number; status: string; reason: string; responseText: string | null; requirementIds: number[]; requestedByUserId: number; requestedAt: string; respondedAt: string | null; }
export interface DecisionAuthorization { authorized: boolean; currentRole: string; requiredRole: string | null; minimumAmount: number | string | null; maximumAmount: number | string | null; reason: string; }
export interface DecisionGuaranteeRequirement { guaranteeId: number; securedAmount: number; }

@Injectable({ providedIn: 'root' })
export class AnalysisApiService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_BASE_URL);
  private readonly base = `${this.api}/analyses`;

  dashboard(): Observable<AnalysisDashboard> { return this.http.get<AnalysisDashboard>(`${this.base}/dashboard`); }
  queue(q = '', page = 0, size = 20): Observable<DossierPage<DossierSummary>> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (q.trim()) params = params.set('q', q.trim());
    return this.http.get<DossierPage<DossierSummary>>(`${this.base}/a-traiter`, { params });
  }
  mine(q = '', status = '', page = 0, size = 20): Observable<DossierPage<DossierSummary>> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (q.trim()) params = params.set('q', q.trim());
    if (status) params = params.set('status', status);
    return this.http.get<DossierPage<DossierSummary>>(`${this.base}/mes-dossiers`, { params });
  }
  get(reference: string): Observable<DossierDetail> { return this.http.get<DossierDetail>(`${this.base}/dossiers/${encodeURIComponent(reference)}`); }
  private options(version: string) { return { headers: { 'If-Match': `"${version}"` } }; }
  take(reference: string, version: string): Observable<DossierDetail> { return this.http.post<DossierDetail>(`${this.base}/dossiers/${encodeURIComponent(reference)}/prendre-en-charge`, null, this.options(version)); }
  release(reference: string, version: string): Observable<DossierDetail> { return this.http.post<DossierDetail>(`${this.base}/dossiers/${encodeURIComponent(reference)}/liberer`, null, this.options(version)); }
  analyze(reference: string, version: string, observations: string): Observable<DossierDetail> { return this.http.put<DossierDetail>(`${this.base}/dossiers/${encodeURIComponent(reference)}`, { observations }, this.options(version)); }
  complete(reference: string, version: string): Observable<DossierDetail> { return this.http.post<DossierDetail>(`${this.base}/dossiers/${encodeURIComponent(reference)}/terminer`, null, this.options(version)); }
  requestComplement(reference: string, version: string, reason: string, requirementIds: number[]): Observable<DossierDetail> {
    return this.http.post<DossierDetail>(`${this.base}/dossiers/${encodeURIComponent(reference)}/complements`, { reason, requirementIds }, this.options(version));
  }
  closeComplement(reference: string, id: number, version: string): Observable<DossierDetail> { return this.http.post<DossierDetail>(`${this.base}/dossiers/${encodeURIComponent(reference)}/complements/${id}/cloturer`, null, this.options(version)); }
  authorization(reference: string): Observable<DecisionAuthorization> { return this.http.get<DecisionAuthorization>(`${this.base}/dossiers/${encodeURIComponent(reference)}/habilitations`); }
  decide(reference: string, version: string, type: 'valider' | 'refuser', body: { approvedAmount?: number; approvedDurationMonths?: number; approvedAnnualRate?: number; reason?: string; requiredGuarantees?: DecisionGuaranteeRequirement[] }): Observable<DossierDetail> {
    return this.http.post<DossierDetail>(`${this.base}/dossiers/${encodeURIComponent(reference)}/decisions/${type}`, body, this.options(version));
  }
  escalate(reference: string, version: string): Observable<DossierDetail> { return this.http.post<DossierDetail>(`${this.base}/dossiers/${encodeURIComponent(reference)}/decisions/escalader`, null, this.options(version)); }
}
