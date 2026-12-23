import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

export type ThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'credit360-theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  readonly theme = signal<ThemeMode>('light');

  constructor() {
    this.applyTheme(this.resolveInitialTheme(), false);
  }

  toggle(): void {
    this.setTheme(this.theme() === 'light' ? 'dark' : 'light');
  }

  setTheme(mode: ThemeMode): void {
    this.applyTheme(mode, true);
  }

  private resolveInitialTheme(): ThemeMode {
    try {
      const saved = this.document.defaultView?.localStorage?.getItem(STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') {
        return saved;
      }
      const prefersDark = this.document.defaultView?.matchMedia?.('(prefers-color-scheme: dark)').matches;
      return prefersDark ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  }

  private applyTheme(mode: ThemeMode, persist: boolean): void {
    this.theme.set(mode);
    const root = this.document.documentElement;
    if (root) {
      root.setAttribute('data-theme', mode);
      root.style.colorScheme = mode;
    }
    if (persist) {
      try {
        this.document.defaultView?.localStorage?.setItem(STORAGE_KEY, mode);
      } catch {
        // Ignore storage access errors in restricted environments.
      }
    }
  }
}

