const { Op } = require('sequelize');
const cron = require('node-cron');
const dayjs = require('dayjs');
const config = require('../../config.json');
const { sequelize, sequelizeInit } = require('../../bd/sequelizeInit');
const editUserGuild = require('../subFunctions/editUserGuild');
const { EmbedBuilder } = require('discord.js');

const RULES = {
  2: {
    name: 'Необоснованная агрессия по отношению к соклановцам в голосовых и текстовых каналах',
    stages: [
      [{ roleKey: 'intruder', days: 3 }],
      [],
    ]
  },
  3: {
    name: 'Оскорбления в грубой форме, провоцирование, издевательства и унижения членов сообщества, не несущие шуточного подтекста',
    stages: [
      [{ roleKey: 'intruder', days: 3 }],
      [],
    ]
  },
  5: {
    name: 'Размещение в открытых текстовых каналах ссылок на другие Дискорд сервера',
    stages: [
      [{ roleKey: 'intruder', days: 7 }],
      [],
    ]
  },
  6: {
    name: 'Размещение порнографических материалов и/или материалов экстремального характера',
    stages: [
      [{ roleKey: 'intruder', days: 3 }],
      [{ roleKey: 'intruder', days: 7 }],
      []
    ]
  },
  8: {
    name: 'Целенаправленное препятствование прохождению любых активностей, как в самой игре, так и в голосовых каналах',
    stages: [
      [{ roleKey: 'intruder', days: 7 }],
      [],
    ]
  },
  10: {
    name: 'Неявка или лив за 15 минут из рейда по записи, без согласования с рейд лидером',
    stages: [
      [{ roleKey: 'intruderRaid', days: null }],
      [{ roleKey: 'truant', days: 14 }],
    ]
  },
  12: {
    name: 'Кик участника из рейда без основательной на то причины',
    stages: [
      [{ roleKey: 'intruderRaid', days: 7 }],
      [],
    ]
  },
  13: {
    name: 'Явка на рейд в явном алкогольном опьянении, неадекватном состоянии',
    stages: [
      [{ roleKey: 'intruderRaid', days: 7 }],
      [{ roleKey: 'intruderRaid', days: 14 }],
      []
    ]
  },
};

function parseRuleNumbers(text) {
  return (text.match(/\d+/g) || []).map(n => parseInt(n, 10));
}

async function addPunishment(client, discordId, ruleNumber, warnId) {
  const rule = RULES[ruleNumber];
  if (!rule) return;
  await sequelizeInit();
  const { RolePunishment, Warn } = sequelize.models;
  const warns = await Warn.findAll({ where: { discordId } });
  let count = 0;
  for (const w of warns) {
    const nums = parseRuleNumbers(w.rule);
    if (nums.includes(ruleNumber)) count++;
  }
  const stageIndex = Math.min(Math.max(count - 1, 0), rule.stages.length - 1);
  const actions = rule.stages[stageIndex] || [];

  for (const act of actions) {
    const roleId = config[act.roleKey];
    if (!roleId) continue;
    await editUserGuild.editRoles(client, [roleId], [], discordId);

    await RolePunishment.create({
      discordId,
      roleId,
      warnId,
      expiresAt: act.days ? dayjs().add(act.days, 'day').toDate() : null,
    });
  }
}

async function removeExpired(client) {
  await sequelizeInit();
  const { RolePunishment, Warn } = sequelize.models;
  const now = new Date();
  const expired = await RolePunishment.findAll({ where: { expiresAt: { [Op.lte]: now } } });
  for (const entry of expired) {
    await editUserGuild.editRoles(client, [], [entry.roleId], entry.discordId);
    const warn = entry.warnId ? await Warn.findByPk(entry.warnId) : null;
    if (warn) {
      const msgId = warn.messageId;
      await warn.destroy();
      try {
        const channel = await client.channels.fetch(config.modChannel);
        const message = await channel.messages.fetch(msgId);
        const embed = message.embeds[0] ? EmbedBuilder.from(message.embeds[0]) : null;
        if (embed) {
          const remaining = await Warn.count({ where: { messageId: msgId } });
          await message.edit({ embeds: [embed], components: remaining ? message.components : [] });
          const modField = embed.data.fields?.find(f => f.name === 'Модератор');
          if (modField) {
            const modMention = modField.value.split(',')[0];
            const ruleNums = parseRuleNumbers(warn.rule).join(', ');
            await channel.send({
              content: `${modMention} истёк срок наказания по предупреждению (правило ${ruleNums}). Снята роль <@&${entry.roleId}>.`,
              reply: { messageReference: msgId }
            });
          }
        }
      } catch (e) {
        console.error('Failed to update warn message:', e);
      }
    }
    await entry.destroy();
  }
}

function schedule(bot) {
  cron.schedule('*/5 * * * *', () => removeExpired(bot));
}

async function clearPunishments(client, discordId) {
  await sequelizeInit();
  const { RolePunishment } = sequelize.models;
  const entries = await RolePunishment.findAll({ where: { discordId } });
  if (entries.length) {
    const roles = entries.map(e => e.roleId);
    await editUserGuild.editRoles(client, [], roles, discordId);
    await RolePunishment.destroy({ where: { discordId } });
  }
}

module.exports = { addPunishment, schedule, clearPunishments, RULES, parseRuleNumbers };
