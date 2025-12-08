# bioTorrent 🌊

![License](https://img.shields.io/badge/license-ISC-blue.svg)
![Docker](https://img.shields.io/badge/docker-ready-blue.svg)
![Node](https://img.shields.io/badge/node-18%2B-green.svg)

**The minimal, aesthetic torrent client.**

bioTorrent is a containerized, single-instance torrent application designed for simplicity and privacy. It features a nostalgic "Classic Search" interface and a retro 8-bit download status screen, powered by a robust WebTorrent backend.

## ✨ Features

- **Classic Search**: A clean, distraction-free search interface scraping ThePirateBay.
- **One-Click Download**: Seamless integration with WebTorrent.
- **Retro Status**: 8-bit themed real-time download monitor.
- **VPN Ready**: Built-in OpenVPN support (opt-in) for secure tunneling.
- **Containerized**: Drop-in Docker deployment.
- **Smart Tech**: Dynamic port assignment, magnet link parsing, and automatic cleanup.

## 🚀 Quick Start


### Pull from Docker Hub

```bash
docker pull biotorrent:latest
```

### Run the Container

```bash
docker run -d \
  --name biotorrent \
  -p 3000:3000 \
  --cap-add=NET_ADMIN \
  --device=/dev/net/tun \
  -v $(pwd)/downloads:/app/downloads \
  -v $(pwd)/config:/app/config \
  -e PORT=3000 \
  biotorrent:latest
```

### Access the App

Open your browser and navigate to:
```
http://localhost:3000
```

The app will automatically assign an available port if 3000 is in use. Check the container logs to see the actual port:

```bash
docker logs biotorrent
```

## Building from Source

### Prerequisites

- Node.js 18+
- Docker (optional, for containerization)

### Install Dependencies

```bash
npm install
```

### Run Locally

```bash
npm start
```

The server will start on port 3000 (or the next available port). Check the console output for the actual port.

## Configuration

### Settings Page

Access the settings page at `/settings.html` to configure:

- **Search Provider URL**: Default is `https://thepiratebay10.org`
- **Download Path**: Where torrents are saved (default: `/app/downloads` in container)
- **VPN Config Path**: Path to your `.ovpn` configuration file
- **Enable VPN**: Toggle VPN on/off (opt-in)

### Environment Variables

- `PORT`: Server port (default: 3000)

### VPN Setup

1. Place your OpenVPN configuration file (`.ovpn`) in the `config` directory
2. Update the VPN Config Path in settings
3. Enable VPN in settings
4. Ensure the container has `NET_ADMIN` capability and `/dev/net/tun` device access

## Usage

1. **Search**: Enter a search query on the main page
2. **Select**: Click on a torrent result to start downloading
3. **Monitor**: View download progress on the status page
4. **Complete**: Automatically returns to search when download completes

### Features

- Only one download at a time (search is disabled during downloads)
- Results sorted by popularity (seeders)
- Quality badges show video quality (1080p, 4K, etc.)
- Real-time download statistics via WebSocket

## Docker Compose

A `docker-compose.yml` file is included for easier deployment:

```bash
docker-compose up -d
```

## Demos

<div align="center">
  <img src="docs/images/ubuntu_test.webp" alt="Full Ubuntu Search & Download Workflow" width="100%">
  <p><em>Full "Ubuntu" Search & Download Workflow</em></p>
</div>

<div align="center" style="display: flex; gap: 10px; justify-content: center; margin-top: 20px;">
  <img src="docs/images/modern_ui.webp" alt="Modern UI" width="48%">
  <img src="docs/images/dark_mode.webp" alt="Dark Mode" width="48%">
</div>

## Features
- **Modern UI**: Sleek, responsive design with Material/Apple aesthetics and animations.
- **Search**: Integrated `apibay.org` API for reliable torrent search results.
- **Download**: WebTorrent-based engine with real-time speed, peer, and ETA stats.
- **Retro Status**: 8-bit themed download status page ("Game Over" vibes).
- **Dark Mode**: Toggle between Light and Dark themes with persistent preference.
- **VPN Ready**: Containerized support for OpenVPN (requires `NET_ADMIN` cap).

## Security Notes

- VPN is opt-in and can be disabled in settings
- The app requires `NET_ADMIN` capability only when VPN is enabled
- Downloads are saved to the mounted volume
- No authentication is implemented - use behind a firewall or VPN for production

## License

ISC

## Contributing

Contributions are welcome! Please open an issue or submit a pull request.

## Support

For issues and questions, please visit: https://github.com/KingAusti/bioTorrent/issues

