import { Component, ElementRef, HostListener, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { ThemeService } from '../core/services/theme.service';
import { WorkflowNotificationsComponent } from './workflow-notifications.component';
import { WORKSPACE_NAVIGATION, WorkspaceNavigationGroup, WorkspaceNavigationItem } from './workspace-navigation';

@Component({
  selector: 'c360-client-layout',
  standalone: true,
  imports: [RouterLink, RouterOutlet, WorkflowNotificationsComponent],
  template: `
    <div class="workspace-shell" [class.compact]="compact">
      <!-- Desktop Collapsible Sidebar -->
      <aside class="workspace-sidebar" [class.mobile-open]="mobileDrawerOpen" aria-label="Menu principal">
        <div class="sidebar-brand-row">
          <a class="brand" [routerLink]="auth.hasPermission('UC-060') ? homePath : '/profil'" (click)="closeMobileDrawer()">
            <span class="brand-mark small">360°</span>
            <span class="brand-copy">
              CRÉDIT 360°
              <small>Espace {{ roleLabel }}</small>
            </span>
          </a>
          <button
            class="sidebar-collapse-toggle"
            type="button"
            [attr.aria-expanded]="!compact"
            [attr.aria-label]="compact ? 'Élargir le menu' : 'Réduire le menu'"
            [attr.title]="compact ? 'Élargir le menu' : 'Réduire le menu'"
            (click)="compact = !compact"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path [attr.d]="compact ? 'M8 5l7 7-7 7M4 5l7 7-7 7' : 'M16 5l-7 7 7 7M20 5l-7 7-7 7'" />
            </svg>
          </button>
        </div>

        <nav id="workspace-navigation" aria-label="Navigation métier" tabindex="0">
          @for (group of visibleNavigation; track group.label) {
            <section class="nav-group" [attr.aria-label]="group.label">
              @if (visibleNavigation.length > 1) {
                <button
                  class="nav-group-toggle"
                  type="button"
                  (click)="toggleGroup(group.label)"
                  [attr.aria-label]="group.label"
                  [attr.aria-expanded]="!isCollapsed(group.label)"
                >
                  <span class="group-label">{{ group.label }}</span>
                  <span class="group-chevron" aria-hidden="true"></span>
                </button>
              }
              <div class="nav-items" [class.is-collapsed]="isCollapsed(group.label)" [attr.inert]="isCollapsed(group.label) ? '' : null">
                <div class="nav-items-inner">
                  @for (item of group.items; track item.label) {
                    <a
                      [routerLink]="targetPath(item)"
                      [queryParams]="item.queryStatus ? { status: item.queryStatus } : null"
                      [class.active]="isActive(item)"
                      [attr.title]="compact ? item.label : null"
                      [attr.aria-label]="item.label"
                      (click)="closeMobileDrawer()"
                      [attr.aria-current]="isActive(item) ? 'page' : null"
                    >
                      <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true">
                        <path [attr.d]="iconPath(item.label)" />
                      </svg>
                      <span class="nav-label">{{ item.label }}</span>
                      <span class="active-indicator" aria-hidden="true"></span>
                    </a>
                  }
                </div>
              </div>
            </section>
          }
        </nav>

        <!-- Sidebar User Profile Footer -->
        <div class="sidebar-footer">
          <a class="profile-summary" routerLink="/profil" (click)="closeMobileDrawer()" [attr.title]="compact ? (auth.user?.fullName ?? 'Mon profil') : null">
            <span class="avatar sidebar-avatar" aria-hidden="true">{{ userInitials }}</span>
            <span class="profile-copy">
              <strong>{{ auth.user?.fullName }}</strong>
              <small>Mon profil · {{ roleLabel }}</small>
            </span>
          </a>
          <button type="button" class="sidebar-logout" (click)="logout()" [attr.title]="compact ? 'Déconnexion' : null" aria-label="Déconnexion">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 17l5-5-5-5M15 12H3m9-8h7a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-7" /></svg>
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>

      @if (mobileDrawerOpen) {
        <div class="mobile-drawer-backdrop" (click)="closeMobileDrawer()" aria-hidden="true"></div>
      }

      <div class="workspace-main">
        <!-- Sticky Compact Navbar -->
        <header class="workspace-header">
          <div class="navbar-left">
            <div class="navbar-title-block">
              <nav class="breadcrumbs" aria-label="Fil d’Ariane">
                @for (crumb of breadcrumbs; track crumb.label; let last = $last) {
                  @if (crumb.path && !last) {
                    <a [routerLink]="crumb.path">{{ crumb.label }}</a>
                  } @else {
                    <span [attr.aria-current]="last ? 'page' : null">{{ crumb.label }}</span>
                  }
                  @if (!last) {
                    <span class="separator" aria-hidden="true">/</span>
                  }
                }
              </nav>
              <div class="navbar-title-row">
                <span class="navbar-page-title">{{ pageTitle }}</span>
                @if (secondaryReference) {
                  <span class="navbar-ref-badge">{{ secondaryReference }}</span>
                }
              </div>
            </div>
          </div>

          <!-- Navbar Actions: Theme Toggle, Notifications, Profile Menu -->
          <div class="header-actions">
            <button
              type="button"
              class="icon-btn"
              (click)="theme.toggle()"
              [attr.aria-label]="theme.theme() === 'dark' ? 'Activer le mode clair' : 'Activer le mode sombre'"
              [attr.title]="theme.theme() === 'dark' ? 'Mode clair' : 'Mode sombre'"
            >
              @if (theme.theme() === 'dark') {
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" /></svg>
              } @else {
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>
              }
            </button>

            <c360-workflow-notifications />

            <div class="profile-menu-root">
              <button
                type="button"
                class="profile-trigger"
                [attr.aria-expanded]="profileMenuOpen"
                aria-haspopup="menu"
                (click)="profileMenuOpen = !profileMenuOpen"
              >
                <span class="avatar" aria-hidden="true">{{ userInitials }}</span>
                <span class="user-name">{{ displayUserName }}</span>
                <svg class="chevron-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
              </button>

              @if (profileMenuOpen) {
                <div class="profile-dropdown" role="menu" aria-label="Menu profil">
                  <div class="dropdown-header">
                    <strong>{{ auth.user?.fullName }}</strong>
                    <small>{{ auth.user?.email }}</small>
                    <span class="role-pill">{{ roleLabel }}</span>
                  </div>
                  <a role="menuitem" routerLink="/profil" (click)="profileMenuOpen = false">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" /></svg>
                    Mon profil
                  </a>
                  @if (auth.user?.role === 'administrateur') {
                    <button type="button" role="menuitem" (click)="refreshAccess(); profileMenuOpen = false">
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5m10-3a7 7 0 0 0-12-2L4 9m16 6-3 3a7 7 0 0 1-12-2" /></svg>
                      Actualiser mes accès
                    </button>
                  }
                  <button type="button" role="menuitem" class="danger-item" (click)="logout()">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 17l5-5-5-5M15 12H3m9-8h7a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-7" /></svg>
                    Déconnexion
                  </button>
                </div>
              }
            </div>
          </div>
        </header>

        <main class="workspace-content">
          <router-outlet />
        </main>

        <!-- Mobile Bottom Navigation Bar (4-5 items max) -->
        <nav class="mobile-bottom-bar" aria-label="Navigation mobile">
          @for (item of mobileBottomItems; track item.label) {
            <a
              [routerLink]="targetPath(item)"
              [queryParams]="item.queryStatus ? { status: item.queryStatus } : null"
              [class.active]="isActive(item)"
              [attr.aria-current]="isActive(item) ? 'page' : null"
            >
              <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="iconPath(item.label)" /></svg>
              <span>{{ shortMobileLabel(item.label) }}</span>
            </a>
          }
          <button type="button" class="mobile-menu-toggle" [class.active]="mobileDrawerOpen" aria-controls="workspace-navigation" [attr.aria-expanded]="mobileDrawerOpen" (click)="toggleMobileDrawer()" aria-label="Plus de pages">
            <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
            <span>Menu</span>
          </button>
        </nav>
      </div>
    </div>
  `,
  styles: [`
    :host { --nav-width: 16.5rem; display: block; height: 100dvh; min-height: 100vh; }
    .workspace-shell {
      height: 100%;
      min-height: 0;
      display: grid;
      grid-template-columns: var(--nav-width) minmax(0, 1fr);
      overflow: hidden;
      background: var(--bg-canvas);
      transition: grid-template-columns var(--transition-base);
    }
    .workspace-shell.compact { --nav-width: 4.75rem; }

    /* Sidebar */
    .workspace-sidebar {
      position: relative;
      height: 100%;
      min-height: 0;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      padding: 1rem 0.75rem 0.85rem;
      border-right: 1px solid rgba(255, 255, 255, 0.08);
      background: var(--bg-sidebar);
      color: var(--text-on-sidebar);
    }
    .sidebar-brand-row {
      display: flex;
      align-items: center;
      gap: 0.45rem;
      min-width: 0;
      min-height: 3.1rem;
      padding: 0 0.25rem 0.85rem;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }
    .brand {
      display: flex;
      flex: 1;
      min-width: 0;
      align-items: center;
      gap: 0.7rem;
      color: #FFFFFF;
      text-decoration: none;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    .brand-copy { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .brand-copy small { display: block; margin-top: 0.1rem; color: var(--text-sidebar-muted); font-size: 0.68rem; font-weight: 500; letter-spacing: 0.04em; }
    .sidebar-collapse-toggle {
      flex: none;
      display: grid;
      place-items: center;
      width: 2rem;
      height: 2rem;
      padding: 0;
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: var(--radius-sm);
      background: rgba(255, 255, 255, 0.06);
      color: var(--text-sidebar-muted);
      cursor: pointer;
      transition: background-color var(--transition-fast), color var(--transition-fast);
    }
    .sidebar-collapse-toggle:hover { background: var(--bg-sidebar-hover); color: #FFFFFF; }
    .sidebar-collapse-toggle svg { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.8; }

    .workspace-sidebar nav {
      display: grid;
      flex: 1;
      min-height: 0;
      align-content: start;
      gap: 0.85rem;
      margin-top: 0.85rem;
      padding: 0 0.1rem 0.75rem 0;
      overflow-y: auto;
      overscroll-behavior: contain;
      scrollbar-width: none;
    }
    .workspace-sidebar nav::-webkit-scrollbar { display: none; }
    .nav-group { display: grid; align-content: start; gap: 0.25rem; }
    .nav-group-toggle {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      min-height: 1.75rem;
      padding: 0.25rem 0.6rem;
      border: 0;
      border-radius: var(--radius-sm);
      color: var(--text-sidebar-muted);
      background: transparent;
      text-align: left;
      font: inherit;
      font-size: 0.65rem;
      font-weight: 700;
      letter-spacing: 0.09em;
      text-transform: uppercase;
      cursor: pointer;
      transition: color var(--transition-fast), background-color var(--transition-fast);
    }
    .nav-group-toggle:hover { color: #FFFFFF; background: var(--bg-sidebar-hover); }
    .group-chevron { width: 0.4rem; height: 0.4rem; border-right: 1.5px solid currentColor; border-bottom: 1.5px solid currentColor; transform: rotate(45deg) translateY(-2px); transition: transform var(--transition-fast); }
    .nav-group-toggle[aria-expanded="false"] .group-chevron { transform: rotate(-45deg); }
    .nav-items { display: grid; grid-template-rows: 1fr; transition: grid-template-rows var(--transition-base), opacity var(--transition-fast); opacity: 1; }
    .nav-items.is-collapsed { grid-template-rows: 0fr; opacity: 0; }
    .nav-items-inner { display: grid; min-height: 0; gap: 0.2rem; overflow: hidden; }

    .workspace-sidebar nav a {
      position: relative;
      display: grid;
      grid-template-columns: 1.25rem minmax(0, 1fr) 0.25rem;
      align-items: center;
      gap: 0.65rem;
      min-height: 2.45rem;
      padding: 0.45rem 0.65rem;
      border-radius: var(--radius-sm);
      color: var(--text-on-sidebar);
      font-size: 0.84rem;
      font-weight: 500;
      text-decoration: none;
      transition: background-color var(--transition-fast), color var(--transition-fast);
    }
    .workspace-sidebar nav a:hover { background: var(--bg-sidebar-hover); color: #FFFFFF; }
    .workspace-sidebar nav a.active {
      background: var(--bg-sidebar-active);
      color: #FFFFFF;
      font-weight: 600;
      box-shadow: inset 3px 0 0 var(--primary);
    }
    .nav-icon, .sidebar-logout svg, .icon-btn svg, .profile-dropdown svg {
      width: 1.125rem;
      height: 1.125rem;
      fill: none;
      stroke: currentColor;
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-width: 1.75;
    }
    .workspace-sidebar .nav-icon { color: var(--text-sidebar-muted); transition: color var(--transition-fast); }
    .workspace-sidebar nav a.active .nav-icon, .workspace-sidebar nav a:hover .nav-icon { color: #93C5FD; }
    .active-indicator { width: 0.3rem; height: 0.3rem; border-radius: 50%; background: #60A5FA; opacity: 0; transition: opacity var(--transition-fast); }
    .workspace-sidebar nav a.active .active-indicator { opacity: 1; }

    /* Sidebar Footer */
    .sidebar-footer {
      display: grid;
      flex: 0 0 auto;
      gap: 0.35rem;
      margin-top: auto;
      padding-top: 0.75rem;
      border-top: 1px solid rgba(255, 255, 255, 0.1);
    }
    .profile-summary {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      padding: 0.45rem 0.55rem;
      border-radius: var(--radius-sm);
      color: var(--text-on-sidebar);
      text-decoration: none;
      transition: background-color var(--transition-fast);
    }
    .profile-summary:hover { background: var(--bg-sidebar-hover); }
    .sidebar-avatar { flex: none; background: rgba(37, 99, 235, 0.3); color: #DBEAFE; border-color: rgba(96, 165, 250, 0.35); }
    .profile-copy { display: grid; min-width: 0; }
    .profile-copy strong { font-size: 0.8rem; font-weight: 600; color: #FFFFFF; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .profile-copy small { font-size: 0.68rem; color: var(--text-sidebar-muted); }
    .sidebar-logout {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      min-height: 2.35rem;
      padding: 0.45rem 0.65rem;
      border: 0;
      border-radius: var(--radius-sm);
      background: transparent;
      color: var(--text-sidebar-muted);
      font: inherit;
      font-size: 0.82rem;
      font-weight: 500;
      cursor: pointer;
      transition: background-color var(--transition-fast), color var(--transition-fast);
    }
    .sidebar-logout:hover { background: rgba(239, 68, 68, 0.15); color: #FCA5A5; }

    /* Compact Sidebar State */
    .workspace-shell.compact .workspace-sidebar { padding: 1rem 0.45rem 0.85rem; }
    .workspace-shell.compact .sidebar-brand-row { flex-direction: column; gap: 0.5rem; padding-bottom: 0.75rem; }
    .workspace-shell.compact .brand-copy,
    .workspace-shell.compact .group-label,
    .workspace-shell.compact .group-chevron,
    .workspace-shell.compact .nav-label,
    .workspace-shell.compact .profile-copy,
    .workspace-shell.compact .sidebar-logout span { display: none; }
    .workspace-shell.compact .nav-group-toggle { height: 0.4rem; min-height: 0.4rem; padding: 0; }
    .workspace-shell.compact .workspace-sidebar nav a,
    .workspace-shell.compact .profile-summary,
    .workspace-shell.compact .sidebar-logout {
      display: grid;
      grid-template-columns: 1fr;
      justify-items: center;
      padding: 0.55rem;
    }

    /* Main Column & Sticky Compact Navbar */
    .workspace-main { min-width: 0; min-height: 0; height: 100%; display: grid; grid-template-rows: auto minmax(0, 1fr); overflow: hidden; }
    .workspace-header {
      position: sticky;
      top: 0;
      z-index: 40;
      height: 4rem;
      min-height: 4rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 0 clamp(1rem, 2vw, 1.75rem);
      background: var(--bg-surface);
      border-bottom: 1px solid var(--border-default);
    }
    .navbar-left { display: flex; align-items: center; gap: 0.75rem; min-width: 0; flex: 1 1 auto; }
    .navbar-title-block { display: grid; gap: 0.08rem; min-width: 0; }
    .navbar-title-row { display: flex; align-items: center; gap: 0.5rem; min-width: 0; }
    .navbar-page-title {
      margin: 0;
      color: var(--text-primary);
      font-size: 0.98rem;
      font-weight: 700;
      letter-spacing: -0.015em;
      line-height: 1.25;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .navbar-ref-badge {
      display: inline-flex;
      align-items: center;
      padding: 0.12rem 0.5rem;
      border: 1px solid var(--border-default);
      border-radius: 999px;
      background: var(--bg-surface-subtle);
      color: var(--text-secondary);
      font-size: 0.72rem;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      flex: none;
    }
    .breadcrumbs { display: flex; align-items: center; gap: 0.35rem; color: var(--text-muted); font-size: 0.72rem; line-height: 1.2; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
    .breadcrumbs a { color: var(--text-secondary); text-decoration: none; transition: color var(--transition-fast); }
    .breadcrumbs a:hover { color: var(--primary-text); text-decoration: underline; }
    .breadcrumbs [aria-current="page"] { color: var(--text-secondary); font-weight: 500; }
    .separator { color: var(--text-muted); }

    /* Header Actions & Profile Dropdown */
    .header-actions { display: flex; align-items: center; gap: 0.5rem; flex: none; }
    .icon-btn {
      display: grid;
      place-items: center;
      width: 2.25rem;
      height: 2.25rem;
      padding: 0;
      border: 1px solid var(--border-default);
      border-radius: var(--radius-sm);
      background: var(--bg-surface);
      color: var(--text-secondary);
      cursor: pointer;
      transition: background-color var(--transition-fast), border-color var(--transition-fast), color var(--transition-fast);
    }
    .icon-btn:hover { background: var(--bg-surface-subtle); border-color: var(--border-strong); color: var(--text-primary); }

    .profile-menu-root { position: relative; }
    .profile-trigger {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 36px;
      min-height: 36px;
      padding: 0 8px;
      border: 1px solid transparent;
      border-radius: var(--radius-sm);
      background: transparent;
      color: var(--text-primary);
      cursor: pointer;
      transition: background-color var(--transition-fast), border-color var(--transition-fast);
    }
    .profile-trigger:hover, .profile-trigger[aria-expanded="true"] { background: var(--bg-surface-subtle); border-color: var(--border-default); }
    .avatar {
      display: grid;
      place-items: center;
      width: 28px;
      height: 28px;
      border: 1px solid var(--info-border);
      border-radius: 50%;
      background: var(--primary-soft);
      color: var(--primary-text);
      font-size: 11px;
      font-weight: 700;
      flex: none;
    }
    .user-name {
      font-size: 12px;
      font-weight: 600;
      color: var(--text-primary);
      white-space: nowrap;
    }
    .chevron-icon { width: 14px; height: 14px; fill: none; stroke: var(--text-muted); stroke-width: 2; flex: none; }
    @media (max-width: 640px) { .user-name, .navbar-ref-badge { display: none; } }

    .profile-dropdown {
      position: absolute;
      right: 0;
      top: calc(100% + 0.5rem);
      z-index: 60;
      min-width: 14rem;
      padding: 0.4rem;
      border: 1px solid var(--border-default);
      border-radius: var(--radius-md);
      background: var(--bg-surface);
      box-shadow: var(--shadow-lg);
      display: grid;
      gap: 0.2rem;
    }
    .dropdown-header { padding: 0.5rem 0.65rem 0.6rem; border-bottom: 1px solid var(--border-default); display: grid; gap: 0.15rem; }
    .dropdown-header strong { font-size: 0.85rem; color: var(--text-primary); }
    .dropdown-header small { font-size: 0.75rem; color: var(--text-muted); overflow: hidden; text-overflow: ellipsis; }
    .role-pill { justify-self: start; margin-top: 0.25rem; padding: 0.12rem 0.45rem; border-radius: 999px; background: var(--primary-soft); color: var(--primary-text); font-size: 0.65rem; font-weight: 700; }
    .profile-dropdown a, .profile-dropdown button {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      padding: 0.5rem 0.65rem;
      border: 0;
      border-radius: var(--radius-sm);
      background: transparent;
      color: var(--text-primary);
      text-decoration: none;
      font-size: 0.82rem;
      font-weight: 500;
      cursor: pointer;
    }
    .profile-dropdown a:hover, .profile-dropdown button:hover { background: var(--bg-surface-subtle); }
    .profile-dropdown .danger-item { color: var(--danger); }
    .profile-dropdown .danger-item:hover { background: var(--danger-soft); }

    .workspace-content {
      width: 100%;
      height: 100%;
      min-height: 0;
      min-width: 0;
      box-sizing: border-box;
      overflow-y: auto;
      overscroll-behavior: contain;
      padding: 1.25rem clamp(1rem, 2vw, 1.75rem);
      background: var(--bg-canvas);
    }

    /* Mobile Bottom Bar (hidden on desktop) */
    .mobile-bottom-bar { display: none; }
    .mobile-drawer-backdrop { display: none; }

    @media (max-width: 960px) {
      .user-meta, .chevron-icon { display: none; }
    }

    @media (max-width: 760px) {
      :host { height: auto; min-height: 100vh; }
      .workspace-shell, .workspace-shell.compact { grid-template-columns: minmax(0, 1fr); height: auto; min-height: 100vh; overflow: visible; }
      .workspace-sidebar {
        position: fixed;
        top: 0;
        left: 0;
        bottom: 4rem;
        z-index: 70;
        width: min(18rem, 85vw);
        transform: translateX(-105%);
        transition: transform var(--transition-base);
        box-shadow: var(--shadow-lg);
      }
      .workspace-sidebar.mobile-open { transform: translateX(0); }
      .sidebar-collapse-toggle { display: none; }
      .mobile-drawer-backdrop {
        display: block;
        position: fixed;
        inset: 0;
        z-index: 65;
        background: rgba(15, 23, 42, 0.55);
      }
      .workspace-main { height: auto; min-height: 100vh; overflow: visible; }
      .workspace-content { padding: 1rem 0.85rem 5.25rem; overflow: visible; }
      .mobile-bottom-bar {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 50;
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: 1fr;
        align-items: center;
        height: 4rem;
        padding: 0 0.25rem env(safe-area-inset-bottom);
        border-top: 1px solid var(--border-default);
        background: var(--bg-surface);
        box-shadow: 0 -2px 10px rgba(15, 23, 42, 0.06);
      }
      .mobile-bottom-bar a, .mobile-bottom-bar button {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0.2rem;
        min-height: 3.25rem;
        padding: 0.25rem;
        border: 0;
        border-radius: var(--radius-sm);
        background: transparent;
        color: var(--text-muted);
        text-decoration: none;
        font: inherit;
        font-size: 0.68rem;
        font-weight: 600;
        cursor: pointer;
      }
      .mobile-bottom-bar a.active, .mobile-bottom-bar button.active {
        color: var(--primary-text);
        background: var(--primary-soft);
      }
      .mobile-bottom-bar .nav-icon { width: 1.2rem; height: 1.2rem; }
    }

    @media (prefers-reduced-motion: reduce) {
      .workspace-shell, .nav-items, .group-chevron, .workspace-sidebar, .workspace-sidebar nav a { transition: none; }
    }
  `],
})
export class ClientLayoutComponent {
  readonly auth = inject(AuthService);
  readonly theme = inject(ThemeService);
  private readonly router = inject(Router);
  private readonly hostRef = inject(ElementRef<HTMLElement>);
  private readonly collapsedGroups = new Set<string>();

  compact = false;
  mobileDrawerOpen = false;
  profileMenuOpen = false;

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.profileMenuOpen = false;
    this.mobileDrawerOpen = false;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (!target.closest('.profile-menu-root')) {
      this.profileMenuOpen = false;
    }
  }

  get displayUserName(): string {
    const raw = (this.auth.user?.fullName ?? '').trim();
    const roleMap: Record<string, string> = {
      conseiller: 'Conseiller',
      analyste: 'Analyste',
      responsable: 'Responsable',
      administrateur: 'Administrateur',
    };
    const roleFallback = roleMap[this.auth.user?.role ?? ''] ?? 'Utilisateur';
    if (!raw || /^compte\s+de\s+d[ée]monstration\b/i.test(raw)) {
      return roleFallback;
    }
    return raw;
  }

  get userInitials(): string {
    return (this.displayUserName || this.auth.user?.email || 'C360')
      .trim()
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part.charAt(0).toLocaleUpperCase('fr-FR'))
      .join('');
  }

  get homePath(): string {
    return this.auth.user?.role === 'administrateur'
      ? '/admin/dashboard'
      : `/home/${this.auth.user?.role ?? 'conseiller'}`;
  }

  get roleLabel(): string {
    return this.auth.user?.role.toLocaleUpperCase('fr-FR') ?? '';
  }

  get pageTitle(): string {
    const url = this.router.url.split('?')[0].replace(/\/$/, '') || '/';
    const parts = url.split('/').filter(Boolean);
    if (parts[0] === 'home' || (parts[0] === 'admin' && parts[1] === 'dashboard')) return 'Tableau de bord';
    if (parts[0] === 'dossiers' && parts[1] && parts[1] !== 'nouveau') {
      return parts[2] === 'garanties' ? 'Garanties du dossier' : 'Détail du dossier';
    }
    if (parts[0] === 'analyses' && parts[1] === 'dossier') return 'Instruction du dossier';
    if (parts[0] === 'recharges') return 'Recharges de crédit';
    if (parts[0] === 'mainlevees') return 'Garanties et mainlevées';
    if (parts[0] === 'assurances') return 'Assurances emprunteur';
    const crumbs = this.breadcrumbs;
    return crumbs[crumbs.length - 1]?.label ?? 'CRÉDIT 360°';
  }

  get secondaryReference(): string {
    const url = this.router.url.split('?')[0].replace(/\/$/, '') || '/';
    const parts = url.split('/').filter(Boolean);
    if (parts[0] === 'dossiers' && parts[1] && parts[1] !== 'nouveau') {
      return decodeURIComponent(parts[1]);
    }
    if (parts[0] === 'analyses' && parts[1] === 'dossier' && parts[2]) {
      return decodeURIComponent(parts[2]);
    }
    return '';
  }

  get breadcrumbs(): { label: string; path?: string }[] {
    const url = this.router.url.split('?')[0].replace(/\/$/, '') || '/';
    const parts = url.split('/').filter(Boolean);
    const name = (value: string): string => decodeURIComponent(value);
    if (parts[0] === 'home' || (parts[0] === 'admin' && parts[1] === 'dashboard')) return [{ label: 'Pilotage' }];
    if (parts[0] === 'clients') return parts.length > 1 ? [{ label: 'Clients', path: '/clients' }, { label: 'Fiche client' }] : [{ label: 'Clients' }];
    if (parts[0] === 'simulations') {
      return parts.length > 1
        ? [{ label: 'Simulations', path: '/simulations' }, { label: 'Détail de la simulation' }]
        : [{ label: 'Relation client' }, { label: 'Simulations' }];
    }
    if (parts[0] === 'dossiers' && parts[1] === 'nouveau') {
      return [{ label: 'Dossiers', path: this.auth.hasPermission('UC-012') ? '/dossiers' : undefined }, { label: 'Nouveau dossier' }];
    }
    if (parts[0] === 'dossiers' && parts.length > 1) {
      const listPath = this.auth.hasPermission('UC-012') ? '/dossiers' : undefined;
      const detailPath = this.auth.hasPermission('UC-013') ? `/dossiers/${encodeURIComponent(parts[1])}` : undefined;
      return parts[2] === 'garanties'
        ? [{ label: 'Dossiers', path: listPath }, { label: name(parts[1]), path: detailPath }, { label: 'Garanties' }]
        : [{ label: 'Dossiers', path: listPath }, { label: name(parts[1]) }];
    }
    if (parts[0] === 'dossiers') return [{ label: 'Dossiers' }];
    if (parts[0] === 'analyses') {
      const labels: Record<string, string> = { 'a-traiter': 'Dossiers à traiter', 'mes-dossiers': 'Mes dossiers affectés', decisions: 'Décisions en attente' };
      if (parts[1] === 'dossier') {
        const source = new URLSearchParams(this.router.url.split('?')[1] ?? '').get('from');
        const sources: Record<string, { path: string; permission: string; label: string }> = {
          'a-traiter': { path: '/analyses/a-traiter', permission: 'UC-020', label: 'Dossiers à traiter' },
          'mes-dossiers': { path: '/analyses/mes-dossiers', permission: 'UC-020', label: 'Mes dossiers affectés' },
          decisions: { path: '/analyses/decisions', permission: 'UC-028', label: 'Décisions en attente' },
        };
        const selected = sources[source ?? ''];
        const fallback = this.auth.hasPermission('UC-028')
          ? sources['decisions']
          : this.auth.hasPermission('UC-020') ? sources['a-traiter'] : null;
        const parent = selected && this.auth.hasPermission(selected.permission) ? selected : fallback;
        return [{ label: parent?.label ?? 'Instruction', path: parent?.path }, { label: name(parts[2] ?? 'Dossier') }];
      }
      return [{ label: 'Instruction' }, { label: labels[parts[1]] ?? 'Tableau de bord' }];
    }
    if (parts[0] === 'admin') {
      return [
        { label: 'Administration' },
        {
          label: ({
            utilisateurs: 'Utilisateurs',
            roles: 'Rôles et permissions',
            'types-credits': 'Types de crédits',
            'pieces-requises': 'Pièces requises',
            habilitations: 'Habilitations financières',
            parametres: 'Paramètres système',
            audit: 'Journaux d’audit',
            assurances: 'Taux des assurances',
          } as Record<string, string>)[parts[1]] ?? 'Administration',
        },
      ];
    }
    const labels: Record<string, string> = {
      credits: 'Crédits mis en place',
      impayes: 'Impayés et recouvrement',
      recharges: 'Recharges',
      mainlevees: 'Mainlevées',
      assurances: 'Assurances',
      profil: 'Mon profil',
    };
    return [{ label: labels[parts[0]] ?? 'Espace métier' }];
  }

  get visibleNavigation(): WorkspaceNavigationGroup[] {
    const role = this.auth.user?.role;
    if (!role) return [];
    return WORKSPACE_NAVIGATION[role]
      .map(group => ({
        ...group,
        items: group.items.filter(item => this.auth.hasPermission(item.permission)),
      }))
      .filter(group => group.items.length > 0);
  }

  get mobileBottomItems(): WorkspaceNavigationItem[] {
    const flat = this.visibleNavigation.flatMap(g => g.items);
    return flat.slice(0, 4);
  }

  shortMobileLabel(label: string): string {
    const lower = label.toLocaleLowerCase('fr-FR');
    if (lower.includes('tableau') || lower.includes('accueil')) return 'Accueil';
    if (lower.includes('client')) return 'Clients';
    if (lower.includes('simulation')) return 'Simul.';
    if (lower.includes('dossier')) return 'Dossiers';
    if (lower.includes('crédit')) return 'Crédits';
    return label.split(' ')[0];
  }

  iconPath(label: string): string {
    const value = label.toLocaleLowerCase('fr-FR');
    if (value.includes('tableau') || value.includes('pilotage') || value.includes('accueil')) return 'M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z';
    if (value.includes('client')) return 'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75';
    if (value.includes('simulation')) return 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM7 7h10M7 12h2m3 0h2m3 0h.01M7 16h2m3 0h2m3 0h.01';
    if (value.includes('dossier') || value.includes('compl')) return 'M6 3h8l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM14 3v5h5M8 13h8M8 17h6';
    if (value.includes('décision') || value.includes('decision')) return 'M9 12l2 2 4-4M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z';
    if (value.includes('crédit') || value.includes('credit')) return 'M3 21h18M5 21V8l7-5 7 5v13M9 21v-7h6v7M3 9h18';
    if (value.includes('impay') || value.includes('recouv')) return 'M12 9v4m0 4h.01M10.3 3.86 1.82 18.5A2 2 0 0 0 3.55 21h16.9a2 2 0 0 0 1.73-2.5L13.7 3.86a2 2 0 0 0-3.4 0Z';
    if (value.includes('assur') || value.includes('garant')) return 'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11ZM9 12l2 2 4-4';
    if (value.includes('recharge') || value.includes('simuler une')) return 'M20 7v5h-5M4 17v-5h5m10-3a7 7 0 0 0-12-2L4 9m16 6-3 3a7 7 0 0 1-12-2';
    if (value.includes('mainlev')) return 'M9 12l2 2 4-4M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z';
    if (value.includes('utilisateur') || value.includes('profil')) return 'M20 21a8 8 0 0 0-16 0M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z';
    if (value.includes('rôle') || value.includes('role') || value.includes('permission') || value.includes('paramètre') || value.includes('parametre')) return 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-1.7 2.94-.08-.02a1.7 1.7 0 0 0-1.77.48l-.06.06h-3.4l-.04-.08a1.7 1.7 0 0 0-1.5-1.03l-.09-.01-1.7-2.94.05-.07a1.7 1.7 0 0 0 0-1.94l-.05-.07 1.7-2.94.09-.01a1.7 1.7 0 0 0 1.5-1.03l.04-.08h3.4l.06.06a1.7 1.7 0 0 0 1.77.48l.08-.02 1.7 2.94-.06.06A1.7 1.7 0 0 0 19.4 15Z';
    if (value.includes('audit') || value.includes('journal')) return 'M4 4h16v16H4zM8 8h8M8 12h8M8 16h5';
    if (value.includes('contrat')) return 'M8 3h8l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5a2 2 0 0 1 2-2ZM16 3v5h5M8 13h8M8 17h5';
    return 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 8v4l3 2';
  }

  targetPath(item: WorkspaceNavigationItem): string {
    return item.path === '/home' ? this.homePath : item.path;
  }

  isCollapsed(groupLabel: string): boolean {
    return this.collapsedGroups.has(groupLabel);
  }

  toggleGroup(groupLabel: string): void {
    if (this.collapsedGroups.has(groupLabel)) this.collapsedGroups.delete(groupLabel);
    else this.collapsedGroups.add(groupLabel);
  }

  toggleMobileDrawer(): void {
    this.mobileDrawerOpen = !this.mobileDrawerOpen;
  }

  closeMobileDrawer(): void {
    this.mobileDrawerOpen = false;
  }

  refreshAccess(): void {
    this.auth.refresh().subscribe({ error: () => this.auth.clearSession() });
  }

  isActive(item: WorkspaceNavigationItem): boolean {
    const tree = this.router.parseUrl(this.router.url);
    const current = tree.root.children['primary']?.segments.map(segment => `/${segment.path}`).join('') ?? '/';
    if (current === this.targetPath(item) || (item.path === '/credits' && current === '/admin/credits')) {
      const currentStatus = tree.queryParams['status'];
      return item.queryStatus ? currentStatus === item.queryStatus : currentStatus === undefined;
    }
    if (item.path === '/simulations' && current.startsWith('/simulations/')) return true;
    if (item.activeScope === 'clients') return current.startsWith('/clients/');
    if (item.activeScope === 'dossier') return /^\/dossiers\/[^/]+$/.test(current) && current !== '/dossiers/nouveau';
    return false;
  }

  logout(): void {
    this.profileMenuOpen = false;
    this.auth.logout().subscribe({
      complete: () => void this.router.navigateByUrl('/login'),
      error: () => { this.auth.clearSession(); void this.router.navigateByUrl('/login'); },
    });
  }
}
