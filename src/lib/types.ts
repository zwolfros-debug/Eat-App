export type Lang = 'uk' | 'ru';
export type Unit = 'g' | 'ml' | 'pcs' | 'tbsp' | 'tsp' | 'clove' | 'pinch' | 'to_taste' | 'bunch' | 'sprig' | 'can';
export type MealType = 'breakfast' | 'lunch' | 'dinner';
export type DinnerStatus = 'selected' | 'accepted' | 'preparing' | 'cooking' | 'completed' | 'cancelled';
export type Platform = 'tiktok' | 'youtube' | 'youtube_shorts' | 'other';
export type CostTier = 'economical' | 'medium' | 'premium';

export interface Profile { id: string; display_name: string; language: Lang; theme: 'light' | 'dark' | 'system'; avatar_emoji: string | null }
export interface Household { id: string; name: string; invite_code: string; timezone: string; created_by: string }
export interface Category { id: string; name_uk: string; name_ru: string; emoji: string | null; sort: number }
export interface Ingredient {
  id: string; name_uk: string; name_ru: string; aisle: string; price_eur: number | null; price_per: 'kg' | 'l' | 'pcs' | null;
  grams_per_unit: number | null; is_staple: boolean; processed_check: boolean;
}
export interface RecipeIngredient { id: string; ingredient_id: string; amount: number | null; unit: Unit; note_uk: string | null; note_ru: string | null; optional: boolean; sort: number }
export interface RecipeStep {
  id: string; position: number; minutes: number | null; temperature_c: number | null;
  title_uk: string; title_ru: string; body_uk: string; body_ru: string; tip_uk: string | null; tip_ru: string | null;
}
export interface RecipeVideo {
  id: string; recipe_id: string; platform: Platform; url: string; title: string; creator: string | null;
  duration_seconds: number | null; thumbnail_url: string | null; verified: boolean; checked_at: string | null;
}
export interface Translation { title: string; description: string; storage: string }
export interface Recipe {
  id: string; slug: string; category_id: string; image_url: string | null; image_credit: string | null; prep_minutes: number; cook_minutes: number;
  difficulty: number; servings: number; calories: number | null; protein_g: number | null; carbs_g: number | null; fat_g: number | null;
  tags: string[]; featured: boolean; published: boolean;
  tr: Record<Lang, Translation>; ingredients: RecipeIngredient[]; steps: RecipeStep[]; videos: RecipeVideo[];
  cost: number; // estimated total EUR for `servings`
}
export interface MealSelection {
  id: string; household_id: string; date: string; recipe_id: string; selected_by: string; status: DinnerStatus;
  suggested_recipe_id: string | null; suggested_by: string | null; updated_by: string | null; updated_at: string;
}
export interface PlanEntry { id: string; household_id: string; date: string; meal: MealType; recipe_id: string; servings: number; added_by: string | null }
export interface ShoppingItem {
  id: string; list_id: string; household_id: string; ingredient_id: string | null; name: string; amount: number | null; unit: string | null;
  aisle: string; checked: boolean; checked_by: string | null; source: 'manual' | 'plan'; assigned_to: string | null; added_by: string | null; created_at: string;
}
export interface PantryItem { id: string; household_id: string; ingredient_id: string | null; name: string; amount: number | null; unit: string | null; expires_on: string | null; added_by: string | null; created_at: string }
export interface Rating { user_id: string; recipe_id: string; stars: number }
export interface Favorite { user_id: string; recipe_id: string }
export interface Comment { id: string; recipe_id: string; user_id: string; kind: 'comment' | 'note'; body: string; created_at: string }
export interface AppNotification { id: string; actor_id: string | null; type: string; payload: Record<string, string>; read_at: string | null; created_at: string }
export interface HistoryEntry { id: string; recipe_id: string; cooked_on: string; cooked_by: string | null }
