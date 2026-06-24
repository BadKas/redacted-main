const config = require('../../config.json');

module.exports.accessSettingsCheckPermission = async function (user) {
    const guild = await user.client.guilds.fetch(config.guildId);
    const member = await guild.members.fetch(user.id);

    const hasPermission = member.roles.cache.some(role =>
        config.allowedRoleIds.includes(role.id)
    );

    return hasPermission;
};
