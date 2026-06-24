const ticket = require("../core/ticket.js");
const { sequelize, sequelizeInit } = require('../../bd/sequelizeInit');
const { EmbedBuilder } = require('discord.js');
const { addPunishment, RULES, parseRuleNumbers } = require('../core/warnRoles');


module.exports.modalCreate = async function (interaction) {
    if (!interaction.isModalSubmit()) return;

    if (interaction.customId === "ticket") {
        ticket.modalCreateTicket(interaction);
    }

    if (interaction.customId.startsWith('warn_add_modal_')) {
        await sequelizeInit();
        const { Warn } = sequelize.models;
        const parts = interaction.customId.split('_');
        const discordId = parts[3];
        const messageId = parts[4];
        const ruleInput = interaction.fields.getTextInputValue('rule');
        const ruleNumbers = parseRuleNumbers(ruleInput);
        const comment = interaction.fields.getTextInputValue('comment') || '';
        const warn = await Warn.create({
            discordId,
            rule: ruleInput,
            comment,
            moderatorId: interaction.user.id,
            messageId,
            createdAt: new Date(),
        });
        for (const num of ruleNumbers) {
            await addPunishment(interaction.client, discordId, num, warn.id);
        }
        const count = await Warn.count({ where: { discordId } });
        let message;
        try {
            message = await interaction.channel.messages.fetch(messageId);
        } catch (error) {
            console.error(`Failed to fetch message ${messageId}:`, error);
        }
        const embedData = message?.embeds[0];
        if (embedData) {
            const embed = EmbedBuilder.from(embedData);
            const fields = embed.data.fields?.map(f => {
                if (f.name === 'Всего предупреждений') {
                    return { ...f, value: String(count) };
                }
                if (f.name === 'Правило') {
                    const desc = ruleNumbers.map(n => {
                        const info = RULES[n];
                        return info ? `${n} — ${info.name}` : String(n);
                    }).join('\n');
                    return { ...f, value: f.value ? `${f.value}\n${desc}` : desc };
                }
                if (f.name === 'Комментарий') {
                    const newComment = comment || '—';
                    return { ...f, value: f.value && f.value !== '—' ? `${f.value}\n${newComment}` : newComment };
                }
                if (f.name === 'Модератор') {
                    const modMention = `<@${interaction.user.id}>`;
                    return f.value.includes(modMention) ? f : { ...f, value: `${f.value}, ${modMention}` };
                }
                return f;
            }) || [];
            embed.setFields(fields);

            await message.edit({ embeds: [embed], components: message.components });
        }
        await interaction.reply({ content: `Предупреждение для <@${discordId}> добавлено. Всего: ${count}`, ephemeral: true });
    }}
