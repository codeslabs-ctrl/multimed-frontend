import { Component, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule, NgForm } from '@angular/forms';
import { AntecedenteTipoService } from '../../../services/antecedente-tipo.service';
import { MedicoService, Medico } from '../../../services/medico.service';
import { AuthService } from '../../../services/auth.service';
import { ErrorHandlerService } from '../../../services/error-handler.service';
import { ConfirmModalComponent } from '../../../components/confirm-modal/confirm-modal.component';
import {
  AntecedenteMedicoTipo,
  AntecedenteTipoEnum,
  RequiereDetalleEnum,
  ANTECEDENTE_TIPO_LABELS,
  REQUIERE_DETALLE_LABELS
} from '../../../models/antecedente-tipo.model';
import { canManageClinicaCatalogo } from '../../../utils/roles';

@Component({
  selector: 'app-antecedentes',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, ConfirmModalComponent],
  templateUrl: './antecedentes.component.html',
  styleUrls: ['./antecedentes.component.css']
})
export class AntecedentesComponent implements OnInit {
  @ViewChild('antecedenteForm') antecedenteForm!: NgForm;

  items: AntecedenteMedicoTipo[] = [];
  filteredItems: AntecedenteMedicoTipo[] = [];
  loading = true;
  showModal = false;
  isEditing = false;
  saving = false;
  filterTipo = '';
  /** Filtro por origen: ''=todos, clinica=solo clínica, personal=asignado a un médico, mio=del usuario si es médico. */
  filterAlcance: '' | 'clinica' | 'personal' | 'mio' = '';
  searchName = '';
  medicos: Medico[] = [];
  errorMessage = '';
  showConfirmModal = false;
  itemToDelete: AntecedenteMedicoTipo | null = null;

  /** Opciones del desplegable Tipo: etiquetas desde antecedentes_tipo_label (API), con respaldo local. */
  tipoOptions: { value: string; label: string }[] = [];
  private tipoLabelByCodigo: Record<string, string> = { ...ANTECEDENTE_TIPO_LABELS };

  readonly detalleOptions: { value: RequiereDetalleEnum; label: string }[] = (
    Object.entries(REQUIERE_DETALLE_LABELS) as [RequiereDetalleEnum, string][]
  ).map(([value, label]) => ({ value, label }));

  antecedenteData: Partial<AntecedenteMedicoTipo> = {
    tipo: 'antecedentes_medicos',
    medico_id: null,
    nombre: '',
    requiere_detalle: 'ninguno',
    orden: 0,
    activo: true
  };

  constructor(
    private antecedenteTipoService: AntecedenteTipoService,
    private medicoService: MedicoService,
    private authService: AuthService,
    private errorHandler: ErrorHandlerService
  ) {}

  ngOnInit() {
    this.setTipoOptionsFallback();
    this.loadCategoriaLabels();
    this.loadMedicosList();
    this.loadItems();
  }

  get puedeElegirAlcanceClinica(): boolean {
    const u = this.authService.getCurrentUser();
    if (!u) return false;
    if (u.rol === 'medico') return false;
    return (
      u.rol === 'administrador_clinica' ||
      u.rol === 'secretaria' ||
      u.rol === 'finanzas' ||
      (u.rol === 'administrador' && u.clinica_id != null)
    );
  }

  /** Médico: solo su catálogo personal, no toca clínica. */
  get esMedicoRolSoloPropio(): boolean {
    return this.authService.getCurrentUser()?.rol === 'medico' && this.authService.getCurrentUser()?.medico_id != null;
  }

  /** Categorías (tabla `antecedentes_tipo_label`): quienes pueden crear tipos de catálogo de clínica. */
  get puedeGestionarCategorias(): boolean {
    return canManageClinicaCatalogo(this.authService.getCurrentUser());
  }

  puedeModificarFila(item: AntecedenteMedicoTipo): boolean {
    if (this.puedeElegirAlcanceClinica) return true;
    if (this.esMedicoRolSoloPropio) {
      const m = this.authService.getCurrentUser()!.medico_id!;
      return item.medico_id != null && item.medico_id === m;
    }
    return true;
  }

  alcanceTexto(item: AntecedenteMedicoTipo): string {
    if (item.medico_id == null) {
      return 'Clínica';
    }
    const m = this.medicos.find((x) => x.id === item.medico_id);
    if (m) {
      return `${(m.nombres || '').trim()} ${(m.apellidos || '').trim()}`.trim() || `Médico #${item.medico_id}`;
    }
    return `Médico #${item.medico_id}`;
  }

  private loadMedicosList(): void {
    this.medicoService.getAllMedicos().subscribe({
      next: (r) => {
        this.medicos = (r.data || []).slice().sort((a, b) => {
          const an = `${a.nombres || ''} ${a.apellidos || ''}`.toLowerCase();
          const bn = `${b.nombres || ''} ${b.apellidos || ''}`.toLowerCase();
          return an.localeCompare(bn);
        });
      },
      error: (e) => this.errorHandler.logError(e, 'cargar médicos (antecedentes admin)')
    });
  }

  private setTipoOptionsFallback(): void {
    this.tipoOptions = (Object.entries(ANTECEDENTE_TIPO_LABELS) as [string, string][]).map(([value, label]) => ({
      value,
      label
    }));
    this.tipoLabelByCodigo = { ...ANTECEDENTE_TIPO_LABELS };
  }

  private loadCategoriaLabels(): void {
    this.antecedenteTipoService.getCategoriaLabels().subscribe({
      next: (res) => {
        if (res.success && res.data?.length) {
          this.tipoOptions = res.data.map((r) => ({ value: r.codigo, label: r.etiqueta }));
          this.tipoLabelByCodigo = Object.fromEntries(res.data.map((r) => [r.codigo, r.etiqueta]));
        }
      },
      error: (err) => this.errorHandler.logError(err, 'cargar etiquetas de categoría antecedentes')
    });
  }

  loadItems() {
    this.loading = true;
    this.antecedenteTipoService.getAll().subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.items = response.data;
          this.applyFilters();
        }
        this.loading = false;
      },
      error: (error) => {
        this.errorHandler.logError(error, 'cargar antecedentes');
        this.loading = false;
      }
    });
  }

  applyFilters() {
    let result = [...this.items];
    if (this.filterTipo) {
      result = result.filter((i) => i.tipo === this.filterTipo);
    }
    if (this.filterAlcance === 'clinica') {
      result = result.filter((i) => i.medico_id == null);
    } else if (this.filterAlcance === 'personal') {
      result = result.filter((i) => i.medico_id != null);
    } else if (this.filterAlcance === 'mio') {
      const mid = this.authService.getCurrentUser()?.medico_id;
      if (mid != null) {
        result = result.filter((i) => i.medico_id === mid);
      }
    }
    if (this.searchName.trim()) {
      const q = this.searchName.toLowerCase();
      result = result.filter((i) => i.nombre?.toLowerCase().includes(q));
    }
    result.sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
    this.filteredItems = result;
  }

  onFilterChange() {
    this.applyFilters();
  }

  onSearchChange() {
    this.applyFilters();
  }

  onAlcanceFilterChange(): void {
    this.applyFilters();
  }

  clearFilters() {
    this.filterTipo = '';
    this.filterAlcance = '';
    this.searchName = '';
    this.applyFilters();
  }

  getTipoLabel(tipo: string): string {
    return this.tipoLabelByCodigo[tipo] ?? ANTECEDENTE_TIPO_LABELS[tipo as AntecedenteTipoEnum] ?? tipo;
  }

  getDetalleLabel(detalle: RequiereDetalleEnum): string {
    return REQUIERE_DETALLE_LABELS[detalle] ?? detalle;
  }

  openAddModal() {
    this.isEditing = false;
    this.saving = false;
    this.errorMessage = '';
    const mId = this.authService.getCurrentUser()?.medico_id;
    this.antecedenteData = {
      tipo: 'antecedentes_medicos',
      medico_id: this.esMedicoRolSoloPropio && mId != null ? mId : null,
      nombre: '',
      requiere_detalle: 'ninguno',
      orden: this.getNextOrden(),
      activo: true
    };
    this.showModal = true;
  }

  getNextOrden(): number {
    if (this.items.length === 0) return 1;
    const max = Math.max(...this.items.map((i) => i.orden ?? 0));
    return max + 1;
  }

  openEditModal(item: AntecedenteMedicoTipo) {
    this.isEditing = true;
    this.saving = false;
    this.errorMessage = '';
    this.antecedenteData = { ...item };
    this.showModal = true;
  }

  closeModal() {
    this.showModal = false;
    this.saving = false;
    this.errorMessage = '';
  }

  onSubmit() {
    if (!this.antecedenteData.nombre?.trim()) {
      this.antecedenteForm?.controls['nombre']?.markAsTouched();
      return;
    }
    if (this.isEditing && this.antecedenteData.id != null) {
      this.updateItem();
    } else {
      this.createItem();
    }
  }

  createItem() {
    this.saving = true;
    this.errorMessage = '';
    const payload: Record<string, unknown> = {
      tipo: this.antecedenteData.tipo!,
      nombre: this.antecedenteData.nombre!.trim(),
      requiere_detalle: this.antecedenteData.requiere_detalle ?? 'ninguno',
      orden: this.antecedenteData.orden ?? 0,
      activo: this.antecedenteData.activo ?? true
    };
    if (this.esMedicoRolSoloPropio) {
      payload['medico_id'] = this.authService.getCurrentUser()!.medico_id;
    } else {
      payload['medico_id'] = this.antecedenteData.medico_id === undefined ? null : this.antecedenteData.medico_id;
    }
    this.antecedenteTipoService.create(payload as any).subscribe({
      next: (response) => {
        if (response.success) {
          this.loadItems();
          this.closeModal();
        } else {
          this.errorMessage = (response as any).error?.message || 'Error al crear';
        }
        this.saving = false;
      },
      error: (error) => {
        this.errorHandler.logError(error, 'crear antecedente');
        this.errorMessage = error.error?.message || error.error?.error?.message || 'Error al crear. Intente de nuevo.';
        this.saving = false;
      }
    });
  }

  updateItem() {
    this.saving = true;
    this.errorMessage = '';
    const id = this.antecedenteData.id!;
    const payload: Record<string, unknown> = {
      tipo: this.antecedenteData.tipo,
      nombre: this.antecedenteData.nombre?.trim(),
      requiere_detalle: this.antecedenteData.requiere_detalle,
      orden: this.antecedenteData.orden,
      activo: this.antecedenteData.activo
    };
    if (this.puedeElegirAlcanceClinica) {
      payload['medico_id'] = this.antecedenteData.medico_id === undefined ? null : this.antecedenteData.medico_id;
    } else if (this.esMedicoRolSoloPropio) {
      payload['medico_id'] = this.authService.getCurrentUser()!.medico_id;
    }
    this.antecedenteTipoService.update(id, payload as any).subscribe({
      next: (response) => {
        if (response.success) {
          this.loadItems();
          this.closeModal();
        } else {
          this.errorMessage = (response as any).error?.message || 'Error al actualizar';
        }
        this.saving = false;
      },
      error: (error) => {
        this.errorHandler.logError(error, 'actualizar antecedente');
        this.errorMessage = error.error?.message || error.error?.error?.message || 'Error al actualizar. Intente de nuevo.';
        this.saving = false;
      }
    });
  }

  deleteItem(item: AntecedenteMedicoTipo) {
    this.itemToDelete = item;
    this.showConfirmModal = true;
  }

  onConfirmDelete() {
    if (this.itemToDelete?.id != null) {
      this.antecedenteTipoService.delete(this.itemToDelete.id).subscribe({
        next: (response) => {
          if (response.success) {
            this.loadItems();
            this.closeConfirmModal();
          }
        },
        error: (error) => this.errorHandler.logError(error, 'eliminar antecedente')
      });
    }
  }

  onCancelDelete() {
    this.closeConfirmModal();
  }

  closeConfirmModal() {
    this.showConfirmModal = false;
    this.itemToDelete = null;
  }
}
