import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { Food, FoodEntry, MealType, NutritionDay, NutritionValues } from './models';

interface OffHit {
  product_name?: string;
  product_name_es?: string;
  nutriments?: Record<string, number | undefined>;
}

const OFF_SEARCH = 'https://search.openfoodfacts.org/search';

@Injectable({ providedIn: 'root' })
export class NutritionService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/nutrition`;

  getDay(date: string): Observable<NutritionDay> {
    return this.http.get<NutritionDay>(`${this.base}/day`, { params: { date } });
  }

  saveGoals(g: NutritionValues): Observable<NutritionValues> {
    return this.http.put<NutritionValues>(`${this.base}/goals`, {
      kcal: g.kcal,
      proteinG: g.protein_g,
      carbsG: g.carbs_g,
      fatG: g.fat_g,
    });
  }

  addEntry(entry: Food & { date: string; mealType: MealType; grams: number }): Observable<FoodEntry> {
    return this.http.post<FoodEntry>(`${this.base}/entries`, entry);
  }

  updateGrams(id: string, grams: number): Observable<FoodEntry> {
    return this.http.patch<FoodEntry>(`${this.base}/entries/${id}`, { grams });
  }

  removeEntry(id: string): Observable<unknown> {
    return this.http.delete(`${this.base}/entries/${id}`);
  }

  repeatMeal(date: string, mealType: MealType): Observable<FoodEntry[]> {
    return this.http.post<FoodEntry[]>(`${this.base}/repeat`, { date, mealType });
  }

  /**
   * Busca en Open Food Facts directamente desde el dispositivo: su límite de
   * peticiones es por IP y desde nuestro servidor lo compartirían todos.
   */
  searchFoods(text: string): Observable<Food[]> {
    // El buscador interpreta sintaxis Lucene (":", "(", …): solo letras, números y espacios.
    const q = text.replace(/[^\p{L}\p{N} ]/gu, ' ').trim();
    return this.http
      .get<{ hits: OffHit[] }>(OFF_SEARCH, {
        params: { q, langs: 'es', page_size: 20, fields: 'product_name,product_name_es,nutriments' },
      })
      .pipe(map((r) => r.hits.map(toFood).filter((f): f is Food => f !== null)));
  }
}

/** Datos colaborativos: descarta productos sin nombre, sin kcal o con valores imposibles. */
function toFood(hit: OffHit): Food | null {
  const name = (hit.product_name_es || hit.product_name || '').trim().slice(0, 200);
  const n = hit.nutriments ?? {};
  const round = (v: unknown) => Math.round(Number(v ?? 0) * 10) / 10;
  const kcal = round(n['energy-kcal_100g'] ?? NaN);
  const macros = [n['proteins_100g'], n['carbohydrates_100g'], n['fat_100g']].map(round);
  if (!name || !(kcal >= 0 && kcal <= 1000) || !macros.every((m) => m >= 0 && m <= 100)) return null;
  return { name, kcal100g: kcal, protein100g: macros[0], carbs100g: macros[1], fat100g: macros[2] };
}
