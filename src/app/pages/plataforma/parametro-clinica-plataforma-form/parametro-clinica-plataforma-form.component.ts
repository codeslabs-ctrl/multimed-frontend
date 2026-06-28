import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import {
  ClinicasPlataformaService,
  ParametroClinicaPlataformaCreate,
  ParametroClinicaPlataformaUpdate
} from '../../../services/clinicas-plataforma.service';
import { ErrorHandlerService } from '../../../services/error-handler.service';
import { AlertService } from '../../../services/alert.service';

const ESTATUS_OPTS = ['activo', 'vencido', 'suspendido', 'cancelado'] as const;
const LIST_ROUTE = '/plataforma/parametros-clinicas';

@Component({
  selector: 'app-parametro-clinica-plataforma-form',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './parametro-clinica-plataforma-form.component.html',
  styleUrls: ['../planes-plataforma-dashboard/planes-plataforma-dashboard.component.css', './parametro-clinica-plataforma-form.component.css']
})
export class ParametroClinicaPlataformaFormComponent implements OnInit {
  readonly estatusOptions = ESTATUS_OPTS;
  readonly listRoute = LIST_ROUTE;

  mode: 'create' | 'edit' = 'create';
  loading = false;
  saving = false;
  editId: number | null = null;

  form: ParametroClinicaPlataformaCreate = {
    nombre_clinica_medico: '',
    clinica_alias: '',
    plan: '',
    maximo_medicos: 0,
    maximo_pacientes: 0,
    monto_pagado: null,
    fecha_inicio: '',
    estatus: 'activo'
  };
  montoStr = '';
  fechaFinStr = '';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private api: ClinicasPlataformaService,
    private errorHandler: ErrorHandlerService,
    private alertService: AlertService
  ) {}

  ngOnInit(): void {
    const dataMode = this.route.snapshot.data['parametroClinicaFormMode'] as 'create' | 'edit' | undefined;
    const idParam = this.route.snapshot.paramMap.get('id');
    if (dataMode === 'edit' && idParam) {
      this.mode = 'edit';
      const id = parseInt(idParam, 10);
      if (!Number.isFinite(id) || id <= 0) {
        this.router.navigateByUrl(LIST_ROUTE);
        return;
      }
      this.editId = id;
      this.loadRow(id);
    } else {
      this.mode = 'create';
      this.resetForm();
    }
  }

  private resetForm(): void {
    this.form = {
      nombre_clinica_medico: '',
      clinica_alias: '',
      plan: '',
      maximo_medicos: 0,
      maximo_pacientes: 0,
      monto_pagado: null,
      fecha_inicio: '',
      estatus: 'activo'
    };
    this.montoStr = '';
    this.fechaFinStr = '';
  }

  private loadRow(id: number): void {
    this.loading = true;
    this.api.getParametroClinica(id).subscribe({
      next: (res) => {
        this.loading = false;
        if (!res.success || !res.data) {
          this.alertService.show('No se encontró el registro', 'error');
          this.router.navigateByUrl(LIST_ROUTE);
          return;
        }
        const p = res.data;
        this.form = {
          nombre_clinica_medico: p.nombre_clinica_medico,
          clinica_alias: p.clinica_alias,
          plan: p.plan,
          maximo_medicos: p.maximo_medicos,
          maximo_pacientes: p.maximo_pacientes,
          fecha_inicio: p.fecha_inicio?.slice(0, 10) ?? '',
          estatus: p.estatus
        };
        this.montoStr = p.monto_pagado != null ? String(p.monto_pagado) : '';
        this.fechaFinStr = p.fecha_fin?.slice(0, 10) ?? '';
      },
      error: (err) => {
        this.loading = false;
        this.errorHandler.logError(err, 'cargar parametros_clinicas');
        this.alertService.show('No se pudo cargar el registro', 'error');
        this.router.navigateByUrl(LIST_ROUTE);
      }
    });
  }

  volver(): void {
    this.router.navigateByUrl(LIST_ROUTE);
  }

  private parseMonto(s: string): number | null {
    const t = s.trim();
    if (t === '') return null;
    const n = parseFloat(t.replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? n : null;
  }

  guardar(): void {
    if (!this.form.nombre_clinica_medico?.trim() || !this.form.clinica_alias?.trim() || !this.form.plan?.trim()) {
      this.alertService.show('Nombre (contrato), alias de clínica y plan son obligatorios', 'error');
      return;
    }
    const mm = Number(this.form.maximo_medicos);
    const mp = Number(this.form.maximo_pacientes);
    if (!Number.isFinite(mm) || mm < 0 || !Number.isFinite(mp) || mp < 0) {
      this.alertService.show('Máximos de médicos y pacientes deben ser ≥ 0', 'error');
      return;
    }
    const monto = this.parseMonto(this.montoStr);
    if (this.montoStr.trim() !== '' && monto === null) {
      this.alertService.show('Monto pagado inválido', 'error');
      return;
    }

    if (this.mode === 'create') {
      const body: ParametroClinicaPlataformaCreate = {
        nombre_clinica_medico: this.form.nombre_clinica_medico.trim(),
        clinica_alias: this.form.clinica_alias.trim().toLowerCase(),
        plan: this.form.plan.trim(),
        maximo_medicos: Math.floor(mm),
        maximo_pacientes: Math.floor(mp),
        monto_pagado: monto,
        fecha_inicio: this.form.fecha_inicio?.trim() || null,
        fecha_fin: this.fechaFinStr.trim() ? this.fechaFinStr.trim().slice(0, 10) : null,
        estatus: this.form.estatus || 'activo'
      };
      this.saving = true;
      this.api.createParametroClinica(body).subscribe({
        next: (res) => {
          this.saving = false;
          if (res.success) {
            this.alertService.show('Registro creado', 'success');
            this.router.navigateByUrl(LIST_ROUTE);
          } else {
            this.alertService.show(res.error?.message || 'Error', 'error');
          }
        },
        error: (err) => {
          this.saving = false;
          this.errorHandler.logError(err, 'crear parametros_clinicas');
          this.alertService.show(err.error?.error?.message || err.error?.message || 'Error', 'error');
        }
      });
      return;
    }

    if (this.editId == null) return;
    const body: ParametroClinicaPlataformaUpdate = {
      nombre_clinica_medico: this.form.nombre_clinica_medico.trim(),
      clinica_alias: this.form.clinica_alias.trim().toLowerCase(),
      plan: this.form.plan.trim(),
      maximo_medicos: Math.floor(mm),
      maximo_pacientes: Math.floor(mp),
      fecha_inicio: this.form.fecha_inicio?.trim() || undefined,
      fecha_fin: this.fechaFinStr.trim() ? this.fechaFinStr.trim().slice(0, 10) : null,
      estatus: this.form.estatus
    };
    if (this.montoStr.trim() === '') body.monto_pagado = null;
    else body.monto_pagado = monto;

    this.saving = true;
    this.api.updateParametroClinica(this.editId, body).subscribe({
      next: (res) => {
        this.saving = false;
        if (res.success) {
          this.alertService.show('Registro actualizado', 'success');
          this.router.navigateByUrl(LIST_ROUTE);
        } else {
          this.alertService.show(res.error?.message || 'Error', 'error');
        }
      },
      error: (err) => {
        this.saving = false;
        this.errorHandler.logError(err, 'actualizar parametros_clinicas');
        this.alertService.show(err.error?.error?.message || err.error?.message || 'Error', 'error');
      }
    });
  }
}
