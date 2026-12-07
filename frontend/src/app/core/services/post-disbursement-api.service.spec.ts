import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../../app.config';
import { PostDisbursementApiService } from './post-disbursement-api.service';

describe('PostDisbursementApiService insurance rate deletion', () => {
  let api: PostDisbursementApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://localhost:8080/api/v1' },
      ],
    });
    api = TestBed.inject(PostDisbursementApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends DELETE with If-Match before the UI can offer deactivation', () => {
    api.deleteInsuranceRate('CDDD', 'AQIDBAUGBwg=').subscribe(result => {
      expect(result).toEqual({ deleted: false, deactivationSuggested: true, message: 'Taux utilisé.' });
    });

    const request = http.expectOne('http://localhost:8080/api/v1/admin/insurance-rates/CDDD');
    expect(request.request.method).toBe('DELETE');
    expect(request.request.headers.get('If-Match')).toBe('"AQIDBAUGBwg="');
    request.flush({ deleted: false, deactivationSuggested: true, message: 'Taux utilisé.' });
  });
});
