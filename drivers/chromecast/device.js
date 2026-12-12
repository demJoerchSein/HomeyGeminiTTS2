'use strict';

const Homey = require('homey');
const Gemini = require('../../lib/gemini');
const CastPlayer = require('../../lib/castPlayer');
const { scan } = require('../../lib/scanner');

const DEFAULT_MODEL = 'gemini-3.8-flash-lite-tts';
const SUPPORTED_MODELS = [DEFAULT_MODEL, 'gemini-3.8-flash-tts'];

class ChromecastDevice extends Homey.Device {

  async onInit() {
    this._queue = Promise.resolve();

    // Models that are no longer offered (older versions) fall back to the default.
    if (!SUPPORTED_MODELS.includes(this.getSetting('model'))) {
      await this.setSettings({ model: DEFAULT_MODEL }).catch(this.error);
    }

    if (this.hasCapability('volume_set')) {
      await this.removeCapability('volume_set').catch(this.error);
    }
  }

  /**
   * Speaks text on this Chromecast. Announcements are queued per device.
   * opts: { voice, volume (0..1), style }
   */
  speak(text, opts = {}) {
    // Resolves as soon as playback has started; the queue keeps the next announcement waiting until this one has finished.
    return new Promise((resolve, reject) => {
      this._queue = this._queue
        .catch(() => {})
        .then(() => this._speak(text, opts, resolve))
        .catch((err) => {
          this.log('Announcement failed:', err.message);
          reject(err);
        });
    });
  }

  async _speak(text, opts, onStarted = () => {}) {
    const settings = this.getSettings();
    const apiKey = this.homey.settings.get('apiKey');

    const t0 = Date.now();
    const model = SUPPORTED_MODELS.includes(settings.model) ? settings.model : DEFAULT_MODEL;
    this.log(`Using model ${model}`);
    const temperature = Number(settings.temperature);
    const wav = await Gemini.synthesize({
      apiKey,
      text,
      voice: opts.voice || settings.voice,
      model,
      style: opts.style || settings.style,
      temperature: Number.isFinite(temperature) ? temperature : undefined,
    });

    const t1 = Date.now();
    this.log(`Gemini TTS took ${t1 - t0} ms (model ${model}, ${wav.length} bytes)`);
    const url = await this.homey.app.audioServer.add(wav);
    const volume = typeof opts.volume === 'number' ? opts.volume : undefined;

    try {
      this.log(`Playing ${url} on ${this.getStoreValue('address')} at volume ${volume}`);
      await CastPlayer.play({ host: this.getStoreValue('address'), url, volume, onStarted, log: this.log.bind(this) });
    } catch (err) {
      this.log('Playback failed, rescanning network:', err.message);
      const address = await this._rediscover();
      if (!address) throw err;
      await CastPlayer.play({ host: address, url, volume, onStarted, log: this.log.bind(this) });
    }
    this.log(`Chromecast playback (incl. start and audio length) took ${Date.now() - t1} ms`);
    onStarted();
  }

  async _rediscover() {
    const myId = this.getData().id;
    const found = await scan(this.homey, this.log.bind(this));
    const match = found.find((d) => d.id === myId);
    if (!match) return null;
    await this.setStoreValue('address', match.ip);
    await this.setSettings({ host: match.ip }).catch(this.error);
    return match.ip;
  }

}

module.exports = ChromecastDevice;
