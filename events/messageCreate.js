const { Events, ChannelType } = require('discord.js');

const init = require('../functions/core/init.js');
const error = require('../functions/subFunctions/error.js');
const security = require('../functions/security/security.js');
const rl = require('../utils/rateLimiter.js');

const ai = require('../functions/integrations/ollama/ollamaService.js');

module.exports = {
    name: Events.MessageCreate,
    async execute(message) {
        /*
        
        КУПЛЮ VDS С БОЛЬШЕЙ ОЗУ И ЗАПУЩУ НОРМАЛЬНУЮ МОДЕЛЬ

        // Игнорируем сообщения от ботов
        if (message.author.bot) return;

        // === 1) Триггер на упоминание ИИ =====================
        const isMention = message.mentions.has(message.client.user);
        const aiPrefixUsed = message.content.startsWith('!ai ') ||
            message.content.startsWith('?ai ');
        if (isMention || aiPrefixUsed) {
            if (!rl.allow(message.author.id)) {
                return message.reply('⚠️ Страж, твой лимит обращений к ядру исчерпан. Обратись позже.');
            }

            try {
                // срежем префикс/упоминания из текста
                const cleaned = message.content
                    .replace(/<@!?\\d+>/g, '')      // убираем тэг бота
                    .replace(/^(!ai |\\?ai )/i, '')
                    .trim() || 'Привет';

                const reply = await ai.generateReply(cleaned);

                await message.reply(reply);
            } catch (err) {
                console.error('AI-reply error:', err);
                await message.reply('⚠️ Сбой подсистемы ответа.');
            }
            return; // AI-ветка отработала, дальше не идём
        }

        await security.handleMessage(message);

        // Проверка: сообщение пришло из ЛС (DM)
        if (message.channel.type === ChannelType.DM) {
            console.log(`Получено ЛС от ${message.author.tag}: ${message.content}`);

            // (опционально) Проверка доступа, если нужно
        }*/
    }
        
};
