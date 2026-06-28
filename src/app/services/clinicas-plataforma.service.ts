import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../config/app.config';
import { ApiResponse } from '../models/patient.model';

/** Fila de `multimed.planes_comparativos`. */
export interface PlanComparativo {
  id: number;
  plan: string;
  costo_base: string | null;
  medicos_incluidos: string | null;
  pacientes_incluidos: string | null;
  almacenamiento: string | null;
  orden: number;
}

/** Cuerpo POST `/clinicas-platform/planes` (catálogo `planes_comparativos`). */
export interface PlanComparativoCreate {
  plan: string;
  costo_base?: string | null;
  medicos_incluidos?: string | null;
  pacientes_incluidos?: string | null;
  almacenamiento?: string | null;
  /** Si se omite, se asigna max(orden)+1 en servidor. */
  orden?: number;
}

/** Cuerpo PUT `/clinicas-platform/planes/:id` (campos opcionales). */
export interface PlanComparativoUpdate {
  plan?: string;
  costo_base?: string | null;
  medicos_incluidos?: string | null;
  pacientes_incluidos?: string | null;
  almacenamiento?: string | null;
  orden?: number;
}

export interface ClinicaPlataformaDashboard {
  id: number;
  alias: string;
  nombre_clinica: string;
  descripcion?: string | null;
  activa: boolean;
  plan_id?: number | null;
  plan_catalogo_plan?: string | null;
  plan_catalogo_costo_base?: string | null;
  plan_catalogo_medicos_incluidos?: string | null;
  plan_catalogo_pacientes_incluidos?: string | null;
  plan_catalogo_almacenamiento?: string | null;
  /** @deprecated usar plan_id + catálogo */
  plan_nombre?: string | null;
  max_medicos_plan?: number | null;
  max_pacientes_plan?: number | null;
  /** Topes desde `parametros_clinicas` (vigencia activa); si no vienen, usa plan. */
  maximo_medicos_parametros?: number | null;
  maximo_pacientes_parametros?: number | null;
  total_medicos: number;
  total_pacientes: number;
  /** Lista agregada desde API: administradores de la clínica (login · email). */
  administradores_clinica?: string | null;
  fecha_creacion?: string;
  fecha_actualizacion?: string;
}

export interface ClinicaPlataformaCreate {
  alias: string;
  nombre_clinica: string;
  descripcion?: string | null;
  plan_id?: number | null;
  /** Crear usuario administrador de esta clínica (`administrador_clinica`). */
  crear_admin_clinica?: boolean;
  admin_username?: string;
  admin_email?: string;
  admin_password?: string;
}

export interface ClinicaPlataformaUpdate {
  nombre_clinica?: string;
  descripcion?: string | null;
  activa?: boolean;
  plan_id?: number | null;
}

/** Usuario ligado a una clínica (respuesta GET .../usuarios, sin hash). */
export interface UsuarioClinicaPlataforma {
  id: number;
  username: string;
  email: string;
  rol: string;
  medico_id?: number | null;
  clinica_id?: number | null;
  activo: boolean;
  verificado?: boolean;
  first_login?: boolean;
  password_changed_at?: string | null;
  fecha_creacion?: string;
  fecha_actualizacion?: string;
}

/** Fila de `multimed.parametros_clinicas` (límites por plan / alias de clínica). */
export interface ParametroClinicaPlataforma {
  id: number;
  nombre_clinica_medico: string;
  clinica_alias: string;
  plan: string;
  maximo_medicos: number;
  maximo_pacientes: number;
  monto_pagado: string | null;
  fecha_inicio: string;
  fecha_fin: string | null;
  estatus: string;
  fecha_creacion?: string | null;
  fecha_actualizacion?: string | null;
}

export interface ParametroClinicaPlataformaCreate {
  nombre_clinica_medico: string;
  clinica_alias: string;
  plan: string;
  maximo_medicos: number;
  maximo_pacientes: number;
  monto_pagado?: number | null;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
  estatus?: string;
}

export type ParametroClinicaPlataformaUpdate = Partial<ParametroClinicaPlataformaCreate>;

@Injectable({ providedIn: 'root' })
export class ClinicasPlataformaService {
  private readonly baseUrl = `${APP_CONFIG.API_BASE_URL}/clinicas-platform`;

  constructor(private http: HttpClient) {}

  getPlanesCatalogo(): Observable<ApiResponse<PlanComparativo[]>> {
    return this.http.get<ApiResponse<PlanComparativo[]>>(`${this.baseUrl}/planes-catalogo`);
  }

  createPlan(body: PlanComparativoCreate): Observable<ApiResponse<PlanComparativo>> {
    return this.http.post<ApiResponse<PlanComparativo>>(`${this.baseUrl}/planes`, body);
  }

  updatePlan(planId: number, body: PlanComparativoUpdate): Observable<ApiResponse<PlanComparativo>> {
    return this.http.put<ApiResponse<PlanComparativo>>(`${this.baseUrl}/planes/${planId}`, body);
  }

  deletePlan(planId: number): Observable<ApiResponse<{ id: number; clinicas_que_tenian_este_plan: number }>> {
    return this.http.delete<ApiResponse<{ id: number; clinicas_que_tenian_este_plan: number }>>(
      `${this.baseUrl}/planes/${planId}`
    );
  }

  getDashboardStats(): Observable<ApiResponse<ClinicaPlataformaDashboard[]>> {
    return this.http.get<ApiResponse<ClinicaPlataformaDashboard[]>>(`${this.baseUrl}/dashboard-stats`);
  }

  create(body: ClinicaPlataformaCreate): Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(this.baseUrl, body);
  }

  update(id: number, body: ClinicaPlataformaUpdate): Observable<ApiResponse<unknown>> {
    return this.http.put<ApiResponse<unknown>>(`${this.baseUrl}/${id}`, body);
  }

  listUsuarios(clinicaId: number): Observable<ApiResponse<UsuarioClinicaPlataforma[]>> {
    return this.http.get<ApiResponse<UsuarioClinicaPlataforma[]>>(`${this.baseUrl}/${clinicaId}/usuarios`);
  }

  createUsuarioClinica(
    clinicaId: number,
    body: { username: string; email: string; password: string }
  ): Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(`${this.baseUrl}/${clinicaId}/usuarios`, body);
  }

  patchUsuarioClinica(clinicaId: number, userId: number, activo: boolean): Observable<ApiResponse<unknown>> {
    return this.http.patch<ApiResponse<unknown>>(`${this.baseUrl}/${clinicaId}/usuarios/${userId}`, { activo });
  }

  putUsuarioPassword(clinicaId: number, userId: number, newPassword: string): Observable<ApiResponse<unknown>> {
    return this.http.put<ApiResponse<unknown>>(`${this.baseUrl}/${clinicaId}/usuarios/${userId}/password`, {
      newPassword
    });
  }

  listParametrosClinicas(): Observable<ApiResponse<ParametroClinicaPlataforma[]>> {
    return this.http.get<ApiResponse<ParametroClinicaPlataforma[]>>(`${this.baseUrl}/parametros-clinicas`);
  }

  getParametroClinica(id: number): Observable<ApiResponse<ParametroClinicaPlataforma>> {
    return this.http.get<ApiResponse<ParametroClinicaPlataforma>>(`${this.baseUrl}/parametros-clinicas/${id}`);
  }

  createParametroClinica(body: ParametroClinicaPlataformaCreate): Observable<ApiResponse<ParametroClinicaPlataforma>> {
    return this.http.post<ApiResponse<ParametroClinicaPlataforma>>(`${this.baseUrl}/parametros-clinicas`, body);
  }

  updateParametroClinica(
    id: number,
    body: ParametroClinicaPlataformaUpdate
  ): Observable<ApiResponse<ParametroClinicaPlataforma>> {
    return this.http.put<ApiResponse<ParametroClinicaPlataforma>>(`${this.baseUrl}/parametros-clinicas/${id}`, body);
  }

  deleteParametroClinica(id: number): Observable<ApiResponse<{ id: number }>> {
    return this.http.delete<ApiResponse<{ id: number }>>(`${this.baseUrl}/parametros-clinicas/${id}`);
  }
}
