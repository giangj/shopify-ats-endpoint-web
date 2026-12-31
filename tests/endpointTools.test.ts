import { describe, expect, it } from 'vitest';
import { MATCHED_ACTORS, SUITE_LINKS } from '../src/config/monetization.ts';
import {
    buildAtsEndpoints,
    buildStoreEndpoints,
    parseAtsJobsJson,
    parseStoreCatalogJson,
    rowsToCsv,
} from '../src/lib/endpointTools.ts';

describe('endpoint builders', () => {
    it('builds Shopify and WooCommerce endpoints from messy domain input', () => {
        const eps = buildStoreEndpoints('https://www.AllBirds.com/collections/all');
        expect(eps[0].url).toBe('https://allbirds.com/products.json?limit=250&page=1');
        expect(eps[3].url).toBe('https://allbirds.com/wp-json/wc/store/v1/products?per_page=100');
    });

    it('builds Greenhouse, Lever, and Ashby endpoints from board URLs', () => {
        const eps = buildAtsEndpoints('https://jobs.ashbyhq.com/linear/');
        expect(eps[0].url).toBe('https://boards-api.greenhouse.io/v1/boards/linear/jobs?content=true');
        expect(eps[1].url).toBe('https://api.lever.co/v0/postings/linear?mode=json');
        expect(eps[2].url).toBe('https://api.ashbyhq.com/posting-api/job-board/linear');
    });
});

describe('store catalog parser', () => {
    it('parses Shopify object and computes discount/stock summary', () => {
        const res = parseStoreCatalogJson(
            JSON.stringify({
                products: [
                    { title: 'Shoe', variants: [{ sku: 'S1', price: '80', compare_at_price: '100', available: true }] },
                    { title: 'Hat', variants: [{ sku: 'H1', price: '20', compare_at_price: null, available: false }] },
                ],
            }),
        );
        expect(res.platform).toBe('shopify');
        expect(res.error).toBeNull();
        expect(res.rows[0].discountPct).toBe(20);
        expect(res.summary.inStockPct).toBe(50);
    });

    it('parses WooCommerce minor-unit array', () => {
        const res = parseStoreCatalogJson(
            JSON.stringify([
                { name: 'Mug', sku: 'M1', is_in_stock: true, prices: { price: '1500', regular_price: '2000', currency_minor_unit: 2 } },
            ]),
        );
        expect(res.platform).toBe('woocommerce');
        expect(res.rows[0].price).toBe(15);
        expect(res.rows[0].compareAtPrice).toBe(20);
        expect(res.rows[0].discountPct).toBe(25);
    });
});

describe('ATS jobs parser', () => {
    it('handles Lever top-level array, Greenhouse object, and Ashby object', () => {
        const lever = parseAtsJobsJson(
            JSON.stringify([{ text: 'Eng', workplaceType: 'remote', categories: { department: 'R&D', location: 'Remote' } }]),
        );
        expect(lever.source).toBe('lever');
        expect(lever.remoteCount).toBe(1);

        const gh = parseAtsJobsJson(
            JSON.stringify({ jobs: [{ title: 'PM', departments: [{ name: 'Product' }], location: { name: 'NYC' }, absolute_url: 'https://x' }] }),
        );
        expect(gh.source).toBe('greenhouse');
        expect(gh.jobs[0].department).toBe('Product');

        const ashby = parseAtsJobsJson(
            JSON.stringify({ jobs: [{ title: 'SWE', department: 'Core', location: 'SF', isRemote: true, jobUrl: 'https://y' }] }),
        );
        expect(ashby.source).toBe('ashby');
        expect(ashby.remotePct).toBe(100);
    });
});

describe('CSV & monetization guard', () => {
    it('escapes commas and quotes per RFC-4180', () => {
        const csv = rowsToCsv(['name', 'note'], [['A, "B"', 'ok']]);
        expect(csv).toBe('name,note\n"A, ""B""",ok\n');
    });

    it('funnels 100% of active CTAs through verified https Apify referral links', () => {
        for (const actor of MATCHED_ACTORS) {
            expect(actor.url.startsWith('https://')).toBe(true);
            expect(actor.url.includes('fpr=x69q1l')).toBe(true);
        }
        expect(SUITE_LINKS.length).toBe(3);
    });
});
