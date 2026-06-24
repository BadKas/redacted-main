const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { sequelize, sequelizeInit } = require('../bd/sequelizeInit');
const supportFunctions = require('../functions/subFunctions/sub.js');
const { parseMembershipId, getUserInfo } = require('../functions/integrations/bungie/bungieApi.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('связать-bungie')
    .setDescription('Добавить или обновить информацию профиля Bungie.net')
    .addStringOption(opt =>
      opt.setName('ссылка')
        .setDescription('Ссылка на профиль bungie.net')
        .setRequired(true)
    ),
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const link = interaction.options.getString('ссылка');
    const bungieNetId = parseMembershipId(link);
    if (!bungieNetId) {
      return interaction.editReply({ content: 'Неверная ссылка на bungie.net.', flags: MessageFlags.Ephemeral });
    }

    await sequelizeInit();
    const { RavenUsers, UsersBNG } = sequelize.models;

    const exists = await RavenUsers.findByPk(interaction.user.id);
    if (!exists) {
      return interaction.editReply({ content: 'Вы не зарегистрированы. Обратитесь к администраторам.', flags: MessageFlags.Ephemeral });
    }

    const info = await getUserInfo(bungieNetId);
    const membershipId = info.membershipId || bungieNetId;
    const uniqueName = info.bungieNetUser?.uniqueName || membershipId;
    const updatedAt = supportFunctions.function_date();

    const row = await UsersBNG.findByPk(interaction.user.id);
    if (row) {
      row.membershipId = membershipId;
      row.uniqueName = uniqueName;
      row.updatedAt = updatedAt;
      await row.save();
    } else {
      await UsersBNG.create({
        discordId: interaction.user.id,
        membershipId,
        uniqueName,
        updatedAt
      });
    }

    return interaction.editReply({ content: 'Данные Bungie профиля сохранены.', flags: MessageFlags.Ephemeral });
  }
};
