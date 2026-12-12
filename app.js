'use strict';

const Homey = require('homey');
const AudioServer = require('./lib/audioServer');
const VOICES = require('./lib/voices');

class GeminiTtsApp extends Homey.App {

  async onInit() {
    // The model is configured per device; remove obsolete app-level model settings.
    ['model', 'modelCustom', 'modelMigrated'].forEach((key) => this.homey.settings.unset(key));

    this.audioServer = new AudioServer(this.homey, this.log.bind(this));
    await this.audioServer.start();

    this.homey.flow.getActionCard('speak')
      .registerRunListener(async ({ device, text }) => device.speak(text));

    const advanced = this.homey.flow.getActionCard('speak_advanced');
    advanced.registerArgumentAutocompleteListener('voice', async (query) => {
      const q = String(query || '').toLowerCase();
      return VOICES.filter((v) => v.name.toLowerCase().includes(q) || v.description.toLowerCase().includes(q));
    });
    advanced.registerRunListener(async ({ device, text, voice, volume, style }) => device.speak(text, {
      voice: voice && voice.id,
      volume: typeof volume === 'number' ? volume / 100 : undefined,
      style: style && String(style).trim() ? style : undefined,
    }));

    this.log('Gemini TTS Cast started');
  }

  async onUninit() {
    if (this.audioServer) this.audioServer.stop();
  }

}

module.exports = GeminiTtsApp;
