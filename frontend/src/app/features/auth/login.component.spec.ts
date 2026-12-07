import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { API_BASE_URL } from '../../app.config';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  it('requires a valid email and password before accepting the form', async () => {
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [provideHttpClient(), provideRouter([]), { provide: API_BASE_URL, useValue: 'http://localhost:8080/api/v1' }],
    }).compileComponents();

    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.form.invalid).toBeTrue();
    fixture.componentInstance.form.controls.email.setValue('invalid');
    fixture.componentInstance.form.controls.password.setValue('secret');
    expect(fixture.componentInstance.form.invalid).toBeTrue();
    fixture.componentInstance.form.controls.email.setValue('person@example.test');
    expect(fixture.componentInstance.form.valid).toBeTrue();
  });
});
