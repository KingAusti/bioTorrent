// Shared functionality

let downloadStatusCheckInterval = null;
let isDownloadActive = false;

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
            if (window.location.pathname === '/status.html') {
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
    const searchInput = document.getElementById('searchInput');
    const searchButton = document.querySelector('.search-box button');
    const luckyButton = document.querySelectorAll('.search-box button')[1];
    const resultsContainer = document.getElementById('results');
    
    if (searchInput) {
        searchInput.disabled = !enabled;
        if (!enabled) {
            searchInput.placeholder = 'Search disabled - download in progress';
        } else {
            searchInput.placeholder = 'Search torrents...';
        }
    }
    
    if (searchButton) {
        searchButton.disabled = !enabled;
    }
    
    if (luckyButton) {
        luckyButton.disabled = !enabled;
    }
    
    // Add/remove disabled overlay
    let overlay = document.getElementById('download-overlay');
    if (!enabled && !overlay) {
        overlay = document.createElement('div');
        overlay.id = 'download-overlay';
        overlay.className = 'download-overlay';
        overlay.innerHTML = '<div class="overlay-content">Download in progress - Search disabled</div>';
        document.body.appendChild(overlay);
    } else if (enabled && overlay) {
        overlay.remove();
    }
}

async function performSearch() {
    const query = document.getElementById('searchInput').value;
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

    resultsContainer.innerHTML = '<p>Searching...</p>';

    try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
        const data = await res.json();

        if (data.error) {
            resultsContainer.innerHTML = `<p style="color:red">Error: ${data.error}</p>`;
            return;
        }

        if (data.length === 0) {
            resultsContainer.innerHTML = '<p>No results found.</p>';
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
                <div class="result-item">
                    <div class="result-meta">${item.source}</div>
                    <div class="result-title" onclick="startDownload('${item.magnet.replace(/'/g, "\\'")}')">
                        ${item.title} ${qualityBadge}
                    </div>
                    <div class="result-stats">
                        Size: ${item.size} - Seeds: ${item.seeders} - Leech: ${item.leechers}
                    </div>
                </div>
            `;
        }).join('');

    } catch (err) {
        console.error(err);
        resultsContainer.innerHTML = '<p style="color:red">Search failed.</p>';
    }
}

// Allow Enter key to trigger search
document.addEventListener('DOMContentLoaded', () => {
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !searchInput.disabled) {
                performSearch();
            }
        });
        
        // Start checking download status
        checkDownloadStatus();
        downloadStatusCheckInterval = setInterval(checkDownloadStatus, 2000);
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
        document.getElementById('torrentName').innerText = data.name || 'No active torrent';
        const progressPercent = (data.progress * 100).toFixed(1);
        document.getElementById('progressFill').style.width = progressPercent + '%';
        document.getElementById('progressText').innerText = progressPercent + '%';
        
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
        document.getElementById('status').innerText = data.status.toUpperCase();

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
            const statusEl = document.getElementById('status');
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

        document.getElementById('searchProvider').value = settings.searchProvider;
        document.getElementById('downloadPath').value = settings.downloadPath;
        document.getElementById('vpnConfigPath').value = settings.vpnConfigPath;
        document.getElementById('vpnEnabled').checked = settings.vpnEnabled;
    } catch (err) {
        console.error('Failed to load settings', err);
    }
}

async function saveSettings() {
    const settings = {
        searchProvider: document.getElementById('searchProvider').value,
        downloadPath: document.getElementById('downloadPath').value,
        vpnConfigPath: document.getElementById('vpnConfigPath').value,
        vpnEnabled: document.getElementById('vpnEnabled').checked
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

