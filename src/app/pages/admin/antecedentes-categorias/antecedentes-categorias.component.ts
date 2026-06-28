import { Component, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AntecedenteTipoService } from '../../../services/antecedente-tipo.service';
import { ErrorHandlerService } from '../../../services/error-handler.service';
import { ConfirmModalComponent } from '../../../components/confirm-modal/confirm-modal.component';
import { AntecedenteTipoLabel } from '../../../models/antecedente-tipo.model';
import { canManageClinicaCatalogo } from '../../../utils/roles';
import { AuthService } from '../../../services/auth.service';

@Component({
  selector: 'app-antecedentes-categorias',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, ConfirmModalComponent],
  templateUrl: './antecedentes-categorias.component.html',
  styleUrls: ['./antecedentes-categorias.component.css']
})
export class AntecedentesCategoriasComponent implements OnInit {
  @ViewChild('categoriaForm') categoriaForm!: NgForm;

  items: AntecedenteTipoLabel[] = [];
  filteredItems: AntecedenteTipoLabel[] = [];
  loading = true;
  forbidden = false;
  showModal = false;
  isEditing = false;
  saving = false;
  searchQ = '';
  errorMessage = '';
  showConfirmModal = false;
  itemToDelete: AntecedenteTipoLabel | null = null;

  categoriaData: Partial<AntecedenteTipoLabel> = {
    codigo: '',
    etiqueta: '',
    orden: 0,
    activo: true
  };

  constructor(
    private antecedenteTipoService: AntecedenteTipoService,
    private errorHandler: ErrorHandlerService,
    private authService: AuthService
  ) {}

  get puedeGestionar(): boolean {
    return canManageClinicaCatalogo(this.authService.getCurrentUser());
  }

  ngOnInit() {
    if (!this.puedeGestionar) {
      this.forbidden = true;
      this.loading = false;
      return;
    }
    this.loadItems();
  }

  loadItems() {
    this.loading = true;
    this.forbidden = false;
    this.antecedenteTipoService.getTipoLabelsAdmin().subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.items = response.data;
          this.applyFilters();
        }
        this.loading = false;
      },
      error: (error) => {
        if (error?.status === 403) {
          this.forbidden = true;
        } else {
          this.errorHandler.logError(error, 'cargar categorías de antecedentes');
        }
        this.loading = false;
      }
    });
  }

  applyFilters() {
    if (!this.searchQ.trim()) {
      this.filteredItems = [...this.items];
      return;
    }
    const q = this.searchQ.toLowerCase();
    this.filteredItems = this.items.filter(
      (i) =>
        (i.codigo && i.codigo.toLowerCase().includes(q)) ||
        (i.etiqueta && i.etiqueta.toLowerCase().includes(q))
    );
  }

  onSearchChange() {
    this.applyFilters();
  }

  openAddModal() {
    this.isEditing = false;
    this.saving = false;
    this.errorMessage = '';
    this.categoriaData = {
      codigo: '',
      etiqueta: '',
      orden: this.getNextOrden(),
      activo: true
    };
    this.showModal = true;
  }

  getNextOrden(): number {
    if (this.items.length === 0) return 0;
    return Math.max(...this.items.map((i) => i.orden ?? 0), 0) + 1;
  }

  openEditModal(item: AntecedenteTipoLabel) {
    this.isEditing = true;
    this.saving = false;
    this.errorMessage = '';
    this.categoriaData = { ...item };
    this.showModal = true;
  }

  closeModal() {
    this.showModal = false;
    this.saving = false;
    this.errorMessage = '';
  }

  onSubmit() {
    if (!this.categoriaData.etiqueta?.trim()) {
      this.categoriaForm?.controls['etiqueta']?.markAsTouched();
      return;
    }
    if (this.isEditing && this.categoriaData.id != null) {
      this.updateItem();
    } else {
      this.createItem();
    }
  }

  createItem() {
    this.saving = true;
    this.errorMessage = '';
    const body = {
      codigo: String(this.categoriaData.codigo || '').trim().toLowerCase(),
      etiqueta: this.categoriaData.etiqueta!.trim(),
      orden: Number(this.categoriaData.orden ?? 0),
      activo: this.categoriaData.activo !== false
    };
    this.antecedenteTipoService.createTipoLabel(body).subscribe({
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
        this.errorHandler.logError(error, 'crear categoría de antecedente');
        this.errorMessage = error.error?.message || error.error?.error?.message || 'Error al crear.';
        this.saving = false;
      }
    });
  }

  updateItem() {
    this.saving = true;
    this.errorMessage = '';
    const id = this.categoriaData.id!;
    this.antecedenteTipoService
      .updateTipoLabel(id, {
        etiqueta: this.categoriaData.etiqueta?.trim(),
        orden: this.categoriaData.orden,
        activo: this.categoriaData.activo
      })
      .subscribe({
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
          this.errorHandler.logError(error, 'actualizar categoría de antecedente');
          this.errorMessage = error.error?.message || error.error?.error?.message || 'Error al actualizar.';
          this.saving = false;
        }
      });
  }

  deleteItem(item: AntecedenteTipoLabel) {
    this.itemToDelete = item;
    this.showConfirmModal = true;
  }

  onConfirmDelete() {
    if (this.itemToDelete?.id != null) {
      this.antecedenteTipoService.deleteTipoLabel(this.itemToDelete.id).subscribe({
        next: (response) => {
          if (response.success) {
            this.loadItems();
            this.closeConfirmModal();
          }
        },
        error: (error) => this.errorHandler.logError(error, 'eliminar categoría de antecedente')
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
