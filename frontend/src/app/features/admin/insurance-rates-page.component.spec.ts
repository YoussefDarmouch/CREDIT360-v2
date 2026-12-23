import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { InsuranceRate, PostDisbursementApiService } from '../../core/services/post-disbursement-api.service';
import { InsuranceRatesPageComponent } from './insurance-rates-page.component';

describe('InsuranceRatesPageComponent', () => {
  let fixture: ComponentFixture<InsuranceRatesPageComponent>;
  let api: jasmine.SpyObj<PostDisbursementApiService>;
  const activeRate: InsuranceRate = {
    insuranceType: 'DEMO', displayName: 'Assurance démo', annualPremiumRate: 3.5, active: true, version: 'v1',
  };

  beforeEach(async () => {
    api = jasmine.createSpyObj<PostDisbursementApiService>('PostDisbursementApiService', [
      'insuranceRates', 'saveInsuranceRate', 'deleteInsuranceRate',
    ]);
    api.insuranceRates.and.returnValue(of([activeRate]));
    api.saveInsuranceRate.and.returnValue(of({ ...activeRate, version: 'v2' }));
    api.deleteInsuranceRate.and.returnValue(of({ deleted: false, deactivationSuggested: true, message: 'Taux déjà utilisé par une assurance.' }));
    await TestBed.configureTestingModule({
      imports: [InsuranceRatesPageComponent],
      providers: [{ provide: PostDisbursementApiService, useValue: api }],
    }).compileComponents();
    fixture = TestBed.createComponent(InsuranceRatesPageComponent);
    fixture.detectChanges();
  });

  it('proposes deactivation only when the backend reports existing insurance usage', () => {
    api.insuranceRates.and.returnValue(of([{ ...activeRate, active: false, version: 'v2' }]));
    api.saveInsuranceRate.and.returnValue(of({ ...activeRate, active: false, version: 'v2' }));

    (fixture.nativeElement.querySelector('button.danger') as HTMLButtonElement).click();
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button.confirm') as HTMLButtonElement).click();
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button.confirm') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(api.deleteInsuranceRate).toHaveBeenCalledWith('DEMO', 'v1');
    expect(api.saveInsuranceRate).toHaveBeenCalledWith('DEMO', {
      displayName: 'Assurance démo', annualPremiumRate: 3.5, active: false,
    }, 'v1');
    expect(fixture.nativeElement.textContent).toContain('Désactivé');
    expect(fixture.nativeElement.textContent).toContain('le taux est utilisé par une assurance');
  });

  it('physically removes a never-used rate even when its configuration history is retained', () => {
    api.deleteInsuranceRate.and.returnValue(of({ deleted: true, deactivationSuggested: false, message: 'Taux supprimé.' }));
    api.insuranceRates.and.returnValue(of([]));

    (fixture.nativeElement.querySelector('button.danger') as HTMLButtonElement).click();
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button.confirm') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(api.deleteInsuranceRate).toHaveBeenCalledWith('DEMO', 'v1');
    expect(api.saveInsuranceRate).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Taux supprimé.');
    expect(fixture.nativeElement.textContent).toContain('Aucun type d’assurance configuré.');
  });

  it('reactivates a disabled rate through the versioned, confirmed update API', () => {
    const disabled = { ...activeRate, active: false, version: 'v4' };
    api.insuranceRates.and.returnValue(of([disabled]));
    api.saveInsuranceRate.and.returnValue(of({ ...disabled, active: true, version: 'v5' }));
    fixture.componentInstance.load();
    fixture.detectChanges();

    const buttons = fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>;
    const button = Array.from(buttons).find(item => item.textContent?.trim() === 'Réactiver')!;
    button.click();
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button.confirm') as HTMLButtonElement).click();

    expect(api.saveInsuranceRate).toHaveBeenCalledWith('DEMO', {
      displayName: 'Assurance démo', annualPremiumRate: 3.5, active: true,
    }, 'v4');
  });

  it('creates a rate and edits it with the current version', () => {
    fixture.componentInstance.type = 'NEW_RATE';
    fixture.componentInstance.name = 'Nouvelle assurance';
    fixture.componentInstance.rate = 2.25;
    api.saveInsuranceRate.and.returnValue(of({
      insuranceType: 'NEW_RATE', displayName: 'Nouvelle assurance', annualPremiumRate: 2.25, active: true, version: 'v1',
    }));
    fixture.componentInstance.save();

    expect(api.saveInsuranceRate).toHaveBeenCalledWith('NEW_RATE', {
      displayName: 'Nouvelle assurance', annualPremiumRate: 2.25, active: true,
    }, undefined);

    fixture.componentInstance.edit(activeRate);
    fixture.componentInstance.name = 'Assurance modifiée';
    api.saveInsuranceRate.and.returnValue(of({ ...activeRate, displayName: 'Assurance modifiée', version: 'v2' }));
    fixture.componentInstance.save();
    expect(api.saveInsuranceRate).toHaveBeenCalledWith('DEMO', {
      displayName: 'Assurance modifiée', annualPremiumRate: 3.5, active: true,
    }, 'v1');
  });
});
