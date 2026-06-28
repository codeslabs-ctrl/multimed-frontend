import { Injectable } from '@angular/core';
import { CanActivate, ActivatedRouteSnapshot, RouterStateSnapshot, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { isAdminClinica } from '../utils/roles';

@Injectable({
  providedIn: 'root'
})
export class FinanzasGuard implements CanActivate {
  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ): boolean {
    const currentUser = this.authService.getCurrentUser();
    
    if (!currentUser) {
      this.router.navigate(['/login']);
      return false;
    }

    // Finanzas, admin de clínica o médico
    if (currentUser.rol !== 'finanzas' && !isAdminClinica(currentUser) && currentUser.rol !== 'medico') {
      this.router.navigate(['/dashboard']);
      return false;
    }

    return true;
  }
}

