require('dotenv').config();
const leoProfanity = require('leo-profanity');
const axios = require('axios');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');
const { sequelize, sequelizeInit } = require('../../bd/sequelizeInit');
const config = require('../../config.json');
const logs = require('../subFunctions/error.js');

// Каналы для модерации
const MONITORED_CHANNEL_IDS = [
    '1368074849007964301',
    '1372606176365248654',
];
const MODERATION_CHANNEL_ID = config.modChannel;
const PERSPECTIVE_API_KEY = process.env.PERSPECTIVE_API_KEY;

// --- Флуд/спам ---
const FLOOD_TIME_FRAME = 5000;
const FLOOD_MESSAGE_LIMIT = 4;
const REPEAT_LIMIT = 3;
const LINK_REGEX = /(https?:\/\/|www\.|discord\.gg\/|t\.me\/|vk\.com\/)/i;
const userMessageHistory = new Map();

leoProfanity.loadDictionary('ru');
leoProfanity.add(['горошик']); // при необходимости

// ===== Помощники =====
async function isWhiteListed(discordId) {
    (async () => {
        try {
            await sequelizeInit();
        } catch (err) {
            logs.showError(err, 'Ошибка инициализации БД');
        }
    })();
    const { Whitelist } = sequelize.models;
    const user = await Whitelist.findOne({ where: { discordId } });
    return !!user;
}

function isFloodOrSpam(userId, content) {
    const now = Date.now();
    if (!userMessageHistory.has(userId)) userMessageHistory.set(userId, []);
    const history = userMessageHistory.get(userId);
    while (history.length && now - history[0].ts > FLOOD_TIME_FRAME) {
        history.shift();
    }
    history.push({ ts: now, content });
    if (history.length > FLOOD_MESSAGE_LIMIT) return 'flood';
    if (
        history.length >= REPEAT_LIMIT &&
        history.slice(-REPEAT_LIMIT).every(m => m.content === content)
    ) return 'repeat_spam';
    return null;
}

async function sendUserBanDM(user) {
    const embed = new EmbedBuilder()
        .setTitle("🚫 Вы были забанены на сервере")
        .setDescription([
            "Модерация сервера приняла решение о вашем бане.",
            "",
            "Если вы считаете это ошибкой — обратитесь к администрации через личные сообщения или форму обратной связи (если есть)."
        ].join('\n'))
        .setColor(0xff3333)
        .setTimestamp();

    await user.send({ embeds: [embed] }).catch(() => {});
}

async function sendUserUnmuteDM(user) {
    const embed = new EmbedBuilder()
        .setTitle("✅ Ограничения сняты")
        .setDescription([
            "Ваш аккаунт был разблокирован на сервере.",
            "Пожалуйста, впредь соблюдайте правила общения."
        ].join('\n'))
        .setColor(0x41a96f)
        .setTimestamp();

    await user.send({ embeds: [embed] }).catch(() => {});
}

// (Опционально) лог в отдельный канал:
async function logSecurityAction(guild, action, member, moderator) {
    const logChannelId = 'ID_ЛОГ_КАНАЛА'; // если используешь
    if (!logChannelId) return;
    const logChannel = await guild.channels.fetch(logChannelId).catch(() => null);
    if (!logChannel) return;
    const embed = new EmbedBuilder()
        .setTitle(`⚠️ Модерация: ${action}`)
        .setColor(action === "Бан" ? 0xff3333 : 0x41a96f)
        .addFields(
            { name: "Пользователь", value: `<@${member.id}> (${member.user.tag})`, inline: true },
            { name: "Модератор", value: moderator ? `<@${moderator.id}> (${moderator.user.tag})` : "Автоматически", inline: true }
        )
        .setTimestamp();
    await logChannel.send({ embeds: [embed] });
}

async function checkPerspective(text) {
    if (!PERSPECTIVE_API_KEY) return 0;
    try {
        const resp = await axios.post(
            `https://commentanalyzer.googleapis.com/v1alpha1/comments:analyze?key=${PERSPECTIVE_API_KEY}`,
            {
                comment: { text },
                languages: ['ru', 'en'],
                requestedAttributes: { TOXICITY: {} },
            }
        );
        return resp.data.attributeScores.TOXICITY.summaryScore.value;
    } catch (err) {
        console.error('Perspective API error', err?.response?.data || err.message);
        return 0;
    }
}

// Создание и настройка роли Muted
async function ensureMutedRole(guild) {
    let muteRole = guild.roles.cache.find(r => r.name === "Muted");
    if (!muteRole) {
        muteRole = await guild.roles.create({
            name: "Muted",
            color: "#555555",
            permissions: []
        });
    }
    // Установить жесткие запреты для всех каналов
    const channels = guild.channels.cache.filter(
        ch => ch.isTextBased && ch.type !== 2 // text, forum, announcement (но не voice)
    );
    for (const channel of channels.values()) {
        await channel.permissionOverwrites.edit(muteRole, {
            ViewChannel: false,
            SendMessages: false,
            ReadMessageHistory: false
        }).catch(() => {});
    }
    return muteRole;
}

// Разрешить "служебный" канал (например, appeal/support) для роли Muted
async function allowAppealChannel(guild, muteRoleId) {
    const APPEAL_CHANNEL_ID = config.appealChannel; // id из config.json
    if (APPEAL_CHANNEL_ID) {
        const channel = guild.channels.cache.get(APPEAL_CHANNEL_ID);
        if (channel) {
            await channel.permissionOverwrites.edit(muteRoleId, {
                ViewChannel: true,
                SendMessages: true,
                ReadMessageHistory: true
            }).catch(() => {});
        }
    }
}

async function muteAndRestrict(member) {
    const muteRole = await ensureMutedRole(member.guild);

    // Сбросить все роли пользователя (даже админские), оставить только Muted
    await member.roles.set([muteRole]);

    // Если указан служебный канал — дать туда доступ
    await allowAppealChannel(member.guild, muteRole.id);
}

async function sendIncidentToModerationChannel(member, reason, messageUrl = "Удалено", violationType) {
    const modChannel = await member.guild.channels.fetch(MODERATION_CHANNEL_ID);
    const embed = new EmbedBuilder()
        .setTitle('🚨 Новый инцидент безопасности')
        .setColor(0xFF3333)
        .setAuthor({ name: `${member.user.tag} | ${member.id}`, iconURL: member.user.displayAvatarURL() })
        .setDescription([
            `**Пользователь:** <@${member.id}>`,
            `**Тип нарушения:** ${violationType}`,
            `**Причина:** ${reason}`,
            messageUrl !== "Удалено" ? `**[Ссылка на сообщение](${messageUrl})**` : "**Сообщение удалено**"
        ].join('\n'))
        .setFooter({ text: "Выберите действие по инциденту", iconURL: member.guild.iconURL() })
        .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`security_ban_${member.id}`)
            .setLabel('🚫 Бан')
            .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
            .setCustomId(`security_unmute_${member.id}`)
            .setLabel('✅ Разблокировать')
            .setStyle(ButtonStyle.Success)
    );

    await modChannel.send({ embeds: [embed], components: [row] });
}

async function addToBlacklist(discordId, reason) {
    (async () => {
        try {
            await sequelizeInit();
        } catch (err) {
            logs.showError(err, 'Ошибка инициализации БД');
        }
    })();
    const { Blacklist } = sequelize.models;
    try {
        await Blacklist.create({
            discordId,
            reason,
            addedAt: new Date(),
        });
    } catch (err) {
        if (!err.message.includes('unique')) {
            console.error('Ошибка добавления в черный список:', err);
        }
    }
}

// ====== ГЛАВНАЯ ФУНКЦИЯ ======
module.exports = {
    // Обработка сообщений
    async handleMessage(message) {
        try {
            if (message.author.bot) return;
            if (!MONITORED_CHANNEL_IDS.includes(message.channel.id)) return;

            // === Белый список ===
            if (await isWhiteListed(message.author.id)) return;

            // ==== Проверки ====
            const text = message.content;
            let violationType = null;
            const hasBadWords = leoProfanity.check(text);
            let toxicScore = 0;
            if (PERSPECTIVE_API_KEY) {
                toxicScore = await checkPerspective(text);
            }
            if (hasBadWords || toxicScore > 0.7) {
                violationType = 'toxic';
            }
            if (!violationType && LINK_REGEX.test(text)) {
                violationType = 'link';
            }
            if (!violationType) {
                const floodType = isFloodOrSpam(message.author.id, text);
                if (floodType) violationType = floodType;
            }

            if (violationType) {
                // Удалить сообщение
                await message.delete().catch(() => { });

                // Мут и полное ограничение ролей
                await muteAndRestrict(message.member);

                // Уведомить пользователя
                let reasonMsg = {
                    toxic: "мат, оскорбления или токсичность",
                    link: "отправка запрещённых ссылок",
                    flood: "флуд (слишком много сообщений подряд)",
                    repeat_spam: "спам (повторяющиеся сообщения)"
                }[violationType] || "нарушение";
                const embed = new EmbedBuilder()
                    .setTitle("⛔ Вы временно ограничены на сервере")
                    .setDescription([
                        "Ваш аккаунт временно ограничен на сервере за нарушение правил.",
                        "",
                        `**Причина:** ${reasonMsg}`,
                        "",
                        "Решение о дальнейшем наказании примет модератор. Если вы считаете это ошибкой, ожидайте ответа или обратитесь к администрации."
                    ].join('\n'))
                    .setColor(0xffa500)
                    .setTimestamp();
                await message.author.send({ embeds: [embed] }).catch(() => { });

                // Создать инцидент в канал модерации
                await sendIncidentToModerationChannel(
                    message.member,
                    reasonMsg,
                    message.url || "Удалено",
                    violationType
                );
            }
        } catch (err) {
            console.error('[SECURITY] Ошибка обработки сообщения:', err);
        }
    },

    // Обработка кнопок модерации
    async handleInteraction(interaction) {
        if (!interaction.isButton()) return;
        const [prefix, action, discordId] = interaction.customId.split('_');
        if (prefix !== 'security') return;

        const guild = interaction.guild;
        const member = await guild.members.fetch(discordId).catch(() => null);

        // Визуально оформленный embed-ответ модератору
        function replyMod(content, color) {
            const embed = new EmbedBuilder()
                .setDescription(content)
                .setColor(color)
                .setTimestamp();
            return interaction.reply({ embeds: [embed], ephemeral: true });
        }

        if (!member) {
            return replyMod("❗ Пользователь не найден или уже покинул сервер.", 0xffa500);
        }

        if (action === 'ban') {
            // 1. Бан
            await member.ban({ reason: 'Одобрено модератором' }).catch(() => { });
            await sendUserBanDM(member.user);
            // 2. Внесение в черный список
            await addToBlacklist(discordId, 'Бан по заявке модерации');
            // 3. Ответ модератору
            await replyMod(`Пользователь <@${member.id}> был **забанен** и внесён в черный список.`, 0xff3333);
            // 4. (Опционально) логирование
            await logSecurityAction(guild, "Бан", member, interaction.user);
        } else if (action === 'unmute') {
            // 1. Снять мут (убрать роль Muted)
            const muteRole = member.guild.roles.cache.find(r => r.name === "Muted");
            if (muteRole) await member.roles.remove(muteRole).catch(() => { });
            await sendUserUnmuteDM(member.user);
            await replyMod(`С пользователя <@${member.id}> сняты ограничения. Инцидент исчерпан.`, 0x41a96f);
            // 2. (Опционально) логирование
            await logSecurityAction(guild, "Разблокировка", member, interaction.user);
        }

        // Удалить кнопки у сообщения инцидента (чтобы нельзя было повторно нажимать)
        await interaction.message.edit({ components: [] }).catch(() => { });
    },
    
};

