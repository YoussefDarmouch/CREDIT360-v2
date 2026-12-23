import { TestBed } from '@angular/core/testing';
import { UiFoundationDemoComponent } from './ui-foundation-demo.component';

describe('UI foundation isolated demo',()=>{
 it('renders only demonstration fixtures and the shared components',async()=>{
  await TestBed.configureTestingModule({imports:[UiFoundationDemoComponent]}).compileComponents();
  const fixture=TestBed.createComponent(UiFoundationDemoComponent);fixture.detectChanges();const element:HTMLElement=fixture.nativeElement;
  expect(element.textContent).toContain('Données fictives de démonstration uniquement');
  expect(element.querySelector('c360-data-table')).not.toBeNull();expect(element.querySelector('c360-detail-tabs')).not.toBeNull();
  expect(element.querySelector('c360-history-timeline')).not.toBeNull();expect(element.textContent).toContain('Notification persistante');expect(element.querySelector('c360-workflow-stepper')).not.toBeNull();
  expect(element.querySelector('c360-modal-form')).not.toBeNull();expect(element.querySelector('c360-confirm-dialog')).not.toBeNull();fixture.destroy();
 });
 it('filters only the local demonstration rows and opens the demo operation dialog',async()=>{
  await TestBed.configureTestingModule({imports:[UiFoundationDemoComponent]}).compileComponents();
  const fixture=TestBed.createComponent(UiFoundationDemoComponent);fixture.detectChanges();const component=fixture.componentInstance;
  component.applyFilters({query:'DEMO-1042',filter:''});fixture.detectChanges();expect(component.filteredRows.length).toBe(1);expect(component.filteredRows[0]['reference']).toBe('DEMO-1042');
  (fixture.nativeElement.querySelector('.ui-page-actions button') as HTMLButtonElement).click();fixture.detectChanges();expect(fixture.nativeElement.querySelector('dialog').open).toBeTrue();fixture.destroy();
 });
});
