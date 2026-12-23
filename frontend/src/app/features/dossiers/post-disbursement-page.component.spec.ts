import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute } from '@angular/router';
import { API_BASE_URL } from '../../app.config';
import { AuthService } from '../../core/auth/auth.service';
import { PostDisbursementPageComponent } from './post-disbursement-page.component';

describe('PostDisbursementPageComponent',()=>{
  let fixture:ComponentFixture<PostDisbursementPageComponent>; let http:HttpTestingController;
  const routeData:{section:string}={section:'impayes'};
  const setRole = (role: 'conseiller' | 'analyste' | 'responsable' | 'administrateur') => Object.defineProperty(TestBed.inject(AuthService), 'user', { configurable: true, value: { role } });
  beforeEach(async()=>{
    routeData.section='impayes';
    await TestBed.configureTestingModule({imports:[PostDisbursementPageComponent],providers:[provideHttpClient(),provideHttpClientTesting(),{provide:API_BASE_URL,useValue:'http://test/api/v1'},{provide:ActivatedRoute,useValue:{snapshot:{data:routeData}}},{provide:AuthService,useValue:{hasPermission:()=>true}}]}).compileComponents();
    fixture=TestBed.createComponent(PostDisbursementPageComponent);http=TestBed.inject(HttpTestingController);
  });
  afterEach(()=>http.verify());
  it('renders real overdue installment response and completes loading state',()=>{
    fixture.detectChanges();
    http.expectOne('http://test/api/v1/impayes?includeClosed=false').flush([{id:null,installmentId:45,installmentNumber:2,creditReference:'CRD-2',applicationReference:'APP-2',clientName:'Client de test',dueDate:'2026-11-15',daysLate:21,level:'RETARD',status:'SANS_ALERTE',principalRemaining:500,interestRemaining:20,actions:[]}]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Client de test');
    expect(fixture.nativeElement.textContent).toContain('21 jour(s)');
    expect(fixture.nativeElement.textContent).toContain('500.00');
    expect(fixture.nativeElement.querySelector('[role="status"]')).toBeNull();
  });

  it('selects API-backed credit and same-client dossier, renders remaining instalments and submits explicit allocations',()=>{
    setRole('responsable');
    routeData.section='recharges';
    fixture.detectChanges();
    http.expectOne('http://test/api/v1/recharges').flush([]);
    http.expectOne('http://test/api/v1/recharges/credits').flush([{reference:'CRD-1',applicationReference:'APP-OLD',clientName:'Client A',outstandingPrincipal:500,currency:'MAD'}]);
    fixture.componentInstance.openOperation('topup');
    fixture.componentInstance.onTopUpCreditChange('CRD-1');
    http.expectOne('http://test/api/v1/recharges/CRD-1/echeances').flush([{installmentNumber:1,dueDate:'2026-12-01',principalRemaining:500,interestRemaining:25}]);
    http.expectOne('http://test/api/v1/recharges/CRD-1/dossiers-eligibles').flush([{reference:'APP-NEW',clientName:'Client A',productLabel:'Automobile démo',requestedAmount:1000,durationMonths:12}]);
    fixture.detectChanges();
    const text=fixture.nativeElement.textContent as string;
    expect(text).toContain('Client A');
    expect(text).toContain('Principal restant');
    expect(text).toContain('Solde à régulariser');
    expect(fixture.componentInstance.outstandingSettlementBalance).toBe(525);
    expect(text).not.toContain('JSON');
    expect(fixture.nativeElement.querySelector('input[placeholder*="installmentNumber"]')).toBeNull();

    fixture.componentInstance.selectedTopUpApplication='APP-NEW';
    fixture.componentInstance.topUpFees=100;
    fixture.componentInstance.topUpInsurance=50;
    fixture.componentInstance.allocations[1]={principalAmount:500,interestAmount:25};
    expect(fixture.componentInstance.topUpFormValid).toBeTrue();
    fixture.componentInstance.simulateTopUp();
    const simulation=http.expectOne('http://test/api/v1/recharges/simuler');
    expect(simulation.request.body).toEqual({creditReference:'CRD-1',newApplicationReference:'APP-NEW',newFinancingAmount:1000,feesAmount:100,insuranceAmount:50,settlementAllocations:[{installmentNumber:1,principalAmount:500,interestAmount:25}]});
    simulation.flush({newFinancingAmount:1000,settlementAmount:525,feesAmount:100,insuranceAmount:50,netAmount:325,currencyCode:'MAD'});
    expect(fixture.componentInstance.topUpSimulation?.netAmount).toBe(325);
    fixture.componentInstance.requestTopUp();
    const create=http.expectOne('http://test/api/v1/recharges');
    expect(create.request.method).toBe('POST');
    expect(create.request.body.settlementAllocations).toEqual([{installmentNumber:1,principalAmount:500,interestAmount:25}]);
    create.flush({id:8,reference:'TOP-8',existingCreditReference:'CRD-1',newApplicationReference:'APP-NEW',outstandingBalanceSnapshot:500,newFinancingAmount:1000,feesAmount:100,insuranceAmount:50,status:'EN_ATTENTE',requestedByUserId:3,decidedByUserId:null,createdAt:'2026-12-06T00:00:00Z',decidedAt:null});
    http.expectOne('http://test/api/v1/recharges').flush([]);
    http.expectOne('http://test/api/v1/recharges/credits').flush([]);
  });

  it('shows required recharge fields in French when calculation is attempted incomplete',()=>{
    setRole('responsable');
    routeData.section='recharges';
    fixture.detectChanges();
    http.expectOne('http://test/api/v1/recharges').flush([]);
    http.expectOne('http://test/api/v1/recharges/credits').flush([]);
    fixture.componentInstance.openOperation('topup');
    fixture.componentInstance.simulateTopUp();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Sélectionnez un crédit existant.');
    expect(fixture.nativeElement.textContent).toContain('Sélectionnez le crédit à recharger.');
    expect(fixture.nativeElement.textContent).not.toContain('JSON');
  });

  it('uses API-backed choices for guarantees and only insurance-consent documents without manual identifiers',()=>{
    setRole('conseiller');
    routeData.section='mainlevees';
    fixture.detectChanges();
    http.expectOne('http://test/api/v1/mainlevees').flush([]);
    http.expectOne('http://test/api/v1/mainlevees/credits').flush([{reference:'CRD-SETTLED',applicationReference:'APP-1',clientName:'Client A'}]);
    fixture.componentInstance.openOperation('release-request');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('input[placeholder*="collateralId"]')).toBeNull();
    fixture.componentInstance.onReleaseCreditChange('CRD-SETTLED');
    http.expectOne('http://test/api/v1/credits/CRD-SETTLED/garanties').flush([{id:17,creditReference:'CRD-SETTLED',collateralType:'HYPOTHEQUE',description:'Bien de démonstration',status:'ACTIVE'}]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Bien de démonstration');

    fixture.destroy();
    routeData.section='assurances';
    fixture=TestBed.createComponent(PostDisbursementPageComponent); http=TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('http://test/api/v1/assurances/credits').flush([]);
    http.expectOne('http://test/api/v1/assurances/types').flush([]);
    http.expectOne('http://test/api/v1/assurances').flush([{id:3,reference:'INS-3',applicationReference:'APP-1',creditReference:'CRD-1',insuranceType:'DEMO',insuredCapital:1000,annualPremiumRate:2,monthlyPremium:1.67,status:'PROPOSEE',insurerName:null,subscribedAt:null,effectiveOn:null}]);
    http.expectOne('http://test/api/v1/assurances/INS-3/documents').flush([{fileId:'2d6db70c-3ec3-4f15-a9ec-2c79137d7ef1',originalName:'consentement.pdf',documentType:'CONSENTEMENT_ASSURANCE',uploadedAt:'2026-12-06T00:00:00Z'}]);
    fixture.componentInstance.openOperation('insurance-consent',fixture.componentInstance.insurances[0]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Document à rattacher');
    expect(fixture.componentInstance.consentSelections['INS-3']).toBe('2d6db70c-3ec3-4f15-a9ec-2c79137d7ef1');
    expect(fixture.nativeElement.querySelector('input[placeholder*="UUID"], input[placeholder*="fileId"]')).toBeNull();
  });

  it('uploads the signed insurance consent for its proposal before subscribing',()=>{
    setRole('conseiller');
    routeData.section='assurances';
    fixture.detectChanges();
    http.expectOne('http://test/api/v1/assurances/credits').flush([]);
    http.expectOne('http://test/api/v1/assurances/types').flush([]);
    const insurance={id:9,reference:'INS-9',applicationReference:'APP-9',creditReference:'CRD-9',insuranceType:'DEMO',insuredCapital:50000,annualPremiumRate:2,monthlyPremium:83.33,status:'PROPOSEE',insurerName:null,subscribedAt:null,effectiveOn:null};
    http.expectOne('http://test/api/v1/assurances').flush([insurance]);
    http.expectOne('http://test/api/v1/assurances/INS-9/documents').flush([]);
    fixture.componentInstance.openOperation('insurance-consent',insurance);
    const file=new File(['%PDF-1.7 signed consent'], 'consentement-assurance.pdf', {type:'application/pdf'});
    const input={files:[file],value:'C:\\fakepath\\consentement-assurance.pdf'} as unknown as HTMLInputElement;
    fixture.componentInstance.uploadConsent(insurance,{target:input} as unknown as Event);
    const upload=http.expectOne('http://test/api/v1/assurances/INS-9/consentement');
    expect(upload.request.method).toBe('POST');
    expect(upload.request.body instanceof FormData).toBeTrue();
    upload.flush({fileId:'8d6db70c-3ec3-4f15-a9ec-2c79137d7ef1',originalName:'consentement-assurance.pdf',documentType:'CONSENTEMENT_ASSURANCE',uploadedAt:'2026-12-07T00:00:00Z'});
    expect(fixture.componentInstance.consentSelections['INS-9']).toBe('8d6db70c-3ec3-4f15-a9ec-2c79137d7ef1');
    fixture.componentInstance.subscribe(insurance);
    const subscription=http.expectOne('http://test/api/v1/assurances/INS-9/souscrire');
    expect(subscription.request.body).toEqual({consentFileId:'8d6db70c-3ec3-4f15-a9ec-2c79137d7ef1'});
    subscription.flush({...insurance,status:'SOUSCRITE'});
    http.expectOne('http://test/api/v1/assurances/credits').flush([]);
    http.expectOne('http://test/api/v1/assurances/types').flush([]);
    http.expectOne('http://test/api/v1/assurances').flush([]);
  });

  it('keeps a proposed insurance read-only for the analyst even if mutation UC-055 is present',()=>{
    setRole('analyste');
    routeData.section='assurances';
    fixture.detectChanges();
    http.expectOne('http://test/api/v1/assurances/credits').flush([]);
    http.expectOne('http://test/api/v1/assurances/types').flush([]);
    http.expectOne('http://test/api/v1/assurances').flush([{id:4,reference:'INS-4',applicationReference:'APP-2',creditReference:'CRD-2',insuranceType:'DEMO',insuredCapital:1000,annualPremiumRate:2,monthlyPremium:1.67,status:'PROPOSEE',insurerName:null,subscribedAt:null,effectiveOn:null}]);
    http.expectOne('http://test/api/v1/assurances/INS-4/documents').flush([{fileId:'3d6db70c-3ec3-4f15-a9ec-2c79137d7ef1',originalName:'consentement.pdf',documentType:'CONSENTEMENT_ASSURANCE',uploadedAt:'2026-12-06T00:00:00Z'}]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Contrats d’assurance');
    expect(fixture.nativeElement.textContent).toContain('CRD-2');
    expect(fixture.nativeElement.textContent).not.toContain('Document de consentement');
    expect(fixture.nativeElement.textContent).not.toContain('Enregistrer le consentement et souscrire');
  });
});
