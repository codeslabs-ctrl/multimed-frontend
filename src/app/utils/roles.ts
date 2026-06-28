/** Slice mínimo para decisiones de rol (JWT / usuario en sesión). */
export type UserRoleLike = { rol?: string | null; clinica_id?: number | null } | null | undefined;

/**
 * Admin operativo de una clínica: `administrador_clinica`, o legado `administrador` **con** `clinica_id`.
 * El `administrador` **sin** clínica es alcance plataforma (ver `isAdminPlataforma`).
 */
export function isAdminClinica(user: UserRoleLike): boolean {
  const rol = user?.rol;
  if (!rol) return false;
  if (rol === 'administrador_clinica') return true;
  if (rol === 'administrador') return user?.clinica_id != null && user.clinica_id !== undefined;
  return false;
}

/**
 * Super admin de plataforma: `administrador_plataforma`, o legado `administrador` **sin** `clinica_id`.
 */
export function isAdminPlataforma(user: UserRoleLike): boolean {
  if (!user?.rol) return false;
  if (user.rol === 'administrador_plataforma') return true;
  if (user.rol === 'administrador' && (user.clinica_id == null || user.clinica_id === undefined)) return true;
  return false;
}

/**
 * Puede administrar el catálogo de clínica (categorías de antecedentes, ítems de clínica, etc.):
 * admin/secretaría/finanzas con clínica, o `administrador` con `clinica_id`.
 * Alineado con el backend en `puedeCrearOEditarCatalogoGlobal` (antecedente-tipo.controller).
 */
export function canManageClinicaCatalogo(user: UserRoleLike): boolean {
  if (!user?.rol) return false;
  if (user.rol === 'administrador_clinica' || user.rol === 'secretaria' || user.rol === 'finanzas') return true;
  if (user.rol === 'administrador' && user.clinica_id != null) return true;
  return false;
}
