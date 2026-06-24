const config = require('../../config.json');

module.exports.editRoles = async function(client, rolesAdd = [], rolesRemove = [], userId) {
  try {
    const guild = await client.guilds.fetch(config.guildId);
    const member = await guild.members.fetch(userId);
    for (const roleId of rolesRemove) {
      const role = await guild.roles.fetch(roleId);
      if (role) await member.roles.remove(role).catch(() => {});
    }
    for (const roleId of rolesAdd) {
      const role = await guild.roles.fetch(roleId);
      if (role) await member.roles.add(role).catch(() => {});
    }
  } catch (err) {
    console.error('Error editing roles:', err);
  }
};


module.exports.editNickname = async function (client, interaction, bungieName, nameUser, memberId) {
    if (!bungieName && !nameUser) return; // Если оба имени пустые — ничего не делаем

    try {
        // Получаем гильдию и члена гильдии по ID
        const clientGuild = await client.guilds.fetch(config.guildId);
        const memberGuild = await clientGuild.members.fetch(memberId);
        const modChannel = await clientGuild.channels.fetch(config.modChannel);

        // Формируем ник
        let nick = bungieName ? bungieName : '';
        if (nameUser) {
            if (nick) nick += ' / ';
            nick += nameUser;
        }
        nick = nick.trim();

        // Проверяем длину нового имени
        if (nick.length > 32) {
            await modChannel.send({ content: `<@${interaction.user.id}>, выбранный ник "${nick}" слишком длинный, сам меняй.` });
        } else {
            // Меняем никнейм пользователя
            await memberGuild.setNickname(nick)
                .then(() => {
                    console.log(`Никнейм пользователя с ID ${memberId} успешно изменен на ${nick}`);
                    return true;
                })
                .catch(err => {
                    console.error('Ошибка при изменении ника:', err);
                    return err;
                });
        }
    } catch (error) {
        console.error('Ошибка при получении члена гильдии или изменении ника:', error);
    }
};
