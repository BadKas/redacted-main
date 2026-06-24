const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { sequelize, sequelizeInit } = require('../bd/sequelizeInit');
const config = require('../config.json');
const { addPunishment, RULES, parseRuleNumbers } = require('../functions/core/warnRoles');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('предупреждение')
    .setDescription('Выдать предупреждение пользователю')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setDMPermission(false)
    .addUserOption(opt =>
      opt.setName('user')
        .setDescription('Нарушивший пользователь')
        .setRequired(true)
    )
    .addStringOption(opt =>
      opt.setName('rule')
        .setDescription('Номер правила')
        .setRequired(true)
    )
    .addStringOption(opt =>
      opt.setName('comment')
        .setDescription('Комментарий')
        .setRequired(false)
    ),

  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    await sequelizeInit();
    const { Warn } = sequelize.models;

    const user = interaction.options.getUser('user');
    const ruleInput = interaction.options.getString('rule');
    const ruleNumbers = parseRuleNumbers(ruleInput);
    const comment = interaction.options.getString('comment') || '';

    const warn = await Warn.create({
      discordId: user.id,
      rule: ruleInput,
      comment,
      moderatorId: interaction.user.id,
      createdAt: new Date(),
    });

    const count = await Warn.count({ where: { discordId: user.id } });

    for (const num of ruleNumbers) {
      await addPunishment(interaction.client, user.id, num, warn.id);
    }

    const ruleDesc = ruleNumbers.map(n => {
      const info = RULES[n];
      return info ? `${n} — ${info.name}` : String(n);
    }).join('\n');

    const embed = new EmbedBuilder()
      .setTitle('⚠️ Новое предупреждение')
      .addFields(
        { name: 'Пользователь', value: `<@${user.id}> (${user.id})` },
        { name: 'Правило', value: ruleDesc, inline: false },
        { name: 'Комментарий', value: comment || '—', inline: false },
        { name: 'Модератор', value: `<@${interaction.user.id}>`, inline: true },
        { name: 'Всего предупреждений', value: count.toString(), inline: true }
      )
      .setTimestamp();

    const row = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder()
          .setCustomId(`warn_add_${user.id}`)
          .setLabel('Добавить')
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId(`warn_remove_${user.id}`)
          .setLabel('Очистить')
          .setStyle(ButtonStyle.Danger)
      );

    const modChannel = await interaction.client.channels.fetch(config.modChannel);
    const modMessage = await modChannel.send({ embeds: [embed], components: [row] });
    warn.messageId = modMessage.id;
    await warn.save();

    await interaction.editReply({ content: 'Предупреждение выдано.', flags: MessageFlags.Ephemeral });
  }
};
