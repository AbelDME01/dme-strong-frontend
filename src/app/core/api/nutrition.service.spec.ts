import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Food } from './models';
import { NutritionService } from './nutrition.service';

describe('NutritionService.searchFoods', () => {
  let service: NutritionService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(NutritionService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('limpia la consulta y descarta productos sin datos útiles', () => {
    let foods: Food[] = [];
    service.searchFoods('piña: (natural)').subscribe((f) => (foods = f));
    const req = http.expectOne((r) => r.url.includes('openfoodfacts'));
    expect(req.request.params.get('q')).toMatch(/^piña\s+natural$/);

    req.flush({
      hits: [
        { product_name: 'Yogur', nutriments: { 'energy-kcal_100g': 98, proteins_100g: 4.64, fat_100g: 6 } },
        { product_name: 'Sin kcal', nutriments: {} },
        { product_name: 'Imposible', nutriments: { 'energy-kcal_100g': 98000 } },
        { nutriments: { 'energy-kcal_100g': 50 } },
      ],
    });
    expect(foods).toEqual([{ name: 'Yogur', kcal100g: 98, protein100g: 4.6, carbs100g: 0, fat100g: 6 }]);
  });
});
