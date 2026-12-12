'use strict';

const os = require('os');

async function getLocalIp(homey) {
  try {
    const address = await homey.cloud.getLocalAddress();
    if (address) return address.split(':')[0];
  } catch (err) {
    // fall through to OS lookup
  }
  const interfaces = os.networkInterfaces();
  for (const list of Object.values(interfaces)) {
    for (const iface of list || []) {
      if (iface.family === 'IPv4' && !iface.internal) return iface.address;
    }
  }
  throw new Error('Could not determine local IP address of Homey');
}

module.exports = { getLocalIp };
