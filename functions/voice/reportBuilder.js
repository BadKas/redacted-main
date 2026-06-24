/**
 * Формирует текст для TTS-репорта по метрикам.
 * @param {{kd:string,acc:number,matches:number}} data
 * @returns {string}
 */
function buildVoiceReport({ kd, acc, matches }) {
  return `За последние семь дней: Кэ-Ди ${kd}, точность ${acc} процентов, сыграно ${matches} матчей. Продолжай в том же духе, Страж.`;
}

module.exports = { buildVoiceReport };