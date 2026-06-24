const { EmbedBuilder, MessageFlags } = require('discord.js');
const { sequelize, sequelizeInit } = require('../../bd/sequelizeInit');

const PAGE_SIZE = 10; // Сколько пользователей показывать за раз

module.exports = async function (interaction) {
    await sequelizeInit();
    const Blacklist = sequelize.models.Blacklist;
    const action = interaction.options.getString('action');

    if (action === 'добавить') {
        const discordId = interaction.options.getString('discordid');
        const membershipId = interaction.options.getString('membershipid');
        const reason = interaction.options.getString('причина') || 'Без причины';

        if (!discordId) {
            return interaction.reply({
                content: 'Укажите Discord ID пользователя.',
                flags: MessageFlags.Ephemeral
            });
        }

        await Blacklist.create({
            discordId,
            membershipId,
            reason,
            moderatorId: interaction.user.id,
            createdAt: new Date()
        });
        return interaction.reply({
            content: `Пользователь <@${discordId}> (${discordId}) добавлен в чёрный список.`,
            flags: MessageFlags.Ephemeral
        });
    }

    if (action === 'удалить') {
        const discordId = interaction.options.getString('discordid');
        const membershipId = interaction.options.getString('membershipid');

        if (!discordId && !membershipId) {
            return interaction.reply({
                content: 'Укажите Discord ID или Membership ID для удаления.',
                flags: MessageFlags.Ephemeral
            });
        }
        const where = {};
        if (discordId) where.discordId = discordId;
        if (membershipId) where.membershipId = membershipId;
        const n = await Blacklist.destroy({ where });
        if (n) {
            return interaction.reply({
                content: 'Пользователь удалён из чёрного списка.',
                flags: MessageFlags.Ephemeral
            });
        } else {
            return interaction.reply({
                content: 'Пользователь не найден в чёрном списке.',
                flags: MessageFlags.Ephemeral
            });
        }
    }

    if (action === 'инфо') {
        const discordId = interaction.options.getString('discordid');
        const membershipId = interaction.options.getString('membershipid');

        if (!discordId && !membershipId) {
            return interaction.reply({
                content: 'Укажите Discord ID или Membership ID.',
                flags: MessageFlags.Ephemeral
            });
        }
        const where = {};
        if (discordId) where.discordId = discordId;
        if (membershipId) where.membershipId = membershipId;
        const entry = await Blacklist.findOne({ where });
        if (!entry) {
            return interaction.reply({
                content: 'Пользователь не найден в чёрном списке.',
                flags: MessageFlags.Ephemeral
            });
        }
        return interaction.reply({
            embeds: [
                new EmbedBuilder()
                    .setTitle('Информация о пользователе в чёрном списке')
                    .addFields(
                        { name: 'Discord', value: `<@${entry.discordId}> (${entry.discordId})`, inline: true },
                        { name: 'Membership ID', value: entry.membershipId || '-', inline: true },
                        { name: 'Причина', value: entry.reason || '-', inline: false },
                        { name: 'Добавил', value: `<@${entry.moderatorId}>`, inline: true },
                        { name: 'Дата', value: `<t:${Math.floor(new Date(entry.createdAt).getTime() / 1000)}:f>`, inline: true }
                    )
            ],
            flags: MessageFlags.Ephemeral
        });
    }

    if (action === 'список') {
        const users = await Blacklist.findAll({ order: [['createdAt', 'DESC']], limit: PAGE_SIZE });
        if (!users || users.length === 0) {
            return interaction.reply({
                content: 'Чёрный список пуст.',
                flags: MessageFlags.Ephemeral
            });
        }

        const embed = new EmbedBuilder()
            .setTitle('🛑 Чёрный список')
            .setDescription(
                users.map((u, idx) =>
                    `**${idx + 1}.** <@${u.discordId}>  \`${u.discordId}\``
                    + (u.membershipId ? ` | \`${u.membershipId}\`` : '')
                    + `\n> Причина: ${u.reason ? u.reason.substring(0, 64) : '—'}`
                ).join('\n\n')
            )
            .setColor(0x992D22)
            .setFooter({ text: `Показано последних ${users.length} записей` });

        return interaction.reply({
            embeds: [embed],
            flags: MessageFlags.Ephemeral
        });
    }

    return interaction.reply({
        content: 'Неизвестное действие.',
        flags: MessageFlags.Ephemeral
    });
};
