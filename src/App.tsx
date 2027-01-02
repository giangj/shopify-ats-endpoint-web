import { useEffect, useMemo, useState } from 'react';
import { AFFILIATE_DISCLOSURE, MATCHED_ACTORS, SUITE_LINKS } from './config/monetization.ts';
import {
    buildAtsEndpoints,
    buildStoreEndpoints,
    parseAtsJobsJson,
    parseStoreCatalogJson,
    rowsToCsv,
} from './lib/endpointTools.ts';

type Tab = 'store' | 'ats';

const SAMPLE_SHOPIFY_JSON = JSON.stringify(
    {
        products: [
            {
                title: 'Runner Go Wool Sneaker',
                variants: [{ sku: 'RGW-001', price: '110.00', compare_at_price: '135.00', available: true }, { sku: 'RGW-002', price: '110.00', compare_at_price: '135.00', available: true }],
            },
            {
                title: 'Tree Breezer Flat',
                variants: [{ sku: 'TBF-010', price: '98.00', compare_at_price: null, available: false }],
            },
            {
                title: 'Merino Crew Socks',
                variants: [{ sku: 'MCS-205', price: '18.00', compare_at_price: '24.00', available: true }],
            },
        ],
    },
    null,
    2,
);

const SAMPLE_LEVER_JSON = JSON.stringify(
    [
        {
            text: 'Senior Data Engineer',
            workplaceType: 'remote',
            categories: { department: 'Engineering', location: 'Remote - Global' },
            hostedUrl: 'https://jobs.lever.co/example/1',
        },
        {
            text: 'Product Marketing Manager',
            workplaceType: 'hybrid',
            categories: { department: 'Marketing', location: 'San Francisco, CA' },
            hostedUrl: 'https://jobs.lever.co/example/2',
        },
        {
            text: 'Applied AI Engineer',
            workplaceType: 'remote',
            categories: { department: 'AI Research', location: 'Remote - US/EU' },
            hostedUrl: 'https://jobs.lever.co/example/3',
        },
    ],
    null,
    2,
);

function downloadCsv(filename: string, content: string) {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}

export function App() {
    const [tab, setTab] = useState<Tab>('store');
    const [dark, setDark] = useState(false);
    const [copied, setCopied] = useState<string | null>(null);

    const [domain, setDomain] = useState('allbirds.com');
    const [storeJson, setStoreJson] = useState(SAMPLE_SHOPIFY_JSON);

    const [companySlug, setCompanySlug] = useState('anthropic');
    const [atsJson, setAtsJson] = useState(SAMPLE_LEVER_JSON);

    useEffect(() => {
        document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    }, [dark]);

    const storeEndpoints = useMemo(() => buildStoreEndpoints(domain), [domain]);
    const storeParsed = useMemo(() => parseStoreCatalogJson(storeJson), [storeJson]);

    const atsEndpoints = useMemo(() => buildAtsEndpoints(companySlug), [companySlug]);
    const atsParsed = useMemo(() => parseAtsJobsJson(atsJson), [atsJson]);

    async function copy(id: string, text: string) {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(id);
            window.setTimeout(() => setCopied((prev) => (prev === id ? null : prev)), 1800);
        } catch {
            setCopied(null);
        }
    }

    const activeCurl =
        tab === 'store'
            ? `curl -X POST "https://api.apify.com/v2/acts/maroon_jumpstart~apify-shopify-woo-scraper/run-sync-get-dataset-items?token=<APIFY_TOKEN>" \\\n  -H "Content-Type: application/json" \\\n  -d '{"storeUrls":["https://www.allbirds.com"],"maxProductsPerStore":25}'`
            : `curl -X POST "https://api.apify.com/v2/acts/maroon_jumpstart~apify-ats-jobs-scraper/run-sync-get-dataset-items?token=<APIFY_TOKEN>" \\\n  -H "Content-Type: application/json" \\\n  -d '{"boards":["https://boards.greenhouse.io/anthropic","https://jobs.ashbyhq.com/linear"],"maxJobsPerBoard":25}'`;

    const activeMcp = JSON.stringify(
        {
            mcpServers: {
                [tab === 'store' ? 'shopify-woo-scraper' : 'ats-jobs-scraper']: {
                    type: 'streamable-http',
                    url: `https://mcp.apify.com/?tools=maroon_jumpstart/${
                        tab === 'store' ? 'apify-shopify-woo-scraper' : 'apify-ats-jobs-scraper'
                    }`,
                    headers: { Authorization: 'Bearer <APIFY_TOKEN>' },
                },
            },
        },
        null,
        2,
    );

    const exportStoreCsv = () => {
        const csv = rowsToCsv(
            ['title', 'sku', 'price', 'compareAtPrice', 'discountPct', 'inStock', 'variantsCount'],
            storeParsed.rows.map((r) => [r.title, r.sku, r.price, r.compareAtPrice, r.discountPct, r.inStock, r.variantsCount]),
        );
        downloadCsv('store-products.csv', csv);
    };

    const exportAtsCsv = () => {
        const csv = rowsToCsv(
            ['title', 'department', 'location', 'isRemote', 'source', 'url'],
            atsParsed.jobs.map((j) => [j.title, j.department, j.location, j.isRemote, j.source, j.url]),
        );
        downloadCsv('ats-jobs.csv', csv);
    };

    return (
        <div className="shell">
            <header className="hero">
                <div>
                    <span className="pill">Public JSON Feed Toolkit · 100% Client-Side</span>
                    <h1>Shopify, WooCommerce &amp; ATS Endpoint Inspector</h1>
                    <p className="subtitle">
                        Generate public product catalog and Greenhouse/Lever/Ashby job board JSON URLs, normalize payloads into clean tables, and export CSV without writing boilerplate parsers
                    </p>
                </div>
                <div className="header-actions">
                    <button type="button" className="btn-secondary" onClick={() => setDark((d) => !d)}>
                        {dark ? 'Light' : 'Dark'}
                    </button>
                </div>
            </header>

            <nav className="tabs" role="tablist" aria-label="Endpoint modules">
                <button type="button" role="tab" aria-selected={tab === 'store'} className={tab === 'store' ? 'tab active' : 'tab'} onClick={() => setTab('store')}>
                    1. Shopify &amp; Woo Feed Inspector
                </button>
                <button type="button" role="tab" aria-selected={tab === 'ats'} className={tab === 'ats' ? 'tab active' : 'tab'} onClick={() => setTab('ats')}>
                    2. ATS Jobs Endpoint Builder
                </button>
            </nav>

            <main>
                {tab === 'store' && (
                    <div className="panel-grid">
                        <div className="card controls-card">
                            <h2>Store Domain &amp; Payload</h2>
                            <label className="field">
                                <span>Store Domain</span>
                                <input type="text" className="textarea" style={{ minHeight: 'auto' }} value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="allbirds.com" />
                            </label>
                            <label className="field">
                                <span>Paste Shopify or WooCommerce JSON</span>
                                <textarea className="textarea" value={storeJson} onChange={(e) => setStoreJson(e.target.value)} />
                            </label>
                            <button type="button" className="btn-primary" disabled={storeParsed.rows.length === 0} onClick={exportStoreCsv}>
                                Export CSV ({storeParsed.rows.length} rows)
                            </button>
                        </div>

                        <div className="results-stack">
                            <div className="card">
                                <h3>Generated Store Endpoints</h3>
                                <div className="table-wrap">
                                    <table>
                                        <thead>
                                            <tr><th>Endpoint</th><th>URL</th><th>Action</th></tr>
                                        </thead>
                                        <tbody>
                                            {storeEndpoints.map((ep) => (
                                                <tr key={ep.url}>
                                                    <td><strong>{ep.label}</strong></td>
                                                    <td className="tabular" style={{ wordBreak: 'break-all' }}>{ep.url}</td>
                                                    <td>
                                                        <button type="button" className="btn-secondary snippet-copy-btn" onClick={() => void copy(ep.url, ep.url)}>
                                                            {copied === ep.url ? 'Copied!' : 'Copy'}
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {storeParsed.error && <div className="error-banner">{storeParsed.error}</div>}

                            <div className="kpi-grid">
                                <div className="card kpi">
                                    <span className="kpi-label">Detected Platform</span>
                                    <strong className="kpi-value">{storeParsed.platform}</strong>
                                    <span className="kpi-sub">{storeParsed.summary.totalProducts} products</span>
                                </div>
                                <div className="card kpi">
                                    <span className="kpi-label">Average Price</span>
                                    <strong className="kpi-value tabular">${storeParsed.summary.avgPrice.toFixed(2)}</strong>
                                    <span className="kpi-sub">{storeParsed.summary.avgDiscountPct}% avg discount</span>
                                </div>
                                <div className="card kpi">
                                    <span className="kpi-label">In Stock Rate</span>
                                    <strong className="kpi-value tabular good">{storeParsed.summary.inStockPct}%</strong>
                                    <span className="kpi-sub">Across parsed catalog</span>
                                </div>
                            </div>

                            <div className="card">
                                <h3>Normalized Product Preview</h3>
                                <div className="table-wrap">
                                    <table>
                                        <thead>
                                            <tr><th>Title</th><th>SKU</th><th className="num">Price</th><th className="num">Discount</th><th>Stock</th></tr>
                                        </thead>
                                        <tbody>
                                            {storeParsed.rows.map((r, i) => (
                                                <tr key={`${r.sku}-${i}`}>
                                                    <td><strong>{r.title}</strong></td>
                                                    <td className="tabular">{r.sku}</td>
                                                    <td className="num tabular">${r.price.toFixed(2)}</td>
                                                    <td className="num tabular">{r.discountPct}%</td>
                                                    <td><span className={`status-badge ${r.inStock ? 'ok' : 'bad'}`}>{r.inStock ? 'in stock' : 'sold out'}</span></td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {tab === 'ats' && (
                    <div className="panel-grid">
                        <div className="card controls-card">
                            <h2>Company Slug &amp; Payload</h2>
                            <label className="field">
                                <span>Company Slug or Board URL</span>
                                <input type="text" className="textarea" style={{ minHeight: 'auto' }} value={companySlug} onChange={(e) => setCompanySlug(e.target.value)} placeholder="anthropic" />
                            </label>
                            <label className="field">
                                <span>Paste Greenhouse, Lever, or Ashby JSON</span>
                                <textarea className="textarea" value={atsJson} onChange={(e) => setAtsJson(e.target.value)} />
                            </label>
                            <button type="button" className="btn-primary" disabled={atsParsed.jobs.length === 0} onClick={exportAtsCsv}>
                                Export CSV ({atsParsed.jobs.length} jobs)
                            </button>
                        </div>

                        <div className="results-stack">
                            <div className="card">
                                <h3>Public ATS JSON Endpoints</h3>
                                <div className="table-wrap">
                                    <table>
                                        <thead>
                                            <tr><th>ATS</th><th>URL</th><th>Action</th></tr>
                                        </thead>
                                        <tbody>
                                            {atsEndpoints.map((ep) => (
                                                <tr key={ep.url}>
                                                    <td><strong>{ep.platform}</strong></td>
                                                    <td className="tabular" style={{ wordBreak: 'break-all' }}>{ep.url}</td>
                                                    <td>
                                                        <button type="button" className="btn-secondary snippet-copy-btn" onClick={() => void copy(ep.url, ep.url)}>
                                                            {copied === ep.url ? 'Copied!' : 'Copy'}
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {atsParsed.error && <div className="error-banner">{atsParsed.error}</div>}

                            <div className="kpi-grid">
                                <div className="card kpi">
                                    <span className="kpi-label">Detected Schema</span>
                                    <strong className="kpi-value">{atsParsed.source}</strong>
                                    <span className="kpi-sub">Auto-normalized</span>
                                </div>
                                <div className="card kpi">
                                    <span className="kpi-label">Total Jobs</span>
                                    <strong className="kpi-value tabular">{atsParsed.jobs.length}</strong>
                                    <span className="kpi-sub">Parsed roles</span>
                                </div>
                                <div className="card kpi">
                                    <span className="kpi-label">Remote Share</span>
                                    <strong className="kpi-value tabular good">{atsParsed.remotePct}%</strong>
                                    <span className="kpi-sub">{atsParsed.remoteCount} remote roles</span>
                                </div>
                            </div>

                            <div className="card">
                                <h3>Normalized Jobs Preview</h3>
                                <div className="table-wrap">
                                    <table>
                                        <thead>
                                            <tr><th>Role</th><th>Department</th><th>Location</th><th>Remote</th></tr>
                                        </thead>
                                        <tbody>
                                            {atsParsed.jobs.map((j, i) => (
                                                <tr key={`${j.title}-${i}`}>
                                                    <td><strong>{j.title}</strong></td>
                                                    <td>{j.department}</td>
                                                    <td className="muted">{j.location}</td>
                                                    <td><span className={`status-badge ${j.isRemote ? 'ok' : 'warn'}`}>{j.isRemote ? 'remote' : 'onsite/hybrid'}</span></td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                <section className="card actor-cta-card" aria-label="Scale on Apify" style={{ marginTop: 20 }}>
                    <div className="actor-cta-copy">
                        <span className="pill">Zero-Charge-on-Error PPE + Standby MCP</span>
                        <h3>Automate 10,000+ products or jobs without maintaining scripts</h3>
                        <p>
                            {tab === 'store'
                                ? 'Run our Shopify & WooCommerce Product Scraper via API or MCP from $1 / 1,000 products — with pagination, discounts, SKUs, and catalog summaries built in.'
                                : 'Run our Greenhouse, Lever & Ashby ATS Jobs Scraper via API or MCP from $2 / 1,000 jobs — unified schema with salary ranges and hiring signals.'}
                        </p>
                    </div>
                    <a
                        className="btn-primary"
                        href={
                            tab === 'store'
                                ? 'https://apify.com/maroon_jumpstart/apify-shopify-woo-scraper?fpr=x69q1l'
                                : 'https://apify.com/maroon_jumpstart/apify-ats-jobs-scraper?fpr=x69q1l'
                        }
                        target="_blank"
                        rel="sponsored noopener noreferrer"
                    >
                        Run on Apify Store &rarr;
                    </a>
                </section>

                <details className="snippet-panel" style={{ marginTop: 12 }}>
                    <summary>Quick-Run API (cURL) &amp; MCP Config</summary>
                    <div className="snippet-block">
                        <div className="snippet-head">
                            <span>Apify REST API (cURL)</span>
                            <button type="button" className="btn-secondary snippet-copy-btn" onClick={() => void copy('curl', activeCurl)}>
                                {copied === 'curl' ? 'Copied!' : 'Copy cURL'}
                            </button>
                        </div>
                        <pre className="snippet-pre">{activeCurl}</pre>
                    </div>
                    <div className="snippet-block">
                        <div className="snippet-head">
                            <span>Standby MCP Client Config</span>
                            <button type="button" className="btn-secondary snippet-copy-btn" onClick={() => void copy('mcp', activeMcp)}>
                                {copied === 'mcp' ? 'Copied!' : 'Copy MCP JSON'}
                            </button>
                        </div>
                        <pre className="snippet-pre">{activeMcp}</pre>
                    </div>
                </details>

                <section className="card affiliate-section" aria-label="Recommended tools">
                    <div className="section-head">
                        <h3>Production E-Commerce &amp; Hiring Data Actors</h3>
                        <span className="pill subtle">Verified Apify Tools</span>
                    </div>
                    <div className="affiliate-grid">
                        {MATCHED_ACTORS.map((partner) => (
                            <a key={partner.id} className="affiliate-card" href={partner.url} target="_blank" rel="sponsored noopener noreferrer">
                                <div className="affiliate-top">
                                    <strong>{partner.name}</strong>
                                    <span className="badge">{partner.commissionNote}</span>
                                </div>
                                <p>{partner.description}</p>
                                <span className="affiliate-cta">{partner.ctaText} &rarr;</span>
                            </a>
                        ))}
                    </div>
                    <p className="disclosure">{AFFILIATE_DISCLOSURE}</p>
                </section>

                <section className="card affiliate-section" aria-label="Companion developer micro-tools">
                    <div className="section-head">
                        <h3>Companion Free Developer Micro-Tools Suite</h3>
                        <span className="pill subtle">Hub &amp; Spoke</span>
                    </div>
                    <div className="suite-grid">
                        {SUITE_LINKS.map((tool) => (
                            <a key={tool.id} className="affiliate-card" href={tool.url} target="_blank" rel="noopener noreferrer">
                                <strong>{tool.name}</strong>
                                <p>{tool.description}</p>
                                <span className="affiliate-cta">Open tool &rarr;</span>
                            </a>
                        ))}
                    </div>
                </section>

                <section className="card faq-card">
                    <h2>Frequently asked questions</h2>
                    <details open>
                        <summary>Why use public JSON APIs instead of headless browsers?</summary>
                        <p>Public Shopify, WooCommerce, Greenhouse, Lever, and Ashby JSON endpoints return clean structured data at a fraction of the compute cost — typically 70%–95% cheaper than browser + proxy scraping.</p>
                    </details>
                    <details>
                        <summary>Does Lever return a different JSON shape than Greenhouse and Ashby?</summary>
                        <p>Yes. Lever returns a top-level JSON array <code>[...]</code> while Greenhouse and Ashby wrap entries inside a <code>jobs</code> property. This inspector auto-detects all three schemas.</p>
                    </details>
                </section>
            </main>

            <footer className="footer muted">
                <span>100% Client-Side · Zero Tracking Cookies · MIT License</span>
                <span>
                    Part of{' '}
                    <a href="https://giangj.github.io/ai-stack-calc-web/" target="_blank" rel="noopener noreferrer">
                        AI Stack Dev Suite
                    </a>
                </span>
            </footer>
        </div>
    );
}
