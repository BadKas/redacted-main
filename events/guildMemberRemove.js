const { Events } = require('discord.js');
const init = require('../functions/core/init.js');
const error = require('../functions/subFunctions/error.js');
const { sequelize, sequelizeInit } = require("../bd/sequelizeInit.js");

let RavenUsers, UsersBNG, registerVoice;

// Инициализация моделей
(async () => {
    await sequelizeInit();
    ({ RavenUsers, UsersBNG, registerVoice } = sequelize.models);
})();

module.exports = {
    name: Events.GuildMemberRemove,
    async execute(GuildMember) {

        try {
            const userRaven = await RavenUsers.findOne({ where: { discordId: GuildMember.id } });
            if (userRaven) {
                await RavenUsers.destroy({ where: { discordId: GuildMember.id } });
            }
        } catch (err) {
            console.error("Ошибка при удалении из RavenUsers:", err);
        }

        try {
            const userBNG = await UsersBNG.findOne({ where: { discordId: GuildMember.id } });
            if (userBNG) {
                await UsersBNG.destroy({ where: { discordId: GuildMember.id } });
            }
        } catch (err) {
            console.error("Ошибка при удалении из UsersBNG:", err);
        }

        try {
            const userVoice = await registerVoice.findOne({ where: { discordId: GuildMember.id } });
            if (userVoice) {
                await registerVoice.destroy({ where: { discordId: GuildMember.id } });
            }
        } catch (err) {
            console.error("Ошибка при удалении из registerVoice:", err);
        }
    }
};
