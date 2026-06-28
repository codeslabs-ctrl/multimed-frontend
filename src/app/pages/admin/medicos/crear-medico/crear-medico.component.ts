import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MedicoService, Medico } from '../../../../services/medico.service';
import { EspecialidadService, Especialidad } from '../../../../services/especialidad.service';
import { ClinicaCatalogoService, ClinicaCatalogoItem } from '../../../../services/clinica-catalogo.service';
import { AuthService } from '../../../../services/auth.service';
import { FirmaService } from '../../../../services/firma.service';
import { ErrorHandlerService } from '../../../../services/error-handler.service';
import { AlertService } from '../../../../services/alert.service';

@Component({
  selector: 'app-crear-medico',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './crear-medico.component.html',
  styleUrls: ['./crear-medico.component.css']
})
export class CrearMedicoComponent implements OnInit {
  medicoData: Partial<Medico> = {
    nombres: '',
    apellidos: '',
    cedula: '',
    email: '',
    telefono: '',
    especialidad_id: 0,
    sexo: null,
    mpps: '',
    cm: '',
    titulacion: '',
    contacto_redes: ''
  };

  especialidades: Especialidad[] = [];
  clinicasCatalogo: ClinicaCatalogoItem[] = [];
  /** Secretaría sin clinica_id en el usuario debe elegir clínica (catálogo /clinicas-catalogo). */
  mostrarSelectorClinica = false;
  saving = false;
  
  // Variables para firma digital
  firmaFile: File | null = null;
  firmaPreview: string | null = null;
  uploadingFirma = false;

  /** Sello húmedo (misma API que en editar médico). */
  selloFile: File | null = null;
  selloPreview: string | null = null;
  uploadingSello = false;
  
  // Variables para validación de email
  emailExists = false;
  /** El correo ya está en `usuarios` como admin u otro rol (no médico); no se puede reutilizar para el login del médico. */
  emailOcupadoPorUsuarioNoMedico = false;
  emailChecked = false;
  emailValidationTimeout: any;
  
  // Variables para validación de cédula
  cedulaExists = false;
  cedulaChecked = false;
  cedulaValidationTimeout: any;

  constructor(
    private medicoService: MedicoService,
    private especialidadService: EspecialidadService,
    private clinicaCatalogoService: ClinicaCatalogoService,
    private authService: AuthService,
    private firmaService: FirmaService,
    private router: Router,
    private errorHandler: ErrorHandlerService,
    private alertService: AlertService
  ) {}

  ngOnInit() {
    const u = this.authService.getCurrentUser();
    this.mostrarSelectorClinica =
      (u?.rol || '').trim() === 'secretaria' &&
      (u?.clinica_id == null || u?.clinica_id === undefined);
    if (this.mostrarSelectorClinica) {
      this.medicoData.clinica_id = 0;
      this.loadClinicasCatalogo();
    }
    this.loadEspecialidades();
  }

  loadClinicasCatalogo() {
    this.clinicaCatalogoService.list().subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.clinicasCatalogo = response.data;
        }
      },
      error: (err) => {
        this.errorHandler.logError(err, 'cargar catálogo de clínicas');
        this.alertService.show('No se pudo cargar el listado de clínicas', 'error');
      }
    });
  }

  loadEspecialidades() {
    this.especialidadService.getAllEspecialidades().subscribe({
      next: (response: any) => {
        if (response.success) {
          this.especialidades = response.data;
        }
      },
      error: (error: any) => {
        this.errorHandler.logError(error, 'cargar especialidades');
        this.alertService.show('Error cargando especialidades', 'error');
      }
    });
  }

  onSubmit() {
    if (this.validateForm()) {
      this.saving = true;
      this.alertService.close();
      
      console.log('Datos del médico a crear:', this.medicoData);
      
      // Asegurar que especialidad_id sea un número y que todos los campos requeridos estén presentes
      const medicoDataToSend: Omit<Medico, 'id' | 'fecha_creacion' | 'fecha_actualizacion'> = {
        nombres: this.medicoData.nombres!,
        apellidos: this.medicoData.apellidos!,
        cedula: this.medicoData.cedula,
        email: this.medicoData.email!,
        telefono: this.medicoData.telefono!,
        especialidad_id: Number(this.medicoData.especialidad_id),
        mpps: this.medicoData.mpps || undefined,
        cm: this.medicoData.cm || undefined,
        titulacion: this.medicoData.titulacion || undefined,
        contacto_redes: this.medicoData.contacto_redes || undefined
      };
      if (this.mostrarSelectorClinica && this.medicoData.clinica_id && this.medicoData.clinica_id > 0) {
        medicoDataToSend.clinica_id = Number(this.medicoData.clinica_id);
      }
      
      this.medicoService.createMedico(medicoDataToSend).subscribe({
        next: (response: any) => {
          if (response.success) {
            const data = response.data;
            const vinculado = data?.vinculado_a_clinica === true;
            const mensajeVinculado =
              data?.message ||
              'Médico existente asociado a esta clínica. El acceso sigue siendo el mismo usuario y contraseña.';
            const medicoId = data?.medico?.id ?? data?.id;
            if (medicoId && (this.firmaFile || this.selloFile)) {
              this.procesarArchivosPostCreacion(medicoId, vinculado);
            } else if (vinculado) {
              this.alertService.show(mensajeVinculado, 'success', { navigateTo: '/admin/medicos' });
              this.saving = false;
            } else {
              this.alertService.show(
                `Médico ${this.medicoData.nombres} ${this.medicoData.apellidos} creado exitosamente. Se ha enviado el email con las credenciales.`,
                'success',
                { navigateTo: '/admin/medicos' }
              );
              this.saving = false;
            }
          } else {
            this.saving = false;
          }
        },
        error: (error) => {
          this.errorHandler.logError(error, 'crear médico');
          
          // Manejar errores específicos del backend
          let errorMessage = 'Error al crear el médico. Por favor, intente nuevamente.';
          
          if (error.error && error.error.error && error.error.error.message) {
            errorMessage = error.error.error.message;
          } else if (error.error && error.error.message) {
            errorMessage = error.error.message;
          }
          
          if (
            errorMessage.includes('cuenta de usuario') ||
            errorMessage.includes('administrador de plataforma')
          ) {
            this.emailOcupadoPorUsuarioNoMedico = true;
            this.emailExists = false;
            this.emailChecked = true;
            this.alertService.show(errorMessage, 'error');
          } else if (errorMessage.includes('Email already exists') || errorMessage.includes('email ya está registrado')) {
            this.emailExists = true;
            this.emailOcupadoPorUsuarioNoMedico = false;
            this.emailChecked = true;
            this.alertService.show('El email ya está registrado en el sistema.', 'error');
          } else if (errorMessage.includes('cédula ya está registrada') || errorMessage.includes('Cédula ya está registrada')) {
            this.cedulaExists = true;
            this.cedulaChecked = true;
            this.alertService.show('La cédula ya está registrada en el sistema.', 'error');
          } else {
            this.alertService.show(errorMessage, 'error');
          }
          
          this.saving = false;
        }
      });
    }
  }

  validateForm(): boolean {
    if (!this.medicoData.nombres?.trim()) {
      this.alertService.show('El nombre es requerido', 'error');
      return false;
    }
    if (!this.medicoData.apellidos?.trim()) {
      this.alertService.show('Los apellidos son requeridos', 'error');
      return false;
    }
    if (!this.medicoData.email?.trim()) {
      this.alertService.show('El email es requerido', 'error');
      return false;
    }
    if (this.emailOcupadoPorUsuarioNoMedico && this.emailChecked) {
      this.alertService.show(
        'Ese correo ya tiene una cuenta de usuario (por ejemplo administrador). Use otro email para el médico.',
        'error'
      );
      return false;
    }
    if (!this.medicoData.telefono?.trim()) {
      this.alertService.show('El teléfono es requerido', 'error');
      return false;
    }
    if (!this.medicoData.especialidad_id || this.medicoData.especialidad_id === 0) {
      this.alertService.show('La especialidad es requerida', 'error');
      return false;
    }
    if (
      this.mostrarSelectorClinica &&
      (!this.medicoData.clinica_id || this.medicoData.clinica_id === 0)
    ) {
      this.alertService.show('Debe seleccionar la clínica', 'error');
      return false;
    }
    return true;
  }

  // Métodos para manejo de firma digital
  onFirmaSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      // Validar tipo de archivo
      if (!file.type.startsWith('image/')) {
        this.alertService.show('Solo se permiten archivos de imagen', 'error');
        return;
      }
      
      if (file.size > 2 * 1024 * 1024) {
        this.alertService.show('El archivo no puede ser mayor a 2MB', 'error');
        return;
      }
      
      this.firmaFile = file;
      
      // Crear preview
      const reader = new FileReader();
      reader.onload = (e) => {
        this.firmaPreview = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    }
  }

  removeFirma() {
    this.firmaFile = null;
    this.firmaPreview = null;
  }

  onSelloSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        this.alertService.show('Solo se permiten archivos de imagen', 'error');
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        this.alertService.show('El archivo no puede ser mayor a 2MB', 'error');
        return;
      }
      this.selloFile = file;
      const reader = new FileReader();
      reader.onload = (e) => {
        this.selloPreview = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    }
  }

  removeSello() {
    this.selloFile = null;
    this.selloPreview = null;
  }

  /** Sube firma y/o sello en secuencia tras tener `medicoId`. */
  private procesarArchivosPostCreacion(medicoId: number, soloVinculacion: boolean) {
    if (this.firmaFile) {
      this.uploadingFirma = true;
      this.firmaService.subirFirma(medicoId, this.firmaFile).subscribe({
        next: (response) => {
          this.uploadingFirma = false;
          const firmaOk = response.success === true;
          this.subirSelloDespuesDeFirma(medicoId, soloVinculacion, firmaOk);
        },
        error: (err) => {
          this.errorHandler.logError(err, 'subir firma digital después de crear');
          this.uploadingFirma = false;
          this.subirSelloDespuesDeFirma(medicoId, soloVinculacion, false);
        }
      });
    } else {
      this.subirSelloDespuesDeFirma(medicoId, soloVinculacion, null);
    }
  }

  private subirSelloDespuesDeFirma(
    medicoId: number,
    soloVinculacion: boolean,
    firmaOk: boolean | null
  ) {
    if (!this.selloFile) {
      this.mostrarAlertaFinalArchivos(soloVinculacion, firmaOk, null);
      return;
    }
    this.uploadingSello = true;
    this.firmaService.subirSello(medicoId, this.selloFile).subscribe({
      next: (response) => {
        this.uploadingSello = false;
        this.mostrarAlertaFinalArchivos(soloVinculacion, firmaOk, response.success === true);
      },
      error: (err) => {
        this.errorHandler.logError(err, 'subir sello después de crear');
        this.uploadingSello = false;
        this.mostrarAlertaFinalArchivos(soloVinculacion, firmaOk, false);
      }
    });
  }

  private mostrarAlertaFinalArchivos(
    soloVinculacion: boolean,
    firmaOk: boolean | null,
    selloOk: boolean | null
  ) {
    const nombre = `${this.medicoData.nombres} ${this.medicoData.apellidos}`.trim();
    let msg = soloVinculacion ? 'Médico asociado a esta clínica.' : `Médico ${nombre} creado.`;
    if (firmaOk === true) msg += ' Firma digital guardada.';
    if (firmaOk === false) msg += ' No se pudo subir la firma digital.';
    if (selloOk === true) msg += ' Sello húmedo guardado.';
    if (selloOk === false) msg += ' No se pudo subir el sello húmedo.';
    if (!soloVinculacion) msg += ' Se envió el email con las credenciales cuando aplica.';

    this.alertService.show(msg, 'success', { navigateTo: '/admin/medicos' });
    this.saving = false;
  }

  volver() {
    this.router.navigate(['/admin/medicos']);
  }

  // Validación de email
  validateEmail() {
    if (this.medicoData.email && this.medicoData.email.length > 0) {
      clearTimeout(this.emailValidationTimeout);
      this.emailValidationTimeout = setTimeout(() => {
        this.medicoService.checkEmailParaMedico(this.medicoData.email!.trim()).subscribe({
          next: (response) => {
            const d = response.data;
            if (!d) {
              this.emailExists = false;
              this.emailOcupadoPorUsuarioNoMedico = false;
              this.emailChecked = true;
              return;
            }
            this.emailOcupadoPorUsuarioNoMedico = d.conflictoUsuarioNoMedico === true;
            this.emailExists = d.enMedicos === true;
            this.emailChecked = true;
          },
          error: (error) => {
            this.errorHandler.logError(error, 'validar email');
            this.emailExists = false;
            this.emailOcupadoPorUsuarioNoMedico = false;
            this.emailChecked = true;
          }
        });
      }, 500);
    } else {
      this.emailExists = false;
      this.emailOcupadoPorUsuarioNoMedico = false;
      this.emailChecked = false;
    }
  }

  // Validación de cédula
  validateCedula() {
    if (this.medicoData.cedula && this.medicoData.cedula.length > 0) {
      // Validar formato de cédula venezolana
      const cedulaPattern = /^[VEJPG][0-9]{7,8}$/;
      if (!cedulaPattern.test(this.medicoData.cedula)) {
        console.log('Formato de cédula inválido');
        this.cedulaExists = false;
        this.cedulaChecked = false;
        return;
      }
      
      // Si el formato es válido, verificar duplicados
      clearTimeout(this.cedulaValidationTimeout);
      this.cedulaValidationTimeout = setTimeout(() => {
        this.medicoService.searchMedicos(this.medicoData.cedula!).subscribe({
          next: (response) => {
            // Filtrar por cédula exacta
            const existingMedicos = response.data.filter(m => m.cedula === this.medicoData.cedula);
            this.cedulaExists = existingMedicos.length > 0;
            this.cedulaChecked = true;
          },
          error: (error) => {
            this.errorHandler.logError(error, 'validar cédula');
            this.cedulaExists = false;
            this.cedulaChecked = true;
          }
        });
      }, 500);
    } else {
      this.cedulaExists = false;
      this.cedulaChecked = false;
    }
  }
}
