import { describe, expect, it } from 'vitest';
import { LOCALES } from '@/lib/i18n/config';
import {
  HOME_SEO,
  buildLocalizedHomeMetadata,
  buildWebApplicationStructuredData,
  buildWebSiteStructuredData
} from '@/lib/i18n/seo';

describe('search snippet per language', () => {
  it.each(LOCALES)('%s keeps title and description within what Google shows', (locale) => {
    const { title, description } = HOME_SEO[locale];
    expect(title.length).toBeLessThanOrEqual(60);
    expect(description.length).toBeGreaterThanOrEqual(120);
    expect(description.length).toBeLessThanOrEqual(158);
  });

  it('leads each title with that language main query', () => {
    expect(HOME_SEO.es.title.toLowerCase()).toMatch(/^simulador de los juegos del hambre .*online.*gratis.*español/);
    expect(HOME_SEO.en.title).toMatch(/^Hunger Games Simulator/);
    expect(HOME_SEO.pt.title).toMatch(/^Simulador de Jogos Vorazes/);
  });

  it('serves the Spanish snippet only at the root', () => {
    const es = buildLocalizedHomeMetadata('es');
    expect(es.alternates?.canonical).toBe('/');
    expect(es.title).toEqual({ absolute: HOME_SEO.es.title });
    expect(buildLocalizedHomeMetadata('en').description).toBe(HOME_SEO.en.description);
  });

  it.each(LOCALES)('%s describes a free web game without unverifiable ratings', (locale) => {
    const data = buildWebApplicationStructuredData(locale);
    expect(data['@type']).toBe('WebApplication');
    expect(data.applicationCategory).toBe('GameApplication');
    expect(data.offers.price).toBe('0');
    expect(data.name).toBe(HOME_SEO[locale].siteName);
    expect(data).not.toHaveProperty('aggregateRating');
  });

  it('names the site from the root home', () => {
    const site = buildWebSiteStructuredData();
    expect(site.name).toBe(HOME_SEO.es.siteName);
    expect(site.url.endsWith('/')).toBe(true);
  });
});
