import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../app.config';

export interface CreditRecord {
  id: number; reference: string; applicationReference: string; clientName?: string; principalAmount: number | string;
  annualRate: number | string; durationMonths: number; monthlyPayment: number | string;
  outstandingPrincipal: number | string; currency: string; disbursedOn: string; status: string;
}
export interface InstallmentRecord { number: number; dueDate: string; principalDue: number | string; interestDue: number | string; status: string; principalRemaining?: number | string; interestRemaining?: number | string; }
export interface ContractRecord { documentId: number; revision: number; sha256: string; generatedAt: string; }
export interface OtpChallenge { challengeId: string; expiresAt: string; deliveryMode: 'LOCAL_OUTBOX' | 'EMAIL'; }
export interface SignerStatus { signerType: string; signed: boolean; signedAt: string | null; }
export interface SignatureStatus { contractDocumentId: number; contractRevision: number; contractSha256: string; allSigned: boolean; signers: SignerStatus[]; }
export interface CreditRepaymentAllocation { installmentNumber: number; principalAmount: number; interestAmount: number; }
export interface RepaymentReceipt { id: number; creditReference: string; paymentReference: string; amount: number | string; paidAt: string; allocations: CreditRepaymentAllocation[]; }
export interface ClosedCredit { creditReference: string; status: string; outstandingPrincipal: number | string; }

@Injectable({ providedIn: 'root' })
export class CreditLifecycleApiService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_BASE_URL);
  contract(reference: string): Observable<ContractRecord> { return this.http.post<ContractRecord>(`${this.api}/dossiers/${encodeURIComponent(reference)}/contrat`, {}); }
  downloadContract(reference: string): Observable<Blob> { return this.http.get(`${this.api}/dossiers/${encodeURIComponent(reference)}/contrat`, { responseType: 'blob' }); }
  signatures(reference: string): Observable<SignatureStatus> { return this.http.get<SignatureStatus>(`${this.api}/dossiers/${encodeURIComponent(reference)}/signatures`); }
  issueOtp(reference: string, signer: string): Observable<OtpChallenge> { return this.http.post<OtpChallenge>(`${this.api}/dossiers/${encodeURIComponent(reference)}/signatures/${signer}/otp`, {}); }
  confirmStaff(challengeId: string, code: string): Observable<{ confirmed: boolean; allSigned: boolean; errorCode: string | null }> {
    return this.http.post<{ confirmed: boolean; allSigned: boolean; errorCode: string | null }>(`${this.api}/signatures/confirm`, { challengeId, code });
  }
  confirmClient(challengeId: string, code: string): Observable<{ confirmed: boolean; allSigned: boolean; errorCode: string | null }> {
    return this.http.post<{ confirmed: boolean; allSigned: boolean; errorCode: string | null }>(`${this.api}/signatures/client/confirm`, { challengeId, code });
  }
  putInPlace(reference: string, idempotencyKey: string): Observable<CreditRecord> {
    return this.http.post<CreditRecord>(`${this.api}/dossiers/${encodeURIComponent(reference)}/mise-en-place`, {}, { headers: { 'Idempotency-Key': idempotencyKey } });
  }
  credits(): Observable<CreditRecord[]> { return this.http.get<CreditRecord[]>(`${this.api}/credits`); }
  installments(reference: string): Observable<InstallmentRecord[]> { return this.http.get<InstallmentRecord[]>(`${this.api}/credits/${encodeURIComponent(reference)}/echeances`); }
  recordRepayment(reference: string, paymentReference: string, allocations: CreditRepaymentAllocation[]): Observable<RepaymentReceipt> {
    const amount = allocations.reduce((sum, value) => sum + Number(value.principalAmount) + Number(value.interestAmount), 0);
    return this.http.post<RepaymentReceipt>(`${this.api}/credits/${encodeURIComponent(reference)}/remboursements`, { paymentReference, amount: amount.toFixed(2), allocations });
  }
  closeCredit(reference: string): Observable<ClosedCredit> { return this.http.post<ClosedCredit>(`${this.api}/credits/${encodeURIComponent(reference)}/cloturer`, {}); }
}
