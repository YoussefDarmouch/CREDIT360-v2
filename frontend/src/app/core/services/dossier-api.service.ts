import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../app.config';

export interface DossierPage<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface DossierSummary {
  id: number;
  reference: string;
  clientId: number;
  clientName: string;
  productCode: string;
  productLabel: string;
  status: string;
  requestedAmount: number | string;
  durationMonths: number;
  createdAt: string;
  updatedAt: string;
}

export interface DossierDocument {
  id: number;
  requirementId: number;
  originalName: string;
  mediaType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface DossierRequirement {
  id: number;
  label: string;
  required: boolean;
  complete: boolean;
  documents: DossierDocument[];
}

export interface DossierDetail {
  id: number;
  reference: string;
  status: string;
  assignedAnalystUserId: number | null;
  client: { id: number; firstName: string; lastName: string; nationalId: string };
  productCode: string;
  productLabel: string;
  productFamily: string;
  requestedAmount: number | string;
  durationMonths: number;
  monthlyIncome: number | string;
  monthlyCharges: number | string;
  annualRate: number | string;
  minAmount: number | string;
  maxAmount: number | string;
  minDurationMonths: number;
  maxDurationMonths: number;
  productVersion: number;
  createdAt: string;
  updatedAt: string;
  version: string;
  complete: boolean;
  missingRequiredRequirementIds: number[];
  requirements: DossierRequirement[];
  analyses: { id: number; revisionNumber: number; debtRatio: string; estimatedMonthlyPayment: string; repaymentCapacity: string; eligible: boolean; observations: string | null; completed: boolean; analyzedAt: string }[];
  complements: { id: number; status: string; reason: string; responseText: string | null; requirementIds: number[]; requestedByUserId: number; requestedAt: string; respondedAt: string | null }[];
  decisions: { id: number; type: string; reason: string | null; approvedAmount: string | null; approvedDurationMonths: number | null; approvedAnnualRate: string | null; authorizationSnapshotAmount: string; currencyCode: string; decidedByUserId: number; decidedAt: string }[];
  statusHistory: { oldStatus: string | null; newStatus: string; actionCode: string; comment: string | null; actorUserId: number; occurredAt: string }[];
}

export interface DossierDashboard {
  accessibleClients: number;
  totalApplications: number;
  applicationsByStatus: Record<string, number>;
  recentlyUpdated: DossierSummary[];
}

@Injectable({ providedIn: 'root' })
export class DossierApiService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_BASE_URL);
  private readonly base = `${this.api}/dossiers`;

  dashboard(): Observable<DossierDashboard> {
    return this.http.get<DossierDashboard>(`${this.api}/dashboard`);
  }

  list(q = '', status = '', page = 0, size = 20): Observable<DossierPage<DossierSummary>> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (q.trim()) params = params.set('q', q.trim());
    if (status) params = params.set('status', status);
    return this.http.get<DossierPage<DossierSummary>>(this.base, { params });
  }

  get(reference: string): Observable<DossierDetail> {
    return this.http.get<DossierDetail>(`${this.base}/${encodeURIComponent(reference)}`);
  }

  create(clientId: number, simulationId: number, guarantees: { type: 'HYPOTHEQUE' | 'GAGE'; designation: string }[] = []): Observable<DossierDetail> {
    return this.http.post<DossierDetail>(this.base, { clientId, simulationId, guarantees });
  }

  update(reference: string, version: string, values: Pick<DossierDetail,
    'requestedAmount' | 'durationMonths' | 'monthlyIncome' | 'monthlyCharges'>): Observable<DossierDetail> {
    return this.http.patch<DossierDetail>(`${this.base}/${encodeURIComponent(reference)}`, values, {
      headers: { 'If-Match': `"${version}"` },
    });
  }

  upload(reference: string, version: string, requirementId: number, file: File): Observable<DossierDetail> {
    const body = new FormData();
    body.append('file', file, file.name);
    return this.http.post<DossierDetail>(`${this.base}/${encodeURIComponent(reference)}/pieces`, body, {
      params: { requirementId }, headers: { 'If-Match': `"${version}"` },
    });
  }

  removeDocument(reference: string, version: string, documentId: number): Observable<DossierDetail> {
    return this.http.delete<DossierDetail>(`${this.base}/${encodeURIComponent(reference)}/pieces/${documentId}`, {
      headers: { 'If-Match': `"${version}"` },
    });
  }

  submit(reference: string, version: string): Observable<DossierDetail> {
    return this.http.post<DossierDetail>(`${this.base}/${encodeURIComponent(reference)}/soumettre`, null, {
      headers: { 'If-Match': `"${version}"` },
    });
  }

  cancel(reference: string, version: string, reason: string): Observable<DossierDetail> {
    return this.http.post<DossierDetail>(`${this.base}/${encodeURIComponent(reference)}/annuler`, { reason }, {
      headers: { 'If-Match': `"${version}"` },
    });
  }

  exportReport(type: 'dossiers' | 'credits', status = '', q = '', format: 'csv' | 'xlsx' = 'csv'): Observable<Blob> {
    let params = new HttpParams().set('type', type).set('format', format);
    if (status) params = params.set('status', status);
    if (q.trim()) params = params.set('q', q.trim());
    return this.http.get(`${this.api}/rapports/export`, { params, responseType: 'blob' });
  }

  respondComplement(reference: string, complementId: number, responseText: string): Observable<DossierDetail> {
    return this.http.post<DossierDetail>(`${this.base}/${encodeURIComponent(reference)}/complements/${complementId}/repondre`, { responseText });
  }

  documentUrl(reference: string, documentId: number): string {
    return `${this.base}/${encodeURIComponent(reference)}/pieces/${documentId}/contenu`;
  }

  summary(): Observable<Record<string, number>> {
    return this.http.get<Record<string, number>>(`${this.base}/summary`);
  }

  download(reference: string, documentId: number): Observable<Blob> {
    return this.http.get(this.documentUrl(reference, documentId), { responseType: 'blob' });
  }
}
