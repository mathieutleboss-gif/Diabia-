import {foodById} from './ciqual';
import {poidsEnGrammes} from './core';
export type MealLine={foodId:string;grammes:string; glucidesEtiquette?:string};
export function ajouterAliment(lines:MealLine[],id:string){if(!foodById.has(id)||lines.some(l=>l.foodId===id)||lines.length>=20)return lines;return [...lines,{foodId:id,grammes:'100'}];}
export function modifierPortion(lines:MealLine[],id:string,value:string){return lines.map(l=>l.foodId===id?{...l,grammes:value}:l);}
export function retirerAliment(lines:MealLine[],id:string){return lines.filter(l=>l.foodId!==id);}
export function teneurLigne(line: MealLine): number | null {
 const food = foodById.get(line.foodId);
 if (!food) return null;
 const raw = line.glucidesEtiquette?.trim();
 if (!raw) return food.glucidesPour100g;
 if (!/^\d+(?:[.,]\d+)?$/.test(raw)) return null;
 const value = Number(raw.replace(',', '.'));
 return value <= 100 ? value : null;
}

export function totalRepas(lines: MealLine[]) {
 let total = 0;
 for (const line of lines) {
  const weight = poidsEnGrammes(line.grammes);
  const concentration = teneurLigne(line);
  if (weight === null || concentration === null) return null;
  total += concentration * weight / 100;
 }
 return Math.round(total * 100) / 100;
}
