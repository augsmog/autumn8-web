import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/track/', '/job-complete/', '/crew/', '/welcome', '/api/'] },
    sitemap: 'https://www.autumn8.me/sitemap.xml',
  };
}
