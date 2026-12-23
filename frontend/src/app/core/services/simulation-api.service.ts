import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../app.config';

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
}

export interface SimulationInput {
  productCode: string;
  clientId: number | null;
  principalAmount: number;
  durationMonths: number;
  monthlyIncome: number;
  monthlyCharges: number;
}

export interface SimulationRecord {
  id: number;
  applicationId?: number | null;
  clientId: number | null;
  productCode: string;
  productLabel: string;
  principalAmount: string;
  durationMonths: number;
  annualRate: string;
  monthlyIncome: string;
  monthlyCharges: string;
  monthlyPayment: string;
  totalCost: string;
  interestCost: string;
  debtRatio: string;
  eligible: boolean;
  ineligibilityReason: string | null;
  createdAt: string;
}

export interface SimulationPage {
  content: SimulationRecord[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

@Injectable({ providedIn: 'root' })
export class SimulationApiService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_BASE_URL);

  activeProducts(): Observable<CreditProduct[]> {
    return this.http.get<CreditProduct[]>(`${this.api}/types-credits`);
  }

  history(page = 0, size = 20): Observable<SimulationPage> {
    return this.http.get<SimulationPage>(`${this.api}/simulations`, { params: { page, size } });
  }

  get(simulationId: number): Observable<SimulationRecord> {
    return this.http.get<SimulationRecord>(`${this.api}/simulations/${simulationId}`);
  }

  create(input: SimulationInput): Observable<SimulationRecord> {
    return this.http.post<SimulationRecord>(`${this.api}/simulations`, input);
  }
}
