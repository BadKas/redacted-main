const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const logs = require('../functions/subFunctions/error.js');
const { sequelize, sequelizeInit } = require("../bd/sequelizeInit.js");

let tableConstant;

// Инициализация моделей
(async () => {
    await sequelizeInit();
    ({ tableConstant } = sequelize.models);
})();

module.exports = {
    data: new SlashCommandBuilder()
        .setName('редактировать-настройки')
        .setDescription('Редактирование настроек бота | Admin')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addStringOption(option =>
            option.setName('параметр')
                .setDescription('Параметр настроек для поиска')
                .setAutocomplete(true)
                .setRequired(true))
        .addStringOption(option =>
            option.setName('значение')
                .setDescription('Значение параметра')
                .setRequired(true)),

    async autocomplete(interaction) {

        const settings = await tableConstant.findAll();
        const choices = settings.map(setting => setting.NameConst);
        const focusedValue = interaction.options.getFocused();
        const filtered = choices.filter(choice => choice.toLowerCase().startsWith(focusedValue.toLowerCase()));

        await interaction.respond(filtered.map(name => ({ name, value: name })));
    },

    async execute(interaction) {

        const param = interaction.options.getString('параметр');
        const value = interaction.options.getString('значение');

        const [affectedRows] = await tableConstant.update(
            { ValueConst: value },
            { where: { NameConst: param } }
        );

        const replyText = affectedRows > 0
            ? `✅ Параметр **${param}** успешно изменён на \`${value}\`.`
            : `⚠️ Параметр **${param}** не найден.`;

        await interaction.reply({
            content: replyText,
            flags: MessageFlags.Ephemeral
        });
    }
};
