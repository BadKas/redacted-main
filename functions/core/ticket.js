const editUserGuild = require('../subFunctions/editUserGuild.js');
const { ModalBuilder, TextInputStyle, TextInputBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits, MessageFlags } = require('discord.js');
const config = require('../../config.json');
const { sequelize, sequelizeInit } = require("../../bd/sequelizeInit.js");
const supportFunctions = require('../subFunctions/sub.js');
const logs = require('../subFunctions/error.js');
const { getUserInfo } = require('../integrations/bungie/bungieApi.js');

module.exports.buttonCreateModalTicket = async function (interaction) {
  const modal = new ModalBuilder()
    .setCustomId('ticket')
    .setTitle('Заявление');

  const nameUser = new TextInputBuilder()
    .setCustomId("nameUser")
    .setLabel("Как к вам обращаться")
    .setPlaceholder("Завала")
    .setRequired(true)
    .setStyle(TextInputStyle.Short);

  const bngLink = new TextInputBuilder()
    .setCustomId("bngLink")
    .setLabel("Введите ссылку на ваш профиль bungie.net")
    .setPlaceholder("https://www.bungie.net/7/ru/User/Profile/3/4611626018483931178?bgn=Ник")
    .setRequired(true)
    .setStyle(TextInputStyle.Short);

  const timeVisit = new TextInputBuilder()
    .setCustomId("timeVisit")
    .setLabel("Введите предпочитаемое время собеседования")
    .setPlaceholder("После 12 по среднеземноморскому")
    .setRequired(true)
    .setStyle(TextInputStyle.Short);

  const comment = new TextInputBuilder()
    .setCustomId("comment")
    .setLabel("Комментарий")
    .setPlaceholder("Уточнения, вопросы...")
    .setRequired(false)
    .setStyle(TextInputStyle.Paragraph);

  const nameUserRow = new ActionRowBuilder().addComponents(nameUser);
  const bngLinkRow = new ActionRowBuilder().addComponents(bngLink);
  const timeVisitRow = new ActionRowBuilder().addComponents(timeVisit);
  const commentRow = new ActionRowBuilder().addComponents(comment);

  modal.addComponents(nameUserRow, bngLinkRow, timeVisitRow, commentRow);
  await interaction.showModal(modal);
}

module.exports.modalCreateTicket = async function (interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const nameUser = interaction.fields.getTextInputValue('nameUser');
  const bngLink = interaction.fields.getTextInputValue('bngLink');
  const timeVisit = interaction.fields.getTextInputValue('timeVisit');
  const comment = interaction.fields.getTextInputValue('comment');

  // Проверяем и извлекаем BungieNet ID из ссылки
  let bungieNetId;
  try {
    const url = new URL(bngLink);
    if (!url.hostname.endsWith('bungie.net')) throw new Error('Invalid domain');
    bungieNetId = parseMembershipId(bngLink);
    if (!bungieNetId) throw new Error('Cannot parse BungieNet ID');
  } catch {
    return interaction.editReply({ content: 'Ошибка: неверная ссылка на bungie.net.', flags: MessageFlags.Ephemeral });
  }

  // Подготавливаем начальный Embed
  const initialAvatar = 'https://www.bungie.net/img/profile/avatars/bungieday_02.jpg';
  const initialEmbed = {
    title: 'Новая заявка',
    color: 0x1E90FF,
    thumbnail: { url: initialAvatar },
    fields: [
      { name: 'Заявитель', value: `<@${interaction.user.id}> / ${nameUser}` },
      { name: 'Время собеседования', value: timeVisit },
      { name: 'Комментарий', value: comment },
      { name: 'Имя на Bungie.net', value: 'Загрузка...' },
      { name: 'Проведено часов (итого)', value: 'Загрузка...', inline: true },
      { name: 'Часы по персонажам', value: 'Загрузка...', inline: false },
      { name: 'Статистика рейдов', value: 'Загрузка...', inline: true }
    ]
  };
  const components = [{
    type: 1,
    components: [
      { type: 2, custom_id: 'ticketYes', label: 'Одобрить', style: 3 },
      { type: 2, custom_id: 'ticketNo', label: 'Отклонить', style: 4 }
    ]
  }];

  // Отправляем стартовое сообщение в канал модерации
  const modChannel = await interaction.client.channels.fetch(config.ticketChannel);
  const modMessage = await modChannel.send({ embeds: [initialEmbed], components });

  // Асинхронно получаем данные профиля и обновляем Embed
  getUserInfo(bungieNetId)
    .then(info => {
      if (!info.membershipType) return;

      const embed = { ...initialEmbed, thumbnail: { url: info.avatar || initialAvatar } };
      embed.fields[3].value = `[${info.bungieNetUser.uniqueName}](${bngLink})`;

      // Суммарное время в часах
      const totalHours = (info.minutesPlayed / 60).toFixed(1);
      embed.fields[4].value = `${totalHours} ч`;

      // Детализация по персонажам
      const perCharLines = info.charTimes
        .map((ct, idx) => `Персонаж ${idx + 1}: ${(ct.minutes / 3600).toFixed(1)} ч`)
        .join('\n');
      embed.fields[5].value = perCharLines || 'Нет данных';

      // Ссылка на raid.report
      embed.fields[6].value = `[Ссылка](https://raidhub.io/profile/${info.membershipId})`;

      modMessage.edit({ embeds: [embed] }).catch(console.error);
    })
    .catch(console.error);

  // Добавляем роль гостя
  await editUserGuild.editRoles(
    interaction.client,
    [config.welcomeRole],
    [config.guestRole],
    interaction.user.id
  );

  // Подтверждение пользователю
  return interaction.editReply({ content: 'Заявка подана.', flags: MessageFlags.Ephemeral });
};

module.exports.MemberAccept = async function (interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  try {

    (async () => {
      try {
        await sequelizeInit();
      } catch (err) {
        logs.showError(err, 'Ошибка инициализации БД');
      }
    })();
    const { RavenUsers, registerVoice, UsersBNG, Trainee } = sequelize.models;

    // 2) Извлекаем discordId кандидата из Embed
    const embed = interaction.message.embeds[0];
    const mention = getField(embed, 'Заявитель');
    const match = mention.match(/<@!?(\d+)>/);
    if (!match) throw new Error('Не удалось извлечь ID пользователя');
    const memberId = match[1];

    // 3) Проверяем, есть ли уже в RavenUsers
    const exists = await RavenUsers.findOne({ where: { discordId: memberId } });
    if (exists) {
      await deleteTicketMessage(interaction);
      return interaction.editReply({
        content: 'Пользователь уже есть в базе.',
        flags: MessageFlags.Ephemeral
      });
    }

    // 4) Получаем оригинальный bungieLink из поля «Имя на Bungie.net» и инфо по API
    const nameField = getField(embed, 'Имя на Bungie.net');
    const linkMatch = nameField.match(/\((https?:\/\/[^\)]+)\)/);
    const bungieLink = linkMatch ? linkMatch[1] : null;
    const bungieNetId = bungieLink ? parseMembershipId(bungieLink) : null;
    let userInfo = { membershipId: null, bungieNetUser: { uniqueName: '' } };
    if (bungieNetId) {
      userInfo = await getUserInfo(bungieNetId);
    }
    const uniqueName = userInfo.bungieNetUser.uniqueName || '';

    // 5) Транзакция: RavenUsers, registerVoice, UsersBNG
    await sequelize.transaction(async t => {
      // RavenUsers
      await RavenUsers.create({
        discordId: memberId,
        status: '0',
        joinedat: supportFunctions.function_date(),
      }, { transaction: t });

      // registerVoice
      await registerVoice.create({
        discordId: memberId,
        registerTime: 0,
        updatedAt: supportFunctions.function_date(),
      }, { transaction: t });

      // Trainee
      await Trainee.create({
        discordId: memberId,
        bungieNetId: bungieNetId,
        startedAt: supportFunctions.function_date(), // дата начала стажировки = сейчас
        status: 'active',
        result: null,
        comment: null,
      }, { transaction: t });

      // UsersBNG: сохраняем всегда, используем bungieNetId если membershipId пуст
      const membershipIdToSave = userInfo.membershipId || bungieNetId;
      const nameToSave = uniqueName || membershipIdToSave;
      await UsersBNG.create({
        discordId: memberId,
        membershipId: membershipIdToSave,
        uniqueName: nameToSave,
        updatedAt: supportFunctions.function_date(),
      }, { transaction: t });
      console.log(`Пользователь ${memberId} добавлен в UsersBNG (membershipId=${membershipIdToSave})`);
    });

    // 6) Меняем роли и никнейм
    await editUserGuild.editRoles(
      interaction.client,
      [config.mainRole],
      [config.welcomeRole],
      memberId
    );
    const applicantField = getField(embed, 'Заявитель');
    const nameUser = applicantField.split('/')[1]?.trim() || '';
    if (uniqueName) {
      await editUserGuild.editNickname(
        interaction.client,
        interaction,
        uniqueName,
        nameUser,
        memberId
      );
    }

    // 7) Удаляем тикет и отвечаем в канале
    await closeTicketMessage(interaction);
    const replyMsg = await interaction.editReply({
      content: 'Заявка одобрена и пользователь добавлен.',
      flags: MessageFlags.Ephemeral
    });

    // 8) Отправляем DM кандидату с подробными ссылками
    const guild = interaction.guild || await interaction.client.guilds.fetch(config.guildId);
    const member = guild.members.cache.get(memberId) || await guild.members.fetch(memberId);
    try {
      const content = [
        '# Ваша заявка принята',
        '',
        'Добро пожаловать в клан RAVEN CORP [RC]!',
        '- [Ссылка](https://www.bungie.net/ru/ClanV2?groupid=5013794) для вступления в клан на Bungie.net'
      ].join('\n');

      await member.send({ content });
    } catch {
      logs.showError('WARN', `Не удалось отправить DM пользователю ${memberId}`);
    }

  } catch (err) {
    logs.showError(err, 'Ошибка MemberAccept');
    return interaction.editReply({
      content: 'Произошла ошибка при обработке заявки.',
      flags: MessageFlags.Ephemeral
    });
  }
};

module.exports.MemberDecline = async function (interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  try {
    // Получаем embed, ищем "Заявитель"
    const embed = interaction.message.embeds[0];
    const mention = getField(embed, 'Заявитель');
    const match = mention.match(/<@!?(\\d+)>/);
    if (!match) throw new Error('Не удалось извлечь ID пользователя');
    const memberId = match[1];

    // Получаем Guild и кикаем пользователя с уведомлением в ЛС
    const guild = interaction.guild || await interaction.client.guilds.fetch(config.guildId);
    let member;
    try {
      member = guild.members.cache.get(memberId) || await guild.members.fetch(memberId);
      await member.send(
        'Ваша заявка в клан RAVEN CORP [RC] была **отклонена**.\n'
      );
    } catch {
      logs.showError('WARN', `Не удалось отправить DM или получить участника ${memberId}`);
    }
    try {
      if (member) await member.kick(`Тикет отклонен ${interaction.user.username}`);
    } catch (e) {
      logs.showError('WARN', `Не удалось кикнуть участника ${memberId}: ${e.message}`);
    }

    // Удаляем тикет
    try {
      const msg = await interaction.channel.messages.fetch(interaction.message.id);
      await msg.delete();
    } catch { }

    // Отвечаем эфемерно
    await interaction.editReply({
      content: `Заявка отклонена. Пользователь <@${memberId}> исключён с сервера.`,
      flags: MessageFlags.Ephemeral
    });

  } catch (err) {
    logs.showError(err, 'Ошибка MemberDecline');
    await interaction.editReply({
      content: 'Произошла ошибка при отклонении заявки.',
      flags: MessageFlags.Ephemeral
    });
  }
};

function parseMembershipId(urlString) {
  try {
    const url = new URL(urlString);
    // Пример pathname: "/7/ru/User/Profile/3/4611686018483930178"
    const segments = url.pathname.split('/').filter(Boolean);
    // Ищем сегмент "Profile", затем через два шага дальше — сам ID
    const idx = segments.findIndex(seg => seg.toLowerCase() === 'profile');
    if (idx !== -1 && segments.length > idx + 2) {
      const id = segments[idx + 2];
      // Дополнительная проверка — все ли символы цифры
      if (/^\d+$/.test(id)) {
        return id;
      }
    }
  } catch (e) {
    // Если URL некорректен, new URL выбросит, ловим и возвращаем null
  }
  return null;
}

// Утилита удаления тикета
async function closeTicketMessage(interaction) {
  try {
    const embedData = interaction.message.embeds[0];
    if (embedData) {
      const embed = EmbedBuilder.from(embedData);

      const closedText = `Заявка закрыта пользователем\n${interaction.user.username}.`;
      embed.setTitle(closedText);

      await interaction.message.edit({ embeds: [embed], components: [] });
    }
  } catch {
    // игнорировать
  }
}

// Утилита для чтения поля Embed по имени
function getField(embed, name) {
  return embed.fields.find(f => f.name === name)?.value || '';
}