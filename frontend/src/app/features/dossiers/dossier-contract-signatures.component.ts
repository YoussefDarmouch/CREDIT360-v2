import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ContractRecord, CreditLifecycleApiService, OtpChallenge, SignatureStatus } from '../../core/services/credit-lifecycle-api.service';
import { ConfirmDialogComponent, ModalFormComponent } from '../../shared/ui/ui-dialog.component';
import { OtpInputComponent, SignatureStepItem, SignatureStepperComponent } from '../../shared/ui/ui-otp-input.component';
import { DemoOtpCommandComponent } from '../../shared/ui/demo-otp-command.component';
import { ToastComponent } from '../../shared/ui/ui-primitives.component';

@Component({
  selector: 'c360-dossier-contract-signatures',
  standalone: true,
  imports: [DecimalPipe, FormsModule, ToastComponent, ConfirmDialogComponent, ModalFormComponent, OtpInputComponent, SignatureStepperComponent, DemoOtpCommandComponent],
  template: `
    @if (available) {
      <section class="panel lifecycle" id="dossier-contract">
        <div class="section-header">
          <div>
            <p class="eyebrow">CONTRAT ET SIGNATURES</p>
            <h2>Signature électronique du contrat</h2>
          </div>
          @if (contract && auth.hasPermission('UC-013')) {
            <div class="header-actions">
              <button class="secondary" type="button" (click)="downloadContract()">Télécharger le PDF</button>
              <button class="secondary" type="button" [disabled]="busy" (click)="loadSignatures()">Actualiser les signatures</button>
            </div>
          }
        </div>

        @if (error) { <div class="notice error" role="alert">{{ error }}</div> }
        @if (message) { <c360-toast [message]="message" tone="success" (dismiss)="message=''" /> }

        <c360-confirm-dialog
          [open]="revisionConfirmationOpen"
          title="Créer une nouvelle version ?"
          message="Une nouvelle version rendra les signatures de la version actuelle non applicables. Continuer ?"
          [busy]="busy"
          (cancel)="revisionConfirmationOpen=false"
          (confirm)="confirmGenerateContract()"
        />

        <!-- Contract Summary Card -->
        <section class="summary-card" aria-label="Résumé du contrat">
          <div><span>Référence du dossier</span><strong>{{ reference }}</strong></div>
          @if (clientName) { <div><span>Nom du client</span><strong>{{ clientName }}</strong></div> }
          @if (amount !== null) { <div><span>Montant du crédit</span><strong>{{ amount | number:'1.2-2' }} MAD</strong></div> }
          @if (durationMonths !== null) { <div><span>Durée du crédit</span><strong>{{ durationMonths }} mois</strong></div> }
          <div><span>Rôle du signataire</span><strong>{{ signerLabel(challengeSigner || signerType) }}</strong></div>
          @if (contract) { <div><span>Version / Empreinte</span><strong>v{{ contract.revision }} · <code>{{ contract.sha256.slice(0, 12) }}…</code></strong></div> }
        </section>

        @if (status === 'ACCEPTE' && canGenerate) {
          <div class="contract-gen-row">
            <button class="primary" type="button" [disabled]="busy || loading || !contractAvailabilityVerified" (click)="generateContract()">
              {{ busy ? 'Traitement…' : (existingContract ? 'Générer une nouvelle version du contrat' : 'Générer le contrat PDF') }}
            </button>
          </div>
        }

        @if (loading) { <p class="state" role="status">Chargement du contrat et des signatures…</p> }

        @if (existingContract && !contract && auth.hasPermission('UC-013')) {
          <p class="hint">Un contrat existe. Les métadonnées des signatures ne sont pas accessibles avec vos permissions effectives.</p>
          <button class="secondary" type="button" (click)="downloadContract()">Télécharger le PDF</button>
        }

        @if (contract && auth.hasPermission('UC-013') && signatureStatus) {
          <div class="stepper-wrap">
            <c360-signature-stepper [steps]="stepperItems" />
          </div>
        }

        @if (lastSuccessMessage) {
          <section class="success-card" role="status" aria-live="polite">
            <svg class="check-svg" viewBox="0 0 64 64" aria-hidden="true">
              <circle class="check-circle" cx="32" cy="32" r="28" />
              <path class="check-path" d="M20 33l8 8 16-18" />
            </svg>
            <div>
              <strong>Signature confirmée avec succès</strong>
              <p>{{ lastSuccessMessage }}</p>
            </div>
          </section>
        }

        @if (status === 'ACCEPTE' && canIssueOtp) {
          <div class="otp-workspace">
            <div class="signer-bar">
              <label>
                <span>Signataire</span>
                <select name="signer" [(ngModel)]="signerType">
                  <option value="CLIENT">Client</option>
                  @if (auth.user?.role === 'conseiller') { <option value="CONSEILLER">Conseiller</option> }
                  @if (auth.user?.role === 'responsable') { <option value="RESPONSABLE">Responsable habilité</option> }
                </select>
              </label>
              <button class="secondary" type="button" [disabled]="busy || loading" (click)="issueOtp()">
                {{ challenge && challengeSigner === signerType ? 'Renvoyer / Rouvrir' : 'Envoyer un code OTP' }}
              </button>
            </div>
          </div>

          <c360-modal-form
            [open]="otpModalOpen && !!challenge"
            [title]="challengeSigner === 'CLIENT' ? 'Lien de signature client' : 'Signature électronique sécurisée'"
            [eyebrow]="challengeSigner === 'CLIENT' ? 'SIGNATURE CLIENT' : 'VÉRIFICATION OTP'"
            [busy]="busy"
            size="md"
            (dismiss)="closeOtpModal()"
          >
            <div modal-body class="otp-modal-body">
              @if (challenge) {
                <div class="otp-hero">
                  <div class="shield-badge" aria-hidden="true">
                    <svg viewBox="0 0 64 64">
                      <path d="M32 6L10 14v17c0 14 9.4 25.8 22 29 12.6-3.2 22-15 22-29V14L32 6z" fill="#0B192C" />
                      <path d="M23 38l2-6 11-11 4 4-11 11-6 2z" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linejoin="round" />
                      <path d="M21 44c4-2 7 2 11-1s7-2 11 0" fill="none" stroke="#34D399" stroke-width="2.2" stroke-linecap="round" />
                    </svg>
                  </div>
                  <div>
                    <h3>{{ challengeSigner === 'CLIENT' ? 'Partagez le lien de signature' : 'Confirmez votre identité' }}</h3>
                    <p>{{ challengeSigner === 'CLIENT' ? 'Le client signe depuis sa page dédiée sans interrompre votre dossier.' : 'Saisissez le code à 6 chiffres pour signer le contrat.' }}</p>
                  </div>
                </div>

                <div class="challenge-meta">
                  <span>Destination : <strong>{{ maskedDestination }}</strong></span>
                  <span class="countdown" [class.expired]="remainingSeconds === 0">
                    @if (remainingSeconds > 0) {
                      Expire dans <strong>{{ formattedCountdown }}</strong>
                    } @else {
                      Code expiré
                    }
                  </span>
                </div>

                @if (challenge.deliveryMode === 'LOCAL_OUTBOX') {
                  <p class="notice success">
                    Code déposé dans la boîte locale sécurisée. Récupération unique :
                  </p>
                  <c360-demo-otp-command [challengeId]="challenge.challengeId" [authorizedInternalUser]="canShowDemoOtpCommand" />
                }

                @if (challengeSigner === 'CLIENT') {
                  <p class="hint">
                    {{ challenge.deliveryMode === 'EMAIL'
                      ? 'Le client confirme depuis le lien envoyé à son adresse de contact.'
                      : 'En mode local, ouvrez le lien dans un nouvel onglet ou copiez-le pour tester sans quitter ce dossier.' }}
                  </p>
                  <div class="link-box">
                    <code>{{ clientSignatureUrl }}</code>
                    <button class="secondary" type="button" (click)="copyClientLink()">
                      {{ linkCopied ? 'Lien copié' : 'Copier le lien' }}
                    </button>
                  </div>
                } @else if (auth.hasPermission('UC-036')) {
                  @if (otpError) {
                    <div class="notice error" role="alert">{{ otpError }}</div>
                  }
                  <div class="otp-input-block">
                    <label>Code de vérification à 6 chiffres</label>
                    <c360-otp-input
                      [value]="otpCode"
                      [disabled]="busy || remainingSeconds === 0"
                      [invalid]="!!otpError"
                      (valueChange)="onOtpChange($event)"
                      (completed)="confirmOtp()"
                    />
                  </div>
                }
              }
            </div>

            <div modal-actions>
              <button type="button" [disabled]="busy" (click)="closeOtpModal()">Fermer</button>
              <button type="button" [disabled]="busy || remainingSeconds > 0" (click)="issueOtp()">
                {{ remainingSeconds > 0 ? 'Renvoyer (' + formattedCountdown + ')' : 'Renvoyer le code' }}
              </button>
              @if (challengeSigner === 'CLIENT') {
                <a class="primary" [href]="workspaceClientSignatureUrl" target="_blank" (click)="openClientSignatureTab($event)">
                  Ouvrir dans un nouvel onglet
                </a>
              } @else if (auth.hasPermission('UC-036')) {
                <button class="primary" type="button" [disabled]="busy || otpCode.length !== 6 || remainingSeconds === 0" (click)="confirmOtp()">
                  {{ busy ? 'Vérification…' : 'Confirmer la signature' }}
                </button>
              }
            </div>
          </c360-modal-form>
        }

        @if (!loading && !existingContract && !contract && status === 'ACCEPTE') {
          <p class="empty">Aucun contrat n’a encore été généré.</p>
        }

        @if (status === 'SIGNE' && canPutInPlace) {
          <section class="setup">
            <p class="eyebrow">MISE EN PLACE</p>
            <h3>Déblocage simulé pour démonstration PFE</h3>
            <p>Aucun ordre n’est transmis à un système bancaire.</p>
            <button class="primary" type="button" [disabled]="busy" (click)="putInPlace()">Confirmer la mise en place simulée</button>
          </section>
        }
      </section>
    }
  `,
  styles: [`
    :host { display: block; }
    .panel { padding: 1.25rem; border: 1px solid var(--border-default); border-radius: var(--radius-lg); background: var(--bg-surface); box-shadow: var(--shadow-sm); display: grid; gap: 1rem; }
    .section-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; flex-wrap: wrap; }
    .section-header h2 { margin: 0.2rem 0 0; color: var(--text-primary); font-size: 1.15rem; }
    .header-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
    .eyebrow { margin: 0; color: var(--primary-text); font-size: 0.68rem; font-weight: 800; letter-spacing: 0.1em; }
    .summary-card { display: grid; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); gap: 0.8rem; padding: 0.95rem 1rem; border: 1px solid var(--border-default); border-radius: var(--radius-md); background: var(--bg-surface-subtle); }
    .summary-card > div { display: grid; gap: 0.18rem; min-width: 0; }
    .summary-card span { color: var(--text-muted); font-size: 0.72rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; }
    .summary-card strong { color: var(--text-primary); font-size: 0.86rem; overflow-wrap: anywhere; }
    .stepper-wrap { padding: 0.25rem 0; }
    .otp-workspace { display: grid; gap: 1rem; }
    .signer-bar { display: flex; align-items: end; gap: 0.75rem; flex-wrap: wrap; }
    .signer-bar label { display: grid; gap: 0.35rem; color: var(--text-secondary); font-size: 0.82rem; font-weight: 600; min-width: 14rem; }
    .signer-bar select { min-height: 2.55rem; padding: 0.45rem 0.7rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); font: inherit; }
    .otp-card { display: grid; gap: 1rem; padding: 1.25rem; border: 1px solid var(--border-default); border-radius: var(--radius-lg); background: linear-gradient(180deg, var(--bg-surface) 0%, var(--bg-surface-subtle) 100%); box-shadow: var(--shadow-sm); }
    .otp-modal-body { display: grid; gap: 1rem; }
    .link-box { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.65rem 0.85rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface-subtle); }
    .link-box code { font-size: 0.78rem; color: var(--text-primary); overflow-wrap: anywhere; }
    .otp-hero { display: flex; align-items: center; gap: 0.9rem; }
    .shield-badge { width: 3.2rem; height: 3.2rem; flex: 0 0 3.2rem; }
    .shield-badge svg { width: 100%; height: 100%; }
    .otp-hero h3 { margin: 0; color: var(--text-primary); font-size: 1.05rem; font-weight: 800; }
    .otp-hero p { margin: 0.2rem 0 0; color: var(--text-secondary); font-size: 0.85rem; }
    .challenge-meta { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap; padding: 0.65rem 0.85rem; border-radius: var(--radius-sm); background: var(--bg-surface); border: 1px solid var(--border-default); font-size: 0.82rem; color: var(--text-secondary); }
    .countdown strong { color: var(--primary-text); font-variant-numeric: tabular-nums; }
    .countdown.expired { color: var(--danger); font-weight: 700; }
    .otp-input-block { display: grid; gap: 0.5rem; }
    .otp-input-block label { color: var(--text-primary); font-size: 0.84rem; font-weight: 700; }
    .otp-actions { display: flex; flex-wrap: wrap; gap: 0.65rem; align-items: center; }
    .success-card { display: flex; align-items: center; gap: 0.9rem; padding: 1rem 1.1rem; border-radius: var(--radius-md); background: var(--success-soft); border: 1px solid rgba(16, 185, 129, 0.35); color: var(--success); }
    .success-card strong { display: block; font-size: 0.95rem; }
    .success-card p { margin: 0.15rem 0 0; color: var(--text-primary); font-size: 0.84rem; }
    .check-svg { width: 2.8rem; height: 2.8rem; flex: 0 0 2.8rem; }
    .check-circle { fill: #ECFDF5; stroke: #10B981; stroke-width: 3; }
    .check-path { fill: none; stroke: #059669; stroke-width: 3.5; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 48; stroke-dashoffset: 48; animation: draw-check 0.45s ease forwards; }
    .primary, .secondary { display: inline-flex; align-items: center; justify-content: center; min-height: 2.5rem; padding: 0.55rem 0.95rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); font: inherit; font-weight: 600; text-decoration: none; cursor: pointer; }
    .secondary:hover:not(:disabled) { border-color: var(--border-strong); background: var(--bg-surface-subtle); }
    .primary { border-color: var(--primary); background: var(--primary); color: var(--text-on-primary); }
    .primary:hover:not(:disabled) { background: var(--primary-hover); }
    .primary:disabled, .secondary:disabled { opacity: 0.5; cursor: not-allowed; }
    .notice { padding: 0.75rem 0.9rem; border-radius: var(--radius-sm); font-size: 0.84rem; }
    .notice.error { background: var(--danger-soft); color: var(--danger); }
    .notice.success { background: var(--success-soft); color: var(--success); }
    .hint, .state, .empty { margin: 0; color: var(--text-muted); font-size: 0.84rem; }
    .setup { padding: 1rem; border-radius: var(--radius-md); background: var(--bg-surface-subtle); border: 1px solid var(--border-default); display: grid; gap: 0.5rem; justify-items: start; }
    .setup h3, .setup p { margin: 0; }
    .panel code { overflow-wrap: anywhere; }
    @keyframes draw-check { to { stroke-dashoffset: 0; } }
  `],
})
export class DossierContractSignaturesComponent implements OnInit, OnChanges, OnDestroy {
  @Input({ required: true }) reference = '';
  @Input({ required: true }) status = '';
  @Input() clientName = '';
  @Input() amount: number | string | null = null;
  @Input() durationMonths: number | null = null;
  @Input() returnUrl = '';
  @Output() readonly statusChanged = new EventEmitter<string>();
  @Output() readonly refreshRequested = new EventEmitter<void>();

  readonly auth = inject(AuthService);
  private readonly api = inject(CreditLifecycleApiService);
  private readonly router = inject(Router, { optional: true });
  private signatureChannel: BroadcastChannel | null = null;
  private readonly onStorageEvent = (event: StorageEvent) => {
    if (event.key !== 'credit360_signature_event' || !event.newValue) return;
    try { this.handleExternalSignatureEvent(JSON.parse(event.newValue)); } catch { /* ignore malformed payload */ }
  };
  private readonly onVisibilityChange = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible' && this.challengeSigner === 'CLIENT' && this.otpModalOpen && this.available) {
      this.loadSignatures();
      this.refreshRequested.emit();
    }
  };

  contract: ContractRecord | null = null;
  existingContract = false;
  contractAvailabilityVerified = false;
  signatureStatus: SignatureStatus | null = null;
  challenge: OtpChallenge | null = null;
  challengeSigner = '';
  signerType = 'CLIENT';
  otpCode = '';
  otpError = '';
  busy = false;
  loading = false;
  error = '';
  message = '';
  lastSuccessMessage = '';
  otpModalOpen = false;
  linkCopied = false;
  revisionConfirmationOpen = false;
  remainingSeconds = 0;
  private countdownTimer: ReturnType<typeof setInterval> | null = null;
  private idempotencyKey = crypto.randomUUID();

  get available(): boolean {
    return ['ACCEPTE', 'SIGNE', 'MIS_EN_PLACE'].includes(this.status)
      && (this.auth.hasPermission('UC-013') || this.auth.hasPermission('UC-034') || this.auth.hasPermission('UC-035') || this.auth.hasPermission('UC-036') || this.auth.hasPermission('UC-037'));
  }
  get canGenerate(): boolean { return this.auth.user?.role === 'conseiller' && this.auth.hasPermission('UC-034'); }
  get canIssueOtp(): boolean { return ['conseiller', 'responsable'].includes(this.auth.user?.role ?? '') && this.auth.hasPermission('UC-035'); }
  get canShowDemoOtpCommand(): boolean { return this.canIssueOtp; }
  get canConfirmStaffSignature(): boolean { return ['conseiller', 'responsable'].includes(this.auth.user?.role ?? '') && this.auth.hasPermission('UC-036'); }
  get canPutInPlace(): boolean { return ['responsable', 'administrateur'].includes(this.auth.user?.role ?? '') && this.auth.hasPermission('UC-037'); }

  get maskedDestination(): string {
    if (!this.challenge) return '';
    return this.challenge.deliveryMode === 'EMAIL'
      ? 'Courriel de contact enregistré (masqué)'
      : 'Boîte locale sécurisée (mode démonstration)';
  }

  get formattedCountdown(): string {
    const mins = Math.floor(this.remainingSeconds / 60);
    const secs = this.remainingSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  get stepperItems(): SignatureStepItem[] {
    const order: Array<{ type: string; label: string }> = [
      { type: 'CONSEILLER', label: 'Conseiller' },
      { type: 'CLIENT', label: 'Client' },
      { type: 'RESPONSABLE', label: 'Responsable' },
    ];
    const map = new Map((this.signatureStatus?.signers ?? []).map(s => [s.signerType, s]));
    return order.map(item => {
      const record = map.get(item.type);
      const signed = record?.signed ?? false;
      const active = !signed && !!this.challenge && this.challengeSigner === item.type;
      return {
        signerType: item.type,
        label: item.label,
        signed,
        signedAt: record?.signedAt ?? null,
        active,
      };
    });
  }

  signerLabel(type: string): string {
    if (type === 'CONSEILLER') return 'Conseiller';
    if (type === 'RESPONSABLE') return 'Responsable habilité';
    return 'Client';
  }

  ngOnInit(): void {
    if (typeof BroadcastChannel !== 'undefined') {
      this.signatureChannel = new BroadcastChannel('credit360-signature-events');
      this.signatureChannel.onmessage = event => this.handleExternalSignatureEvent(event.data);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', this.onStorageEvent);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if ((changes['reference'] || changes['status']) && this.available) {
      this.contract = null;
      this.signatureStatus = null;
      this.existingContract = false;
      this.contractAvailabilityVerified = false;
      if (this.auth.hasPermission('UC-013')) this.loadSignatures(true);
      else if (this.status === 'ACCEPTE' && this.canGenerate) this.detectExistingContract();
    }
  }

  ngOnDestroy(): void {
    this.stopCountdown();
    this.signatureChannel?.close();
    this.signatureChannel = null;
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', this.onStorageEvent);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
  }

  generateContract(): void {
    if (this.status !== 'ACCEPTE' || !this.canGenerate || !this.contractAvailabilityVerified) return;
    if (this.existingContract) { this.revisionConfirmationOpen = true; return; }
    this.createContract();
  }

  confirmGenerateContract(): void {
    if (!this.revisionConfirmationOpen || !this.existingContract || this.busy || this.status !== 'ACCEPTE' || !this.canGenerate || !this.contractAvailabilityVerified) return;
    this.revisionConfirmationOpen = false;
    this.createContract();
  }

  private createContract(): void {
    this.busy = true; this.error = ''; this.message = '';
    this.api.contract(this.reference).subscribe({
      next: result => { this.contract = result; this.existingContract = true; this.contractAvailabilityVerified = true; this.signatureStatus = null; this.busy = false; this.message = `Contrat version ${result.revision} généré.`; if (this.auth.hasPermission('UC-036')) this.loadSignatures(); },
      error: error => { this.busy = false; this.error = this.apiMessage(error, 'Le contrat n’a pas pu être généré.'); },
    });
  }

  downloadContract(): void {
    this.api.downloadContract(this.reference).subscribe({
      next: blob => { const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = `${this.reference}-contrat.pdf`; anchor.click(); URL.revokeObjectURL(url); },
      error: error => { this.error = this.apiMessage(error, 'Le contrat PDF n’est pas disponible.'); },
    });
  }

  loadSignatures(initial = false): void {
    this.loading = true; this.error = '';
    this.api.signatures(this.reference).subscribe({
      next: value => { this.existingContract = true; this.contractAvailabilityVerified = true; this.signatureStatus = value; this.contract = { documentId: value.contractDocumentId, revision: value.contractRevision, sha256: value.contractSha256, generatedAt: '' }; this.loading = false; },
      error: error => {
        this.loading = false;
        if (initial && this.status === 'ACCEPTE' && error instanceof HttpErrorResponse && error.status === 404) { this.existingContract = false; this.contractAvailabilityVerified = true; this.contract = null; this.signatureStatus = null; return; }
        this.error = this.apiMessage(error, 'Les signatures n’ont pas pu être chargées.');
      },
    });
  }

  private detectExistingContract(): void {
    this.loading = true; this.error = '';
    this.api.downloadContract(this.reference).subscribe({
      next: () => { this.existingContract = true; this.contractAvailabilityVerified = true; this.loading = false; },
      error: error => {
        this.loading = false;
        if (error instanceof HttpErrorResponse && error.status === 404) { this.existingContract = false; this.contractAvailabilityVerified = true; return; }
        this.error = this.apiMessage(error, 'La présence du contrat n’a pas pu être vérifiée.');
      },
    });
  }

  get clientSignatureUrl(): string {
    if (!this.challenge) return '';
    const params = this.buildClientSignatureParams();
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/signature/client?${params.toString()}`;
  }

  get workspaceClientSignatureUrl(): string {
    if (!this.challenge) return '';
    const params = this.buildClientSignatureParams();
    params.set('fromWorkspace', '1');
    const effectiveReturn = this.returnUrl || this.router?.url || '';
    if (effectiveReturn.startsWith('/') && !effectiveReturn.startsWith('//')) {
      params.set('returnUrl', effectiveReturn);
    }
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/signature/client?${params.toString()}`;
  }

  openClientSignatureTab(event: Event): void {
    if (!this.workspaceClientSignatureUrl || typeof window === 'undefined') return;
    const opened = window.open(this.workspaceClientSignatureUrl, '_blank');
    if (opened) {
      event.preventDefault();
    }
  }

  private buildClientSignatureParams(): URLSearchParams {
    const params = new URLSearchParams({ challengeId: this.challenge!.challengeId, ref: this.reference });
    if (this.clientName) params.set('client', this.clientName);
    if (this.amount !== null) params.set('amount', `${this.amount} MAD`);
    if (this.durationMonths !== null) params.set('duration', `${this.durationMonths} mois`);
    return params;
  }

  private handleExternalSignatureEvent(payload: unknown): void {
    if (!payload || typeof payload !== 'object') return;
    const data = payload as { type?: string; reference?: string; challengeId?: string; allSigned?: boolean };
    if (data.type !== 'CLIENT_SIGNATURE_CONFIRMED') return;
    const matchesRef = !!data.reference && data.reference === this.reference;
    const matchesChallenge = !!data.challengeId && data.challengeId === this.challenge?.challengeId;
    if (!matchesRef && !matchesChallenge) return;

    this.stopCountdown();
    this.otpModalOpen = false;
    this.challenge = null;
    this.lastSuccessMessage = data.allSigned
      ? 'Les trois signatures sont confirmées. Le contrat est prêt pour la mise en place.'
      : 'Signature Client enregistrée.';
    this.message = this.lastSuccessMessage;
    if (this.auth.hasPermission('UC-013')) {
      this.loadSignatures();
    }
    this.refreshRequested.emit();
  }

  closeOtpModal(): void {
    if (this.busy) return;
    this.otpModalOpen = false;
    this.linkCopied = false;
  }

  copyClientLink(): void {
    if (!this.clientSignatureUrl || typeof navigator === 'undefined' || !navigator.clipboard) return;
    navigator.clipboard.writeText(this.clientSignatureUrl).then(() => {
      this.linkCopied = true;
      setTimeout(() => { this.linkCopied = false; }, 2500);
    });
  }

  issueOtp(): void {
    if (this.status !== 'ACCEPTE' || !this.canIssueOtp) return;
    this.busy = true; this.error = ''; this.otpError = ''; this.message = ''; this.lastSuccessMessage = ''; this.linkCopied = false;
    this.api.issueOtp(this.reference, this.signerType).subscribe({
      next: value => {
        this.challenge = value;
        this.challengeSigner = this.signerType;
        this.otpCode = '';
        this.otpModalOpen = true;
        this.busy = false;
        this.startCountdown(value.expiresAt);
        this.message = 'Le challenge a été créé. Le code n’est jamais enregistré en clair.';
      },
      error: error => { this.busy = false; this.error = this.apiMessage(error, 'Le code OTP n’a pas pu être envoyé.'); },
    });
  }

  onOtpChange(value: string): void {
    this.otpCode = value;
    if (this.otpError) this.otpError = '';
  }

  confirmOtp(): void {
    if (!this.challenge || this.challengeSigner === 'CLIENT' || !this.canConfirmStaffSignature || !/^[0-9]{6}$/.test(this.otpCode)) return;
    this.busy = true; this.error = ''; this.otpError = ''; this.message = '';
    this.api.confirmStaff(this.challenge.challengeId, this.otpCode).subscribe({
      next: result => {
        this.busy = false;
        if (!result.confirmed) {
          this.otpError = result.errorCode?.includes('EXPIRED')
            ? 'Ce code a expiré. Cliquez sur « Renvoyer le code » pour en obtenir un nouveau.'
            : `Code invalide (${result.errorCode ?? 'INVALID'}). Vérifiez les 6 chiffres saisis.`;
          return;
        }
        this.stopCountdown();
        this.otpModalOpen = false;
        this.challenge = null;
        this.otpCode = '';
        this.lastSuccessMessage = result.allSigned
          ? 'Les trois signatures sont confirmées. Le contrat est prêt pour la mise en place.'
          : `Signature ${this.signerLabel(this.challengeSigner)} enregistrée.`;
        this.message = this.lastSuccessMessage;
        this.loadSignatures();
        this.refreshRequested.emit();
      },
      error: error => { this.busy = false; this.otpError = this.apiMessage(error, 'La signature n’a pas pu être confirmée.'); },
    });
  }

  putInPlace(): void {
    if (!this.canPutInPlace || this.status !== 'SIGNE') return;
    this.busy = true; this.error = ''; this.message = '';
    this.api.putInPlace(this.reference, this.idempotencyKey).subscribe({
      next: result => { this.busy = false; this.idempotencyKey = crypto.randomUUID(); this.status = 'MIS_EN_PLACE'; this.statusChanged.emit(this.status); this.message = `Crédit ${result.reference} mis en place en mode simulation.`; },
      error: error => { this.busy = false; this.error = this.apiMessage(error, 'La mise en place simulée a échoué.'); },
    });
  }

  private startCountdown(expiresAt: string): void {
    this.stopCountdown();
    const targetMs = Date.parse(expiresAt);
    const update = () => {
      if (Number.isNaN(targetMs)) {
        this.remainingSeconds = 0;
        this.stopCountdown();
        return;
      }
      this.remainingSeconds = Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
      if (this.remainingSeconds === 0) this.stopCountdown();
    };
    update();
    if (this.remainingSeconds > 0) {
      this.countdownTimer = setInterval(update, 1000);
    }
  }

  private stopCountdown(): void {
    if (this.countdownTimer !== null) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
  }

  private apiMessage(error: unknown, fallback: string): string {
    return error instanceof HttpErrorResponse && typeof error.error?.message === 'string' ? error.error.message : fallback;
  }
}
