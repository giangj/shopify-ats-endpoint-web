export interface EndpointSpec {
    label: string;
    platform: string;
    url: string;
    note: string;
}

export function normalizeDomain(raw: string): string {
    const trimmed = raw.trim().toLowerCase();
    if (!trimmed) return 'example.com';
    const withoutProto = trimmed.replace(/^https?:\/\//, '');
    const host = withoutProto.split('/')[0].split('?')[0].split('#')[0].replace(/^www\./, '');
    return host.replace(/[^a-z0-9.-]/g, '') || 'example.com';
}

export function buildStoreEndpoints(rawDomain: string): EndpointSpec[] {
    const domain = normalizeDomain(rawDomain);
    return [
        {
            label: 'Shopify Products JSON',
            platform: 'Shopify',
            url: `https://${domain}/products.json?limit=250&page=1`,
            note: 'Up to 250 products per page with variants, SKUs, prices & stock.',
        },
        {
            label: 'Shopify Collections JSON',
            platform: 'Shopify',
            url: `https://${domain}/collections.json?limit=250`,
            note: 'Category handles and product counts for targeted crawling.',
        },
        {
            label: 'Shopify Product Sitemap',
            platform: 'Shopify',
            url: `https://${domain}/sitemap_products_1.xml`,
            note: 'Canonical product URLs and lastmod timestamps.',
        },
        {
            label: 'WooCommerce Store API',
            platform: 'WooCommerce',
            url: `https://${domain}/wp-json/wc/store/v1/products?per_page=100`,
            note: 'Public WooCommerce catalog JSON (prices in minor units).',
        },
        {
            label: 'WooCommerce WP REST',
            platform: 'WooCommerce',
            url: `https://${domain}/wp-json/wp/v2/product?per_page=100`,
            note: 'Fallback WordPress REST endpoint for public product entries.',
        },
    ];
}

export function normalizeCompanySlug(raw: string): string {
    const trimmed = raw.trim().toLowerCase();
    if (!trimmed) return 'anthropic';
    const cleaned = trimmed
        .replace(/^https?:\/\/(boards\.greenhouse\.io|jobs\.ashbyhq\.com|jobs\.lever\.co)\//, '')
        .split('/')[0]
        .split('?')[0]
        .replace(/[^a-z0-9._-]/g, '');
    return cleaned || 'anthropic';
}

export function buildAtsEndpoints(rawSlug: string): EndpointSpec[] {
    const slug = normalizeCompanySlug(rawSlug);
    return [
        {
            label: 'Greenhouse Job Board API',
            platform: 'Greenhouse',
            url: `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`,
            note: 'Returns { jobs: [...] } with departments, offices, and HTML descriptions.',
        },
        {
            label: 'Lever Postings API',
            platform: 'Lever',
            url: `https://api.lever.co/v0/postings/${slug}?mode=json`,
            note: 'Returns a top-level JSON array [...] with workplaceType & salaryRange.',
        },
        {
            label: 'Ashby Public Job Board API',
            platform: 'Ashby',
            url: `https://api.ashbyhq.com/posting-api/job-board/${slug}`,
            note: 'Returns { jobs: [...] } with isRemote, department, location & compensation.',
        },
    ];
}

export interface NormalizedProduct {
    title: string;
    sku: string;
    price: number;
    compareAtPrice: number | null;
    discountPct: number;
    inStock: boolean;
    variantsCount: number;
}

export interface StoreCatalogParseResult {
    platform: 'shopify' | 'woocommerce' | 'unknown';
    rows: NormalizedProduct[];
    summary: {
        totalProducts: number;
        avgPrice: number;
        avgDiscountPct: number;
        inStockPct: number;
    };
    error: string | null;
}

function round2(n: number): number {
    return Math.round(n * 100) / 100;
}

function summarizeProducts(rows: NormalizedProduct[]) {
    if (rows.length === 0) {
        return { totalProducts: 0, avgPrice: 0, avgDiscountPct: 0, inStockPct: 0 };
    }
    const avgPrice = round2(rows.reduce((s, r) => s + r.price, 0) / rows.length);
    const avgDiscountPct = round2(rows.reduce((s, r) => s + r.discountPct, 0) / rows.length);
    const inStockPct = round2((rows.filter((r) => r.inStock).length / rows.length) * 100);
    return { totalProducts: rows.length, avgPrice, avgDiscountPct, inStockPct };
}

export function parseStoreCatalogJson(rawJson: string): StoreCatalogParseResult {
    let parsed: unknown;
    try {
        parsed = JSON.parse(rawJson);
    } catch (err) {
        return {
            platform: 'unknown',
            rows: [],
            summary: summarizeProducts([]),
            error: `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
        };
    }

    // Shopify format: { products: [...] }
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && Array.isArray((parsed as { products?: unknown }).products)) {
        const products = (parsed as { products: Array<Record<string, unknown>> }).products;
        const rows: NormalizedProduct[] = products.map((p) => {
            const variants = Array.isArray(p.variants) ? (p.variants as Array<Record<string, unknown>>) : [];
            const first = variants[0] ?? {};
            const price = Number(first.price ?? p.price ?? 0) || 0;
            const compareRaw = first.compare_at_price ?? p.compare_at_price;
            const compareAtPrice = compareRaw !== null && compareRaw !== undefined && compareRaw !== '' ? Number(compareRaw) || null : null;
            const discountPct =
                compareAtPrice && compareAtPrice > price ? round2(((compareAtPrice - price) / compareAtPrice) * 100) : 0;
            const inStock = variants.length > 0 ? variants.some((v) => v.available !== false) : true;
            return {
                title: String(p.title ?? 'Untitled'),
                sku: String(first.sku ?? p.sku ?? '-'),
                price: round2(price),
                compareAtPrice: compareAtPrice !== null ? round2(compareAtPrice) : null,
                discountPct,
                inStock,
                variantsCount: variants.length || 1,
            };
        });
        return { platform: 'shopify', rows, summary: summarizeProducts(rows), error: null };
    }

    // WooCommerce Store API format: [ ... ]
    if (Array.isArray(parsed)) {
        const rows: NormalizedProduct[] = parsed.map((item) => {
            const p = (item ?? {}) as Record<string, unknown>;
            const prices = (p.prices ?? {}) as Record<string, unknown>;
            const minorUnit = Number(prices.currency_minor_unit ?? 2);
            const divisor = Math.pow(10, Number.isFinite(minorUnit) ? minorUnit : 2);
            const price = (Number(prices.price ?? 0) || 0) / divisor;
            const regular = Number(prices.regular_price ?? 0) / divisor;
            const compareAtPrice = Number.isFinite(regular) && regular > price ? round2(regular) : null;
            const discountPct =
                compareAtPrice && compareAtPrice > price ? round2(((compareAtPrice - price) / compareAtPrice) * 100) : 0;
            const variations = Array.isArray(p.variations) ? p.variations : [];
            return {
                title: String(p.name ?? p.title ?? 'Untitled'),
                sku: String(p.sku ?? '-'),
                price: round2(price),
                compareAtPrice,
                discountPct,
                inStock: p.is_in_stock !== false,
                variantsCount: variations.length || 1,
            };
        });
        return { platform: 'woocommerce', rows, summary: summarizeProducts(rows), error: null };
    }

    return {
        platform: 'unknown',
        rows: [],
        summary: summarizeProducts([]),
        error: 'Expected Shopify { "products": [...] } or WooCommerce [...] JSON array.',
    };
}

export interface NormalizedJob {
    title: string;
    department: string;
    location: string;
    isRemote: boolean;
    url: string;
    source: 'greenhouse' | 'lever' | 'ashby';
}

export interface AtsJobsParseResult {
    source: 'greenhouse' | 'lever' | 'ashby' | 'unknown';
    jobs: NormalizedJob[];
    remoteCount: number;
    remotePct: number;
    error: string | null;
}

function detectsRemote(text: string, flag?: unknown): boolean {
    if (flag === true) return true;
    return /remote|anywhere|distributed/i.test(text);
}

export function parseAtsJobsJson(rawJson: string): AtsJobsParseResult {
    let parsed: unknown;
    try {
        parsed = JSON.parse(rawJson);
    } catch (err) {
        return {
            source: 'unknown',
            jobs: [],
            remoteCount: 0,
            remotePct: 0,
            error: `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
        };
    }

    // Lever format: top-level JSON array
    if (Array.isArray(parsed)) {
        const jobs: NormalizedJob[] = parsed.map((raw) => {
            const j = (raw ?? {}) as Record<string, unknown>;
            const categories = (j.categories ?? {}) as Record<string, unknown>;
            const location = String(categories.location ?? j.workplaceType ?? 'Unspecified');
            const isRemote = detectsRemote(`${location} ${String(j.workplaceType ?? '')}`);
            return {
                title: String(j.text ?? j.title ?? 'Untitled role'),
                department: String(categories.department ?? categories.team ?? 'General'),
                location,
                isRemote,
                url: String(j.hostedUrl ?? j.applyUrl ?? ''),
                source: 'lever',
            };
        });
        const remoteCount = jobs.filter((j) => j.isRemote).length;
        return {
            source: 'lever',
            jobs,
            remoteCount,
            remotePct: jobs.length > 0 ? round2((remoteCount / jobs.length) * 100) : 0,
            error: null,
        };
    }

    if (parsed && typeof parsed === 'object' && Array.isArray((parsed as { jobs?: unknown }).jobs)) {
        const list = (parsed as { jobs: Array<Record<string, unknown>> }).jobs;
        const looksLikeAshby = list.some(
            (j) => 'isRemote' in j || 'department' in j || 'jobUrl' in j || typeof j.location === 'string',
        );

        if (looksLikeAshby) {
            const jobs: NormalizedJob[] = list.map((j) => {
                const location = String(j.location ?? 'Unspecified');
                return {
                    title: String(j.title ?? 'Untitled role'),
                    department: String(j.department ?? j.team ?? 'General'),
                    location,
                    isRemote: detectsRemote(location, j.isRemote),
                    url: String(j.jobUrl ?? j.applyUrl ?? ''),
                    source: 'ashby',
                };
            });
            const remoteCount = jobs.filter((j) => j.isRemote).length;
            return {
                source: 'ashby',
                jobs,
                remoteCount,
                remotePct: jobs.length > 0 ? round2((remoteCount / jobs.length) * 100) : 0,
                error: null,
            };
        }

        const jobs: NormalizedJob[] = list.map((j) => {
            const locObj = (j.location ?? {}) as Record<string, unknown>;
            const location = String(locObj.name ?? j.location ?? 'Unspecified');
            const departments = Array.isArray(j.departments)
                ? (j.departments as Array<Record<string, unknown>>).map((d) => String(d.name ?? '')).filter(Boolean)
                : [];
            return {
                title: String(j.title ?? 'Untitled role'),
                department: departments[0] ?? 'General',
                location,
                isRemote: detectsRemote(location),
                url: String(j.absolute_url ?? ''),
                source: 'greenhouse',
            };
        });
        const remoteCount = jobs.filter((j) => j.isRemote).length;
        return {
            source: 'greenhouse',
            jobs,
            remoteCount,
            remotePct: jobs.length > 0 ? round2((remoteCount / jobs.length) * 100) : 0,
            error: null,
        };
    }

    return {
        source: 'unknown',
        jobs: [],
        remoteCount: 0,
        remotePct: 0,
        error: 'Expected Greenhouse { jobs }, Ashby { jobs }, or Lever [...] JSON array.',
    };
}

function escapeCsvCell(value: string | number | boolean | null): string {
    const str = value === null || value === undefined ? '' : String(value);
    if (/[",\r\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

export function rowsToCsv(
    headers: string[],
    rows: Array<Array<string | number | boolean | null>>,
): string {
    const lines = [
        headers.map(escapeCsvCell).join(','),
        ...rows.map((row) => row.map(escapeCsvCell).join(',')),
    ];
    return lines.join('\n') + '\n';
}
