import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import {
  ClinicasPlataformaService,
  ClinicaPlataformaDashboard,
  ClinicaPlataformaCreate,
  ClinicaPlataformaUpdate,
  PlanComparativo,
  UsuarioClinicaPlataforma
} from '../../../services/clinicas-plataforma.service';
import { ErrorHandlerService } from '../../../services/error-handler.service';
import { AlertService } from '../../../services/alert.service';

/**
 * Extrae un tope numérico del texto del catálogo de planes.
 * Evita tomar solo el primer dígito: "3.000" → 3000, "3 consultas y 3000 pacientes" → 3000.
 */
function parseIncludedLimit(raw: string | null | undefined): number | null {
  if (raw == null || String(raw).trim() === '') return null;
  const s = String(raw);
  const candidates: number[] = [];

  // Miles español: 3.000, 1.234.567
  for (const t of s.match(/\d{1,3}(?:\.\d{3})+/g) ?? []) {
    const n = parseInt(t.replace(/\./g, ''), 10);
    if (Number.isFinite(n) && n > 0) candidates.push(n);
  }
  // Miles estilo US: 3,000
  for (const t of s.match(/\d{1,3}(?:,\d{3})+/g) ?? []) {
    const n = parseInt(t.replace(/,/g, ''), 10);
    if (Number.isFinite(n) && n > 0) candidates.push(n);
  }
  // Grupos sueltos (varios números en la frase → quedarse con el mayor)
  for (const g of s.match(/\d+/g) ?? []) {
    const n = parseInt(g, 10);
    if (Number.isFinite(n) && n > 0) candidates.push(n);
  }

  if (candidates.length === 0) return null;
  return Math.max(...candidates);
}

@Component({
  selector: 'app-clinicas-plataforma-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './clinicas-plataforma-dashboard.component.html',
  styleUrls: ['./clinicas-plataforma-dashboard.component.css']
})
export class ClinicasPlataformaDashboardComponent implements OnInit {
  loading = true;
  rows: ClinicaPlataformaDashboard[] = [];
  planes: PlanComparativo[] = [];

  /** Modal: crear | editar */
  modalMode: 'crear' | 'editar' | null = null;
  saving = false;

  /** Form crear */
  crear: ClinicaPlataformaCreate & { descripcion: string } = {
    alias: '',
    nombre_clinica: '',
    descripcion: '',
    plan_id: null,
    crear_admin_clinica: false,
    admin_username: '',
    admin_email: '',
    admin_password: ''
  };

  /** Form editar */
  editId: number | null = null;
  edit: ClinicaPlataformaUpdate = {};

  /** Usuarios operativos de la clínica (modal editar). */
  usuariosClinica: UsuarioClinicaPlataforma[] = [];
  usuariosLoading = false;
  nuevoUsuario = { username: '', email: '', password: '' };
  addingUsuario = false;
  /** Panel restablecer contraseña (id usuario o null). */
  passwordUserId: number | null = null;
  passwordUsername = '';
  passwordNueva = '';

  constructor(
    private api: ClinicasPlataformaService,
    private errorHandler: ErrorHandlerService,
    private alertService: AlertService
  ) {}

  ngOnInit(): void {
    this.loadPlanes();
    this.load();
  }

  loadPlanes(): void {
    this.api.getPlanesCatalogo().subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.planes = res.data;
        }
      },
      error: (err) => this.errorHandler.logError(err, 'catálogo planes')
    });
  }

  load(): void {
    this.loading = true;
    this.api.getDashboardStats().subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.rows = res.data;
        } else {
          this.rows = [];
        }
        this.loading = false;
      },
      error: (err) => {
        this.errorHandler.logError(err, 'dashboard clínicas plataforma');
        this.alertService.show('No se pudo cargar el panel de clínicas', 'error');
        this.rows = [];
        this.loading = false;
      }
    });
  }

  get totalMedicos(): number {
    return this.rows.reduce((s, r) => s + (r.total_medicos || 0), 0);
  }

  get totalPacientes(): number {
    return this.rows.reduce((s, r) => s + (r.total_pacientes || 0), 0);
  }

  /**
   * Tope para barras: primero `parametros_clinicas` (misma regla que el backend);
   * si no hay fila vigente para el alias, catálogo de plan o columnas legacy en `clinicas`.
   */
  topeMedicos(r: ClinicaPlataformaDashboard): number | null {
    const fromParam = r.maximo_medicos_parametros;
    if (fromParam != null && Number.isFinite(fromParam) && fromParam >= 0) {
      return fromParam;
    }
    const fromCat = parseIncludedLimit(r.plan_catalogo_medicos_incluidos);
    if (fromCat != null) return fromCat;
    return r.max_medicos_plan ?? null;
  }

  topePacientes(r: ClinicaPlataformaDashboard): number | null {
    const fromParam = r.maximo_pacientes_parametros;
    if (fromParam != null && Number.isFinite(fromParam) && fromParam >= 0) {
      return fromParam;
    }
    const fromCat = parseIncludedLimit(r.plan_catalogo_pacientes_incluidos);
    if (fromCat != null) return fromCat;
    return r.max_pacientes_plan ?? null;
  }

  planEtiqueta(r: ClinicaPlataformaDashboard): string {
    if (r.plan_catalogo_plan?.trim()) return r.plan_catalogo_plan.trim();
    if (r.plan_nombre?.trim()) return r.plan_nombre.trim();
    return '—';
  }

  usoLabel(actual: number, max: number | null | undefined): string {
    if (max == null || max <= 0) return `${actual} (sin tope numérico)`;
    return `${actual} / ${max}`;
  }

  usoPct(actual: number, max: number | null | undefined): number {
    if (max == null || max <= 0) return 0;
    return Math.min(100, Math.round((actual / max) * 100));
  }

  overQuota(actual: number, max: number | null | undefined): boolean {
    return max != null && max > 0 && actual > max;
  }

  abrirCrear(): void {
    this.modalMode = 'crear';
    this.crear = {
      alias: '',
      nombre_clinica: '',
      descripcion: '',
      plan_id: null,
      crear_admin_clinica: false,
      admin_username: '',
      admin_email: '',
      admin_password: ''
    };
  }

  abrirEditar(r: ClinicaPlataformaDashboard): void {
    this.modalMode = 'editar';
    this.editId = r.id;
    this.edit = {
      nombre_clinica: r.nombre_clinica,
      descripcion: r.descripcion ?? '',
      activa: r.activa,
      plan_id: r.plan_id ?? null
    };
    this.resetUsuariosPanel();
    this.loadUsuariosClinica(r.id);
  }

  private resetUsuariosPanel(): void {
    this.usuariosClinica = [];
    this.usuariosLoading = false;
    this.nuevoUsuario = { username: '', email: '', password: '' };
    this.addingUsuario = false;
    this.passwordUserId = null;
    this.passwordUsername = '';
    this.passwordNueva = '';
  }

  loadUsuariosClinica(clinicaId: number): void {
    this.usuariosLoading = true;
    this.api.listUsuarios(clinicaId).subscribe({
      next: (res) => {
        this.usuariosClinica = res.success && res.data ? res.data : [];
        this.usuariosLoading = false;
      },
      error: (err) => {
        this.errorHandler.logError(err, 'usuarios de clínica');
        this.usuariosClinica = [];
        this.usuariosLoading = false;
      }
    });
  }

  toggleUsuarioActivo(u: UsuarioClinicaPlataforma): void {
    if (this.editId == null) return;
    const next = !u.activo;
    this.api.patchUsuarioClinica(this.editId, u.id, next).subscribe({
      next: (res) => {
        if (res.success) {
          u.activo = next;
          this.alertService.show(next ? 'Usuario activado' : 'Usuario desactivado', 'success');
        } else {
          this.alertService.show(res.error?.message || 'Error', 'error');
        }
      },
      error: (err) => {
        this.errorHandler.logError(err, 'cambiar activo usuario');
        this.alertService.show(err.error?.error?.message || err.error?.message || 'Error', 'error');
      }
    });
  }

  abrirPanelPassword(u: UsuarioClinicaPlataforma): void {
    this.passwordUserId = u.id;
    this.passwordUsername = u.username;
    this.passwordNueva = '';
  }

  cerrarPanelPassword(): void {
    this.passwordUserId = null;
    this.passwordUsername = '';
    this.passwordNueva = '';
  }

  guardarNuevaPassword(): void {
    if (this.editId == null || this.passwordUserId == null) return;
    if (!this.passwordNueva || this.passwordNueva.length < 6) {
      this.alertService.show('La contraseña debe tener al menos 6 caracteres', 'error');
      return;
    }
    this.api.putUsuarioPassword(this.editId, this.passwordUserId, this.passwordNueva).subscribe({
      next: (res) => {
        if (res.success) {
          this.alertService.show('Contraseña actualizada', 'success');
          this.cerrarPanelPassword();
        } else {
          this.alertService.show(res.error?.message || 'Error', 'error');
        }
      },
      error: (err) => {
        this.errorHandler.logError(err, 'restablecer contraseña');
        this.alertService.show(err.error?.error?.message || err.error?.message || 'Error', 'error');
      }
    });
  }

  agregarAdminClinica(): void {
    if (this.editId == null) return;
    if (!this.nuevoUsuario.username?.trim() || this.nuevoUsuario.username.trim().length < 3) {
      this.alertService.show('Usuario: mínimo 3 caracteres', 'error');
      return;
    }
    if (!this.nuevoUsuario.email?.trim()) {
      this.alertService.show('Email obligatorio', 'error');
      return;
    }
    if (!this.nuevoUsuario.password || this.nuevoUsuario.password.length < 6) {
      this.alertService.show('Contraseña: al menos 6 caracteres', 'error');
      return;
    }
    this.addingUsuario = true;
    this.api
      .createUsuarioClinica(this.editId, {
        username: this.nuevoUsuario.username.trim(),
        email: this.nuevoUsuario.email.trim(),
        password: this.nuevoUsuario.password
      })
      .subscribe({
        next: (res) => {
          this.addingUsuario = false;
          if (res.success) {
            this.alertService.show('Usuario administrador de clínica creado', 'success');
            this.nuevoUsuario = { username: '', email: '', password: '' };
            this.loadUsuariosClinica(this.editId!);
          } else {
            this.alertService.show(res.error?.message || 'Error', 'error');
          }
        },
        error: (err) => {
          this.addingUsuario = false;
          this.errorHandler.logError(err, 'crear usuario clínica');
          this.alertService.show(err.error?.error?.message || err.error?.message || 'Error', 'error');
        }
      });
  }

  cerrarModal(): void {
    this.modalMode = null;
    this.editId = null;
    this.saving = false;
    this.resetUsuariosPanel();
  }

  guardarCrear(): void {
    if (!this.crear.alias?.trim() || !this.crear.nombre_clinica?.trim()) {
      this.alertService.show('Alias y nombre de clínica son obligatorios', 'error');
      return;
    }
    if (this.crear.crear_admin_clinica) {
      if (!this.crear.admin_username?.trim() || this.crear.admin_username.trim().length < 3) {
        this.alertService.show('Usuario admin: mínimo 3 caracteres', 'error');
        return;
      }
      if (!this.crear.admin_email?.trim()) {
        this.alertService.show('Usuario admin: email obligatorio', 'error');
        return;
      }
      if (!this.crear.admin_password || this.crear.admin_password.length < 6) {
        this.alertService.show('Usuario admin: contraseña de al menos 6 caracteres', 'error');
        return;
      }
    }
    this.saving = true;
    const body: ClinicaPlataformaCreate = {
      alias: this.crear.alias.trim(),
      nombre_clinica: this.crear.nombre_clinica.trim(),
      descripcion: this.crear.descripcion?.trim() || undefined,
      plan_id: this.crear.plan_id,
      crear_admin_clinica: this.crear.crear_admin_clinica === true,
      ...(this.crear.crear_admin_clinica
        ? {
            admin_username: this.crear.admin_username?.trim(),
            admin_email: this.crear.admin_email?.trim(),
            admin_password: this.crear.admin_password
          }
        : {})
    };
    this.api.create(body).subscribe({
      next: (res) => {
        if (res.success) {
          const data = res.data as { admin_clinica_creado?: boolean } | undefined;
          const msg =
            data?.admin_clinica_creado === true
              ? 'Clínica creada y usuario administrador de clínica registrado'
              : 'Clínica creada';
          this.alertService.show(msg, 'success');
          this.cerrarModal();
          this.load();
        } else {
          this.alertService.show(res.error?.message || 'Error al crear', 'error');
        }
        this.saving = false;
      },
      error: (err) => {
        this.errorHandler.logError(err, 'crear clínica plataforma');
        this.alertService.show(err.error?.error?.message || err.error?.message || 'Error al crear', 'error');
        this.saving = false;
      }
    });
  }

  guardarEditar(): void {
    if (this.editId == null) return;
    this.saving = true;
    const body: ClinicaPlataformaUpdate = {
      nombre_clinica: this.edit.nombre_clinica,
      descripcion: this.edit.descripcion,
      activa: this.edit.activa,
      plan_id: this.edit.plan_id
    };
    this.api.update(this.editId, body).subscribe({
      next: (res) => {
        if (res.success) {
          this.alertService.show('Clínica actualizada', 'success');
          this.cerrarModal();
          this.load();
        } else {
          this.alertService.show(res.error?.message || 'Error al guardar', 'error');
        }
        this.saving = false;
      },
      error: (err) => {
        this.errorHandler.logError(err, 'actualizar clínica plataforma');
        this.alertService.show(err.error?.error?.message || err.error?.message || 'Error al guardar', 'error');
        this.saving = false;
      }
    });
  }
}
