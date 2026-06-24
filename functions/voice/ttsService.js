const { createAudioPlayer, createAudioResource, StreamType, NoSubscriberBehavior, joinVoiceChannel, AudioPlayerStatus, VoiceConnectionStatus, getVoiceConnection } = require('@discordjs/voice');
const googleTTS = require('google-tts-api');
const prism = require('prism-media');
const { setTimeout } = require('timers/promises');

// Map для аудиоплееров: guildId → AudioPlayer
const players = new Map();

function getPlayer(guildId) {
  if (players.has(guildId)) return players.get(guildId);
  const player = createAudioPlayer({ behavior: NoSubscriberBehavior.Play });
  players.set(guildId, player);
  return player;
}

/**
 * Озвучивает текст в голосовом канале.
 * @param {{guild: import('discord.js').Guild, channelId: string, text: string, lang?: string, slow?: boolean, disconnect?: boolean}} opts
 * @param {boolean} [opts.disconnect=false] — отключаться после воспроизведения.
 */
async function speak({ guild, channelId, text, lang = 'ru', slow = false, disconnect = false }) {
  // 1) Получаем или создаём соединение
  let conn = getVoiceConnection(guild.id);
  if (!conn) {
    const channel = await guild.channels.fetch(channelId);
    conn = joinVoiceChannel({
      channelId: channel.id,
      guildId: guild.id,
      adapterCreator: guild.voiceAdapterCreator,
      selfDeaf: false,
    });
    await Promise.race([
      new Promise(res => conn.once(VoiceConnectionStatus.Ready, res)),
      setTimeout(5000),
    ]);
  }

  // 2) Формируем аудиопоток из TTS
  const url = googleTTS.getAudioUrl(text, { lang, slow });
  const stream = new prism.FFmpeg({
    args: [
      '-reconnect', '1', '-reconnect_streamed', '1', '-reconnect_delay_max', '5',
      '-i', url,
      '-analyzeduration', '0', '-loglevel', '0',
      '-f', 's16le', '-ar', '48000', '-ac', '2',
    ],
  });

  // 3) Воспроизводим
  const resource = createAudioResource(stream, { inputType: StreamType.Raw });
  const player = getPlayer(guild.id);
  player.play(resource);
  conn.subscribe(player);

  // 4) Авто-отключение (только при disconnect=true)
  player.once(AudioPlayerStatus.Idle, () => {
    if (!disconnect) return;
    setTimeout(5000).then(() => {
      if (player.state.status === AudioPlayerStatus.Idle) {
        player.stop();
        conn.destroy();
        players.delete(guild.id);
      }
    });
  });
}

module.exports = { speak };
