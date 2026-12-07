import { Component, OnInit, inject } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { CreditLifecycleApiService, CreditRecord, InstallmentRecord } from '../../core/services/credit-lifecycle-api.service';

@Component({
  selector: 'c360-credit-portfolio', standalone: true, imports: [DatePipe, DecimalPipe, FormsModule],
  template: `
    <section class="heading"><div><p class="eyebrow">SUIVI DU CRÉDIT</p><h1>Crédits mis en place</h1><p>Consultation des crédits et de leurs échéanciers prévisionnels.</p></div></section>
    @if (error) { <div class="notice error" role="alert">{{ error }}</div> }
    @if (successMessage) { <div class="notice success" role="status">{{ successMessage }}</div> }
    @if (loading) { <p class="state" role="status">Chargement des crédits…</p> }
    @else if (credits.length === 0) { <section class="panel empty">Aucun crédit mis en place dans votre périmètre.</section> }
    @else { @for (credit of credits; track credit.id) {
      <section class="panel"><div class="credit-head"><div><p class="eyebrow">{{ credit.reference }}</p><h2>{{ credit.applicationReference }}</h2></div><span class="badge">{{ credit.status }}</span></div>
        <div class="facts"><div><span>Capital</span><strong>{{ credit.principalAmount | number:'1.2-2' }} {{ credit.currency }}</strong></div><div><span>Taux nominal annuel</span><strong>{{ credit.annualRate }} %</strong></div><div><span>Durée</span><strong>{{ credit.durationMonths }} mois</strong></div><div><span>Mensualité</span><strong>{{ credit.monthlyPayment | number:'1.2-2' }} MAD</strong></div><div><span>Capital restant</span><strong>{{ credit.outstandingPrincipal | number:'1.2-2' }} MAD</strong></div><div><span>Mise en place</span><strong>{{ credit.disbursedOn | date:'mediumDate' }}</strong></div></div>
        <button class="secondary" type="button" (click)="loadSchedule(credit)">Voir l’échéancier</button>
        @if (selected?.id === credit.id) { @if (scheduleLoading) { <p role="status">Chargement de l’échéancier…</p> } @else if (schedule.length === 0) { <p class="empty">Aucune échéance.</p> } @else { <div class="table-wrap"><table><thead><tr><th>N°</th><th>Échéance</th><th>Principal</th><th>Intérêts</th><th>Statut</th></tr></thead><tbody>@for (item of schedule; track item.number) { <tr><td>{{ item.number }}</td><td>{{ item.dueDate | date:'mediumDate' }}</td><td>{{ item.principalDue | number:'1.2-2' }} MAD</td><td>{{ item.interestDue | number:'1.2-2' }} MAD</td><td>{{ item.status }}</td></tr> }</tbody></table></div> } }
        @if (credit.status === 'ACTIF' && isResponsibleOrAdmin && auth.hasPermission('UC-041') && canClose(credit)) { <button class="secondary" type="button" (click)="closeCredit(credit)">Clôturer le crédit</button> }
        @if (selected?.id === credit.id && credit.status === 'ACTIF' && isResponsibleOrAdmin && auth.hasPermission('UC-040') && schedule.length > 0) {
          <section class="repayment"><h3>Enregistrer un paiement simulé</h3><p class="hint">Un identifiant de suivi est généré automatiquement pour sécuriser les nouvelles tentatives.</p>
          <div class="table-wrap"><table><thead><tr><th>Échéance</th><th>Principal affecté</th><th>Intérêts affectés</th></tr></thead><tbody>@for (item of schedule; track item.number) { <tr><td>{{item.number}}</td><td><input type="number" min="0" step="0.01" [(ngModel)]="allocations[item.number].principalAmount"></td><td><input type="number" min="0" step="0.01" [(ngModel)]="allocations[item.number].interestAmount"></td></tr> }</tbody></table></div>
          <p>Montant calculé : {{paymentAmount | number:'1.2-2'}} MAD</p><button class="secondary" type="button" [disabled]="paymentSaving" (click)="recordPayment(credit)">{{ paymentSaving ? 'Enregistrement…' : 'Enregistrer le paiement' }}</button></section>
        }
      </section>
    } }
  `,
  styles: [`:host{display:block}.heading{margin-bottom:1rem}.heading h1{margin:.3rem 0;color:var(--color-navy)}.heading p:last-child{color:var(--color-secondary)}.eyebrow{margin:0;color:var(--color-primary);font-size:.7rem;font-weight:800;letter-spacing:.1em}.panel{margin-bottom:1rem;padding:1.2rem;border:1px solid var(--color-border);border-radius:.85rem;background:var(--color-surface);box-shadow:0 8px 26px #10203f0d}.credit-head{display:flex;align-items:center;justify-content:space-between}.credit-head h2{margin:.2rem 0;color:var(--color-navy);font-size:1rem}.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(9rem,1fr));gap:.8rem;margin:1rem 0}.facts div{display:grid;gap:.2rem}.facts span,.empty,.state{color:var(--color-secondary);font-size:.8rem}.badge{padding:.3rem .6rem;border-radius:99px;background:var(--color-success-light);color:var(--color-success);font-size:.75rem}.secondary{padding:.5rem .8rem;border:1px solid var(--color-border);border-radius:.45rem;background:white;color:var(--color-navy);font-weight:700;cursor:pointer}.table-wrap{overflow:auto;margin-top:.8rem}table{width:100%;border-collapse:collapse;font-size:.8rem}th,td{padding:.65rem;border-bottom:1px solid var(--color-border);text-align:left;white-space:nowrap}th{background:#f8fafc;color:var(--color-secondary);font-size:.68rem;text-transform:uppercase}.notice{padding:.8rem;border-radius:.5rem}.notice.error{background:var(--color-danger-light);color:var(--color-danger)}.empty,.state{text-align:center;padding:1rem}`],
})
export class CreditPortfolioComponent implements OnInit {
  private readonly api = inject(CreditLifecycleApiService);
  readonly auth = inject(AuthService);
  get isResponsibleOrAdmin(): boolean { return ['responsable', 'administrateur'].includes(this.auth.user?.role ?? ''); }
  credits: CreditRecord[] = []; loading = false; scheduleLoading = false; error = '';
  selected: CreditRecord | null = null; schedule: InstallmentRecord[] = [];
  allocations: Record<number,{principalAmount:number;interestAmount:number}> = {};
  private paymentPayloadKey = '';
  paymentReference = ''; paymentSaving = false; successMessage = '';
  get paymentAmount(): number { return Object.values(this.allocations).reduce((sum,a)=>sum+Number(a.principalAmount||0)+Number(a.interestAmount||0),0); }
  ngOnInit(): void { this.load(); }
  load(): void { this.loading = true; this.error = ''; this.api.credits().subscribe({ next: value => { this.credits = value; this.loading = false; }, error: e => { this.loading = false; this.error = this.message(e); } }); }
  loadSchedule(credit: CreditRecord): void {
    if (this.selected?.id === credit.id) { this.selected = null; return; }
    this.selected = credit; this.schedule = []; this.scheduleLoading = true; this.error = '';
    this.api.installments(credit.reference).subscribe({ next: rows => { this.schedule = rows; this.allocations = Object.fromEntries(rows.map(row=>[row.number,{principalAmount:0,interestAmount:0}])); this.scheduleLoading = false; }, error: e => { this.scheduleLoading = false; this.error = this.message(e); } });
  }
  canClose(credit:CreditRecord):boolean{return Number(credit.outstandingPrincipal)===0;}
  recordPayment(credit:CreditRecord):void {
    const allocations=Object.entries(this.allocations).map(([number,value])=>({installmentNumber:Number(number),principalAmount:Number(value.principalAmount),interestAmount:Number(value.interestAmount)})).filter(value=>value.principalAmount>0||value.interestAmount>0);
    if (!allocations.length || this.paymentSaving) { this.error='Saisissez au moins une affectation positive avant d’enregistrer le paiement.'; return; }
    const payloadKey=JSON.stringify({credit:credit.reference,allocations});
    if(payloadKey!==this.paymentPayloadKey){this.paymentPayloadKey=payloadKey;this.paymentReference=`PAY-${crypto.randomUUID().replaceAll('-','').slice(0,24).toUpperCase()}`;}
    this.paymentSaving=true;
    this.api.recordRepayment(credit.reference,this.paymentReference,allocations).subscribe({next:()=>{this.paymentSaving=false;this.successMessage='Paiement simulé enregistré.';this.paymentReference='';this.paymentPayloadKey='';this.load();this.selected=null;this.loadSchedule(credit);},error:e=>{this.paymentSaving=false;this.error=this.messageFor(e);}});
  }
  closeCredit(credit:CreditRecord):void { this.api.closeCredit(credit.reference).subscribe({next:()=>{this.successMessage='Crédit clôturé.';this.load();},error:e=>{this.error=this.messageFor(e);}}); }
  private messageFor(error:unknown):string{return error instanceof HttpErrorResponse&&typeof error.error?.message==='string'?error.error.message:'L’opération sur le crédit a échoué.';}
  private message(error: unknown): string { return error instanceof HttpErrorResponse && typeof error.error?.message === 'string' ? error.error.message : 'Les informations des crédits ne sont pas disponibles.'; }
}
