'use strict';

const net = require('net');
const { getLocalIp } = require('./network');

const CAST_PORT = 8009;
const INFO_PORT = 8008;
const CONCURRENCY = 64;

function probe(ip, port = CAST_PORT, timeout = 800) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let done = false;
    const end = (ok) => {
      if (done) return;
      done = true;
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeout);
    socket.once('connect', () => end(true));
    socket.once('timeout', () => end(false));
    socket.once('error', () => end(false));
    socket.connect(port, ip);
  });
}

async function getInfo(ip) {
  try {
    const res = await fetch(`http://${ip}:${INFO_PORT}/setup/eureka_info?options=detail`, {
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return {
      name: json.name || ip,
      id: json.ssdp_udn || json.hotspot_bssid || ip,
      model: json.detail && json.detail.model_name ? json.detail.model_name : null,
    };
  } catch (err) {
    return null;
  }
}

async function runPool(items, worker, concurrency) {
  const results = [];
  let index = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (index < items.length) {
      const current = items[index++];
      const result = await worker(current);
      if (result) results.push(result);
    }
  });
  await Promise.all(runners);
  return results;
}

/**
 * Scans the local /24 network for Chromecast devices (TCP port 8009).
 * Returns [{ ip, id, name, model }]
 */
async function scan(homey, log = () => {}) {
  const localIp = await getLocalIp(homey);
  const base = localIp.split('.').slice(0, 3).join('.');
  const candidates = [];
  for (let i = 1; i <= 254; i++) candidates.push(`${base}.${i}`);
  log(`Scanning ${base}.0/24 for Chromecast devices`);

  const open = await runPool(candidates, async (ip) => ((await probe(ip)) ? ip : null), CONCURRENCY);
  const devices = await runPool(open, async (ip) => {
    const info = await getInfo(ip);
    return { ip, id: info ? info.id : ip, name: info ? info.name : `Chromecast ${ip}`, model: info ? info.model : null };
  }, 8);

  log(`Found ${devices.length} device(s)`);
  return devices.sort((a, b) => a.name.localeCompare(b.name));
}

module.exports = { scan };
