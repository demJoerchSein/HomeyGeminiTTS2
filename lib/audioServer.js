'use strict';

const http = require('http');
const crypto = require('crypto');
const { getLocalIp } = require('./network');

const PORT = 8765;
const TTL_MS = 10 * 60 * 1000;

/**
 * Minimal HTTP server that hands generated WAV files to the Chromecast.
 */
class AudioServer {
  constructor(homey, log = () => {}) {
    this.homey = homey;
    this.log = log;
    this.files = new Map();
    this.server = null;
  }

  start() {
    return new Promise((resolve, reject) => {
      this.server = http.createServer((req, res) => this._handle(req, res));
      this.server.once('error', reject);
      this.server.listen(PORT, '0.0.0.0', () => {
        this.log(`Audio server listening on port ${PORT} (bound: ${JSON.stringify(this.server.address())})`);
        try {
          const nets = require('os').networkInterfaces();
          Object.entries(nets).forEach(([name, list]) => (list || []).forEach((i) => this.log(`Interface ${name}: ${i.family} ${i.address}`)));
        } catch (e) { /* ignore */ }
        resolve();
      });
    });
  }

  stop() {
    if (this.server) this.server.close();
    this.files.clear();
  }

  _handle(req, res) {
    const match = /^\/tts\/([0-9a-f-]+)\.wav/.exec(req.url || '');
    const entry = match ? this.files.get(match[1]) : null;
    if (!entry) {
      this.log(`Audio request 404 ${req.url}`);
      res.writeHead(404);
      res.end();
      return;
    }
    const total = entry.buffer.length;
    const headers = {
      'Content-Type': 'audio/wav',
      'Accept-Ranges': 'bytes',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
    };
    const range = /^bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
    this.log(`Audio request ${req.method} ${req.url} from ${req.socket.remoteAddress} range=${req.headers.range || '-'}`);
    if (range && (range[1] || range[2])) {
      let start = range[1] ? parseInt(range[1], 10) : Math.max(0, total - parseInt(range[2], 10));
      let end = range[1] && range[2] ? parseInt(range[2], 10) : total - 1;
      end = Math.min(end, total - 1);
      if (start > end || start >= total) {
        res.writeHead(416, { 'Content-Range': `bytes */${total}` });
        res.end();
        return;
      }
      res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${total}`, 'Content-Length': end - start + 1 });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      res.end(entry.buffer.subarray(start, end + 1));
      return;
    }
    res.writeHead(200, { ...headers, 'Content-Length': total });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    res.end(entry.buffer);
  }

  async add(buffer) {
    const id = crypto.randomUUID();
    const timer = this.homey.setTimeout(() => this.files.delete(id), TTL_MS);
    this.files.set(id, { buffer, timer });
    const ip = await getLocalIp(this.homey);
    return `http://${ip}:${PORT}/tts/${id}.wav`;
  }
}

module.exports = AudioServer;
