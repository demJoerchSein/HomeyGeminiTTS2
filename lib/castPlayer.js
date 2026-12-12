'use strict';

const { Client, DefaultMediaReceiver } = require('castv2-client');

const PLAY_TIMEOUT_MS = 120000;

function clamp(level) {
  return Math.min(1, Math.max(0, level));
}

/**
 * Optionally sets the volume, then plays the given audio URL on the Chromecast.
 * Resolves when playback has finished.
 */
function play({ host, url, volume, contentType = 'audio/wav', onStarted, log = () => {} }) {
  return new Promise((resolve, reject) => {
    const client = new Client();
    let finished = false;

    const finish = (err) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      try { client.close(); } catch (e) { /* ignore */ }
      if (err) reject(err); else resolve();
    };
    const timer = setTimeout(() => finish(new Error('Chromecast playback timeout')), PLAY_TIMEOUT_MS);

    client.on('error', finish);
    client.connect({ host }, () => {
      const launch = () => {
        client.launch(DefaultMediaReceiver, (err, player) => {
          if (err) return finish(err);
          log(`Cast player launched, loading ${url}`);
          player.on('status', (status) => {
            if (!status) return;
            log(`Cast status: ${status.playerState}${status.idleReason ? ` (${status.idleReason})` : ''}`);
            if (status.playerState === 'IDLE' && status.idleReason === 'FINISHED') finish();
            else if (status.playerState === 'IDLE' && status.idleReason === 'ERROR') finish(new Error('Chromecast could not play the audio (idleReason ERROR) - is the URL reachable from the Chromecast?'));
          });
          return player.load({ contentId: url, contentType, streamType: 'BUFFERED' }, { autoplay: true }, (loadErr) => {
            if (loadErr) finish(loadErr);
            else if (onStarted) onStarted();
          });
        });
      };

      if (typeof volume === 'number') {
        client.setVolume({ level: clamp(volume), muted: false }, (err) => {
          if (err) return finish(err);
          return launch();
        });
      } else {
        launch();
      }
    });
  });
}

/**
 * Sets only the volume (0..1) of the Chromecast.
 */
function setVolume({ host, volume }) {
  return new Promise((resolve, reject) => {
    const client = new Client();
    let finished = false;
    const finish = (err) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      try { client.close(); } catch (e) { /* ignore */ }
      if (err) reject(err); else resolve();
    };
    const timer = setTimeout(() => finish(new Error('Chromecast connection timeout')), 15000);
    client.on('error', finish);
    client.connect({ host }, () => {
      client.setVolume({ level: clamp(volume), muted: false }, (err) => finish(err));
    });
  });
}

module.exports = { play, setVolume };
