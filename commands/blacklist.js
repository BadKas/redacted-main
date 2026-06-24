const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('черный-список')
    .setDescription('Управление чёрным списком')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption(opt =>
      opt.setName('action')
        .setDescription('Выберите действие')
        .setRequired(true)
        .addChoices(
          { name: 'добавить', value: 'добавить' },
          { name: 'удалить', value: 'удалить' },
          { name: 'инфо', value: 'инфо' },
          { name: 'список', value: 'список' },
        )
    )
    .addStringOption(opt =>
      opt.setName('discordid')
        .setDescription('Discord ID пользователя')
        .setRequired(false)
    )
    .addStringOption(opt =>
      opt.setName('membershipid')
        .setDescription('Membership ID (Destiny 2)')
        .setRequired(false)
    )
    .addStringOption(opt =>
      opt.setName('причина')
        .setDescription('Причина')
        .setRequired(false)
    ),

  async execute(interaction) {
    await require('../functions/moduls/blacklistHandler')(interaction);
  }
};
