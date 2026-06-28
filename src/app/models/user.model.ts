/** Marca devuelta en login / GET clinicas-catalogo/context (navbar). */
export interface ClinicaBranding {
  id: number;
  alias: string;
  nombre_clinica: string;
  logo_path: string | null;
}

export interface User {
  id: number;
  username: string;
  email: string;
  rol: string;
  medico_id?: number;
  /** MultiMed: alcance de clínica (admin de clínica / secretaría). */
  clinica_id?: number | null;
  /** Datos de marca para navbar; null si plataforma o sin contexto. */
  clinica?: ClinicaBranding | null;
  nombres?: string;
  apellidos?: string;
  especialidad?: string;
  sexo?: string;
  first_login?: boolean;
  password_changed_at?: string;
}

export interface LoginResponse {
  token: string;
  user: User;
}
