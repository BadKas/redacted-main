const { Events } = require('discord.js');
const { sequelize, sequelizeInit } = require("../bd/sequelizeInit.js");
const config = require('../config.json');  // Импорт конфигурации

let registerVoice;

// Инициализация моделей
(async () => {
    await sequelizeInit();
    ({ registerVoice } = sequelize.models);
})();

const intervals = new Map();

module.exports = {
    name: Events.VoiceStateUpdate,
    async execute(oldState, newState) {
        // Проверка, что событие пришло с правильного сервера
        if (newState.guild.id !== config.guildId) return;

        const userId = newState.member?.user?.id || oldState.member?.user?.id;
        if (!userId) return;

        const leftChannel = oldState.channelId && !newState.channelId;
        const joinedChannel = !oldState.channelId && newState.channelId;
        const movedChannel = oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId;

        if (joinedChannel) {
            intervals.set(userId, Date.now());
        }

        if (leftChannel) {
            const joinTime = intervals.get(userId);
            if (!joinTime) return;

            const userSeconds = Math.round((Date.now() - joinTime) / 1000);
            if (userSeconds <= 0) return;

            try {
                const [record, created] = await registerVoice.findOrCreate({
                    where: { discordId: userId },
                    defaults: { registerTime: 0 },
                });

                await record.increment({ registerTime: userSeconds });
                await record.increment({ registerTotalTime: userSeconds });
            } catch (error) {
                console.error("Ошибка при обновлении времени:", error);
            }

            intervals.delete(userId);
        }

        if (movedChannel) {
            const joinTime = intervals.get(userId);
            if (joinTime) {
                const userSeconds = Math.round((Date.now() - joinTime) / 1000);
                if (userSeconds > 0) {
                    try {
                        const [record] = await registerVoice.findOrCreate({
                            where: { discordId: userId },
                            defaults: { registerTime: 0 },
                        });

                        await record.increment({ registerTime: userSeconds });
                        await record.increment({ registerTotalTime: userSeconds });
                    } catch (error) {
                        console.error("Ошибка при обновлении времени (перемещение):", error);
                    }
                }
            }

            intervals.set(userId, Date.now());
        }
    }
};
