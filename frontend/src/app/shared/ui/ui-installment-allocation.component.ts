import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';

export interface InstallmentAllocationRow {
  installmentNumber: number;
  dueDate: string;
  principalRemaining: number;
  interestRemaining: number;
  status?: string;
}

export interface InstallmentAllocationValue {
  principalAmount: number;
  interestAmount: number;
}

export function sumAllocationPrincipal(
  rows: ReadonlyArray<InstallmentAllocationRow>,
  allocations: Readonly<Record<number, InstallmentAllocationValue>>,
): number {
  return rows.reduce((sum, row) => sum + Number(allocations[row.installmentNumber]?.principalAmount ?? 0), 0);
}

export function sumAllocationInterest(
  rows: ReadonlyArray<InstallmentAllocationRow>,
  allocations: Readonly<Record<number, InstallmentAllocationValue>>,
): number {
  return rows.reduce((sum, row) => sum + Number(allocations[row.installmentNumber]?.interestAmount ?? 0), 0);
}

export function validateInstallmentAllocations(
  rows: ReadonlyArray<InstallmentAllocationRow>,
  allocations: Readonly<Record<number, InstallmentAllocationValue>>,
): { valid: boolean; hasPositive: boolean; errorMessage: string } {
  let hasPositive = false;
  for (const row of rows) {
    const entry = allocations[row.installmentNumber];
    if (!entry) continue;
    const principal = Number(entry.principalAmount ?? 0);
    const interest = Number(entry.interestAmount ?? 0);
    if (!Number.isFinite(principal) || !Number.isFinite(interest) || principal < 0 || interest < 0) {
      return { valid: false, hasPositive: false, errorMessage: 'Les montants affectés doivent être positifs ou nuls.' };
    }
    if (principal > row.principalRemaining || interest > row.interestRemaining) {
      return {
        valid: false,
        hasPositive: false,
        errorMessage: `L’échéance N° ${row.installmentNumber} dépasse le montant restant dû.`,
      };
    }
    if (principal > 0 || interest > 0) hasPositive = true;
  }
  return { valid: hasPositive, hasPositive, errorMessage: '' };
}

@Component({
  selector: 'c360-installment-allocation',
  standalone: true,
  imports: [DatePipe, DecimalPipe, FormsModule],
  template: `
    <div class="alloc-head">
      <div>
        <h3>{{ title }}</h3>
        <p class="hint">{{ subtitle }}</p>
      </div>
      <div class="alloc-actions">
        @if (showSettleNextButton) {
          <button type="button" class="secondary small-btn" [disabled]="disabled || !hasRemainingInstallments" (click)="settleNextInstallment()">
            Régler la prochaine échéance
          </button>
        }
        <button type="button" class="secondary small-btn" [disabled]="disabled || !hasRemainingInstallments" (click)="fillRemainingPrincipal()">
          Affecter le principal restant
        </button>
        <button type="button" class="secondary small-btn" [disabled]="disabled || !hasRemainingInstallments" (click)="fillFullBalance()">
          Affecter la totalité du solde
        </button>
        <button type="button" class="secondary small-btn" [disabled]="disabled" (click)="resetAllocations()">
          Réinitialiser les affectations
        </button>
      </div>
    </div>

    <div class="table-wrap alloc-table-wrap">
      <table>
        <thead>
          <tr>
            <th>Échéance</th>
            <th>Principal restant</th>
            <th>Intérêts restants</th>
            <th>Principal à affecter</th>
            <th>Intérêts à affecter</th>
          </tr>
        </thead>
        <tbody>
          @for (row of installments; track row.installmentNumber) {
            <tr [class.is-settled]="row.principalRemaining <= 0 && row.interestRemaining <= 0">
              <td>{{ row.installmentNumber }} · {{ row.dueDate | date:'mediumDate' }}</td>
              <td class="num">{{ row.principalRemaining | number:'1.2-2' }} {{ currency }}</td>
              <td class="num">{{ row.interestRemaining | number:'1.2-2' }} {{ currency }}</td>
              <td>
                <input
                  type="number"
                  min="0"
                  [max]="row.principalRemaining"
                  step="0.01"
                  [disabled]="disabled || row.principalRemaining <= 0"
                  [ngModel]="allocations[row.installmentNumber]?.principalAmount ?? 0"
                  (ngModelChange)="updateAmount(row.installmentNumber, 'principalAmount', $event)"
                  [name]="'alloc-principal-' + row.installmentNumber"
                  [attr.aria-label]="'Principal à affecter, échéance ' + row.installmentNumber"
                />
              </td>
              <td>
                <input
                  type="number"
                  min="0"
                  [max]="row.interestRemaining"
                  step="0.01"
                  [disabled]="disabled || row.interestRemaining <= 0"
                  [ngModel]="allocations[row.installmentNumber]?.interestAmount ?? 0"
                  (ngModelChange)="updateAmount(row.installmentNumber, 'interestAmount', $event)"
                  [name]="'alloc-interest-' + row.installmentNumber"
                  [attr.aria-label]="'Intérêts à affecter, échéance ' + row.installmentNumber"
                />
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>

    @if (validation.errorMessage) {
      <p class="alloc-error" role="alert">{{ validation.errorMessage }}</p>
    }
  `,
  styles: [`
    :host { display: grid; gap: 0.7rem; min-width: 0; }
    .alloc-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 0.75rem; flex-wrap: wrap; }
    .alloc-head h3 { margin: 0; font-size: 0.94rem; color: var(--text-primary); }
    .hint { margin: 0.15rem 0 0; color: var(--text-muted); font-size: 0.8rem; }
    .alloc-actions { display: flex; flex-wrap: wrap; gap: 0.45rem; }
    .small-btn { min-height: 2rem; padding: 0.35rem 0.65rem; font-size: 0.78rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); font-weight: 600; cursor: pointer; transition: border-color var(--transition-fast), background-color var(--transition-fast); }
    .small-btn:hover:not(:disabled) { border-color: var(--primary); background: var(--primary-soft); color: var(--primary-text); }
    .small-btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .alloc-table-wrap { max-height: 15.5rem; overflow: auto; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); }
    table { width: 100%; border-collapse: collapse; text-align: left; font-size: 0.82rem; }
    th, td { padding: 0.55rem 0.65rem; border-bottom: 1px solid var(--border-default); white-space: nowrap; }
    thead th { position: sticky; top: 0; z-index: 1; background: var(--bg-surface-subtle); color: var(--text-secondary); font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.04em; }
    td { color: var(--text-primary); }
    td.num { font-variant-numeric: tabular-nums; }
    tr.is-settled td { opacity: 0.6; }
    input[type="number"] { width: 7.25rem; min-height: 2.1rem; padding: 0.28rem 0.5rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); font: inherit; font-variant-numeric: tabular-nums; }
    input[type="number"]:disabled { background: var(--bg-surface-subtle); opacity: 0.65; cursor: not-allowed; }
    .alloc-error { margin: 0; padding: 0.55rem 0.75rem; border-radius: var(--radius-sm); background: var(--danger-soft); color: var(--danger); font-size: 0.8rem; font-weight: 600; }
  `],
})
export class InstallmentAllocationComponent {
  @Input({ required: true }) installments: ReadonlyArray<InstallmentAllocationRow> = [];
  @Input({ required: true }) allocations: Record<number, InstallmentAllocationValue> = {};
  @Input() currency = 'MAD';
  @Input() title = 'Répartition explicite par échéance';
  @Input() subtitle = 'Les montants restent modifiables manuellement pour chaque échéance.';
  @Input() showSettleNextButton = false;
  @Input() disabled = false;
  @Output() readonly allocationsChange = new EventEmitter<Record<number, InstallmentAllocationValue>>();

  get hasRemainingInstallments(): boolean {
    return this.installments.some(row => row.principalRemaining > 0 || row.interestRemaining > 0);
  }

  get validation(): { valid: boolean; hasPositive: boolean; errorMessage: string } {
    return validateInstallmentAllocations(this.installments, this.allocations);
  }

  settleNextInstallment(): void {
    const nextRow = this.installments.find(row => row.principalRemaining > 0 || row.interestRemaining > 0);
    for (const row of this.installments) {
      this.allocations[row.installmentNumber] = nextRow && row.installmentNumber === nextRow.installmentNumber
        ? { principalAmount: Number(row.principalRemaining), interestAmount: Number(row.interestRemaining) }
        : { principalAmount: 0, interestAmount: 0 };
    }
    this.emitChange();
  }

  fillRemainingPrincipal(): void {
    for (const row of this.installments) {
      this.allocations[row.installmentNumber] = {
        principalAmount: Number(row.principalRemaining),
        interestAmount: 0,
      };
    }
    this.emitChange();
  }

  fillFullBalance(): void {
    for (const row of this.installments) {
      this.allocations[row.installmentNumber] = {
        principalAmount: Number(row.principalRemaining),
        interestAmount: Number(row.interestRemaining),
      };
    }
    this.emitChange();
  }

  resetAllocations(): void {
    for (const row of this.installments) {
      this.allocations[row.installmentNumber] = { principalAmount: 0, interestAmount: 0 };
    }
    this.emitChange();
  }

  updateAmount(installmentNumber: number, field: 'principalAmount' | 'interestAmount', value: unknown): void {
    const current = this.allocations[installmentNumber] ?? { principalAmount: 0, interestAmount: 0 };
    this.allocations[installmentNumber] = {
      ...current,
      [field]: value === '' || value === null || value === undefined ? 0 : Number(value),
    };
    this.emitChange();
  }

  private emitChange(): void {
    this.allocationsChange.emit(this.allocations);
  }
}

