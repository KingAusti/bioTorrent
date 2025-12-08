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
    // Basic TPB url structure. Note: Proxies differ.
    // thepiratebay10.org structure: /search/{query}/1/99/0
    const url = `${providerUrl}/search/${encodeURIComponent(query)}/1/99/0`;

    console.log(`Scraping: ${url}`);

    try {
        const response = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            },
            httpsAgent: new https.Agent({ rejectUnauthorized: false }),
            timeout: 10000
        });

        const $ = cheerio.load(response.data);
        const results = [];

        // This selector is for thepiratebay templates usually
        $('#searchResult tr').each((i, el) => {
            if (i === 0) return; // Skip header

            const row = $(el);
            const titleLink = row.find('.detName a');
            const title = titleLink.text().trim();
            const magnet = row.find('a[href^="magnet:"]').attr('href');
            const uploaded = row.find('.detDesc').text().trim();

            // TPB structure: 
            // td align="right" -> seeds
            // td align="right" -> leechers
            const seeders = parseInt(row.find('td[align="right"]').eq(0).text()) || 0;
            const leechers = parseInt(row.find('td[align="right"]').eq(1).text()) || 0;

            const sizeMatch = uploaded.match(/Size (.*?),/);
            const size = sizeMatch ? sizeMatch[1] : 'Unknown';

            if (title && magnet) {
                const quality = extractQuality(title);
                results.push({
                    title,
                    magnet,
                    seeders,
                    leechers,
                    size,
                    quality,
                    source: providerUrl
                });
            }
        });

        // Sort by seeders (popularity) in descending order
        results.sort((a, b) => b.seeders - a.seeders);

        return results;

    } catch (error) {
        console.error('Scraper error:', error.message);
        throw error;
    }
}

