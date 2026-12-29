import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

export type NotificationModalTarget = 'dossier' | 'impayes' | 'recharges' | 'mainlevees';

export interface NotificationModalRequest {
  target: NotificationModalTarget;
  reference: string;
  tab?: string;
}

@Injectable({ providedIn: 'root' })
export class NotificationModalService {
  private readonly requestsSubject = new Subject<NotificationModalRequest>();
  private pendingRequest: NotificationModalRequest | null = null;

  readonly requests$ = this.requestsSubject.asObservable();

  requestOpen(request: NotificationModalRequest): void {
    this.pendingRequest = request;
    this.requestsSubject.next(request);
  }

  consumePending(target: NotificationModalTarget): NotificationModalRequest | null {
    if (this.pendingRequest?.target !== target) return null;
    const req = this.pendingRequest;
    this.pendingRequest = null;
    return req;
  }

  clearPending(target: NotificationModalTarget): void {
    if (this.pendingRequest?.target === target) {
      this.pendingRequest = null;
    }
  }
}

