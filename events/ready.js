const { Events, ActivityType } = require('discord.js');
const cron = require('node-cron');
const trainee = require('../functions/core/trainee');
const { weeklyVoiceReport } = require('../functions/core/voiceReport');
const warnRoles = require('../functions/core/warnRoles');

module.exports = {
    name: Events.ClientReady,
    once: true,
    async execute(bot) {
        console.log(`✅ Бот запущен как ${bot.user.tag}`);

        const statuses = [
            { name: 'Инициализация.', type: ActivityType.Custom },
            { name: 'Инициализация..', type: ActivityType.Custom },
            { name: 'Инициализация...', type: ActivityType.Custom },
            { name: 'redacted', type: ActivityType.Custom },
            { name: 'Инициализация....', type: ActivityType.Custom },
        ];

        let index = 0;

        const updateStatus = () => {
            const status = statuses[index];
            bot.user.setPresence({
                activities: [{ name: status.name, type: status.type }],
                status: 'dnd', // Возможные статусы: 'online', 'idle', 'dnd', 'invisible'
            });
            index = (index + 1) % statuses.length;
        };

        updateStatus(); // Установим сразу после запуска
        setInterval(updateStatus, 10_000); // Менять статус каждые 10 секунд

        // Каждый день в 12:00 0 12 * * *
        cron.schedule('54 23 * * *', () => {//54 23 * * *
          trainee.processTrainees(bot);
        });

        // Еженедельный отчёт по времени в голосовых
        cron.schedule('0 20 * * 2', () => {
          weeklyVoiceReport(bot);
        }, { timezone: 'Europe/Moscow' });

        warnRoles.schedule(bot);
    },};