const { SlashCommandBuilder, ChannelType, PermissionFlagsBits } = require('discord.js');
const { joinChannel, startAmbient, stopAmbient, leaveChannel } = require('../functions/voice/ambientService');

// Определяем доступные действия и соответствующие им обработчики
const actions = {
  join: {
    name: 'присоединиться',
    handler: async (interaction, vc) => {
      joinChannel(interaction.guild, vc.id);
      await interaction.reply({ content: '✅ Подключился и слушаю голосовые команды.', flags: 64 });
    }
  },
  music: {
    name: 'музыка',
    handler: async (interaction, vc) => {
      startAmbient(interaction.guild, vc.id, 'assets/ost/journey.mp3');
      await interaction.reply({ content: '🔊 Запущен.', flags: 64 });
    }
  },
  stop: {
    name: 'стоп',
    handler: async interaction => {
      stopAmbient();
      await interaction.reply({ content: '⏹️ Остановлен, остаюсь в канале.', flags: 64 });
    }
  },
  leave: {
    name: 'покинуть',
    handler: async interaction => {
      leaveChannel();
      await interaction.reply({ content: '⏹️ Всё остановлено и покинул канал.', flags: 64 });
    }
  }
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('голос')
    .setDescription('Управление голосовым режимом')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption(opt =>
      opt.setName('action')
        .setDescription('Выберите действие')
        .setRequired(true)
        .addChoices(
          ...Object.entries(actions).map(([key, { name }]) => ({ name, value: key }))
        )
    )
    .setDMPermission(false),

  async execute(interaction) {

    const vc = interaction.member.voice.channel;
    if (!vc || vc.type !== ChannelType.GuildVoice) {
      return interaction.reply({ content: '🎙️ Сначала зайди в voice-канал.', flags: 64 });
    }

    const key = interaction.options.getString('action');
    const action = actions[key];
    if (!action) {
      return interaction.reply({ content: '⚠️ Неизвестное действие.', flags: 64 });
    }

    await action.handler(interaction, vc);
  },
};
