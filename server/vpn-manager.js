import { spawn } from 'child_process';
import fs from 'fs';

let vpnProcess = null;

export function stop() {
    if (vpnProcess) {
        console.log('Stopping VPN...');
        vpnProcess.kill('SIGTERM');
        vpnProcess = null;
    }
}

export function start(configPath) {
    stop(); // Ensure previous is stopped

    if (!configPath || !fs.existsSync(configPath)) {
        console.error('VPN config file not found:', configPath);
        return;
    }

    console.log('Starting OpenVPN with:', configPath);

    // Requires --cap-add=NET_ADMIN in Docker
    vpnProcess = spawn('openvpn', ['--config', configPath], {
        stdio: 'inherit' // Pipe output to main log
    });

    vpnProcess.on('close', (code) => {
        console.log(`VPN process exited with code ${code}`);
        vpnProcess = null;
    });

    vpnProcess.on('error', (err) => {
        console.error('Failed to start VPN:', err);
    });
}

export function getStatus() {
    return {
        running: !!vpnProcess,
        pid: vpnProcess ? vpnProcess.pid : null
    };
}

