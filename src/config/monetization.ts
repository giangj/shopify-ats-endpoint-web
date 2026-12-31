export interface MonetizationPartner {
    id: string;
    name: string;
    commissionNote: string;
    description: string;
    ctaText: string;
    url: string;
}

export interface SuiteLink {
    id: string;
    name: string;
    description: string;
    url: string;
}

export const MATCHED_ACTORS: MonetizationPartner[] = [
    {
        id: 'apify-shopify',
        name: 'Shopify & WooCommerce Scraper',
        commissionNote: 'From $1 / 1,000 products',
        description: 'Extract prices, compare-at discounts, SKUs, variants, stock status & catalog benchmarks without slow headless browsers.',
        ctaText: 'Run on Apify Store',
        url: 'https://apify.com/maroon_jumpstart/apify-shopify-woo-scraper?fpr=x69q1l',
    },
    {
        id: 'apify-jobs',
        name: 'ATS Jobs Scraper (GH/Lever/Ashby)',
        commissionNote: 'From $2 / 1,000 jobs',
        description: 'Normalize public Greenhouse, Lever & Ashby boards with remote flags, departments, salary ranges & hiring velocity.',
        ctaText: 'Run on Apify Store',
        url: 'https://apify.com/maroon_jumpstart/apify-ats-jobs-scraper?fpr=x69q1l',
    },
    {
        id: 'apify-platform',
        name: 'Apify Cloud & MCP Platform',
        commissionNote: 'Free $5/mo platform credit',
        description: 'Schedule recurring price & hiring monitors with pay-per-event pricing, REST API webhooks, and Standby MCP servers.',
        ctaText: 'Start Free on Apify',
        url: 'https://apify.com?fpr=x69q1l',
    },
];

export const SUITE_LINKS: SuiteLink[] = [
    {
        id: 'hub',
        name: 'AI Stack Cost & ROI Calculator',
        description: 'Compare LLM API pricing, n8n vs Make vs Zapier, MoR margins & MCP scraping costs.',
        url: 'https://giangj.github.io/ai-stack-calc-web/',
    },
    {
        id: 'llms-robots',
        name: 'llms.txt & robots.txt AI Auditor',
        description: 'Check GPTBot/ClaudeBot/PerplexityBot access, generate llms.txt & grade headers.',
        url: 'https://giangj.github.io/llms-robots-audit-web/',
    },
    {
        id: 'b2b-dns',
        name: 'B2B Domain & MX/SPF/DMARC Inspector',
        description: 'Clean domain lists, generate B2B email patterns & check live DNS auth records.',
        url: 'https://giangj.github.io/b2b-domain-dns-web/',
    },
];

export const AFFILIATE_DISCLOSURE =
    'Disclosure: Links to Apify may include an affiliate referral code. If you upgrade through them, we may earn a commission at no extra cost to you.';
