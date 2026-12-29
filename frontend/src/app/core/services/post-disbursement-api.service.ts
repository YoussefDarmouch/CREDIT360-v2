import { HttpClient, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../app.config';

export interface SettlementAllocation { installmentNumber: number; principalAmount: number; interestAmount: number; }
export interface Delinquency { id: number | null; installmentId: number; installmentNumber: number; creditReference: string; applicationReference: string; clientName: string; dueDate: string; daysLate: number; level: string; status: string; principalRemaining: number; interestRemaining: number; actions: { id:number; type?:string; actionType?:string; reason:string; occurredAt:string }[]; }
export interface TopUp { id:number; reference:string; existingCreditReference:string; newApplicationReference:string; outstandingBalanceSnapshot:number; newFinancingAmount:number; feesAmount:number; insuranceAmount:number; status:string; requestedByUserId:number; decidedByUserId:number|null; createdAt:string; decidedAt:string|null; settlementAllocations?:SettlementAllocation[]; }
export interface TopUpSimulationResult { newFinancingAmount:number; settlementAmount:number; feesAmount:number; insuranceAmount:number; netAmount:number; currencyCode:string; }
export interface CreditInsurance { id:number; reference:string; applicationReference:string; creditReference:string|null; insuranceType:string; insuredCapital:number; annualPremiumRate:number; monthlyPremium:number; status:string; insurerName:string|null; subscribedAt:string|null; effectiveOn:string|null; }
export interface InsuranceRate { insuranceType:string; displayName:string; annualPremiumRate:number; active:boolean; version:string; }
export interface DeleteInsuranceRateResult { deleted:boolean; deactivationSuggested:boolean; message:string; }
export interface ReleaseRequest { id:number; reference:string; collateralId:number; creditReference:string; status:string; reason:string|null; createdAt:string; decidedAt:string|null; deliveredAt:string|null; certificateAvailable:boolean; triggerSource:string; radiationStatus:string; radiationReference:string|null; radiationOn:string|null; clientName?:string; collateralType?:string; collateralDescription?:string; collateralStatus?:string; }
export interface TopUpCreditOption { reference:string; applicationReference:string; clientName:string; outstandingPrincipal:number; currency:string; }
export interface TopUpInstallment { installmentNumber:number; dueDate:string; principalRemaining:number; interestRemaining:number; }
export interface TopUpApplicationOption { reference:string; clientName:string; productLabel:string; requestedAmount:number; durationMonths:number; }
export interface ReleaseCreditOption { reference:string; applicationReference:string; clientName:string; }
export interface CollateralOption { id:number; creditReference:string; collateralType:string; description:string; status:string; }
export interface InsuranceCreditOption { reference:string; applicationReference:string; clientName:string; outstandingPrincipal:number; currency:string; }
export interface InsuranceTypeOption { insuranceType:string; displayName:string; annualPremiumRate:number; }
export interface ConsentDocumentOption { fileId:string; originalName:string; documentType:string; uploadedAt:string; }
export interface PostTopUpRequest { creditReference:string; newApplicationReference:string; newFinancingAmount:number; feesAmount:number; insuranceAmount:number; settlementAllocations:SettlementAllocation[]; }

@Injectable({providedIn:'root'})
export class PostDisbursementApiService {
  private readonly http=inject(HttpClient); private readonly base=inject(API_BASE_URL);
  delinquencies(includeClosed=false):Observable<Delinquency[]>{return this.http.get<Delinquency[]>(`${this.base}/impayes`,{params:{includeClosed}});}
  collectionAction(id:number,actionType:string,reason:string):Observable<unknown>{return this.http.post(`${this.base}/impayes/${id}/actions`,{actionType,reason});}
  collectionActionDocument(actionId:number):Observable<Blob>{return this.http.get(`${this.base}/impayes/actions/${actionId}/document`,{responseType:'blob'});}
  topUps():Observable<TopUp[]>{return this.http.get<TopUp[]>(`${this.base}/recharges`);}
  topUpCredits():Observable<TopUpCreditOption[]>{return this.http.get<TopUpCreditOption[]>(`${this.base}/recharges/credits`);}
  topUpInstallments(creditReference:string):Observable<TopUpInstallment[]>{return this.http.get<TopUpInstallment[]>(`${this.base}/recharges/${encodeURIComponent(creditReference)}/echeances`);}
  eligibleApplications(creditReference:string):Observable<TopUpApplicationOption[]>{return this.http.get<TopUpApplicationOption[]>(`${this.base}/recharges/${encodeURIComponent(creditReference)}/dossiers-eligibles`);}
  requestTopUp(body:PostTopUpRequest):Observable<TopUp>{return this.http.post<TopUp>(`${this.base}/recharges`,body);}
  decideTopUp(reference:string,approve:boolean,reason:string):Observable<TopUp>{return this.http.post<TopUp>(`${this.base}/recharges/${encodeURIComponent(reference)}/${approve?'valider':'refuser'}`,{reason});}
  executeTopUp(reference:string):Observable<unknown>{return this.http.post(`${this.base}/recharges/${encodeURIComponent(reference)}/executer`,{});}
  simulateTopUp(body:{creditReference:string;newFinancingAmount:number;feesAmount:number;insuranceAmount:number;settlementAllocations:SettlementAllocation[]}):Observable<TopUpSimulationResult>{return this.http.post<TopUpSimulationResult>(`${this.base}/recharges/simuler`,body);}
  releases():Observable<ReleaseRequest[]>{return this.http.get<ReleaseRequest[]>(`${this.base}/mainlevees`);}
  releaseCredits():Observable<ReleaseCreditOption[]>{return this.http.get<ReleaseCreditOption[]>(`${this.base}/mainlevees/credits`);}
  requestRelease(collateralId:number,reason:string):Observable<ReleaseRequest>{return this.http.post<ReleaseRequest>(`${this.base}/mainlevees`,{collateralId,reason});}
  collaterals(creditReference:string):Observable<CollateralOption[]>{return this.http.get<CollateralOption[]>(`${this.base}/credits/${encodeURIComponent(creditReference)}/garanties`);}
  decideRelease(reference:string,approve:boolean,reason:string):Observable<ReleaseRequest>{return this.http.post<ReleaseRequest>(`${this.base}/mainlevees/${encodeURIComponent(reference)}/${approve?'valider':'refuser'}`,{reason});}
  deliverRelease(reference:string):Observable<ReleaseRequest>{return this.http.post<ReleaseRequest>(`${this.base}/mainlevees/${encodeURIComponent(reference)}/delivrer`,{});}
  recordRadiation(reference:string,radiationReference:string,radiationDate:string,file:File):Observable<ReleaseRequest>{const body=new FormData();body.append('radiationReference',radiationReference);body.append('radiationDate',radiationDate);body.append('file',file,file.name);return this.http.put<ReleaseRequest>(`${this.base}/mainlevees/${encodeURIComponent(reference)}/radiation`,body);}
  releaseCertificate(reference:string):Observable<Blob>{return this.http.get(`${this.base}/mainlevees/${encodeURIComponent(reference)}/certificat`,{responseType:'blob'});}
  insurances():Observable<CreditInsurance[]>{return this.http.get<CreditInsurance[]>(`${this.base}/assurances`);}
  insuranceCredits():Observable<InsuranceCreditOption[]>{return this.http.get<InsuranceCreditOption[]>(`${this.base}/assurances/credits`);}
  insuranceTypes():Observable<InsuranceTypeOption[]>{return this.http.get<InsuranceTypeOption[]>(`${this.base}/assurances/types`);}
  consentDocuments(reference:string):Observable<ConsentDocumentOption[]>{return this.http.get<ConsentDocumentOption[]>(`${this.base}/assurances/${encodeURIComponent(reference)}/documents`);}
  uploadInsuranceConsent(reference:string,file:File):Observable<ConsentDocumentOption>{const form=new FormData();form.append('file',file);return this.http.post<ConsentDocumentOption>(`${this.base}/assurances/${encodeURIComponent(reference)}/consentement`,form);}
  proposeInsurance(creditReference:string,insuranceType:string,insuredCapital:number):Observable<CreditInsurance>{return this.http.post<CreditInsurance>(`${this.base}/assurances`,{creditReference,insuranceType,insuredCapital});}
  subscribeInsurance(reference:string,consentFileId:string):Observable<CreditInsurance>{return this.http.post<CreditInsurance>(`${this.base}/assurances/${encodeURIComponent(reference)}/souscrire`,{consentFileId});}
  activateInsurance(reference:string):Observable<CreditInsurance>{return this.http.post<CreditInsurance>(`${this.base}/assurances/${encodeURIComponent(reference)}/activer`,{});}
  cancelInsurance(reference:string,reason:string):Observable<CreditInsurance>{return this.http.post<CreditInsurance>(`${this.base}/assurances/${encodeURIComponent(reference)}/resilier`,{reason});}
  insuranceRates():Observable<InsuranceRate[]>{return this.http.get<InsuranceRate[]>(`${this.base}/admin/insurance-rates`);}
  saveInsuranceRate(type:string,body:{displayName:string;annualPremiumRate:number;active:boolean},version?:string):Observable<InsuranceRate>{const headers=version?new HttpHeaders({'If-Match':`"${version}"` }):undefined;return this.http.put<InsuranceRate>(`${this.base}/admin/insurance-rates/${encodeURIComponent(type)}`,body,{headers});}
  deleteInsuranceRate(type:string,version:string):Observable<DeleteInsuranceRateResult>{return this.http.delete<DeleteInsuranceRateResult>(`${this.base}/admin/insurance-rates/${encodeURIComponent(type)}`,{headers:new HttpHeaders({'If-Match':`"${version}"`})});}
}
