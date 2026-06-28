import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { isAdminPlataforma } from '../utils/roles';

/** Solo `administrador_plataforma`. */
export const platformAdminGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isAuthenticated()) {
    router.navigate(['/login'], { queryParams: { returnUrl: state.url } });
    return false;
  }
  if (!isAdminPlataforma(auth.getCurrentUser())) {
    router.navigate(['/dashboard']);
    return false;
  }
  return true;
};
