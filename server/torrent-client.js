import WebTorrent from 'webtorrent';

const client = new WebTorrent();
let currentTorrent = null;

const add = (magnetLink, path, cb) => {
    if (currentTorrent) {
        try {
            currentTorrent.destroy();
        } catch (e) { 
            console.error("Error destroying torrent", e);
        }
        currentTorrent = null;
    }

    console.log(`Starting download to: ${path}`);

    client.add(magnetLink, { path: path }, (torrent) => {
        currentTorrent = torrent;
        console.log('Torrent added:', torrent.infoHash);
        if (cb) cb({ name: torrent.name, infoHash: torrent.infoHash });
    });
};

const getStatus = () => {
    if (!currentTorrent) {
        return {
            status: 'idle',
            name: null,
            progress: 0,
            speed: 0,
            peers: 0,
            eta: 0
        };
    }

    return {
        status: currentTorrent.done ? 'complete' : 'downloading',
        name: currentTorrent.name,
        progress: currentTorrent.progress, // 0 to 1
        speed: currentTorrent.downloadSpeed, // bytes/sec
        peers: currentTorrent.numPeers,
        eta: currentTorrent.timeRemaining / 1000 // seconds
    };
};

const isDownloadActive = () => {
    const status = getStatus();
    return status.status !== 'idle';
};

const destroy = () => {
    if (currentTorrent) {
        currentTorrent.destroy();
        currentTorrent = null;
    }
};

export default { add, getStatus, isDownloadActive, destroy };

