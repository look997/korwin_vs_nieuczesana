#!/usr/bin/env node
// =========================================================================
// LEKKI SERWER DEVELOPERSKI Z HOT RELOAD (SSE + fs.watch, zero zależności)
// Użycie: node dev-server.mjs  (lub PORT=3000 node dev-server.mjs)
// =========================================================================
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || '127.0.0.1';

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.md': 'text/markdown; charset=utf-8'
};

const clients = new Set();

function broadcast(payload) {
    const data = `data: ${JSON.stringify(payload)}\n\n`;
    for (const res of clients) {
        try {
            res.write(data);
        } catch {
            clients.delete(res);
        }
    }
}

// Debounced fs.watch na katalog projektu
let debounceTimer = null;
let pendingFile = null;

fs.watch(ROOT, { persistent: true }, (_eventType, filename) => {
    if (!filename) return;
    const ext = path.extname(filename).toLowerCase();
    if (!['.html', '.js', '.css'].includes(ext)) return;
    pendingFile = filename;
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
        const changed = pendingFile;
        const type = path.extname(changed).toLowerCase() === '.css' ? 'css' : 'reload';
        console.log(`[dev-server] Zmiana: ${changed} -> ${type}`);
        broadcast({ type, file: changed, ts: Date.now() });
    }, 60);
});

const server = http.createServer((req, res) => {
    const urlPath = (req.url || '/').split('?')[0];

    if (urlPath === '/__dev_events') {
        res.writeHead(200, {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-store',
            Connection: 'keep-alive'
        });
        res.write(`data: ${JSON.stringify({ type: 'connected', ts: Date.now() })}\n\n`);
        clients.add(res);
        req.on('close', () => clients.delete(res));
        return;
    }

    const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
    const fullPath = path.resolve(ROOT, rel);
    if (!fullPath.startsWith(ROOT) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('404 Not Found');
        return;
    }

    const stat = fs.statSync(fullPath);
    const ext = path.extname(fullPath).toLowerCase();
    const headers = {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store',
        'Last-Modified': stat.mtime.toUTCString(),
        'Content-Length': stat.size
    };

    if (req.method === 'HEAD') {
        res.writeHead(200, headers);
        res.end();
        return;
    }

    res.writeHead(200, headers);
    fs.createReadStream(fullPath).pipe(res);
});

server.listen(PORT, HOST, () => {
    console.log(`[dev-server] Gra + Hot Reload działa pod: http://${HOST}:${PORT}/?dev`);
});
