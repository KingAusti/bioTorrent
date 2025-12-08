// Shared functionality

let downloadStatusCheckInterval = null;
let isDownloadActive = false;

// Theme Management
function initTheme() {
    // Check localStorage or system preference
    const savedTheme = localStorage.getItem('theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = savedTheme === 'dark' || (!savedTheme && prefersDark);

    // Apply initial theme
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');

    // Inject Toggle Switch if it doesn't exist
    if (!document.querySelector('.theme-switch')) {
        const toggleContainer = document.createElement('label');
        toggleContainer.className = 'theme-switch';

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.id = 'theme-checkbox';
        checkbox.checked = isDark;
        checkbox.onchange = toggleTheme;

        const slider = document.createElement('span');
        slider.className = 'slider round';

        // Icons
        const sun = document.createElement('span');
        sun.className = 'icon-sun';
        sun.innerHTML = '☀️';

        const moon = document.createElement('span');
        moon.className = 'icon-moon';
        moon.innerHTML = '🌙';

        slider.appendChild(sun);
        slider.appendChild(moon);
        toggleContainer.appendChild(checkbox);
        toggleContainer.appendChild(slider);

        // Append to header if it exists, otherwise body
        const header = document.querySelector('header');
        if (header) {
            header.appendChild(toggleContainer);
        } else {
            document.body.appendChild(toggleContainer);
        }
    } else {
        // Sync existing checkbox if needed (on re-nav)
        const checkbox = document.getElementById('theme-checkbox');
        if (checkbox) checkbox.checked = isDark;
    }
}

function toggleTheme(e) {
    const isDark = e.target.checked;
    const newTheme = isDark ? 'dark' : 'light';

    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
}

// Initialize theme on load
document.addEventListener('DOMContentLoaded', initTheme);


// Check download status periodically
async function checkDownloadStatus() {
    try {
        const res = await fetch('/api/download-active');
        const data = await res.json();
        const wasActive = isDownloadActive;
        isDownloadActive = data.active;

        // Update UI based on download status
        updateSearchUI(!isDownloadActive);

        // If download just completed, redirect to search
        if (wasActive && !isDownloadActive) {
            if (window.location.pathname.includes('status.html')) {
                setTimeout(() => {
                    window.location.href = '/';
                }, 2000); // Give user 2 seconds to see completion
            }
        }
    } catch (err) {
        console.error('Error checking download status:', err);
    }
}

// Update search UI based on download state
function updateSearchUI(enabled) {
    const searchInput = document.getElementById('search-input');
    const searchButton = document.getElementById('search-btn');

    if (searchInput) {
        searchInput.disabled = !enabled;
        if (!enabled) {
            searchInput.placeholder = 'Search disabled - download in progress';
        } else {
            searchInput.placeholder = 'Search for torrents...';
        }
    }

    if (searchButton) {
        searchButton.disabled = !enabled;
    }

    // Add/remove disabled overlay
    let overlay = document.querySelector('.download-overlay');
    if (!enabled && !overlay) {
        overlay = document.createElement('div');
        overlay.className = 'download-overlay';
        overlay.innerHTML = '<div class="overlay-content">Download in progress - Search disabled</div>';
        document.body.appendChild(overlay);
    } else if (enabled && overlay) {
        overlay.remove();
    }
}

async function performSearch() {
    const query = document.getElementById('search-input').value;
    const resultsContainer = document.getElementById('results');

    if (!query) return;

    // Check if download is active
    try {
        const statusRes = await fetch('/api/download-active');
        const statusData = await statusRes.json();
        if (statusData.active) {
            alert('Search is disabled while a download is in progress.');
            return;
        }
    } catch (err) {
        console.error('Error checking download status:', err);
    }

    resultsContainer.innerHTML = '<p style="text-align: center; color: var(--secondary);">Searching...</p>';

    try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
        const data = await res.json();

        if (data.error) {
            resultsContainer.innerHTML = `<p style="color:var(--error); text-align: center;">Error: ${data.error}</p>`;
            return;
        }

        if (data.length === 0) {
            resultsContainer.innerHTML = '<p style="text-align: center;">No results found.</p>';
            return;
        }

        resultsContainer.innerHTML = data.map(item => {
            const qualityClass = item.quality && item.quality !== 'Unknown'
                ? `quality-badge quality-${item.quality.toLowerCase().replace(/\s+/g, '-')}`
                : '';
            const qualityBadge = item.quality && item.quality !== 'Unknown'
                ? `<span class="${qualityClass}">${item.quality}</span>`
                : '';

            return `
                <div class="result-item" onclick="startDownload('${item.magnet.replace(/'/g, "\\'")}')">
                    <div class="result-title">
                        ${item.title} ${qualityBadge}
                    </div>
                    <div class="result-meta">
                        <span class="meta-pill">${item.source}</span>
                        <span class="meta-pill">Size: ${item.size}</span>
                        <span class="meta-pill" style="color: var(--success);">Seeds: ${item.seeders}</span>
                        <span class="meta-pill" style="color: var(--error);">Leech: ${item.leechers}</span>
                    </div>
                </div>
            `;
        }).join('');

    } catch (err) {
        console.error(err);
        resultsContainer.innerHTML = '<p style="color:var(--error); text-align: center;">Search failed.</p>';
    }
}

// Allow Enter key to trigger search
document.addEventListener('DOMContentLoaded', () => {
    const searchInput = document.getElementById('search-input');
    const searchBtn = document.getElementById('search-btn');

    if (searchInput) {
        searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !searchInput.disabled) {
                performSearch();
            }
        });

        if (searchBtn) {
            searchBtn.addEventListener('click', performSearch);
        }

        // Start checking download status
        checkDownloadStatus();
        downloadStatusCheckInterval = setInterval(checkDownloadStatus, 2000);
    }

    // Init other pages if present
    if (document.getElementById('torrent-name')) {
        initStatusPage();
    }

    if (document.getElementById('search-provider')) {
        loadSettings();
        document.getElementById('save-settings').addEventListener('click', saveSettings);
    }
});

async function startDownload(magnet) {
    if (!confirm('Start downloading this torrent?')) return;

    try {
        const res = await fetch('/api/download', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ magnet })
        });
        const data = await res.json();

        if (data.success) {
            window.location.href = '/status.html';
        } else {
            alert('Failed to start download: ' + (data.error || 'Unknown error'));
        }
    } catch (err) {
        alert('Error starting download: ' + err.message);
    }
}

// Status Page
function initStatusPage() {
    const socket = io();

    socket.on('status', (data) => {
        document.getElementById('torrent-name').innerText = data.name || 'No active torrent';
        const progressPercent = (data.progress * 100).toFixed(1);

        const progressBar = document.getElementById('progress-bar');
        if (progressBar) progressBar.style.width = progressPercent + '%';

        // Format speed
        let speedText = '0';
        if (data.speed > 0) {
            if (data.speed > 1024 * 1024) {
                speedText = (data.speed / (1024 * 1024)).toFixed(2) + ' MB/s';
            } else {
                speedText = (data.speed / 1024).toFixed(2) + ' KB/s';
            }
        } else {
            speedText = '0 KB/s';
        }
        document.getElementById('speed').innerText = speedText;

        document.getElementById('peers').innerText = data.peers || 0;
        document.getElementById('status-text').innerText = data.status.toUpperCase(); // Note ID change

        // Format ETA
        let etaText = '--:--';
        if (data.eta && data.eta > 0 && data.eta < 86400) { // Less than 24 hours
            const hours = Math.floor(data.eta / 3600);
            const mins = Math.floor((data.eta % 3600) / 60);
            const secs = Math.floor(data.eta % 60);
            if (hours > 0) {
                etaText = `${hours}:${mins < 10 ? '0' + mins : mins}:${secs < 10 ? '0' + secs : secs}`;
            } else {
                etaText = `${mins}:${secs < 10 ? '0' + secs : secs}`;
            }
        }
        document.getElementById('eta').innerText = etaText;

        // Show completion message
        if (data.status === 'complete') {
            const statusEl = document.getElementById('status-text');
            statusEl.innerText = 'COMPLETE!';
            statusEl.style.color = '#0f0';

            // Show completion message
            const completionMsg = document.getElementById('completion-message');
            if (completionMsg) {
                completionMsg.style.display = 'block';
            }
        }
    });

    // Start checking download status for auto-redirect
    checkDownloadStatus();
    downloadStatusCheckInterval = setInterval(checkDownloadStatus, 2000);
}

// Settings Page
async function loadSettings() {
    try {
        const res = await fetch('/api/settings');
        const settings = await res.json();

        document.getElementById('search-provider').value = settings.searchProvider;
        document.getElementById('download-path').value = settings.downloadPath;
        document.getElementById('vpn-config').value = settings.vpnConfigPath;
        document.getElementById('vpn-enabled').checked = settings.vpnEnabled;
    } catch (err) {
        console.error('Failed to load settings', err);
    }
}

async function saveSettings() {
    const settings = {
        searchProvider: document.getElementById('search-provider').value,
        downloadPath: document.getElementById('download-path').value,
        vpnConfigPath: document.getElementById('vpn-config').value,
        vpnEnabled: document.getElementById('vpn-enabled').checked
    };

    try {
        const res = await fetch('/api/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(settings)
        });
        const data = await res.json();
        if (data.success) {
            alert('Settings saved!');
        } else {
            alert('Error saving settings: ' + (data.error || 'Unknown error'));
        }
    } catch (err) {
        alert('Error saving settings: ' + err.message);
    }
}

