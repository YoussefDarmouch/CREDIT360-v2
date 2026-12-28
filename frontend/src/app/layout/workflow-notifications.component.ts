import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, HostListener, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { WorkflowNotification, WorkflowNotificationApiService } from '../core/services/workflow-notification-api.service';

@Component({
  selector: 'c360-workflow-notifications',
  standalone: true,
  imports: [DatePipe, RouterLink],
  template: `
    @if (auth.hasPermission('UC-058')) {
      <div class="notification-root">
        <button
          class="trigger"
          type="button"
          [attr.aria-label]="'Notifications' + (unreadCount ? ', ' + unreadCount + ' non lue(s)' : '')"
          aria-controls="notification-center"
          [attr.aria-expanded]="open"
          (click)="open = !open"
        >
          <svg class="bell-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
          </svg>
          <span class="trigger-label">Notifications</span>
          @if (unreadCount) {
            <span class="count">{{ unreadCount }}</span>
          }
        </button>

        @if (open) {
          <section class="popover" id="notification-center" aria-label="Centre de notifications">
            <div class="panel-heading">
              <div>
                <p class="eyebrow">VOTRE ACTIVITÉ</p>
                <h2>Notifications</h2>
                <p class="summary">{{ unreadCount }} {{ unreadCount === 1 ? 'notification non lue' : 'notifications non lues' }}</p>
              </div>
              <button type="button" class="refresh" aria-label="Actualiser les notifications" (click)="load()" [disabled]="loading">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5m10-3a7 7 0 0 0-12-2L4 9m16 6-3 3a7 7 0 0 1-12-2" /></svg>
                <span>Actualiser</span>
              </button>
            </div>

            @if (loading) {
              <p class="state" role="status"><span class="spinner" aria-hidden="true"></span>Chargement des notifications…</p>
            } @else if (error) {
              <p class="error" role="alert">{{ error }}</p>
            } @else if (!items.length) {
              <div class="empty-state">
                <span class="empty-mark" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
                </span>
                <strong>Tout est à jour</strong>
                <p>Aucune notification pour le moment.</p>
              </div>
            } @else {
              <div class="notification-list" aria-live="polite">
                @for (item of items; track item.id) {
                  <article class="notification-item" [class.unread]="!item.read" [class.read]="item.read">
                    <span class="read-marker"><span class="sr-only">{{ item.read ? 'Lue' : 'Non lue' }}</span></span>
                    <div class="item-content">
                      <div class="item-heading">
                        <strong>{{ item.title }}</strong>
                        <span class="category">{{ categoryLabel(item.type) }}</span>
                      </div>
                      <p>{{ item.message }}</p>
                      <div class="item-meta">
                        <time [attr.datetime]="item.createdAt">
                          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
                          {{ item.createdAt | date:'short' }}
                        </time>
                        @if (targetRoute(item); as route) {
                          <a class="mark" [routerLink]="route" (click)="open = false">Consulter</a>
                        }
                        @if (!item.read && auth.hasPermission('UC-059')) {
                          <button class="mark" type="button" [disabled]="savingId === item.id" (click)="markRead(item)">
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>
                            {{ savingId === item.id ? 'Enregistrement…' : 'Marquer comme lue' }}
                          </button>
                        } @else if (item.read) {
                          <span class="read-label">
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>
                            Lue
                          </span>
                        }
                      </div>
                    </div>
                  </article>
                }
              </div>
            }

            <div class="panel-footer">
              <span class="footer-dot" aria-hidden="true"></span>
              Notifications personnelles
            </div>
          </section>
        }
      </div>
    }
  `,
  styles: [`
    :host { display: inline-block; position: relative; color: var(--text-primary); font-family: var(--ds-font-family); }
    .notification-root { position: relative; }
    .trigger {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      min-height: 2.25rem;
      padding: 0.4rem 0.7rem;
      border: 1px solid var(--border-default);
      border-radius: var(--radius-sm);
      background: var(--bg-surface);
      color: var(--text-primary);
      font: inherit;
      font-size: 0.8rem;
      font-weight: 600;
      cursor: pointer;
      transition: border-color var(--transition-fast), background-color var(--transition-fast), box-shadow var(--transition-fast);
    }
    .trigger:hover, .trigger[aria-expanded="true"] {
      border-color: var(--border-strong);
      background: var(--bg-surface-subtle);
    }
    .trigger:focus-visible, .refresh:focus-visible, .mark:focus-visible {
      outline: 2px solid var(--primary);
      outline-offset: 2px;
    }
    .bell-icon { width: 1.05rem; height: 1.05rem; fill: none; stroke: var(--text-secondary); stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.75; }
    .count {
      display: grid;
      place-items: center;
      min-width: 1.25rem;
      height: 1.25rem;
      padding: 0 0.3rem;
      border-radius: 999px;
      background: var(--primary);
      color: var(--text-on-primary);
      font-size: 0.68rem;
      font-weight: 700;
      line-height: 1;
    }
    .popover {
      position: absolute;
      z-index: 60;
      top: calc(100% + 0.5rem);
      right: 0;
      display: flex;
      flex-direction: column;
      width: min(26rem, calc(100vw - 1.5rem));
      max-height: min(76vh, 36rem);
      overflow: hidden;
      border: 1px solid var(--border-default);
      border-radius: var(--radius-lg);
      background: var(--bg-surface);
      box-shadow: var(--shadow-lg);
      transform-origin: top right;
      animation: notification-enter 160ms ease-out;
    }
    .panel-heading {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 1rem;
      padding: 1rem 1.1rem 0.85rem;
      border-bottom: 1px solid var(--border-default);
      background: var(--bg-surface);
    }
    .eyebrow { margin: 0 0 0.2rem; color: var(--primary-text); font-size: 0.625rem; font-weight: 700; letter-spacing: 0.1em; }
    h2 { margin: 0; color: var(--text-primary); font-size: 1rem; font-weight: 600; letter-spacing: -0.02em; }
    .summary { margin: 0.25rem 0 0; color: var(--text-muted); font-size: 0.75rem; }
    .refresh {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      min-height: 2rem;
      padding: 0.35rem 0.6rem;
      border: 1px solid var(--border-default);
      border-radius: var(--radius-sm);
      background: var(--bg-surface);
      color: var(--primary-text);
      font: inherit;
      font-size: 0.75rem;
      font-weight: 600;
      cursor: pointer;
      transition: background-color var(--transition-fast), border-color var(--transition-fast);
    }
    .refresh:hover:not(:disabled) { border-color: var(--primary); background: var(--primary-soft); }
    .refresh:disabled { opacity: 0.55; cursor: wait; }
    .refresh svg, .item-meta svg { width: 0.9rem; height: 0.9rem; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.75; }
    .notification-list { overflow: auto; padding: 0.25rem 0.75rem 0.5rem; overscroll-behavior: contain; }
    .notification-item { display: grid; grid-template-columns: 0.5rem minmax(0, 1fr); gap: 0.75rem; padding: 0.85rem 0.35rem; border-bottom: 1px solid var(--border-default); }
    .notification-item:last-child { border-bottom: 0; }
    .read-marker { width: 0.45rem; height: 0.45rem; margin-top: 0.35rem; border: 1px solid var(--border-strong); border-radius: 50%; background: var(--bg-surface); }
    .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
    .notification-item.unread .read-marker { border-color: var(--primary); background: var(--primary); box-shadow: 0 0 0 3px var(--primary-soft); }
    .item-content { min-width: 0; }
    .item-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 0.6rem; }
    .item-heading strong { color: var(--text-primary); font-size: 0.82rem; font-weight: 600; line-height: 1.4; }
    .notification-item.read .item-heading strong { color: var(--text-secondary); font-weight: 500; }
    .category { flex: none; padding: 0.15rem 0.45rem; border: 1px solid var(--border-default); border-radius: 999px; background: var(--bg-surface-subtle); color: var(--text-secondary); font-size: 0.65rem; font-weight: 600; text-transform: capitalize; }
    .notification-item.unread .category { border-color: var(--info-border); background: var(--primary-soft); color: var(--primary-text); }
    .item-content > p { margin: 0.3rem 0 0.5rem; color: var(--text-secondary); font-size: 0.78rem; line-height: 1.5; overflow-wrap: anywhere; }
    .item-meta { display: flex; align-items: center; justify-content: space-between; gap: 0.7rem; min-height: 1.25rem; }
    time, .read-label { display: inline-flex; align-items: center; gap: 0.28rem; color: var(--text-muted); font-size: 0.7rem; }
    .mark {
      display: inline-flex;
      align-items: center;
      gap: 0.28rem;
      padding: 0.2rem 0.45rem;
      border: 0;
      border-radius: var(--radius-sm);
      background: transparent;
      color: var(--primary-text);
      font: inherit;
      font-size: 0.72rem;
      font-weight: 600;
      cursor: pointer;
      transition: background-color var(--transition-fast);
    }
    .mark:hover:not(:disabled) { background: var(--primary-soft); }
    .mark:disabled { opacity: 0.6; cursor: wait; }
    .mark svg, .read-label svg { width: 0.85rem; height: 0.85rem; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.9; }
    .read-label { color: var(--success); }
    .panel-footer { display: flex; align-items: center; gap: 0.4rem; padding: 0.65rem 1.1rem; border-top: 1px solid var(--border-default); background: var(--bg-surface-subtle); color: var(--text-muted); font-size: 0.7rem; }
    .footer-dot { width: 0.4rem; height: 0.4rem; border-radius: 50%; background: var(--primary); }
    .state, .error { margin: 0; padding: 1.5rem 1rem; color: var(--text-secondary); font-size: 0.8rem; text-align: center; }
    .state { display: flex; justify-content: center; align-items: center; gap: 0.55rem; }
    .spinner { width: 0.95rem; height: 0.95rem; border: 2px solid var(--border-default); border-top-color: var(--primary); border-radius: 50%; animation: notification-spin 0.8s linear infinite; }
    .error { color: var(--danger); }
    .empty-state { display: grid; justify-items: center; gap: 0.3rem; padding: 1.6rem 1rem 1.8rem; text-align: center; }
    .empty-mark { display: grid; place-items: center; width: 2.5rem; height: 2.5rem; margin-bottom: 0.3rem; border-radius: 50%; background: var(--bg-surface-subtle); color: var(--text-muted); }
    .empty-mark svg { width: 1.1rem; height: 1.1rem; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.6; }
    .empty-state strong { color: var(--text-primary); font-size: 0.85rem; }
    .empty-state p { margin: 0; color: var(--text-muted); font-size: 0.75rem; }
    @keyframes notification-enter { from { opacity: 0; transform: translateY(-4px) scale(0.99); } to { opacity: 1; transform: translateY(0) scale(1); } }
    @keyframes notification-spin { to { transform: rotate(360deg); } }
    @media (max-width: 760px) {
      .trigger-label { display: none; }
      .popover { position: fixed; top: 4.1rem; right: 0.75rem; width: min(26rem, calc(100vw - 1.5rem)); max-height: calc(100dvh - 9.5rem); }
    }
    @media (prefers-reduced-motion: reduce) { .trigger, .refresh, .mark { transition: none; } .popover, .spinner { animation: none; } }
  `],
})
export class WorkflowNotificationsComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(WorkflowNotificationApiService);
  items: WorkflowNotification[] = [];
  loading = false;
  error = '';
  open = false;
  savingId: number | null = null;

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.open = false;
  }

  get unreadCount(): number { return this.items.filter(item => !item.read).length; }
  categoryLabel(type: string): string { return type.replaceAll('_', ' ').replaceAll('-', ' ').toLocaleLowerCase('fr-FR'); }
  targetRoute(item: WorkflowNotification): string[] | null {
    const match = `${item.title} ${item.message}`.match(/\b(D-[A-Za-z0-9-]+)\b/);
    if (!match) return null;
    const ref = match[1];
    const role = this.auth.user?.role;
    if ((role === 'analyste' || role === 'responsable') && this.auth.hasPermission('UC-023')) {
      return ['/analyses/dossier', ref];
    }
    return this.auth.hasPermission('UC-013') ? ['/dossiers', ref] : null;
  }
  ngOnInit(): void { if (this.auth.hasPermission('UC-058')) this.load(); }
  load(): void {
    if (!this.auth.hasPermission('UC-058')) return;
    this.loading = true;
    this.error = '';
    this.api.list().subscribe({
      next: page => { this.items = page.content; this.loading = false; },
      error: e => { this.loading = false; this.error = this.message(e); },
    });
  }
  markRead(item: WorkflowNotification): void {
    this.savingId = item.id;
    this.error = '';
    this.api.markRead(item.id).subscribe({
      next: updated => { this.items = this.items.map(n => n.id === updated.id ? updated : n); this.savingId = null; },
      error: e => { this.savingId = null; this.error = this.message(e); },
    });
  }
  private message(error: unknown): string {
    return error instanceof HttpErrorResponse && typeof error.error?.message === 'string'
      ? error.error.message
      : 'Les notifications n’ont pas pu être chargées.';
  }
}
