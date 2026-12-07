import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../app.config';

export interface ClientRecord {
  id: number;
  nationalId: string;
  firstName: string;
  lastName: string;
  birthDate: string | null;
  maritalStatus: MaritalStatus | null;
  dependentsCount: number | null;
  phone: string;
  email: string | null;
  address: string;
  city: string | null;
  country: string | null;
  employmentStatus: EmploymentStatus | null;
  profession: string | null;
  createdAt: string;
  updatedAt: string;
  version: string;
}

export type MaritalStatus = 'CELIBATAIRE' | 'MARIE' | 'DIVORCE' | 'VEUF';
export type EmploymentStatus = 'SALARIE' | 'FONCTIONNAIRE' | 'INDEPENDANT' | 'COMMERCANT'
  | 'PROFESSION_LIBERALE' | 'RETRAITE' | 'SANS_EMPLOI' | 'AUTRE';

export interface ClientPage {
  content: ClientRecord[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface CreateClientInput {
  nationalId: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  maritalStatus: MaritalStatus | null;
  dependentsCount: number | null;
  phone: string;
  email: string | null;
  address: string;
  city: string;
  country: string;
  employmentStatus: EmploymentStatus;
  profession: string | null;
}

export interface UpdateClientInput {
  phone: string;
  email: string | null;
  address: string;
  profession: string | null;
  birthDate: string | null;
  maritalStatus: MaritalStatus | null;
  dependentsCount: number | null;
  city: string | null;
  country: string | null;
  employmentStatus: EmploymentStatus | '' | null;
}

@Injectable({ providedIn: 'root' })
export class ClientApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${inject(API_BASE_URL)}/clients`;

  search(q: string, page = 0, size = 20): Observable<ClientPage> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (q.trim()) params = params.set('q', q.trim());
    return this.http.get<ClientPage>(this.baseUrl, { params });
  }

  get(id: number): Observable<ClientRecord> {
    return this.http.get<ClientRecord>(`${this.baseUrl}/${id}`);
  }

  create(input: CreateClientInput): Observable<ClientRecord> {
    return this.http.post<ClientRecord>(this.baseUrl, input);
  }

  update(id: number, version: string, input: UpdateClientInput): Observable<ClientRecord> {
    return this.http.patch<ClientRecord>(`${this.baseUrl}/${id}`, input, {
      headers: { 'If-Match': `"${version}"` },
    });
  }
}
