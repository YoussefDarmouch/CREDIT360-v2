import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../app.config';
import { DossierPage } from './dossier-api.service';

export interface WorkflowNotification {
  id: number; applicationId: number | null; title: string; message: string; type: string;
  read: boolean; createdAt: string; readAt: string | null;
}

@Injectable({ providedIn: 'root' })
export class WorkflowNotificationApiService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_BASE_URL);
  list(): Observable<DossierPage<WorkflowNotification>> {
    return this.http.get<DossierPage<WorkflowNotification>>(`${this.api}/notifications`,
      { params: new HttpParams().set('page', 0).set('size', 10) });
  }
  unreadCount(): Observable<{ unreadCount: number }> {
    return this.http.get<{ unreadCount: number }>(`${this.api}/notifications/unread-count`);
  }
  markRead(id: number): Observable<WorkflowNotification> {
    return this.http.patch<WorkflowNotification>(`${this.api}/notifications/${id}/lue`, {});
  }
}
