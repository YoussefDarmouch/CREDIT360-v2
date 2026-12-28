import { DatePipe } from '@angular/common';
import { Component, ElementRef, EventEmitter, Input, OnChanges, Output, QueryList, SimpleChanges, ViewChildren } from '@angular/core';

export interface SignatureStepItem {
  signerType: 'CONSEILLER' | 'CLIENT' | 'RESPONSABLE' | string;
  label: string;
  signed: boolean;
  signedAt: string | null;
  active?: boolean;
}

@Component({
  selector: 'c360-otp-input',
  standalone: true,
  template: `
    <div class="otp-grid" role="group" [attr.aria-label]="ariaLabel" [class.has-error]="invalid" [class.is-disabled]="disabled">
      @for (digit of digits; track $index; let i = $index) {
        <input
          #otpBox
          type="text"
          inputmode="numeric"
          pattern="[0-9]*"
          maxlength="1"
          class="otp-box"
          [class.filled]="digit !== ''"
          [value]="digit"
          [disabled]="disabled"
          [attr.autocomplete]="i === 0 ? 'one-time-code' : 'off'"
          [attr.aria-label]="'Chiffre ' + (i + 1) + ' sur 6'"
          (input)="onInput(i, $event)"
          (keydown)="onKeyDown(i, $event)"
          (paste)="onPaste(i, $event)"
          (focus)="onFocus($event)"
        />
      }
    </div>
  `,
  styles: [`
    :host { display: block; }
    .otp-grid {
      display: grid;
      grid-template-columns: repeat(6, minmax(2.5rem, 3.25rem));
      gap: 0.55rem;
      justify-content: start;
    }
    .otp-box {
      width: 100%;
      height: 3.4rem;
      padding: 0;
      border: 1.5px solid var(--border-default);
      border-radius: var(--radius-md);
      background: var(--bg-surface);
      color: var(--text-primary);
      font-family: var(--ds-font-family);
      font-size: 1.35rem;
      font-weight: 700;
      text-align: center;
      caret-color: var(--primary);
      transition: border-color 160ms ease, box-shadow 160ms ease, transform 140ms ease, background-color 160ms ease;
    }
    .otp-box:hover:not(:disabled) {
      border-color: var(--border-strong);
    }
    .otp-box:focus {
      outline: none;
      border-color: var(--primary);
      box-shadow: 0 0 0 3px var(--focus-ring);
      transform: translateY(-1px);
    }
    .otp-box.filled {
      border-color: var(--primary);
      background: var(--primary-soft);
    }
    .otp-grid.has-error .otp-box {
      border-color: var(--danger);
      background: var(--danger-soft);
      animation: otp-shake 260ms ease;
    }
    .otp-box:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
    @keyframes otp-shake {
      0%, 100% { transform: translateX(0); }
      25% { transform: translateX(-4px); }
      75% { transform: translateX(4px); }
    }
    @media (max-width: 480px) {
      .otp-grid {
        grid-template-columns: repeat(6, minmax(0, 1fr));
        gap: 0.35rem;
      }
      .otp-box {
        height: 2.95rem;
        font-size: 1.15rem;
      }
    }
  `],
})
export class OtpInputComponent implements OnChanges {
  @Input() value = '';
  @Input() disabled = false;
  @Input() invalid = false;
  @Input() ariaLabel = 'Code de vérification à 6 chiffres';
  @Output() readonly valueChange = new EventEmitter<string>();
  @Output() readonly completed = new EventEmitter<string>();

  @ViewChildren('otpBox') private boxes?: QueryList<ElementRef<HTMLInputElement>>;
  digits: string[] = ['', '', '', '', '', ''];

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['value']) {
      const clean = (this.value ?? '').replace(/\D/g, '').slice(0, 6);
      this.digits = Array.from({ length: 6 }, (_, i) => clean[i] ?? '');
    }
  }

  onFocus(event: FocusEvent): void {
    (event.target as HTMLInputElement).select();
  }

  onInput(index: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const raw = input.value.replace(/\D/g, '');
    if (raw.length > 1) {
      this.applyDigitsFrom(index, raw);
      return;
    }
    this.digits[index] = raw;
    input.value = raw;
    this.emitCurrent();
    if (raw && index < 5) {
      this.focusBox(index + 1);
    }
  }

  onKeyDown(index: number, event: KeyboardEvent): void {
    if (event.key === 'Backspace') {
      if (this.digits[index]) {
        this.digits[index] = '';
        this.emitCurrent();
      } else if (index > 0) {
        this.digits[index - 1] = '';
        this.emitCurrent();
        this.focusBox(index - 1);
      }
      event.preventDefault();
      return;
    }
    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      this.focusBox(index - 1);
    } else if (event.key === 'ArrowRight' && index < 5) {
      event.preventDefault();
      this.focusBox(index + 1);
    }
  }

  onPaste(index: number, event: ClipboardEvent): void {
    const pasted = event.clipboardData?.getData('text') ?? '';
    const clean = pasted.replace(/\D/g, '');
    if (!clean) return;
    event.preventDefault();
    this.applyDigitsFrom(clean.length >= 6 ? 0 : index, clean);
  }

  private applyDigitsFrom(startIndex: number, clean: string): void {
    for (let offset = 0; offset < clean.length && startIndex + offset < 6; offset++) {
      this.digits[startIndex + offset] = clean[offset];
    }
    const nextFocus = Math.min(5, startIndex + clean.length);
    this.emitCurrent();
    this.focusBox(nextFocus);
  }

  private focusBox(index: number): void {
    const el = this.boxes?.get(index)?.nativeElement;
    if (el) {
      el.focus();
      el.select();
    }
  }

  private emitCurrent(): void {
    const code = this.digits.join('');
    this.valueChange.emit(code);
    if (code.length === 6) {
      this.completed.emit(code);
    }
  }
}

@Component({
  selector: 'c360-signature-stepper',
  standalone: true,
  imports: [DatePipe],
  template: `
    <ol class="sig-stepper" aria-label="Progression des signatures">
      @for (step of steps; track step.signerType; let i = $index) {
        <li
          class="sig-step"
          [class.is-signed]="step.signed"
          [class.is-active]="!step.signed && step.active"
          [class.is-pending]="!step.signed && !step.active"
        >
          <div class="step-marker" aria-hidden="true">
            @if (step.signed) {
              <svg viewBox="0 0 24 24"><path d="m5 12 5 5L19 7" /></svg>
            } @else {
              <span>{{ i + 1 }}</span>
            }
          </div>
          <div class="step-body">
            <strong>{{ step.label }}</strong>
            <span class="step-status">
              @if (step.signed) {
                Signé @if (step.signedAt) { · {{ step.signedAt | date:'short' }} }
              } @else if (step.active) {
                En cours
              } @else {
                En attente
              }
            </span>
          </div>
        </li>
      }
    </ol>
  `,
  styles: [`
    :host { display: block; }
    .sig-stepper {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.75rem;
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .sig-step {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      padding: 0.75rem 0.85rem;
      border: 1px solid var(--border-default);
      border-radius: var(--radius-md);
      background: var(--bg-surface-subtle);
      transition: border-color 180ms ease, background-color 180ms ease;
    }
    .sig-step.is-signed {
      border-color: rgba(16, 185, 129, 0.35);
      background: var(--success-soft);
    }
    .sig-step.is-active {
      border-color: var(--primary);
      background: var(--primary-soft);
      box-shadow: 0 0 0 2px var(--focus-ring);
    }
    .step-marker {
      display: grid;
      place-items: center;
      flex: 0 0 2rem;
      width: 2rem;
      height: 2rem;
      border-radius: 999px;
      background: var(--bg-surface);
      border: 1.5px solid var(--border-strong);
      color: var(--text-secondary);
      font-size: 0.8rem;
      font-weight: 700;
    }
    .sig-step.is-signed .step-marker {
      background: #10B981;
      border-color: #10B981;
      color: #FFFFFF;
    }
    .sig-step.is-active .step-marker {
      background: var(--primary);
      border-color: var(--primary);
      color: #FFFFFF;
      animation: pulse-ring 1.8s infinite;
    }
    .step-marker svg {
      width: 1.05rem;
      height: 1.05rem;
      fill: none;
      stroke: currentColor;
      stroke-width: 2.5;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .step-body {
      display: grid;
      gap: 0.12rem;
      min-width: 0;
    }
    .step-body strong {
      color: var(--text-primary);
      font-size: 0.84rem;
      font-weight: 700;
    }
    .step-status {
      color: var(--text-secondary);
      font-size: 0.75rem;
    }
    .sig-step.is-signed .step-status { color: var(--success); font-weight: 600; }
    .sig-step.is-active .step-status { color: var(--primary-text); font-weight: 600; }
    @keyframes pulse-ring {
      0%, 100% { box-shadow: 0 0 0 0 rgba(37, 99, 235, 0.35); }
      50% { box-shadow: 0 0 0 5px rgba(37, 99, 235, 0); }
    }
    @media (max-width: 720px) {
      .sig-stepper { grid-template-columns: 1fr; }
    }
  `],
})
export class SignatureStepperComponent {
  @Input({ required: true }) steps: SignatureStepItem[] = [];
}

