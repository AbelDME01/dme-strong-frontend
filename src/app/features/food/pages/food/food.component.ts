import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { DecimalPipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { DsButtonComponent } from '../../../../shared/components/ds-button/ds-button.component';
import { DsCardComponent } from '../../../../shared/components/ds-card/ds-card.component';
import { DsIconComponent } from '../../../../shared/components/ds-icon/ds-icon.component';
import { DsInputComponent } from '../../../../shared/components/ds-input/ds-input.component';
import { DsSkeletonComponent } from '../../../../shared/components/ds-skeleton/ds-skeleton.component';
import { NutritionService } from '../../../../core/api/nutrition.service';
import { localDay, parseDecimal, shiftDay } from '../../../../core/api/nutrition.util';
import { FoodEntry, MEALS, MealType, NutritionDay } from '../../../../core/api/models';

@Component({
  selector: 'app-food',
  standalone: true,
  imports: [DecimalPipe, DsButtonComponent, DsCardComponent, DsIconComponent, DsInputComponent, DsSkeletonComponent],
  templateUrl: './food.component.html',
  styleUrl: './food.component.scss',
})
export class FoodComponent implements OnInit {
  private nutrition = inject(NutritionService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  readonly date = signal(this.route.snapshot.queryParamMap.get('date') ?? localDay());
  readonly day = signal<NutritionDay | null>(null);
  readonly error = signal<string | null>(null);
  readonly busy = signal(false);
  readonly editing = signal<string | null>(null);
  readonly grams = signal('');

  readonly editingGoals = signal(false);
  readonly goalKcal = signal('');
  readonly goalProtein = signal('');
  readonly goalCarbs = signal('');
  readonly goalFat = signal('');

  readonly isToday = computed(() => this.date() === localDay());
  readonly dateLabel = computed(() => {
    const [y, m, d] = this.date().split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  });

  readonly remaining = computed(() => {
    const day = this.day();
    return day?.goals ? day.goals.kcal - day.totals.kcal : null;
  });
  readonly kcalPercent = computed(() => percent(this.day()?.totals.kcal, this.day()?.goals?.kcal));

  readonly macros = computed(() => {
    const day = this.day();
    if (!day) return [];
    return [
      { label: 'Proteína', key: 'protein_g', color: 'var(--dme-mint)' } as const,
      { label: 'Carbos', key: 'carbs_g', color: 'var(--dme-amber)' } as const,
      { label: 'Grasa', key: 'fat_g', color: 'var(--dme-violet)' } as const,
    ].map(({ label, key, color }) => ({
      label,
      color,
      value: day.totals[key],
      goal: day.goals?.[key],
      percent: percent(day.totals[key], day.goals?.[key]),
    }));
  });

  readonly meals = computed(() =>
    MEALS.map((meal) => {
      const entries = (this.day()?.entries ?? []).filter((e) => e.meal_type === meal.type);
      return { ...meal, entries, kcal: Math.round(entries.reduce((acc, e) => acc + (e.grams * e.kcal_100g) / 100, 0)) };
    }),
  );

  ngOnInit(): void {
    this.load();
  }

  move(delta: number): void {
    this.date.update((d) => shiftDay(d, delta));
    this.day.set(null);
    this.editing.set(null);
    this.editingGoals.set(false);
    void this.router.navigate([], { queryParams: { date: this.date() }, replaceUrl: true });
    this.load();
  }

  add(meal: MealType): void {
    void this.router.navigate(['/food/add'], { queryParams: { date: this.date(), meal } });
  }

  repeat(meal: MealType): void {
    this.run(this.nutrition.repeatMeal(this.date(), meal), 'No hay una comida anterior que repetir.');
  }

  edit(entry: FoodEntry): void {
    this.editing.set(this.editing() === entry.id ? null : entry.id);
    this.grams.set(String(entry.grams).replace('.', ','));
  }

  saveGrams(entry: FoodEntry): void {
    const grams = parseDecimal(this.grams());
    if (!grams || grams > 5000) {
      this.error.set('Escribe una cantidad entre 0,1 y 5.000 g.');
      return;
    }
    this.run(this.nutrition.updateGrams(entry.id, grams));
  }

  remove(entry: FoodEntry): void {
    this.run(this.nutrition.removeEntry(entry.id));
  }

  openGoals(): void {
    const g = this.day()?.goals;
    this.goalKcal.set(g ? String(g.kcal) : '');
    this.goalProtein.set(g ? String(g.protein_g) : '');
    this.goalCarbs.set(g ? String(g.carbs_g) : '');
    this.goalFat.set(g ? String(g.fat_g) : '');
    this.editingGoals.set(true);
  }

  saveGoals(): void {
    const [kcal, protein, carbs, fat] = [this.goalKcal(), this.goalProtein(), this.goalCarbs(), this.goalFat()].map(parseDecimal);
    if (kcal === null || protein === null || carbs === null || fat === null) {
      this.error.set('Rellena los cuatro objetivos con números.');
      return;
    }
    if (kcal < 500 || kcal > 10000 || protein > 1000 || carbs > 2000 || fat > 1000) {
      this.error.set('Revisa los objetivos: las kcal deben estar entre 500 y 10.000.');
      return;
    }
    this.run(
      this.nutrition.saveGoals({
        kcal: Math.round(kcal),
        protein_g: Math.round(protein),
        carbs_g: Math.round(carbs),
        fat_g: Math.round(fat),
      }),
    );
  }

  load(): void {
    const date = this.date();
    this.error.set(null);
    this.nutrition.getDay(date).subscribe({
      next: (day) => {
        // Si se ha cambiado de día mientras cargaba, esta respuesta ya no vale.
        if (date === this.date()) this.day.set(day);
      },
      error: () => {
        if (date === this.date()) this.error.set('No se pudieron cargar tus comidas.');
      },
    });
  }

  /** Ejecuta un cambio y recarga el día: los totales los calcula siempre el servidor. */
  private run(change: Observable<unknown>, notFound = 'Ese alimento ya no existe.'): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    change.subscribe({
      next: () => {
        this.busy.set(false);
        this.editing.set(null);
        this.editingGoals.set(false);
        this.load();
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.error.set(
          err instanceof HttpErrorResponse && err.status === 404
            ? notFound
            : 'No se pudo guardar. Comprueba la conexión e inténtalo de nuevo.',
        );
      },
    });
  }
}

function percent(value = 0, goal = 0): number {
  return goal > 0 ? Math.min(100, (value / goal) * 100) : 0;
}
