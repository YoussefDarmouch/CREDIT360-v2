import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { AuthService } from '../core/auth/auth.service';
import { WorkflowNotification, WorkflowNotificationApiService } from '../core/services/workflow-notification-api.service';

@Component({
  selector: 'c360-workflow-notifications', standalone: true, imports: [DatePipe],
  template: `
    @if (auth.hasPermission('UC-058')) {
    <div class="notification-root">
      <button class="trigger" type="button" aria-label="Notifications" [attr.aria-expanded]="open" (click)="open=!open">
        Notifications @if (unreadCount) { <span class="count">{{ unreadCount }}</span> }
      </button>
      @if (open) { <section class="popover" aria-label="Mes notifications"><div class="heading"><strong>Mes notifications</strong><button type="button" class="refresh" (click)="load()">Actualiser</button></div>
        @if (loading) { <p role="status">Chargement…</p> } @else if (error) { <p class="error" role="alert">{{ error }}</p> } @else if (!items.length) { <p class="empty">Aucune notification.</p> } @else { @for (item of items; track item.id) { <article [class.unread]="!item.read"><strong>{{ item.title }}</strong><p>{{ item.message }}</p><small>{{ item.createdAt | date:'short' }}</small>@if (!item.read && auth.hasPermission('UC-059')) { <button class="mark" type="button" [disabled]="savingId===item.id" (click)="markRead(item)">Marquer comme lue</button> }</article> } }
      </section> }
    </div>
    }
  `,
  styles: [`:host{display:inline-block}.notification-root{position:relative}.trigger{display:flex;align-items:center;gap:.45rem;padding:.45rem .65rem;border:1px solid var(--color-border);border-radius:.5rem;background:#fff;color:var(--color-navy);font:inherit;font-size:.8rem;font-weight:700;cursor:pointer}.count{display:inline-grid;place-items:center;min-width:1.2rem;height:1.2rem;padding:0 .2rem;border-radius:99px;background:var(--color-primary);color:#fff;font-size:.68rem}.popover{position:absolute;z-index:20;top:calc(100% + .5rem);right:0;width:min(22rem,90vw);max-height:28rem;overflow:auto;padding:.8rem;border:1px solid var(--color-border);border-radius:.7rem;background:white;box-shadow:0 12px 30px #10203f24}.heading{display:flex;align-items:center;justify-content:space-between;color:var(--color-navy)}article{padding:.65rem 0;border-top:1px solid var(--color-border)}article.unread{border-left:3px solid var(--color-primary);padding-left:.5rem}article strong{color:var(--color-navy);font-size:.82rem}article p{margin:.25rem 0;color:var(--color-secondary);font-size:.76rem}small,.empty{color:var(--color-muted);font-size:.7rem}.refresh,.mark{border:0;background:none;color:var(--color-primary);font:inherit;font-size:.74rem;font-weight:700;cursor:pointer}.mark{display:block;margin-top:.35rem}.error{color:var(--color-danger);font-size:.76rem}`],
})
export class WorkflowNotificationsComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(WorkflowNotificationApiService);
  items: WorkflowNotification[] = [];
  loading = false; error = ''; open = false; savingId: number | null = null;
  get unreadCount(): number { return this.items.filter(item => !item.read).length; }
  ngOnInit(): void { if (this.auth.hasPermission('UC-058')) this.load(); }
  load(): void {
    if (!this.auth.hasPermission('UC-058')) return;
    this.loading=true; this.error='';
    this.api.list().subscribe({ next: page=>{this.items=page.content;this.loading=false;}, error:e=>{this.loading=false;this.error=this.message(e);} });
  }
  markRead(item: WorkflowNotification): void {
    this.savingId=item.id; this.error='';
    this.api.markRead(item.id).subscribe({ next: updated=>{this.items=this.items.map(n=>n.id===updated.id?updated:n);this.savingId=null;}, error:e=>{this.savingId=null;this.error=this.message(e);} });
  }
  private message(error: unknown): string { return error instanceof HttpErrorResponse && typeof error.error?.message==='string' ? error.error.message : 'Les notifications n’ont pas pu être chargées.'; }
}
