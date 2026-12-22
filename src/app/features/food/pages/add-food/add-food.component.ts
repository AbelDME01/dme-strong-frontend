import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { DsButtonComponent } from '../../../../shared/components/ds-button/ds-button.component';
import { DsIconComponent } from '../../../../shared/components/ds-icon/ds-icon.component';
import { DsInputComponent } from '../../../../shared/components/ds-input/ds-input.component';
import { NutritionService } from '../../../../core/api/nutrition.service';
import { localDay, parseDecimal } from '../../../../core/api/nutrition.util';
import { Food, MEALS } from '../../../../core/api/models';

@Component({
  selector: 'app-add-food',
  standalone: true,
  imports: [DecimalPipe, DsButtonComponent, DsIconComponent, DsInputComponent],
  templateUrl: './add-food.component.html',
  styleUrl: './add-food.component.scss',
})
export class AddFoodComponent {
  private nutrition = inject(NutritionService);
  private router = inject(Router);
  private params = inject(ActivatedRoute).snapshot.queryParamMap;
  private searchSub?: Subscription;

  readonly date = this.params.get('date') ?? localDay();
  readonly meal = MEALS.find((m) => m.type === this.params.get('meal')) ?? MEALS[0];

  readonly query = signal('');
  readonly results = signal<Food[] | null>(null);
  readonly searching = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  /** true cuando se está rellenando la ficha (alimento elegido o manual). */
  readonly formOpen = signal(false);
  readonly name = signal('');
  readonly grams = signal('100');
  readonly kcal = signal('');
  readonly protein = signal('');
  readonly carbs = signal('');
  readonly fat = signal('');

  readonly totalKcal = computed(() => {
    const grams = parseDecimal(this.grams());
    const kcal = parseDecimal(this.kcal());
    return grams === null || kcal === null ? null : (grams * kcal) / 100;
  });

  search(event: Event): void {
    event.preventDefault();
    if (this.query().trim().length < 2) return;
    this.searchSub?.unsubscribe();
    this.searching.set(true);
    this.error.set(null);
    this.searchSub = this.nutrition.searchFoods(this.query()).subscribe({
      next: (foods) => {
        this.results.set(foods);
        this.searching.set(false);
      },
      error: () => {
        this.searching.set(false);
        this.error.set('El buscador no responde. Puedes añadir el alimento a mano.');
      },
    });
  }

  open(food?: Food): void {
    const text = (n?: number) => (n === undefined ? '' : String(n).replace('.', ','));
    this.name.set(food?.name ?? this.query().trim());
    this.kcal.set(text(food?.kcal100g));
    this.protein.set(text(food?.protein100g));
    this.carbs.set(text(food?.carbs100g));
    this.fat.set(text(food?.fat100g));
    this.error.set(null);
    this.formOpen.set(true);
  }

  back(): void {
    this.error.set(null);
    if (this.formOpen()) this.formOpen.set(false);
    else this.exit();
  }

  save(): void {
    if (this.saving()) return;
    const name = this.name().trim();
    const grams = parseDecimal(this.grams());
    const kcal = parseDecimal(this.kcal());
    // Los macros son opcionales: vacío cuenta como 0, pero un texto inválido no.
    const [protein, carbs, fat] = [this.protein(), this.carbs(), this.fat()].map((v) => parseDecimal(v.trim() || '0'));

    if (!name || name.length > 200) return this.error.set('Escribe el nombre del alimento.');
    if (!grams || grams > 5000) return this.error.set('Escribe una cantidad entre 0,1 y 5.000 g.');
    if (kcal === null || kcal > 1000) return this.error.set('Escribe las kcal por 100 g (máximo 1.000).');
    if (protein === null || carbs === null || fat === null || Math.max(protein, carbs, fat) > 100) {
      return this.error.set('Cada macro debe estar entre 0 y 100 g por 100 g.');
    }

    this.saving.set(true);
    this.error.set(null);
    this.nutrition
      .addEntry({
        date: this.date,
        mealType: this.meal.type,
        name,
        grams,
        kcal100g: kcal,
        protein100g: protein,
        carbs100g: carbs,
        fat100g: fat,
      })
      .subscribe({
        next: () => this.exit(),
        error: () => {
          this.saving.set(false);
          this.error.set('No se pudo guardar. Comprueba la conexión e inténtalo de nuevo.');
        },
      });
  }

  private exit(): void {
    void this.router.navigate(['/food'], { queryParams: { date: this.date } });
  }
}
