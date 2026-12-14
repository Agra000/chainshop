import { categoryService } from "@/services/CategoryService";
import { LayoutGrid } from "lucide-react";

export const categories = [];
let categoriesLoaded = false;
let categoriesInflight = null;

export async function fetchCategories(force = false) {
  if (categoriesLoaded && !force && categories.length > 0) {
    return categories;
  }
  if (categoriesInflight && !force) {
    return categoriesInflight;
  }

  categoriesInflight = (async () => {
    try {
      const res = await categoryService.GetAllCategory();
      const fetchedData = (res.data || []).map((c) => ({ ...c, label: c.name }));
      categories.length = 0;
      categories.push({ slug: "all", label: "All Products", icon: LayoutGrid }, ...fetchedData);
      categoriesLoaded = true;
      return categories;
    } catch (err) {
      console.error("Fetch Categories Failed:", err);
      return categories;
    } finally {
      categoriesInflight = null;
    }
  })();

  return categoriesInflight;
}

export function getCategoryLabel(slug) {
  const found = categories.find((c) => c.slug === slug);
  return found ? found.label : "All Products";
}

export function getCategoryBySlug(slug) {
  return categories.find((c) => c.slug === slug) || null;
}

export function getCategoryByName(name) {
  return categories.find((c) => c.name === name) || null;
}
