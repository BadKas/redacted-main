const { Events } = require("discord.js");
const fs = require("node:fs");
const path = require("node:path");

const modal = require('../functions/interaction/modal.js');
const button = require('../functions/interaction/button.js');
const autocompletefunctions = require('../functions/interaction/autocomplete.js');
const security = require("../functions/security/security.js");

module.exports = {
    name: Events.InteractionCreate,
    async execute(interaction) {
        try {
            // Инициализация команд при первом запуске
            if (!interaction.client.commands || interaction.client.commands.size === 0) {
                const commandsPath = path.join(__dirname, "../commands");
                const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith(".js"));

                interaction.client.commands = new Map();
                for (const file of commandFiles) {
                    const filePath = path.join(commandsPath, file);
                    const command = require(filePath);
                    interaction.client.commands.set(command.data.name, command);
                }
            }

            // Обработка Modal
            if (interaction.isModalSubmit()) {
                modal.modalCreate(interaction);
            }

            // Обработка Button
            if (interaction.isButton()) {
                await security.handleInteraction(interaction);
                await button.buttonInteraction(interaction);
            }

            // Обработка Autocomplete
            if (interaction.isAutocomplete()) {
                await autocompletefunctions.autocomplete(interaction);
            }

            // Обработка Slash-команд
            if (interaction.isChatInputCommand()) {
                const commandBot = interaction.client.commands.get(interaction.commandName);
                if (!commandBot) return;

                await commandBot.execute(interaction);
            }

        } catch (error) {
            console.error("Ошибка в обработке InteractionCreate:", error);
        }
    },
};
