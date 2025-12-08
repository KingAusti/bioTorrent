import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import http from 'http';
import { Server } from 'socket.io';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import net from 'net';

import torrentClient from './torrent-client.js';
import * as vpnManager from './vpn-manager.js';
import * as scraper from './scraper.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const CONFIG_PATH = path.join(__dirname, '../config/settings.json');

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, '../public')));

// Ensure config exists
if (!fs.existsSync(CONFIG_PATH)) {
    const defaultConfig = {
        searchProvider: 'https://thepiratebay10.org',
        downloadPath: path.join(__dirname, '../downloads'),
        vpnConfigPath: '',
        vpnEnabled: false
    };
    fs.mkdirSync(path.dirname(CONFIG_PATH), { recursive: true });
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(defaultConfig, null, 2));
}

function getSettings() {
    return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
}

function saveSettings(settings) {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(settings, null, 2));
    // Trigger VPN update if needed
    if (settings.vpnEnabled && settings.vpnConfigPath) {
        vpnManager.start(settings.vpnConfigPath);
    } else {
        vpnManager.stop();
    }
}

/**
 * Check if a port is available
 */
function isPortAvailable(port) {
    return new Promise((resolve) => {
        const tester = net.createServer()
            .once('error', () => resolve(false))
            .once('listening', () => {
                tester.once('close', () => resolve(true)).close();
            })
            .listen(port);
    });
}

/**
 * Find an available port starting from the given port
 */
async function findAvailablePort(startPort) {
    let port = startPort;
    while (port < startPort + 100) { // Try up to 100 ports
        if (await isPortAvailable(port)) {
            return port;
        }
        port++;
    }
    throw new Error('Could not find an available port');
}

// API Routes

// Check if download is active
app.get('/api/download-active', (req, res) => {
    res.json({ active: torrentClient.isDownloadActive() });
});

// Search
app.get('/api/search', async (req, res) => {
    // Check if download is active
    if (torrentClient.isDownloadActive()) {
        return res.status(403).json({ 
            error: 'Search is disabled while a download is in progress' 
        });
    }

    const { q } = req.query;
    if (!q) return res.status(400).json({ error: 'Query required' });

    const settings = getSettings();
    try {
        const results = await scraper.search(q, settings.searchProvider);
        res.json(results);
    } catch (err) {
        console.error('Search error:', err);
        res.status(500).json({ error: 'Failed to search' });
    }
});

// Download
app.post('/api/download', (req, res) => {
    // Check if download is already active
    if (torrentClient.isDownloadActive()) {
        return res.status(403).json({ 
            error: 'A download is already in progress. Only one download at a time is allowed.' 
        });
    }

    const { magnet, url } = req.body;
    const link = magnet || url;
    if (!link) return res.status(400).json({ error: 'Magnet or URL required' });

    const settings = getSettings();

    try {
        torrentClient.add(link, settings.downloadPath, (info) => {
            res.json({ success: true, info });
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Status
app.get('/api/status', (req, res) => {
    res.json(torrentClient.getStatus());
});

// Settings
app.get('/api/settings', (req, res) => {
    res.json(getSettings());
});

app.post('/api/settings', (req, res) => {
    try {
        saveSettings(req.body);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Socket.io for real-time status
io.on('connection', (socket) => {
    console.log('Client connected');
    const interval = setInterval(() => {
        const status = torrentClient.getStatus();
        socket.emit('status', status);
        
        // Auto-cleanup when download completes
        if (status.status === 'complete') {
            // Give a moment for the client to see completion, then cleanup
            setTimeout(() => {
                torrentClient.destroy();
            }, 5000);
        }
    }, 1000);

    socket.on('disconnect', () => {
        clearInterval(interval);
    });
});

// Initialize VPN on start if enabled
const initialSettings = getSettings();
if (initialSettings.vpnEnabled && initialSettings.vpnConfigPath) {
    vpnManager.start(initialSettings.vpnConfigPath);
}

// Start server with dynamic port handling
async function startServer() {
    const requestedPort = parseInt(process.env.PORT) || 3000;
    
    try {
        const port = await findAvailablePort(requestedPort);
        
        server.listen(port, () => {
            console.log(`========================================`);
            console.log(`bioTorrent server running on port ${port}`);
            console.log(`Access the app at: http://localhost:${port}`);
            console.log(`========================================`);
        });
    } catch (err) {
        console.error('Failed to start server:', err);
        process.exit(1);
    }
}

startServer();

