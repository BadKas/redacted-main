const {
  createAudioPlayer,
  createAudioResource,
  joinVoiceChannel,
  StreamType,
  AudioPlayerStatus,
  VoiceConnectionStatus,
  getVoiceConnection,
} = require('@discordjs/voice');
const fs = require('fs');
const { attachWakeWord } = require('./wakeWordListener');
const { attachMenuListener } = require('./menuListener.js');

let ambientConn, ambientPlayer;
let isAmbientPlaying = false;

/**
 * Подключается к каналу и вешает wake-word, но музыку не включает.
 */
function joinChannel(guild, channelId) {
  if (ambientConn) return;
  ambientConn = joinVoiceChannel({
    channelId,
    guildId: guild.id,
    adapterCreator: guild.voiceAdapterCreator,
    selfDeaf: false,
  });
  ambientConn.once(VoiceConnectionStatus.Ready, () => {
    console.log('[WakeWord] Слушаю');
    //attachWakeWord(ambientConn, guild).catch(console.error);
    attachMenuListener(ambientConn, guild);
  });
}

/**
 * Запускает зацикленный трек.
 */
function startAmbient(guild, channelId, filePath) {
  if (!ambientConn) {
    joinChannel(guild, channelId);
  }
  isAmbientPlaying = true;

  if (!ambientPlayer) {
    ambientPlayer = createAudioPlayer();
    ambientConn.subscribe(ambientPlayer);
  }

  const playOnce = () => {
    const stream = fs.createReadStream(filePath);
    const resource = createAudioResource(stream, { inputType: StreamType.Arbitrary, inlineVolume: true });
    resource.volume.setVolume(0.05);
    ambientPlayer.play(resource);
    ambientPlayer.once(AudioPlayerStatus.Idle, () => {
      stream.close();
      if (isAmbientPlaying) playOnce();
    });
  };

  playOnce();
}

/**
 * Останавливает эмбиент, оставаясь в канале.
 */
function stopAmbient() {
  isAmbientPlaying = false;
  if (ambientPlayer) {
    ambientPlayer.stop();
    ambientPlayer = null;
  }
}

/**
 * Полностью выключает эмбиент и выходит из канала.
 */
function leaveChannel() {
  stopAmbient();
  if (ambientConn) {
    ambientConn.destroy();
    ambientConn = null;
  }
}

module.exports = { joinChannel, startAmbient, stopAmbient, leaveChannel };