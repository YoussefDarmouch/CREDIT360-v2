import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { CreditLifecycleApiService } from '../../core/services/credit-lifecycle-api.service';
import { OtpInputComponent, SignatureStepItem, SignatureStepperComponent } from '../../shared/ui/ui-otp-input.component';

@Component({
  selector: 'c360-client-signature',
  standalone: true,
  imports: [RouterLink, OtpInputComponent, SignatureStepperComponent],
  template: `
    <main class="signature-shell">
      <div class="ambient-glow" aria-hidden="true"></div>
      <section class="signature-card" aria-labelledby="sig-title">
        <header class="card-top">
          <a class="brand" [routerLink]="returnUrl || '/'" (click)="onBrandClick($event)">
            <span class="brand-mark">360°</span>
            <span>CRÉDIT 360°</span>
          </a>
          <span class="security-pill">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>
            Session chiffrée
          </span>
        </header>

        <div class="hero-block">
          <div class="shield-visual" [class.is-verified]="verified" aria-hidden="true">
            @if (verified) {
              <svg class="check-svg" viewBox="0 0 64 64">
                <circle class="check-circle" cx="32" cy="32" r="28" />
                <path class="check-path" d="M20 33l8 8 16-18" />
              </svg>
            } @else {
              <svg class="shield-svg" viewBox="0 0 72 72">
                <defs>
                  <linearGradient id="c360ShieldGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#0B192C" />
                    <stop offset="100%" stop-color="#2563EB" />
                  </linearGradient>
                </defs>
                <path class="shield-body" d="M36 6L12 15v19c0 15.5 10.2 28.6 24 32 13.8-3.4 24-16.5 24-32V15L36 6z" fill="url(#c360ShieldGrad)" />
                <path class="pen-nib" d="M26 42l2-7 13-13 5 5-13 13-7 2z" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linejoin="round" />
                <path class="sig-stroke" d="M24 48c4-3 8 2 12-1s8-2 12 0" fill="none" stroke="#34D399" stroke-width="2.4" stroke-linecap="round" />
              </svg>
            }
          </div>
          <p class="eyebrow">SIGNATURE ÉLECTRONIQUE</p>
          <h1 id="sig-title">Signature électronique sécurisée</h1>
          <p class="subtitle">Confirmez votre identité pour signer votre contrat de crédit.</p>
        </div>

        @if (challengeId) {
          <section class="summary-card" aria-label="Résumé du contrat">
            <div><span>Référence / Challenge</span><strong>{{ dossierRef || challengeId }}</strong></div>
            @if (clientName) { <div><span>Nom du client</span><strong>{{ clientName }}</strong></div> }
            @if (amountLabel) { <div><span>Montant du crédit</span><strong>{{ amountLabel }}</strong></div> }
            @if (durationLabel) { <div><span>Durée du crédit</span><strong>{{ durationLabel }}</strong></div> }
            <div><span>Rôle du signataire</span><strong>Client</strong></div>
            <div><span>Destination</span><strong>Courriel enregistré (masqué)</strong></div>
          </section>
        }

        <section class="tracker-block" aria-label="Avancement des signatures">
          <c360-signature-stepper [steps]="stepperItems" />
        </section>

        @if (!challengeId) {
          <div class="alert error" role="alert">
            <strong>Lien de signature incomplet</strong>
            <p>Utilisez le lien complet transmis par votre conseiller pour accéder à la vérification.</p>
          </div>
        } @else if (verified) {
          <section class="success-banner" role="status" aria-live="polite">
            <strong>Signature confirmée avec succès</strong>
            <p>{{ successDetail }}</p>
            @if (fromWorkspace || returnUrl) {
              <button class="secondary-link" type="button" (click)="returnToWorkspace()">Retour au dossier</button>
            } @else {
              <a class="secondary-link" routerLink="/">Retour à l’accueil CRÉDIT 360°</a>
            }
          </section>
        } @else {
          @if (error) {
            <div class="alert error" role="alert">
              <strong>{{ errorTitle }}</strong>
              <p>{{ error }}</p>
            </div>
          }
          @if (resendInfo) {
            <div class="alert info" role="status">{{ resendInfo }}</div>
          }

          <form class="otp-form" (submit)="$event.preventDefault(); confirm()">
            <div class="otp-header">
              <label>Code de vérification à 6 chiffres</label>
              <span class="dest-hint">Envoyé à votre adresse de contact enregistrée</span>
            </div>

            <c360-otp-input
              [value]="code"
              [disabled]="busy || !csrfReady"
              [invalid]="!!error"
              (valueChange)="onCodeChange($event)"
              (completed)="confirm()"
            />

            <div class="form-actions">
              <button class="primary-btn" type="submit" [disabled]="busy || !csrfReady || code.length !== 6">
                @if (busy) { <span class="spinner" aria-hidden="true"></span> }
                {{ busy ? 'Vérification sécurisée…' : 'Confirmer la signature' }}
              </button>
              <button class="secondary-btn" type="button" [disabled]="busy" (click)="requestResend()">
                Renvoyer le code
              </button>
            </div>
          </form>
        }
      </section>
    </main>
  `,
  styles: [`
    :host { display: block; min-height: 100vh; background: linear-gradient(145deg, #0B192C 0%, #102A4C 55%, #1E3A8A 100%); font-family: var(--ds-font-family); }
    .signature-shell { position: relative; min-height: 100vh; display: grid; place-items: center; padding: 1.5rem 1rem; overflow: hidden; }
    .ambient-glow { position: absolute; width: 32rem; height: 32rem; border-radius: 999px; background: radial-gradient(circle, rgba(37, 99, 235, 0.28), transparent 70%); top: -8rem; right: -8rem; pointer-events: none; }
    .signature-card { position: relative; width: min(100%, 40rem); padding: clamp(1.4rem, 4vw, 2.25rem); border: 1px solid var(--border-default); border-radius: 1.25rem; background: var(--bg-surface); box-shadow: 0 24px 60px rgba(11, 25, 44, 0.35); display: grid; gap: 1.35rem; }
    .card-top { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap; }
    .brand { display: inline-flex; align-items: center; gap: 0.55rem; color: var(--text-primary); font-weight: 800; font-size: 0.95rem; text-decoration: none; }
    .brand-mark { display: grid; place-items: center; width: 2rem; height: 2rem; border-radius: 0.55rem; background: linear-gradient(135deg, #0B192C, #2563EB); color: #FFFFFF; font-size: 0.72rem; font-weight: 800; }
    .security-pill { display: inline-flex; align-items: center; gap: 0.35rem; padding: 0.3rem 0.65rem; border-radius: 999px; background: var(--success-soft); color: var(--success); font-size: 0.75rem; font-weight: 600; }
    .security-pill svg { width: 0.9rem; height: 0.9rem; fill: none; stroke: currentColor; stroke-width: 2.2; }
    .hero-block { display: grid; gap: 0.35rem; text-align: center; justify-items: center; }
    .shield-visual { width: 4.5rem; height: 4.5rem; display: grid; place-items: center; margin-bottom: 0.25rem; }
    .shield-svg { width: 4.5rem; height: 4.5rem; animation: float-shield 3.6s ease-in-out infinite; }
    .sig-stroke { stroke-dasharray: 40; stroke-dashoffset: 40; animation: draw-stroke 1.4s ease forwards 0.2s; }
    .check-svg { width: 4.25rem; height: 4.25rem; }
    .check-circle { fill: #ECFDF5; stroke: #10B981; stroke-width: 3; }
    .check-path { fill: none; stroke: #059669; stroke-width: 3.5; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 48; stroke-dashoffset: 48; animation: draw-check 0.45s ease forwards; }
    .eyebrow { margin: 0; color: var(--primary-text); font-size: 0.72rem; font-weight: 800; letter-spacing: 0.12em; }
    h1 { margin: 0; color: var(--text-primary); font-size: clamp(1.35rem, 3vw, 1.75rem); font-weight: 800; letter-spacing: -0.02em; }
    .subtitle { margin: 0; color: var(--text-secondary); font-size: 0.92rem; line-height: 1.5; max-width: 30rem; }
    .summary-card { display: grid; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); gap: 0.85rem; padding: 1rem; border: 1px solid var(--border-default); border-radius: var(--radius-lg); background: var(--bg-surface-subtle); }
    .summary-card > div { display: grid; gap: 0.2rem; min-width: 0; }
    .summary-card span { color: var(--text-muted); font-size: 0.72rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; }
    .summary-card strong { color: var(--text-primary); font-size: 0.86rem; overflow-wrap: anywhere; }
    .otp-form { display: grid; gap: 1rem; padding-top: 0.25rem; }
    .otp-header { display: grid; gap: 0.2rem; }
    .otp-header label { color: var(--text-primary); font-size: 0.86rem; font-weight: 700; }
    .dest-hint { color: var(--text-secondary); font-size: 0.78rem; }
    .form-actions { display: flex; flex-wrap: wrap; gap: 0.65rem; align-items: center; margin-top: 0.25rem; }
    .primary-btn, .secondary-btn, .secondary-link { display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem; min-height: 2.75rem; padding: 0.65rem 1.15rem; border-radius: var(--radius-md); font: inherit; font-size: 0.88rem; font-weight: 700; cursor: pointer; text-decoration: none; transition: background-color 160ms ease, border-color 160ms ease, transform 140ms ease; }
    .primary-btn { border: 1px solid var(--primary); background: var(--primary); color: #FFFFFF; }
    .primary-btn:hover:not(:disabled) { background: var(--primary-hover); }
    .primary-btn:disabled, .secondary-btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .secondary-btn, .secondary-link { border: 1px solid var(--border-default); background: var(--bg-surface); color: var(--text-primary); }
    .secondary-btn:hover:not(:disabled), .secondary-link:hover { border-color: var(--border-strong); background: var(--bg-surface-subtle); }
    .spinner { width: 0.95rem; height: 0.95rem; border: 2px solid rgba(255, 255, 255, 0.35); border-top-color: #FFFFFF; border-radius: 50%; animation: spin 0.7s linear infinite; }
    .alert { padding: 0.85rem 1rem; border-radius: var(--radius-md); display: grid; gap: 0.25rem; font-size: 0.84rem; }
    .alert p { margin: 0; }
    .alert.error { background: var(--danger-soft); border: 1px solid var(--danger-border); color: var(--danger); }
    .alert.info { background: var(--primary-soft); border: 1px solid var(--border-default); color: var(--primary-text); }
    .success-banner { display: grid; gap: 0.5rem; justify-items: start; padding: 1rem 1.1rem; border-radius: var(--radius-lg); background: var(--success-soft); border: 1px solid rgba(16, 185, 129, 0.35); color: var(--success); }
    .success-banner strong { font-size: 0.98rem; }
    .success-banner p { margin: 0; color: var(--text-primary); font-size: 0.86rem; }
    @keyframes float-shield { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
    @keyframes draw-stroke { to { stroke-dashoffset: 0; } }
    @keyframes draw-check { to { stroke-dashoffset: 0; } }
    @keyframes spin { to { transform: rotate(360deg); } }
  `],
})
export class ClientSignatureComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(CreditLifecycleApiService);
  private readonly auth = inject(AuthService);

  challengeId = '';
  dossierRef = '';
  clientName = '';
  amountLabel = '';
  durationLabel = '';
  fromWorkspace = false;
  returnUrl = '';
  code = '';
  busy = false;
  csrfReady = false;
  verified = false;
  allSigned = false;
  errorTitle = 'Code invalide';
  error = '';
  resendInfo = '';
  successDetail = '';

  get stepperItems(): SignatureStepItem[] {
    return [
      { signerType: 'CONSEILLER', label: 'Conseiller', signed: this.allSigned, signedAt: null },
      { signerType: 'CLIENT', label: 'Client', signed: this.verified, signedAt: null, active: !this.verified && !!this.challengeId },
      { signerType: 'RESPONSABLE', label: 'Responsable', signed: this.allSigned, signedAt: null },
    ];
  }

  ngOnInit(): void {
    const qp = this.route.snapshot.queryParamMap;
    this.challengeId = qp.get('challengeId') ?? '';
    this.dossierRef = qp.get('ref') ?? '';
    this.clientName = qp.get('client') ?? '';
    this.amountLabel = qp.get('amount') ?? '';
    this.durationLabel = qp.get('duration') ?? '';
    this.fromWorkspace = qp.get('fromWorkspace') === '1';
    this.returnUrl = this.sanitizeReturnUrl(qp.get('returnUrl'));
    if (!this.challengeId) return;
    this.auth.prepareCsrf().subscribe({
      next: () => { this.csrfReady = true; },
      error: () => {
        this.errorTitle = 'Initialisation impossible';
        this.error = 'La protection CSRF ne peut pas être initialisée. Rechargez la page.';
      },
    });
  }

  onCodeChange(value: string): void {
    this.code = value;
    if (this.error) this.error = '';
  }

  confirm(): void {
    if (!this.challengeId || !/^[0-9]{6}$/.test(this.code) || this.busy || !this.csrfReady) return;
    this.busy = true;
    this.error = '';
    this.resendInfo = '';
    this.api.confirmClient(this.challengeId, this.code).subscribe({
      next: result => {
        this.busy = false;
        if (!result.confirmed) {
          this.applyOtpError(result.errorCode);
          return;
        }
        this.verified = true;
        this.allSigned = result.allSigned;
        this.successDetail = result.allSigned
          ? 'Les trois signatures sont réunies. Votre dossier passe à l’étape suivante.'
          : 'Votre signature client a bien été enregistrée.';
        this.notifyWorkspace(result.allSigned);
      },
      error: () => {
        this.busy = false;
        this.errorTitle = 'Vérification impossible';
        this.error = 'La confirmation n’a pas abouti. Vérifiez le code ou demandez un nouveau challenge à votre conseiller.';
      },
    });
  }

  requestResend(): void {
    this.resendInfo = 'Pour votre sécurité, un nouveau code doit être émis par votre conseiller depuis la fiche du dossier.';
  }

  onBrandClick(event: Event): void {
    if (this.fromWorkspace || this.returnUrl) {
      event.preventDefault();
      this.returnToWorkspace();
    }
  }

  returnToWorkspace(): void {
    if (typeof window !== 'undefined' && this.fromWorkspace && window.opener && !window.opener.closed) {
      try { window.opener.focus(); } catch { /* ignore cross-window focus restriction */ }
      window.close();
      if (window.closed) return;
    }
    this.router.navigateByUrl(this.returnUrl || '/');
  }

  private sanitizeReturnUrl(raw: string | null): string {
    if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '';
    return raw;
  }

  private notifyWorkspace(allSigned: boolean): void {
    const payload = {
      type: 'CLIENT_SIGNATURE_CONFIRMED',
      reference: this.dossierRef,
      challengeId: this.challengeId,
      allSigned,
      ts: Date.now(),
    };
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const channel = new BroadcastChannel('credit360-signature-events');
        channel.postMessage(payload);
        channel.close();
      } catch { /* ignore */ }
    }
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('credit360_signature_event', JSON.stringify(payload));
      } catch { /* ignore */ }
    }
  }

  private applyOtpError(errorCode: string | null): void {
    if (errorCode?.includes('EXPIRED')) {
      this.errorTitle = 'Code expiré';
      this.error = 'Ce code de vérification a expiré. Demandez un nouveau code à votre conseiller.';
    } else if (errorCode?.includes('ATTEMPTS')) {
      this.errorTitle = 'Trop de tentatives';
      this.error = 'Le nombre maximal de tentatives a été atteint. Un nouveau challenge est requis.';
    } else {
      this.errorTitle = 'Code invalide';
      this.error = `Le code saisi est incorrect (${errorCode ?? 'INVALID'}). Vérifiez les 6 chiffres et réessayez.`;
    }
  }
}
