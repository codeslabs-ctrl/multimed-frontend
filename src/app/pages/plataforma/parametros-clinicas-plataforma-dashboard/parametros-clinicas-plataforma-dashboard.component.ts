import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ClinicasPlataformaService, ParametroClinicaPlataforma } from '../../../services/clinicas-plataforma.service';
import { ErrorHandlerService } from '../../../services/error-handler.service';
import { AlertService } from '../../../services/alert.service';

@Component({
  selector: 'app-parametros-clinicas-plataforma-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './parametros-clinicas-plataforma-dashboard.component.html',
  styleUrls: [
    '../planes-plataforma-dashboard/planes-plataforma-dashboard.component.css',
    './parametros-clinicas-plataforma-dashboard.component.css'
  ]
})
export class ParametrosClinicasPlataformaDashboardComponent implements OnInit {
  loading = true;
  rows: ParametroClinicaPlataforma[] = [];

  constructor(
    private api: ClinicasPlataformaService,
    private errorHandler: ErrorHandlerService,
    private alertService: AlertService
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.api.listParametrosClinicas().subscribe({
      next: (res) => {
        this.rows = res.success && res.data ? res.data : [];
        this.loading = false;
      },
      error: (err) => {
        this.errorHandler.logError(err, 'parametros_clinicas plataforma');
        this.alertService.show('No se pudo cargar parámetros por clínica', 'error');
        this.rows = [];
        this.loading = false;
      }
    });
  }

  /**
   * Siempre DD/MM/YYYY (cuatro dígitos en el año).
   * Prioriza la parte fecha YYYY-MM-DD del texto para no cambiar el día por zona horaria.
   */
  formatFecha(raw: unknown): string {
    if (raw == null || raw === '') return '—';

    const ddMmYyyy = (y: number, month: number, day: number): string =>
      `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${y}`;

    // `instanceof Date` falla con fechas de otro iframe/window; `[object Date]` sí.
    const isDateObj =
      raw instanceof Date ||
      (typeof raw === 'object' &&
        raw !== null &&
        Object.prototype.toString.call(raw) === '[object Date]');
    if (isDateObj) {
      const d = raw as Date;
      if (isNaN(d.getTime())) return '—';
      return ddMmYyyy(d.getFullYear(), d.getMonth() + 1, d.getDate());
    }

    const s = String(raw).trim();
    const head = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (head) {
      const year = parseInt(head[1], 10);
      const month = parseInt(head[2], 10);
      const day = parseInt(head[3], 10);
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        return ddMmYyyy(year, month, day);
      }
    }

    const t = Date.parse(s);
    if (!Number.isNaN(t)) {
      const d = new Date(t);
      return ddMmYyyy(d.getFullYear(), d.getMonth() + 1, d.getDate());
    }

    return s;
  }

  eliminar(p: ParametroClinicaPlataforma): void {
    if (!confirm(`¿Eliminar parámetros de "${p.clinica_alias}"? Los límites dejarán de aplicarse para ese alias.`)) {
      return;
    }
    this.api.deleteParametroClinica(p.id).subscribe({
      next: (res) => {
        if (res.success) {
          this.alertService.show('Eliminado', 'success');
          this.load();
        } else {
          this.alertService.show(res.error?.message || 'Error', 'error');
        }
      },
      error: (err) => {
        this.errorHandler.logError(err, 'eliminar parametros_clinicas');
        this.alertService.show(err.error?.error?.message || err.error?.message || 'Error', 'error');
      }
    });
  }
}
