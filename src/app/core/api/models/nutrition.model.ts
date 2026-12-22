export type MealType = 'breakfast' | 'lunch' | 'snack' | 'dinner';

export const MEALS: { type: MealType; label: string }[] = [
  { type: 'breakfast', label: 'Desayuno' },
  { type: 'lunch', label: 'Comida' },
  { type: 'snack', label: 'Merienda' },
  { type: 'dinner', label: 'Cena' },
];

export interface NutritionValues {
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export interface FoodEntry {
  id: string;
  eaten_on: string;
  meal_type: MealType;
  name: string;
  grams: number;
  kcal_100g: number;
  protein_100g: number;
  carbs_100g: number;
  fat_100g: number;
}

export interface NutritionDay {
  date: string;
  goals: NutritionValues | null;
  entries: FoodEntry[];
  totals: NutritionValues;
}

/** A food picked from search or typed by hand; values per 100 g. */
export interface Food {
  name: string;
  kcal100g: number;
  protein100g: number;
  carbs100g: number;
  fat100g: number;
}
