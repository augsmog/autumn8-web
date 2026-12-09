import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: 'https://www.autumn8.me/', changeFrequency: 'monthly', priority: 1 }];
}
