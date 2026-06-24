// Команда "Инструменты администратора" с единым параметром-списком инструментов и минималистичным оформлением
const {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  EmbedBuilder,
  ButtonStyle,
  PermissionFlagsBits,
  MessageFlags
} = require('discord.js');
const logs = require('../functions/subFunctions/error.js');
const config = require('../config.json');
const { sequelize, sequelizeInit } = require('../bd/sequelizeInit.js');
const supportFunctions = require('../functions/subFunctions/sub.js');
const { Op } = require('sequelize');

// Поддержка разных вариантов ключа в config
const applicationChannel = config.applicationChannel;
if (!applicationChannel) {
  throw new Error('Конфигурация некорректна: не задан applicationChannel');
}

// Определение инструментов
const adminTools = {
  'resend_ticket': {
    name: 'Переотправить сообщение для подачи заявок',
    handler: async (interaction) => {
      const channel = await interaction.client.channels.fetch(applicationChannel);
      if (!channel) throw new Error(`Канал ${applicationChannel} не найден`);

      const content = [
        '# Создание заявки',
        '',
        '- С правилами сервера можно ознакомиться [здесь](https://discord.com/channels/1038312360118599690/1062288747581939812)'
      ].join('\n');

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setLabel('Заполнить заявление')
          .setStyle(ButtonStyle.Primary)
          .setCustomId('click_Ticket')
      );

      await channel.send({ content, components: [row] });
    }
  },
  'sync_mainrole': {
    name: 'Синхронизация базы с ролью mainRole',
    handler: async (interaction) => {
      await sequelizeInit();
      const { RavenUsers, registerVoice, UsersBNG, Whitelist } = sequelize.models;

      const guild = await interaction.client.guilds.fetch(config.guildId);
      const role = await guild.roles.fetch(config.mainRole);
      const memberIds = Array.from(role.members.keys());

      for (const id of memberIds) {
        if (!await RavenUsers.findByPk(id)) {
          await RavenUsers.create({
            discordId: id,
            status: '0',
            joinedat: supportFunctions.function_date(),
          });
        }
        if (!await registerVoice.findByPk(id)) {
          await registerVoice.create({
            discordId: id,
            registerTime: 0,
            updatedAt: supportFunctions.function_date(),
          });
        }
        if (!await UsersBNG.findByPk(id)) {
          await UsersBNG.create({
            discordId: id,
            membershipId: null,
            uniqueName: '',
            updatedAt: supportFunctions.function_date(),
          });
        }
      }

      const condition = { discordId: { [Op.notIn]: memberIds } };
      await RavenUsers.destroy({ where: condition });
      await registerVoice.destroy({ where: condition });
      await UsersBNG.destroy({ where: condition });
      await Whitelist.destroy({ where: condition });
    }
  },
};

// Создаём SlashCommand с выбором инструмента
const data = new SlashCommandBuilder()
  .setName('инструменты-администратора')
  .setDescription('Инструменты администратора')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .setDMPermission(false)
  .addStringOption(option =>
    option
      .setName('tool')
      .setDescription('Выберите инструмент')
      .setRequired(true)
      .addChoices(
        ...Object.entries(adminTools).map(([key, { name }]) => ({ name, value: key }))
      )
  );

module.exports = {
  data,
  async execute(interaction) {

    const toolKey = interaction.options.getString('tool');
    const tool = adminTools[toolKey];
    if (!tool) {
      return interaction.reply({ content: '⚠️ Неизвестный инструмент.', flags: MessageFlags.Ephemeral });
    }

    try {
      await tool.handler(interaction);
      return interaction.reply({ content: '✅ Инструмент применен.', flags: MessageFlags.Ephemeral });
    } catch (error) {
      logs.showError('ERROR', `Ошибка инструмента ${toolKey}: ${error.message}`);
      return interaction.reply({ content: '❌ Произошла ошибка при выполнении.', flags: MessageFlags.Ephemeral });
    }
  }
};
