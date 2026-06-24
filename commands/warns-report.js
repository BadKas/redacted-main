const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const dayjs = require('dayjs');
const { sequelize, sequelizeInit } = require('../bd/sequelizeInit');

const reports = {
  warns: {
    name: 'Предупреждения',
    handler: async (interaction) => {
      const { Warn } = sequelize.models;
      const user = interaction.options.getUser('user');
      const rows = await Warn.findAll({
        where: user ? { discordId: user.id } : {},
        order: [['createdAt', 'DESC']],
      });
      if (!rows.length) {
        return interaction.reply({ content: 'Нет предупреждений.', flags: MessageFlags.Ephemeral });
      }
      const lines = rows.map(r => {
        const date = dayjs(r.createdAt).format('DD.MM.YYYY');
        return `<@${r.discordId}> — ${r.rule} — ${date}`;
      });
      return interaction.reply({ content: lines.join('\n'), flags: MessageFlags.Ephemeral });
    }
  },
  trainees_active: {
    name: 'Стажеры (active)',
    handler: async (interaction) => {
      const { Trainee } = sequelize.models;
      const rows = await Trainee.findAll({ where: { status: 'active' } });
      if (!rows.length) {
        return interaction.reply({ content: 'Стажеры со статусом active не найдены.', flags: MessageFlags.Ephemeral });
      }
      const lines = await Promise.all(rows.map(async r => {
        let username;
        try {
          const user = await interaction.client.users.fetch(r.discordId);
          username = user.tag;
        } catch {
          username = `<@${r.discordId}>`;
        }
        return `${username} — ${dayjs(r.startedAt).format('DD.MM.YYYY')}`;
      }));
      return interaction.reply({ content: lines.join('\n'), flags: MessageFlags.Ephemeral });
    }
  },
  trainees_failed: {
    name: 'Стажеры (failed)',
    handler: async (interaction) => {
      const { Trainee } = sequelize.models;
      const rows = await Trainee.findAll({ where: { status: 'failed' } });
      if (!rows.length) {
        return interaction.reply({ content: 'Стажеры со статусом failed не найдены.', flags: MessageFlags.Ephemeral });
      }
      const lines = await Promise.all(rows.map(async r => {
        let username;
        try {
          const user = await interaction.client.users.fetch(r.discordId);
          username = user.tag;
        } catch {
          username = `<@${r.discordId}>`;
        }
        const started = dayjs(r.startedAt).format('DD.MM.YYYY');
        const updated = dayjs(r.updatedAt).format('DD.MM.YYYY');
        const result = r.result || '-';
        return `${username} — ${started} — ${result} — ${updated}`;
      }));
      return interaction.reply({ content: lines.join('\n'), flags: MessageFlags.Ephemeral });
    }
  }
};

const data = new SlashCommandBuilder()
  .setName('отчеты')
  .setDescription('Различные административные отчеты')
  .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
  .setDMPermission(false)
  .addStringOption(option =>
    option.setName('type')
      .setDescription('Выберите тип отчета')
      .setRequired(true)
      .addChoices(
        ...Object.entries(reports).map(([key, { name }]) => ({ name, value: key }))
      )
  )
  .addUserOption(option =>
    option.setName('user')
      .setDescription('Пользователь для отчета по предупреждениям')
      .setRequired(false)
  );

module.exports = {
  data,
  async execute(interaction) {
    await sequelizeInit();

    const type = interaction.options.getString('type');
    const report = reports[type];
    if (!report) {
      return interaction.reply({ content: 'Неизвестный тип отчета.', flags: MessageFlags.Ephemeral });
    }

    try {
      await report.handler(interaction);
    } catch (err) {
      console.error('Report error:', err);
      await interaction.reply({ content: 'Ошибка при формировании отчета.', flags: MessageFlags.Ephemeral });
    }
  }
};
