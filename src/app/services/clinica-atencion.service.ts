import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../config/app.config';
import { ApiResponse } from '../models/patient.model';

export interface ClinicaAtencion {
  id: number;
  nombre_clinica: string;
  direccion_clinica: string | null;
  /** WGS84; opcional. Con longitud se envía enlace a mapas en correos de consulta. */
  latitud?: number | null;
  longitud?: number | null;
  logo_path: string | null;
  logo_path_recipe: string | null;
  activo: boolean;
  medico_id?: number | null;
  /** Solo lectura (listado con JOIN). */
  medico_nombre?: string | null;
  fecha_creacion?: string;
  fecha_actualizacion?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ClinicaAtencionService {
  private baseUrl = `${APP_CONFIG.API_BASE_URL}/clinica-atencion`;

  constructor(private http: HttpClient) {}

  list(activosOnly: boolean = true): Observable<ApiResponse<ClinicaAtencion[]>> {
    const params = activosOnly ? {} : { activosOnly: 'false' };
    return this.http.get<ApiResponse<ClinicaAtencion[]>>(this.baseUrl, { params: params as any });
  }

  getById(id: number): Observable<ApiResponse<ClinicaAtencion>> {
    return this.http.get<ApiResponse<ClinicaAtencion>>(`${this.baseUrl}/${id}`);
  }

  create(data: Partial<ClinicaAtencion>): Observable<ApiResponse<ClinicaAtencion>> {
    return this.http.post<ApiResponse<ClinicaAtencion>>(this.baseUrl, data);
  }

  update(id: number, data: Partial<ClinicaAtencion>): Observable<ApiResponse<ClinicaAtencion>> {
    return this.http.put<ApiResponse<ClinicaAtencion>>(`${this.baseUrl}/${id}`, data);
  }

  delete(id: number): Observable<ApiResponse<null>> {
    return this.http.delete<ApiResponse<null>>(`${this.baseUrl}/${id}`);
  }

  /** Sube el logo de informes PDF: guarda en el servidor y devuelve la ruta asignada en `logo_path`. */
  uploadLogoInformes(id: number, file: File): Observable<ApiResponse<{ logo_path: string; item: ClinicaAtencion }>> {
    const formData = new FormData();
    formData.append('archivo', file, file.name);
    return this.http.post<ApiResponse<{ logo_path: string; item: ClinicaAtencion }>>(
      `${this.baseUrl}/${id}/logos/informes`,
      formData
    );
  }

  /** Sube el logo de récipes: guarda en el servidor y asigna `logo_path_recipe`. */
  uploadLogoReceta(id: number, file: File): Observable<ApiResponse<{ logo_path_recipe: string; item: ClinicaAtencion }>> {
    const formData = new FormData();
    formData.append('archivo', file, file.name);
    return this.http.post<ApiResponse<{ logo_path_recipe: string; item: ClinicaAtencion }>>(
      `${this.baseUrl}/${id}/logos/recetas`,
      formData
    );
  }
}
