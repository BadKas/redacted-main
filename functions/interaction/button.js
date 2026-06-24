const ticket = require("../core/ticket.js");
const trainee = require("../core/trainee.js");
const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');
const { sequelize, sequelizeInit } = require('../../bd/sequelizeInit');
const { clearPunishments } = require('../core/warnRoles');

module.exports.buttonInteraction = async function (interaction) {
    if (interaction.isButton()) {
        if (interaction.customId === "click_Ticket") {
            await ticket.buttonCreateModalTicket(interaction);
        }

        if (interaction.customId === "ticketYes") {
            await ticket.MemberAccept(interaction);
        }

        if (interaction.customId === "ticketNo") {
            await ticket.MemberDecline(interaction);
        }

        if (interaction.customId.startsWith('trainee_')) {
            await trainee.interactionTrainee(interaction);
        }

        if (interaction.customId.startsWith('warn_remove_')) {
            await sequelizeInit();
            const { Warn } = sequelize.models;
            const discordId = interaction.customId.split('_')[2];
            await Warn.destroy({ where: { discordId } });
          
            await clearPunishments(interaction.client, discordId);

            const embedData = interaction.message.embeds[0];
            if (embedData) {
                const embed = EmbedBuilder.from(embedData);

                const closedText = `Предупреждение закрыто пользователем\n${interaction.user.username}.`;
                embed.setTitle(closedText);

                await interaction.message.edit({ embeds: [embed], components: [] });
            }
            await interaction.reply({ content: `Все предупреждения для <@${discordId}> удалены.`, ephemeral: true });
        }

        if (interaction.customId.startsWith('warn_add_')) {
            const discordId = interaction.customId.split('_')[2];
            const modal = new ModalBuilder()
                .setCustomId(`warn_add_modal_${discordId}_${interaction.message.id}`)
                .setTitle('Новое предупреждение');

            const ruleInput = new TextInputBuilder()
                .setCustomId('rule')
                .setLabel('Номер правила')
                .setRequired(true)
                .setStyle(TextInputStyle.Short);

            const commentInput = new TextInputBuilder()
                .setCustomId('comment')
                .setLabel('Комментарий')
                .setRequired(false)
                .setStyle(TextInputStyle.Paragraph);

            modal.addComponents(
                new ActionRowBuilder().addComponents(ruleInput),
                new ActionRowBuilder().addComponents(commentInput),
            );

            return interaction.showModal(modal);
        }
    }
}
