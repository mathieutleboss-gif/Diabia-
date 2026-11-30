import type { MetadataRoute } from "next";

export const dynamic = "force-static";

// Toute la recette est derrière une session. Aucun espace privé à indexer.
export default function sitemap(): MetadataRoute.Sitemap {
  return [];
}
