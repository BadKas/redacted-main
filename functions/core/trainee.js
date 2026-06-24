const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, MessageFlags } = require('discord.js');
const { Op } = require("sequelize");
const dayjs = require("dayjs");
const config = require('../../config.json');
const { sequelize, sequelizeInit } = require('../../bd/sequelizeInit');
const { getUserInfo, getClanActivityCount, getClanMemberIds } = require('../integrations/bungie/bungieApi');
const MOD_CHANNEL = config.modChannel;
const CLAN_ID = config.clanBngid;

module.exports.interactionTrainee = async (interaction) => {
    try {
        await sequelizeInit();
        const { Trainee } = sequelize.models;
        const [_, action, discordId] = interaction.customId.split('_');
        const trainee = await Trainee.findOne({ where: { discordId } });
        if (!trainee) {
            return interaction.reply({ content: "Стажёр не найден.", flags: MessageFlags.Ephemeral });
        }

        // Статус и комментарий модератора (служебный, не для DM)
        if (action === 'approve') {
            trainee.status = 'completed';
            trainee.result = 'Success';
        } else if (action === 'reject') {
            trainee.status = 'failed';
            trainee.result = 'Failed';
        }
        trainee.comment = interaction.fields?.getTextInputValue('comment') || '';
        trainee.moderatorId = interaction.user.id;
        await trainee.save();

        // Удаляем сообщение заявки
        if (interaction.message && interaction.message.deletable !== false) {
            try { await interaction.message.delete(); } catch { /* не критично */ }
        }

        // Пытаемся найти пользователя на сервере
        let member = null;
        try {
            member = await interaction.guild.members.fetch(discordId);
        } catch { /* не найден на сервере */ }

        // Визуально оформленное DM embed
        if (member) {
            try {
                const embed = new EmbedBuilder()
                    .setColor(action === 'approve' ? 0x27ae60 : 0xe74c3c)
                    .setTitle(action === 'approve' ? '✅ Стажировка завершена' : '❌ Стажировка не пройдена')
                    .setDescription(
                        action === 'approve'
                            ? 'Поздравляем! Ваша стажировка в клане **RAVEN CORP** успешно завершена.\n\nВы стали полноценным участником клана!'
                            : 'К сожалению, ваша стажировка в клане **RAVEN CORP** завершена с результатом: **Отклонено**.\n\nЕсли вы хотите узнать подробности — обратитесь к модераторам.'
                    )
                    .setFooter({ text: 'RAVEN CORP • Destiny 2' })
                    .setTimestamp();
                await member.send({ embeds: [embed] });
            } catch {
                logs.showError('WARN', `Не удалось отправить DM пользователю ${discordId}`);
            }
        }

        // Если отклонён — кикаем пользователя
        if (action === 'reject' && member) {
            try {
                await member.kick('Стажировка не пройдена');
            } catch (err) {
                logs.showError(err, `Не удалось исключить пользователя ${discordId} с сервера`);
            }
        }

        await interaction.reply({ content: "Статус стажёра обновлен.", flags: MessageFlags.Ephemeral });

    } catch (err) {
        logs.showError(err, 'Ошибка interactionTrainee');
        if (interaction.replied || interaction.deferred) {
            await interaction.editReply({ content: "Произошла ошибка при обновлении статуса стажёра." });
        } else {
            await interaction.reply({ content: "Произошла ошибка при обновлении статуса стажёра.", flags: MessageFlags.Ephemeral });
        }
    }
};

module.exports.processTrainees = async (bot) => {
    (async () => {
        try {
            await sequelizeInit();
        } catch (err) {
            logs.showError(err, 'Ошибка инициализации БД');
        }
    })();
    const { registerVoice, Trainee } = sequelize.models;
    const monthAgo = dayjs().subtract(1, 'month').toDate();
    const trainees = await Trainee.findAll({
        where: { status: 'active', startedAt: { [Op.lte]: monthAgo } }
    });
    if (!trainees.length) return;

    // Получаем id всех соклановцев ОДИН раз
    const clanMemberIds = await getClanMemberIds(CLAN_ID);

    for (const t of trainees) {
        // Получаем membershipId и membershipType для стажёра
        let membershipId = t.membershipId;
        let membershipType = t.membershipType;
        // Если не сохранено — получаем через getUserInfo (рекомендуется сохранять в Trainee при создании!)
        if (!membershipId || !membershipType) {
            const info = await getUserInfo(t.bungieNetId);
            membershipId = info.membershipId;
            membershipType = info.membershipType;
        }
        if (!membershipId || !membershipType) {
            logs.showError('Не удалось получить membershipId или membershipType для ' + t.discordId);
            continue;
        }

        // Проверка активности с соклановцами
        const actCount = await getClanActivityCount(membershipId, membershipType, clanMemberIds, t.startedAt);
        // Время в голосовых
        const voice = await registerVoice.findOne({ where: { discordId: t.discordId } });
        const voiceHours = (voice?.registerTotalTime || 0) / 3600;

        // Формируем embed
        const passed = actCount >= 2 && voiceHours >= 7;
        const embed = new EmbedBuilder()
            .setColor(passed ? 0x27ae60 : 0xe74c3c)
            .setAuthor({
                name: 'Кандидат на вступление',
                iconURL: 'https://cdn-icons-png.flaticon.com/512/159/159604.png' // Можно сменить на иконку клана или Destiny
            })
            .setTitle(`🧾 Прохождение стажировки`)
            .setDescription(
                [
                    `**Участник:** <@${t.discordId}>`,
                    '',
                    `**Стажировка с:** ${dayjs(t.startedAt).format('DD.MM.YYYY')}`,
                    `**Соклановые активности:** \`${actCount} / 2\``,
                    `**Часы в голосовых:** \`${voiceHours.toFixed(2)} / 7\``,
                    '',
                    passed
                        ? '🟩 **Все требования выполнены — готов к одобрению!**'
                        : '🟨 **Не выполнены все условия!**'
                ].join('\n')
            )
            .setFooter({ text: `Discord ID: ${t.discordId}  |  ${passed ? 'Стажировка успешно завершена' : 'Есть замечания по стажировке'}` })
            .setTimestamp();
        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder().setCustomId(`trainee_approve_${t.discordId}`).setLabel('Одобрить').setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId(`trainee_reject_${t.discordId}`).setLabel('Отклонить').setStyle(ButtonStyle.Danger)
            );
        await bot.channels.cache.get(MOD_CHANNEL).send({ embeds: [embed], components: [row] });
    }
};