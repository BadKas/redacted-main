const { EmbedBuilder } = require('discord.js');
const { sequelize, sequelizeInit } = require('../../bd/sequelizeInit');
const config = require('../../config.json');

module.exports.weeklyVoiceReport = async function(bot) {
  try {
    await sequelizeInit();
    const { registerVoice } = sequelize.models;
    const records = await registerVoice.findAll();
    if (!records.length) return;

    const guild = await bot.guilds.fetch(config.guildId);
    const channel = await guild.channels.fetch(config.modChannel);

    const lines = [];
    for (const rec of records) {
      let name = `<@${rec.discordId}>`;
      try {
        const member = await guild.members.fetch(rec.discordId);
        name = member.user.tag;
      } catch {}
      const hours = (rec.registerTime || 0) / 3600;
      lines.push(`${name} — ${hours.toFixed(2)} ч`);
    }

    const embed = new EmbedBuilder()
      .setTitle('Отчёт по голосовым каналам')
      .setDescription(lines.join('\n'))
      .setTimestamp();

    await channel.send({ embeds: [embed] });
    await registerVoice.update({ registerTime: 0 }, { where: {} });
  } catch (err) {
    console.error('Ошибка при отправке отчёта по голосу:', err);
  }
};
