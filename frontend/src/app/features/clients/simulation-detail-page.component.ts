import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { SimulationApiService, SimulationRecord } from '../../core/services/simulation-api.service';

@Component({
  selector: 'c360-simulation-detail-page',
  standalone: true,
  imports: [DatePipe, RouterLink],
  templateUrl: './simulation-detail-page.component.html',
  styleUrl: './simulation-detail-page.component.css',
})
export class SimulationDetailPageComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(SimulationApiService);
  private readonly destroyRef = inject(DestroyRef);

  simulation: SimulationRecord | null = null;
  loading = false;
  error = '';

  get canCreateDossier(): boolean {
    return this.auth.user?.role === 'conseiller'
      && this.auth.hasPermission('UC-011')
      && !!this.simulation
      && !this.simulation.applicationId;
  }

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isSafeInteger(id) || id <= 0) {
      this.error = 'Référence de simulation invalide.';
      return;
    }

    this.loading = true;
    this.api.get(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: simulation => { this.simulation = simulation; this.loading = false; },
      error: (failure: HttpErrorResponse) => {
        this.loading = false;
        this.error = failure.status === 404
          ? 'Simulation introuvable ou inaccessible.'
          : failure.status === 403
            ? 'Votre permission effective ne permet pas de consulter cette simulation.'
            : failure.error?.message ?? 'Le service de simulation est momentanément indisponible.';
      },
    });
  }
}
