import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ClinicaAtencionService, ClinicaAtencion } from '../../../services/clinica-atencion.service';
import { ErrorHandlerService } from '../../../services/error-handler.service';
import { AlertService } from '../../../services/alert.service';

@Component({
  selector: 'app-clinica-atencion',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './clinica-atencion.component.html',
  styleUrls: ['./clinica-atencion.component.css']
})
export class ClinicaAtencionComponent implements OnInit {
  list: ClinicaAtencion[] = [];
  loading = true;
  confirmDelete: ClinicaAtencion | null = null;

  constructor(
    private service: ClinicaAtencionService,
    private errorHandler: ErrorHandlerService,
    private alertService: AlertService
  ) {}

  ngOnInit(): void {
    this.loadList();
  }

  loadList(): void {
    this.loading = true;
    this.service.list(false).subscribe({
      next: (res) => {
        this.list = res.data || [];
        this.loading = false;
      },
      error: (err) => {
        this.errorHandler.logError(err, 'load clinica atencion');
        this.loading = false;
      }
    });
  }

  requestDelete(c: ClinicaAtencion): void {
    this.confirmDelete = c;
  }

  cancelDelete(): void {
    this.confirmDelete = null;
  }

  get confirmDeleteNombre(): string {
    return this.confirmDelete?.nombre_clinica ?? '';
  }

  confirmDeleteOk(): void {
    if (!this.confirmDelete) return;
    this.service.delete(this.confirmDelete.id).subscribe({
      next: () => {
        this.alertService.showSuccess('Eliminado.');
        this.confirmDelete = null;
        this.loadList();
      },
      error: (err) => {
        this.alertService.showError(this.errorHandler.getSafeErrorMessage(err, 'delete'));
      }
    });
  }
}
