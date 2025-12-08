import axios from 'axios';
import * as cheerio from 'cheerio';
import https from 'https';

/**
 * Extract quality information from torrent title
 * @param {string} title - The torrent title
 * @returns {string} - Quality string (e.g., "1080p", "4K", "HD", "SD", or "Unknown")
 */
function extractQuality(title) {
    if (!title) return 'Unknown';

    const titleUpper = title.toUpperCase();

    // 4K/UHD patterns
    if (titleUpper.match(/\b(2160P|4K|UHD)\b/)) {
        return '4K';
    }

    // HD patterns
    if (titleUpper.match(/\b1080P\b/)) {
        return '1080p';
    }
    if (titleUpper.match(/\b720P\b/)) {
        return '720p';
    }
    if (titleUpper.match(/\b480P\b/)) {
        return '480p';
    }

    // Quality indicators
    if (titleUpper.match(/\b(HDR|HDR10|HDR10\+|DOLBY\s*VISION|DV)\b/)) {
        return 'HDR';
    }

    // Source quality indicators
    if (titleUpper.match(/\b(BLURAY|BDRIP|BD)\b/)) {
        return 'BluRay';
    }
    if (titleUpper.match(/\b(WEBRIP|WEB-DL|WEB)\b/)) {
        return 'WEB';
    }

    // Generic HD detection
    if (titleUpper.match(/\bHD\b/)) {
        return 'HD';
    }

    // SD fallback
    if (titleUpper.match(/\b(SD|DVDRIP)\b/)) {
        return 'SD';
    }

    return 'Unknown';
}

export async function search(query, providerUrl) {
    // Use apibay.org for reliable JSON API
    // Note: providerUrl might be ignored if we switch to apibay hardcoded, 
    // or we can treat 'providerUrl' as just 'https://apibay.org' if user didn't change it.
    // For now, let's prioritize reliability and use apibay.org directly or check if providerUrl is a known html site.

    // Fallback/Override to apibay for now as HTML scraping is confirmed broken
    const apiUrl = `https://apibay.org/q.php?q=${encodeURIComponent(query)}`;

    console.log(`Searching API: ${apiUrl}`);

    try {
        const response = await axios.get(apiUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            },
            timeout: 10000
        });

        const data = response.data; // Expecting JSON array

        if (!Array.isArray(data)) {
            // Sometimes it returns { "name": "No results returned" } or similar if error
            if (data.name === 'No results returned') return [];
            throw new Error('Invalid API response');
        }

        if (data.length === 1 && data[0].name === 'No results returned') {
            return [];
        }

        const results = data.map(item => {
            // apibay returns simple JSON
            const title = item.name;
            const hash = item.info_hash;
            const seeders = parseInt(item.seeders) || 0;
            const leechers = parseInt(item.leechers) || 0;
            const sizeBytes = parseInt(item.size) || 0;

            // Format size
            const size = formatSize(sizeBytes);
            const quality = extractQuality(title);

            // Construct magnet
            const magnet = `magnet:?xt=urn:btih:${hash}&dn=${encodeURIComponent(title)}`;

            return {
                title,
                magnet,
                seeders,
                leechers,
                size,
                quality,
                source: 'apibay.org'
            };
        });

        // Results come sorted by default? usually. Let's sort by seeders just in case.
        results.sort((a, b) => b.seeders - a.seeders);

        return results;

    } catch (error) {
        console.error('Scraper error:', error.message);
        throw error;
    }
}

function formatSize(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

