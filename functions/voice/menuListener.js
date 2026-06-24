const { AudioPlayerStatus } = require('@discordjs/voice');
const { speak } = require('./ttsService');
const { attachWakeWord } = require('./wakeWordListener');
const { joinChannel, startAmbient, stopAmbient, leaveChannel } = require('./ambientService');

/**
 * Инициализирует голосовое меню: слушает ключевую фразу "распутин меню"
 * и предлагает опции, затем ждёт цифру и запускает соответствующий обработчик.
 * @param {import('@discordjs/voice').VoiceConnection} conn
 * @param {import('discord.js').Guild} guild
 */
async function attachMenuListener(conn, guild) {
  // Сначала вешаем базовый wake-word
  await attachWakeWord(conn, guild);

  const receiver = conn.receiver;
  receiver.speaking.on('end', async (userId) => {
    // После любого utterance проверим финальное распознавание
    const lastText = conn.lastRecognized && conn.lastRecognized[userId];
    if (lastText && /меню/i.test(lastText)) {
      // 1. Читаем опции
      const menu = 'Страж, ожидаю запрос: ';
      await speak({ guild, channelId: conn.joinConfig.channelId, text: menu, disconnect: false });

      // 2. Ждём следующего utterance
      const collector = receiver.subscribe(userId, { end: { behavior: 'silence', duration: 1000 } });
      const prism = require('prism-media');
      const decoder = new prism.opus.Decoder({ rate: 16000, channels: 1, frameSize: 960 });
      collector.pipe(decoder);

      // Распознаём выбор
      const vosk = require('vosk');
      const model = new vosk.Model('models/vosk/ru');
      const recog = new vosk.Recognizer({ model, sampleRate: 16000 });
      decoder.on('data', chunk => recog.acceptWaveform(chunk));
      decoder.on('end', async () => {
        const result = recog.finalResult();
        const choice = (typeof result === 'object' ? result.text : JSON.parse(result).text).trim();
        const vc = interaction.member.voice.channel;
        // Обработка выбора
        if (/|1/.test(choice)) {//
          startAmbient(guild, vc.id, 'assets/ost/journey.mp3');
        } else if (/|2/.test(choice)) {//
          stopAmbient();
        } else if (/|3/.test(choice)) {//
          // вызвать статистику
        } else {
          await speak({ guild, channelId: conn.joinConfig.channelId, text: 'Запрос некорректен. Повторите запрос.', disconnect: false });
        }
        recog.free();
        decoder.destroy();
      });
    }
  });
}

module.exports = { attachMenuListener };