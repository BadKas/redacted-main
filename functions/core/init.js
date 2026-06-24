const { EmbedBuilder } = require('discord.js');
const config = require('../../config.json');
const { sequelize, sequelizeInit } = require('../../bd/sequelizeInit');

module.exports.GuildMemberAdd = async (GuildMember) => {
  await sequelizeInit();
  const Blacklist = sequelize.models.Blacklist;
  // Используем правильное имя переменной
  const bl = await Blacklist.findOne({ where: { discordId: GuildMember.id } });
  if (bl) {
    try {
      // Канал для модерации
      const modChannel = await GuildMember.guild.channels.fetch(config.modChannel);

      // Отправляем уведомление
      const embed = new EmbedBuilder()
        .setTitle('🚫 Внимание! Пользователь из черного списка')
        .setColor(0xff2222)
        .addFields(
          { name: 'Пользователь', value: `<@${GuildMember.id}>`, inline: true },
          { name: 'Discord ID', value: `\`${GuildMember.id}\``, inline: true },
          { name: 'Membership ID', value: bl.membershipId ? `\`${bl.membershipId}\`` : '—', inline: true },
          { name: 'Причина', value: bl.reason ? bl.reason : 'Не указана', inline: false }
        )
        .setTimestamp();

      await modChannel.send({ embeds: [embed] });

      // (Опционально) Выдаём роль или кикаем:
      await GuildMember.roles.set([config.guestRole], 'Пользователь из черного списка');
      // или кикнуть:
      // await GuildMember.kick('Пользователь из черного списка');
    } catch (error) {
      console.error('Ошибка при уведомлении о черном списке:', error);
    }
  }
};