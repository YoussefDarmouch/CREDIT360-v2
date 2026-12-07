import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { WorkflowNotificationsComponent } from './workflow-notifications.component';
import { WORKSPACE_NAVIGATION, WorkspaceNavigationGroup, WorkspaceNavigationItem } from './workspace-navigation';

@Component({
  selector: 'c360-client-layout',
  standalone: true,
  imports: [RouterLink, RouterOutlet, WorkflowNotificationsComponent],
  template: `
    <div class="workspace-shell">
      <aside class="workspace-sidebar">
        <a class="brand" [routerLink]="auth.hasPermission('UC-060') ? homePath : '/profil'"><span class="brand-mark small">360°</span><span>CRÉDIT 360°<small>Espace métier</small></span></a>
        <nav aria-label="Navigation métier" tabindex="0">
          @for (group of visibleNavigation; track group.label) {
            <section class="nav-group" [attr.aria-label]="group.label">
              @if (visibleNavigation.length > 1) {
                <button class="nav-group-toggle" type="button" (click)="toggleGroup(group.label)" [attr.aria-expanded]="!isCollapsed(group.label)">
                  {{ group.label }}<span aria-hidden="true">{{ isCollapsed(group.label) ? '+' : '−' }}</span>
                </button>
              }
              @if (!isCollapsed(group.label)) {
                @for (item of group.items; track item.label) {
                  <a [routerLink]="targetPath(item)" [queryParams]="item.queryStatus ? { status: item.queryStatus } : null" [class.active]="isActive(item)"
                     [attr.aria-current]="isActive(item) ? 'page' : null">{{ item.label }}</a>
                }
              }
            </section>
          }
        </nav>
        <div class="footer"><a routerLink="/profil">Mon profil</a><button type="button" (click)="logout()">Déconnexion</button></div>
      </aside>
      <div class="workspace-main">
        <header class="workspace-header">
          <div><p class="eyebrow">ESPACE {{ roleLabel }}</p><strong>{{ auth.user?.fullName }}</strong></div>
          <div class="header-actions"><c360-workflow-notifications />@if (auth.user?.role === 'administrateur') { <button class="refresh-access" type="button" (click)="refreshAccess()">Actualiser mes accès</button> }<span class="account-email">{{ auth.user?.email }}</span></div>
        </header>
        <main class="workspace-content"><router-outlet /></main>
      </div>
    </div>
  `,
  styles: [`
    :host{display:block;height:100dvh;min-height:100vh}
    .workspace-shell{height:100%;min-height:0;display:grid;grid-template-columns:16rem minmax(0,1fr);overflow:hidden;background:var(--color-background)}
    .workspace-sidebar{position:relative;height:100%;min-height:0;box-sizing:border-box;display:flex;flex-direction:column;overflow:hidden;padding:1.25rem;background:var(--color-sidebar);color:#fff}
    .brand{display:flex;flex:0 0 auto;align-items:center;gap:.75rem;color:#fff;text-decoration:none;font-weight:800}.brand small{display:block;margin-top:.18rem;color:#aebdd0;font-size:.72rem;font-weight:500}.brand-mark{margin:0}
    nav{display:grid;flex:1;min-height:0;align-content:start;gap:.7rem;margin-top:1.25rem;padding:0 .15rem .5rem 0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none}
    nav::-webkit-scrollbar{display:none}
    .nav-group{display:grid;align-content:start;gap:.22rem}.nav-group-toggle{display:flex;align-items:center;justify-content:space-between;width:100%;padding:.46rem .8rem;border:0;border-radius:.35rem;color:#aebdd0;background:transparent;text-align:left;font:inherit;font-size:.65rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;cursor:pointer}.nav-group-toggle:hover,.nav-group-toggle:focus-visible{color:#fff;background:#ffffff12}.nav-group-toggle span{font-size:.9rem}
    nav a,.footer a,.footer button{display:flex;align-items:center;padding:.68rem .8rem;border:0;border-radius:.5rem;color:#d3deeb;background:transparent;text-align:left;text-decoration:none;font:inherit;font-size:.88rem;line-height:1.25;cursor:pointer}nav a{overflow-wrap:anywhere}nav a:hover{background:#ffffff18;color:#fff}nav a.active{background:var(--color-primary);color:#fff}
    .footer{display:grid;flex:0 0 auto;gap:.2rem;margin-top:auto;border-top:1px solid #ffffff25;padding-top:.8rem}.workspace-main{min-width:0;min-height:0;height:100%;display:grid;grid-template-rows:auto minmax(0,1fr);overflow:hidden}.workspace-header{min-height:5rem;display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:.9rem clamp(1rem,4vw,3rem);background:#fff;border-bottom:1px solid var(--color-border)}.header-actions{display:flex;align-items:center;gap:.75rem}.refresh-access{padding:.45rem .65rem;border:1px solid var(--color-border);border-radius:.45rem;background:#fff;color:var(--color-navy);font:inherit;font-size:.78rem;cursor:pointer}
    .workspace-header>div{display:grid;gap:.2rem}.workspace-header .eyebrow{margin:0;font-size:.62rem}.workspace-header strong{color:var(--color-navy)}.account-email{color:var(--color-secondary);font-size:.86rem}.workspace-content{width:100%;height:100%;min-height:0;max-width:92rem;box-sizing:border-box;margin:0 auto;overflow-y:auto;overscroll-behavior:contain;padding:clamp(1rem,3vw,2.5rem)}
    @media(max-width:760px){:host{height:auto;min-height:100vh}.workspace-shell{height:auto;min-height:100vh;grid-template-columns:minmax(0,1fr);overflow:visible}.workspace-sidebar{height:auto;min-height:0;padding:1rem;overflow:visible}.workspace-sidebar nav{display:flex;flex:0 0 auto;max-height:none;overflow-x:auto;overflow-y:hidden;margin-top:1rem}.nav-group{display:flex;flex:0 0 auto;align-items:center;gap:.25rem}.nav-group-toggle{width:auto;white-space:nowrap}.nav-group a{white-space:nowrap}.footer{display:flex;justify-content:flex-end;margin-top:.7rem;padding-top:.6rem}.workspace-main{height:auto;min-height:0;overflow:visible}.workspace-header{align-items:flex-start;flex-wrap:wrap}.header-actions{flex-wrap:wrap;justify-content:flex-end}}
  `],
})
export class ClientLayoutComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly collapsedGroups = new Set<string>();

  get homePath(): string { return this.auth.user?.role === 'administrateur' ? '/admin/dashboard' : `/home/${this.auth.user?.role ?? 'conseiller'}`; }
  get roleLabel(): string { return this.auth.user?.role.toLocaleUpperCase('fr-FR') ?? ''; }
  get visibleNavigation(): WorkspaceNavigationGroup[] {
    const role = this.auth.user?.role;
    if (!role) return [];
    return WORKSPACE_NAVIGATION[role].map(group => ({
      ...group,
      items: group.items.filter(item => this.auth.hasPermission(item.permission)),
    })).filter(group => group.items.length > 0);
  }
  targetPath(item: WorkspaceNavigationItem): string { return item.path === '/home' ? this.homePath : item.path; }
  isCollapsed(groupLabel: string): boolean { return this.collapsedGroups.has(groupLabel); }
  toggleGroup(groupLabel: string): void {
    if (this.collapsedGroups.has(groupLabel)) this.collapsedGroups.delete(groupLabel);
    else this.collapsedGroups.add(groupLabel);
  }
  refreshAccess(): void { this.auth.refresh().subscribe({ error: () => this.auth.clearSession() }); }

  isActive(item: WorkspaceNavigationItem): boolean {
    const tree = this.router.parseUrl(this.router.url);
    const current = tree.root.children['primary']?.segments.map(segment => `/${segment.path}`).join('') ?? '/';
    if (current === this.targetPath(item) || (item.path === '/credits' && current === '/admin/credits')) {
      const currentStatus = tree.queryParams['status'];
      return item.queryStatus ? currentStatus === item.queryStatus : currentStatus === undefined;
    }
    if (item.activeScope === 'clients') return current.startsWith('/clients/');
    if (item.activeScope === 'dossier') return /^\/dossiers\/[^/]+$/.test(current) && current !== '/dossiers/nouveau';
    return false;
  }
  logout(): void {
    this.auth.logout().subscribe({
      complete: () => void this.router.navigateByUrl('/login'),
      error: () => { this.auth.clearSession(); void this.router.navigateByUrl('/login'); },
    });
  }
}
