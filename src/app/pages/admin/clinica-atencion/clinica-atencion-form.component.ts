import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';
import { ClinicaAtencionService, ClinicaAtencion } from '../../../services/clinica-atencion.service';
import { MedicoService, Medico } from '../../../services/medico.service';
import { ErrorHandlerService } from '../../../services/error-handler.service';
import { AlertService } from '../../../services/alert.service';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-clinica-atencion-form',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './clinica-atencion-form.component.html',
  styleUrls: ['./clinica-atencion-form.component.css']
})
export class ClinicaAtencionFormComponent implements OnInit, OnDestroy {
  isEdit = false;
  saving = false;
  errorMessage = '';
  medicos: Medico[] = [];
  loadingMedicos = false;
  loadingRecord = false;

  /** Se envían al API solo al pulsar «Guardar» / «Crear», después de persistir la sede. */
  pendingLogoInformes: File | null = null;
  pendingLogoReceta: File | null = null;
  private objectUrlInformes: string | null = null;
  private objectUrlReceta: string | null = null;

  item: Partial<ClinicaAtencion> = {
    nombre_clinica: '',
    direccion_clinica: '',
    latitud: null,
    longitud: null,
    logo_path: '',
    logo_path_recipe: '',
    activo: true,
    medico_id: null
  };

  /** Ruta lógica en el servidor (coincide con la subida: assets/logo/clinica/{id}/). */
  get suggestedDirClinica(): string {
    const id = this.item.id;
    if (!id) return 'assets/logo/clinica/<id-de-esta-sede>';
    return `assets/logo/clinica/${id}`;
  }

  /** Origen del API (sin /api/v1) para previsualizar logos guardados. */
  private get assetApiBase(): string {
    return environment.apiUrl.replace(/\/api\/v1\/?$/, '');
  }

  logoFileUrl(logoPath: string | null | undefined): string {
    const p = (logoPath ?? '').trim();
    if (!p) return '';
    if (/^https?:\/\//i.test(p)) return p;
    return p.startsWith('/') ? `${this.assetApiBase}${p}` : `${this.assetApiBase}/${p}`;
  }

  fileFieldDisabled(): boolean {
    return this.loadingRecord || this.saving;
  }

  constructor(
    private service: ClinicaAtencionService,
    private medicoService: MedicoService,
    private router: Router,
    private route: ActivatedRoute,
    private errorHandler: ErrorHandlerService,
    private alertService: AlertService
  ) {}

  ngOnDestroy(): void {
    this.revokePreviewUrls();
  }

  private revokePreviewUrls(): void {
    if (this.objectUrlInformes) {
      URL.revokeObjectURL(this.objectUrlInformes);
      this.objectUrlInformes = null;
    }
    if (this.objectUrlReceta) {
      URL.revokeObjectURL(this.objectUrlReceta);
      this.objectUrlReceta = null;
    }
  }

  ngOnInit(): void {
    this.loadMedicos();
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      const id = parseInt(idParam, 10);
      if (!Number.isFinite(id) || id <= 0) {
        this.volver();
        return;
      }
      this.isEdit = true;
      this.loadRecord(id);
    }
  }

  private loadMedicos(): void {
    this.loadingMedicos = true;
    this.medicoService.getAllMedicos().subscribe({
      next: (res) => {
        this.medicos = res.data || [];
        this.loadingMedicos = false;
      },
      error: (err) => {
        this.errorHandler.logError(err, 'cargar médicos clínica atención');
        this.loadingMedicos = false;
      }
    });
  }

  private loadRecord(id: number): void {
    this.loadingRecord = true;
    this.service.getById(id).subscribe({
      next: (res) => {
        if (!res.success || !res.data) {
          this.alertService.showError('No se encontró la clínica.');
          this.volver();
          return;
        }
        this.clearPendingInformes();
        this.clearPendingReceta();
        this.item = { ...res.data };
        this.loadingRecord = false;
      },
      error: (err) => {
        this.errorHandler.logError(err, 'clinica atención getById');
        this.loadingRecord = false;
        this.volver();
      }
    });
  }

  volver(): void {
    this.router.navigate(['/admin/clinica-atencion']);
  }

  onFileInformesPicked(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    this.errorMessage = '';
    if (this.objectUrlInformes) {
      URL.revokeObjectURL(this.objectUrlInformes);
      this.objectUrlInformes = null;
    }
    if (file) {
      this.pendingLogoInformes = file;
      this.objectUrlInformes = URL.createObjectURL(file);
    } else {
      this.pendingLogoInformes = null;
    }
    if (input) {
      input.value = '';
    }
  }

  onFileRecetaPicked(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    this.errorMessage = '';
    if (this.objectUrlReceta) {
      URL.revokeObjectURL(this.objectUrlReceta);
      this.objectUrlReceta = null;
    }
    if (file) {
      this.pendingLogoReceta = file;
      this.objectUrlReceta = URL.createObjectURL(file);
    } else {
      this.pendingLogoReceta = null;
    }
    if (input) {
      input.value = '';
    }
  }

  clearPendingInformes(): void {
    this.pendingLogoInformes = null;
    if (this.objectUrlInformes) {
      URL.revokeObjectURL(this.objectUrlInformes);
      this.objectUrlInformes = null;
    }
  }

  clearPendingReceta(): void {
    this.pendingLogoReceta = null;
    if (this.objectUrlReceta) {
      URL.revokeObjectURL(this.objectUrlReceta);
      this.objectUrlReceta = null;
    }
  }

  informesPreviewSrc(): string {
    if (this.objectUrlInformes) {
      return this.objectUrlInformes;
    }
    return this.logoFileUrl(this.item.logo_path);
  }

  recetaPreviewSrc(): string {
    if (this.objectUrlReceta) {
      return this.objectUrlReceta;
    }
    return this.logoFileUrl(this.item.logo_path_recipe);
  }

  hasInformesPreview(): boolean {
    return !!(this.objectUrlInformes || (this.item.logo_path && String(this.item.logo_path).trim()));
  }

  hasRecetaPreview(): boolean {
    return !!(this.objectUrlReceta || (this.item.logo_path_recipe && String(this.item.logo_path_recipe).trim()));
  }

  /** Tras create/update, sube logos en orden (si hay). */
  private runPendingUploads(sedeId: number, context: { wasCreate: boolean }): void {
    const upInformes = this.pendingLogoInformes;
    const upReceta = this.pendingLogoReceta;

    const onAllDone = (): void => {
      this.saving = false;
      this.pendingLogoInformes = null;
      this.pendingLogoReceta = null;
      this.revokePreviewUrls();
      if (context.wasCreate) {
        this.isEdit = true;
        this.alertService.showSuccess('Sede creada y archivos actualizados.');
        if (this.item.id) {
          this.router.navigate(['/admin/clinica-atencion/editar', this.item.id], { replaceUrl: true });
        } else {
          this.volver();
        }
      } else {
        this.alertService.showSuccess('Cambios guardados.');
        this.volver();
      }
    };

    const uploadRecetaOrFinish = () => {
      if (!upReceta) {
        onAllDone();
        return;
      }
      this.service.uploadLogoReceta(sedeId, upReceta).subscribe({
        next: (res) => {
          if (res.success && res.data?.item) {
            this.item = { ...res.data.item };
          } else if (res.data?.logo_path_recipe) {
            this.item = { ...this.item, logo_path_recipe: res.data?.logo_path_recipe ?? null };
          }
          onAllDone();
        },
        error: (err) => {
          this.saving = false;
          this.errorMessage = this.errorHandler.getSafeErrorMessage(err, 'subir logo récipes');
        }
      });
    };

    if (!upInformes) {
      uploadRecetaOrFinish();
      return;
    }

    this.service.uploadLogoInformes(sedeId, upInformes).subscribe({
      next: (res) => {
        if (res.success && res.data?.item) {
          this.item = { ...res.data.item };
        } else if (res.data?.logo_path) {
          this.item = { ...this.item, logo_path: res.data.logo_path };
        }
        uploadRecetaOrFinish();
      },
      error: (err) => {
        this.saving = false;
        this.errorMessage = this.errorHandler.getSafeErrorMessage(err, 'subir logo informes');
      }
    });
  }

  /** Validación de nombre, médico y coordenadas (Crear, Guardar y subida de logo sin id previo). */
  private getValidatedSedePayload(): Partial<ClinicaAtencion> | null {
    const name = (this.item.nombre_clinica ?? '').trim();
    if (!name) {
      this.errorMessage = 'El nombre es obligatorio.';
      return null;
    }
    const mid = this.item.medico_id != null ? Number(this.item.medico_id) : NaN;
    if (!Number.isFinite(mid) || mid <= 0) {
      this.errorMessage = 'Debe seleccionar un médico.';
      return null;
    }
    const latRaw = this.item.latitud;
    const lngRaw = this.item.longitud;
    const latStr = latRaw === null || latRaw === undefined ? '' : String(latRaw).trim();
    const lngStr = lngRaw === null || lngRaw === undefined ? '' : String(lngRaw).trim();
    let latitud: number | null = null;
    let longitud: number | null = null;
    if (latStr || lngStr) {
      const la = latStr === '' ? NaN : Number(latStr.replace(',', '.'));
      const lo = lngStr === '' ? NaN : Number(lngStr.replace(',', '.'));
      if (!Number.isFinite(la) || !Number.isFinite(lo)) {
        this.errorMessage =
          'Latitud y longitud deben ser números válidos (o deje ambos vacíos).';
        return null;
      }
      latitud = la;
      longitud = lo;
    }
    return {
      nombre_clinica: name,
      direccion_clinica: (this.item.direccion_clinica as string) || null,
      latitud,
      longitud,
      logo_path: (this.item.logo_path as string)?.trim() || null,
      logo_path_recipe: (this.item.logo_path_recipe as string)?.trim() || null,
      activo: this.item.activo !== false,
      medico_id: mid
    };
  }

  save(): void {
    this.errorMessage = '';
    const payload = this.getValidatedSedePayload();
    if (!payload) return;

    this.saving = true;
    const hasPending = !!(this.pendingLogoInformes || this.pendingLogoReceta);

    if (this.isEdit && this.item.id) {
      this.service.update(this.item.id, payload).subscribe({
        next: () => {
          if (hasPending) {
            this.runPendingUploads(this.item.id!, { wasCreate: false });
          } else {
            this.saving = false;
            this.alertService.showSuccess('Clínica actualizada.');
            this.volver();
          }
        },
        error: (err) => {
          this.errorMessage = this.errorHandler.getSafeErrorMessage(err, 'update');
          this.saving = false;
        }
      });
    } else {
      this.service.create(payload).subscribe({
        next: (res) => {
          if (!res.success || !res.data?.id) {
            this.saving = false;
            this.errorMessage = 'No se pudo crear la sede.';
            return;
          }
          this.item = { ...res.data };
          if (hasPending) {
            this.runPendingUploads(res.data.id, { wasCreate: true });
          } else {
            this.saving = false;
            this.isEdit = true;
            this.alertService.showSuccess('Clínica creada.');
            this.router.navigate(['/admin/clinica-atencion/editar', res.data.id], { replaceUrl: true });
          }
        },
        error: (err) => {
          this.errorMessage = this.errorHandler.getSafeErrorMessage(err, 'create');
          this.saving = false;
        }
      });
    }
  }
}
