const { getVoiceConnection } = require('@discordjs/voice');
const prism = require('prism-media');
const vosk = require('vosk');
const path = require('path');
const { speak } = require('./ttsService');
const { getWeeklyReport } = require('../integrations/bungie/statsService');
const { buildVoiceReport } = require('./reportBuilder');
const { sequelizeInit, sequelize } = require('../../bd/sequelizeInit');

// Инициализация Vosk
vosk.setLogLevel(0);
const modelPath = path.resolve(__dirname, '../../models/vosk/ru');
const model = new vosk.Model(modelPath);
const SAMPLE_RATE = 16000;

// Кеш для активных распознаваний
const active = new Map();

/**
 * Нормализует возможный пропуск первой буквы.
 */
function normalizeWakeWord(text) {
  return text.replace(/\bоманда/giu, 'команда');
}

/**
 * Обработка создания отчета и вызов TTS
 */
async function processReport(conn, discordId, guild) {
  try {
    const link = await sequelize.models.UsersBNG.findByPk(discordId);
    let phrase;
    if (!link) {
      phrase = 'Связь с Bungie профилем не найдена.';
    } else {
      const data = await getWeeklyReport(link.membershipType, link.membershipId);
      phrase = data ? buildVoiceReport(data) : 'Нет данных для отчёта.';
    }
    // Озвучиваем без отключения
    await speak({ guild, channelId: conn.joinConfig.channelId, text: phrase, disconnect: false });
  } catch (err) {
    console.error('[WakeWord] processReport error:', err);
  }
}

/**
 * Прикрепляет слушатель wake-word к voice-соединению.
 */
async function attachWakeWord(conn, guild) {
  await sequelizeInit();
  const { UsersBNG } = sequelize.models;
  const receiver = conn.receiver;

  receiver.speaking.on('start', (discordId) => {
    console.log(`[WakeWord] USER ${discordId} START speaking`);
    if (active.has(discordId)) return;

    const opusStream = receiver.subscribe(discordId, { end: { behavior: 'silence', duration: 800 } });
    opusStream.on('error', err => console.error(`[WakeWord] opusStream error for ${discordId}:`, err));

    const decoder = new prism.opus.Decoder({ rate: SAMPLE_RATE, channels: 1, frameSize: 960 });
    decoder.on('error', err => console.error(`[WakeWord] decoder error for ${discordId}:`, err));

    const recognizer = new vosk.Recognizer({ model, sampleRate: SAMPLE_RATE });
    active.set(discordId, { recognizer, decoder, opusStream });

    opusStream.pipe(decoder).on('data', (chunk) => {
      const entry = active.get(discordId);
      if (!entry) return;
      try {
        entry.recognizer.acceptWaveform(chunk);
      } catch (err) {
        console.error('[WakeWord] recognition error:', err);
      }
    });
  });

  receiver.speaking.on('end', async (discordId) => {
    console.log(`[WakeWord] USER ${discordId} STOP speaking`);
    const entry = active.get(discordId);
    if (!entry) return;

    try {
      const resultObj = entry.recognizer.finalResult();
      let final = '';
      if (typeof resultObj === 'string') {
        try {
          final = JSON.parse(resultObj).text || '';
        } catch (e) {
          console.error('[WakeWord] JSON parse error on finalResult:', e);
        }
      } else if (typeof resultObj === 'object' && resultObj) {
        final = resultObj.text || '';
      }
      final = normalizeWakeWord(final);
      console.log(`[WakeWord] Final on end: "${final}" from ${discordId}`);
      if (final.toLowerCase().includes('команда') && final.toLowerCase().includes('доклад')) {
        await processReport(conn, discordId, guild);
      }
    } catch (err) {
      console.error('[WakeWord] finalResult error:', err);
    } finally {
      entry.recognizer.free();
      entry.decoder.destroy();
      entry.opusStream.destroy();
      active.delete(discordId);
    }
  });
}

module.exports = { attachWakeWord };