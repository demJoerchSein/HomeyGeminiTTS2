'use strict';

const Homey = require('homey');
const { scan } = require('../../lib/scanner');

class ChromecastDriver extends Homey.Driver {

  async onInit() {
    this.log('Chromecast driver initialized');
  }

  async onPairListDevices() {
    const found = await scan(this.homey, this.log.bind(this));
    if (found.length === 0) {
      throw new Error('No Chromecast devices found in the local network.');
    }
    return found.map((d) => ({
      name: d.name,
      data: { id: d.id },
      store: { address: d.ip },
      settings: { host: d.ip },
      capabilitiesOptions: {},
    }));
  }

}

module.exports = ChromecastDriver;
