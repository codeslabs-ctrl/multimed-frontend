import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { isAdminClinica } from '../utils/roles';

/** Solo administrador de clínica (o administrador legado con clinica_id). */
export const adminClinicaGuard: CanActivateFn = (_route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!authService.isAuthenticated()) {
    router.navigate(['/login'], { queryParams: { returnUrl: state.url } });
    return false;
  }

  const user = authService.getCurrentUser();
  if (!isAdminClinica(user)) {
    router.navigate(['/dashboard']);
    return false;
  }

  return true;
};
