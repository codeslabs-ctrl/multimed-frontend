import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../config/app.config';
import { ApiResponse } from '../models/patient.model';
import { AntecedenteMedicoTipo, AntecedenteTipoEnum, AntecedenteTipoLabel } from '../models/antecedente-tipo.model';

@Injectable({
  providedIn: 'root'
})
export class AntecedenteTipoService {
  private baseUrl = `${APP_CONFIG.API_BASE_URL}/antecedentes-tipo`;

  constructor(private http: HttpClient) {}

  getAll(): Observable<ApiResponse<AntecedenteMedicoTipo[]>> {
    return this.http.get<ApiResponse<AntecedenteMedicoTipo[]>>(this.baseUrl);
  }

  getCategoriaLabels(): Observable<ApiResponse<AntecedenteTipoLabel[]>> {
    return this.http.get<ApiResponse<AntecedenteTipoLabel[]>>(`${this.baseUrl}/categoria-labels`);
  }

  /** Todas las categorías (incl. inactivas) — solo personal con permiso de catálogo de clínica. */
  getTipoLabelsAdmin(): Observable<ApiResponse<AntecedenteTipoLabel[]>> {
    return this.http.get<ApiResponse<AntecedenteTipoLabel[]>>(`${this.baseUrl}/tipo-labels`);
  }

  createTipoLabel(
    item: Pick<AntecedenteTipoLabel, 'codigo' | 'etiqueta' | 'orden' | 'activo'>
  ): Observable<ApiResponse<AntecedenteTipoLabel>> {
    return this.http.post<ApiResponse<AntecedenteTipoLabel>>(`${this.baseUrl}/tipo-labels`, item);
  }

  updateTipoLabel(
    id: number,
    item: Partial<Pick<AntecedenteTipoLabel, 'etiqueta' | 'orden' | 'activo'>>
  ): Observable<ApiResponse<AntecedenteTipoLabel>> {
    return this.http.put<ApiResponse<AntecedenteTipoLabel>>(`${this.baseUrl}/tipo-labels/${id}`, item);
  }

  deleteTipoLabel(id: number): Observable<ApiResponse<{ message: string }>> {
    return this.http.delete<ApiResponse<{ message: string }>>(`${this.baseUrl}/tipo-labels/${id}`);
  }

  /**
   * Lista antecedentes de una categoría (`tipo`).
   * - Sin opciones: solo clínica (comportamiento por defecto del API).
   * - `medicoId`: clínica + personalizados de ese médico.
   * - `todos`: solo roles de gestión; catálogo completo (p. ej. admin).
   */
  getByTipo(
    tipo: AntecedenteTipoEnum | string,
    options?: { activo?: boolean; medicoId?: number; todos?: boolean }
  ): Observable<ApiResponse<AntecedenteMedicoTipo[]>> {
    const activo = options?.activo !== false;
    let params = new HttpParams().set('tipo', tipo);
    if (activo) {
      params = params.set('activo', 'true');
    } else {
      params = params.set('activo', 'false');
    }
    if (options?.todos) {
      params = params.set('todos', '1');
    } else if (options?.medicoId != null) {
      params = params.set('medicoId', String(options.medicoId));
    }
    return this.http.get<ApiResponse<AntecedenteMedicoTipo[]>>(`${this.baseUrl}/por-tipo`, { params });
  }

  getActivos(): Observable<ApiResponse<AntecedenteMedicoTipo[]>> {
    return this.http.get<ApiResponse<AntecedenteMedicoTipo[]>>(`${this.baseUrl}`, {
      params: { activo: 'true' }
    });
  }

  getById(id: number): Observable<ApiResponse<AntecedenteMedicoTipo>> {
    return this.http.get<ApiResponse<AntecedenteMedicoTipo>>(`${this.baseUrl}/${id}`);
  }

  create(item: Omit<AntecedenteMedicoTipo, 'id' | 'fecha_creacion' | 'fecha_actualizacion'>): Observable<ApiResponse<AntecedenteMedicoTipo>> {
    return this.http.post<ApiResponse<AntecedenteMedicoTipo>>(this.baseUrl, item);
  }

  update(id: number, item: Partial<AntecedenteMedicoTipo>): Observable<ApiResponse<AntecedenteMedicoTipo>> {
    return this.http.put<ApiResponse<AntecedenteMedicoTipo>>(`${this.baseUrl}/${id}`, item);
  }

  delete(id: number): Observable<ApiResponse<{ message: string }>> {
    return this.http.delete<ApiResponse<{ message: string }>>(`${this.baseUrl}/${id}`);
  }
}
