import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../config/app.config';
import { ApiResponse } from '../models/patient.model';

export interface ClinicaCatalogoItem {
  id: number;
  alias: string;
  nombre_clinica: string;
  descripcion?: string | null;
  activa?: boolean;
}

@Injectable({ providedIn: 'root' })
export class ClinicaCatalogoService {
  private baseUrl = `${APP_CONFIG.API_BASE_URL}/clinicas-catalogo`;

  constructor(private http: HttpClient) {}

  list(): Observable<ApiResponse<ClinicaCatalogoItem[]>> {
    return this.http.get<ApiResponse<ClinicaCatalogoItem[]>>(this.baseUrl);
  }
}
