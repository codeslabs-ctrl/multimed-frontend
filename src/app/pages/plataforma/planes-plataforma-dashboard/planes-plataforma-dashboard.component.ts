import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import {
  ClinicasPlataformaService,
  PlanComparativo,
  PlanComparativoCreate,
  PlanComparativoUpdate
} from '../../../services/clinicas-plataforma.service';
import { ErrorHandlerService } from '../../../services/error-handler.service';
import { AlertService } from '../../../services/alert.service';

@Component({
  selector: 'app-planes-plataforma-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './planes-plataforma-dashboard.component.html',
  styleUrls: ['./planes-plataforma-dashboard.component.css']
})
export class PlanesPlataformaDashboardComponent implements OnInit {
  loading = true;
  rows: PlanComparativo[] = [];

  modalMode: 'crear' | 'editar' | null = null;
  saving = false;

  crear: PlanComparativoCreate = {
    plan: '',
    costo_base: '',
    medicos_incluidos: '',
    pacientes_incluidos: '',
    almacenamiento: ''
  };
  /** Vacío = servidor asigna orden automático. */
  ordenCrearStr = '';

  editId: number | null = null;
  edit: PlanComparativoUpdate = {};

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
    this.api.getPlanesCatalogo().subscribe({
      next: (res) => {
        this.rows = res.success && res.data ? res.data : [];
        this.loading = false;
      },
      error: (err) => {
        this.errorHandler.logError(err, 'catálogo planes plataforma');
        this.alertService.show('No se pudo cargar el catálogo de planes', 'error');
        this.rows = [];
        this.loading = false;
      }
    });
  }

  abrirCrear(): void {
    this.modalMode = 'crear';
    this.crear = {
      plan: '',
      costo_base: '',
      medicos_incluidos: '',
      pacientes_incluidos: '',
      almacenamiento: ''
    };
    this.ordenCrearStr = '';
  }

  abrirEditar(p: PlanComparativo): void {
    this.modalMode = 'editar';
    this.editId = p.id;
    this.edit = {
      plan: p.plan,
      costo_base: p.costo_base ?? '',
      medicos_incluidos: p.medicos_incluidos ?? '',
      pacientes_incluidos: p.pacientes_incluidos ?? '',
      almacenamiento: p.almacenamiento ?? '',
      orden: p.orden
    };
  }

  cerrarModal(): void {
    this.modalMode = null;
    this.editId = null;
    this.saving = false;
  }

  guardarCrear(): void {
    if (!this.crear.plan?.trim() || this.crear.plan.trim().length < 2) {
      this.alertService.show('Nombre de plan obligatorio (mín. 2 caracteres)', 'error');
      return;
    }
    const body: PlanComparativoCreate = {
      plan: this.crear.plan.trim(),
      costo_base: this.normEmpty(this.crear.costo_base),
      medicos_incluidos: this.normEmpty(this.crear.medicos_incluidos),
      pacientes_incluidos: this.normEmpty(this.crear.pacientes_incluidos),
      almacenamiento: this.normEmpty(this.crear.almacenamiento)
    };
    if (this.ordenCrearStr.trim() !== '' && !isNaN(Number(this.ordenCrearStr))) {
      body.orden = Math.floor(Number(this.ordenCrearStr));
    }
    this.saving = true;
    this.api.createPlan(body).subscribe({
      next: (res) => {
        this.saving = false;
        if (res.success) {
          this.alertService.show('Plan creado', 'success');
          this.cerrarModal();
          this.load();
        } else {
          this.alertService.show(res.error?.message || 'Error', 'error');
        }
      },
      error: (err) => {
        this.saving = false;
        this.errorHandler.logError(err, 'crear plan');
        this.alertService.show(err.error?.error?.message || err.error?.message || 'Error', 'error');
      }
    });
  }

  guardarEditar(): void {
    if (this.editId == null) return;
    if (this.edit.plan !== undefined && (!this.edit.plan?.trim() || this.edit.plan.trim().length < 2)) {
      this.alertService.show('Nombre de plan inválido', 'error');
      return;
    }
    const body: PlanComparativoUpdate = {};
    if (this.edit.plan !== undefined) body.plan = this.edit.plan.trim();
    if (this.edit.costo_base !== undefined) body.costo_base = this.normEmpty(this.edit.costo_base);
    if (this.edit.medicos_incluidos !== undefined) body.medicos_incluidos = this.normEmpty(this.edit.medicos_incluidos);
    if (this.edit.pacientes_incluidos !== undefined) {
      body.pacientes_incluidos = this.normEmpty(this.edit.pacientes_incluidos);
    }
    if (this.edit.almacenamiento !== undefined) body.almacenamiento = this.normEmpty(this.edit.almacenamiento);
    if (this.edit.orden !== undefined) {
      const n = Number(this.edit.orden);
      if (isNaN(n) || n < 0) {
        this.alertService.show('Orden debe ser un número ≥ 0', 'error');
        return;
      }
      body.orden = Math.floor(n);
    }
    if (Object.keys(body).length === 0) {
      this.alertService.show('Nada que guardar', 'error');
      return;
    }
    this.saving = true;
    this.api.updatePlan(this.editId, body).subscribe({
      next: (res) => {
        this.saving = false;
        if (res.success) {
          this.alertService.show('Plan actualizado', 'success');
          this.cerrarModal();
          this.load();
        } else {
          this.alertService.show(res.error?.message || 'Error', 'error');
        }
      },
      error: (err) => {
        this.saving = false;
        this.errorHandler.logError(err, 'actualizar plan');
        this.alertService.show(err.error?.error?.message || err.error?.message || 'Error', 'error');
      }
    });
  }

  private normEmpty(v: string | null | undefined): string | null {
    if (v == null) return null;
    const t = String(v).trim();
    return t === '' ? null : t;
  }

  eliminar(p: PlanComparativo): void {
    const msg = `¿Eliminar el plan «${p.plan}»? Las clínicas que lo tengan asignado quedarán sin plan (según base de datos).`;
    if (!confirm(msg)) return;
    this.api.deletePlan(p.id).subscribe({
      next: (res) => {
        if (res.success && res.data) {
          const n = res.data.clinicas_que_tenian_este_plan;
          this.alertService.show(
            n > 0 ? `Plan eliminado. ${n} clínica(s) quedaron sin plan asignado.` : 'Plan eliminado',
            'success'
          );
          this.load();
        } else {
          this.alertService.show(res.error?.message || 'Error', 'error');
        }
      },
      error: (err) => {
        this.errorHandler.logError(err, 'eliminar plan');
        this.alertService.show(err.error?.error?.message || err.error?.message || 'Error', 'error');
      }
    });
  }
}
