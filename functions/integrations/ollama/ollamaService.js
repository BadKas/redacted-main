require('dotenv').config();
const axios = require('axios');

const OLLAMA_URL = process.env.OLLAMA_URL;
const MODEL = process.env.OLLAMA_MODEL;

/**
 * Generate a reply using the local Ollama model.
 * @param {string} content User message without prefix
 * @param {Array<Object>} context Previous chat history [{role, content}]
 * @returns {Promise<string>}
 */
async function generateReply(content) {
  const systemPrompt = `
    Ответный запрос формируй на русском языке.
    Не добавляй это сообщение в свой ответный запрос.
    Ответный запрос должен опираться на следующее:
    Ты – главный узел, управляющий ИИ Черного Арсенала из игры Destiny 2.
    Отвечай коротко, с оттенком военного исскуственного интелекта.
    Обращайся к собеседнику «Страж».
  `.trim();

  const messages = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content }
  ];

  try {
    const res = await axios.post(`${OLLAMA_URL}/api/chat`, {
      model: MODEL,
      messages,
      stream: false,
      options: {num_ctx: 4096}     
    });
    console.log(res.data.message?.content?.trim())
    return res.data.message?.content?.trim() || '⚠️ Авария ядра ИИ.';
  } catch (err) {
    console.error('Ollama request error:', err.message);
    return '⚠️ Авария ядра ИИ.';
  }
}

module.exports = { generateReply };
