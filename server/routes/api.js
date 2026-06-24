const express = require('express');
const dayjs = require('dayjs');
const { Client, GatewayIntentBits } = require('discord.js');
const config = require('../../config.json');
const authMiddleware = require('../middleware/auth');
const { sequelize, sequelizeInit } = require('../../bd/sequelizeInit');

const router = express.Router();

// Discord client for fetching guild information
const discordClient = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildPresences,
  ],
});

discordClient.once('ready', () => {
  console.log('Discord client ready for API');
});

discordClient.login(process.env.DISCORD_TOKEN);

// Require authentication for all API routes
router.use(authMiddleware);

router.get('/stats', async (req, res) => {
  try {
    const guild = await discordClient.guilds.fetch(config.guildId);
    await guild.members.fetch({ withPresences: true });
    const onlineUsers = guild.members.cache.filter(m => m.presence && m.presence.status !== 'offline').size;
    const voiceUsers = guild.members.cache.filter(m => m.voice && m.voice.channelId).size;
    res.json({
      onlineUsers,
      voiceUsers,
      uptime: process.uptime(),
      time: new Date(),
    });
  } catch (err) {
    console.error('Error collecting stats:', err);
    res.status(500).json({ error: 'Failed to collect stats' });
  }
});

router.get('/keep-alive', (req, res) => {
  res.json({ alive: true, version: process.env.VERSION_APP});
});

// Bot information
router.get('/bot-info', (req, res) => {
  res.json({
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    node: process.version,
    platform: process.platform,
    time: new Date(),
  });
});

// Reports
router.get('/reports/warns', async (req, res) => {
  await sequelizeInit();
  const { Warn } = sequelize.models;
  const { userId } = req.query;
  const rows = await Warn.findAll({
    where: userId ? { discordId: userId } : {},
    order: [['createdAt', 'DESC']],
  });
  const data = await Promise.all(rows.map(async r => {
    const date = dayjs(r.createdAt).format('DD.MM.YYYY');
    let name;
    try {
      const user = await discordClient.users.fetch(r.discordId);
      name = user.tag;
    } catch {
      name = r.discordId;
    }
    return { id: r.discordId, name, rule: r.rule, date };
  }));
  res.json({ data });
});

router.get('/reports/trainees', async (req, res) => {
  await sequelizeInit();
  const { Trainee } = sequelize.models;
  const { status } = req.query;
  const where = status ? { status } : {};
  const rows = await Trainee.findAll({ where });
  const data = await Promise.all(rows.map(async r => {
    let name;
    try {
      const user = await discordClient.users.fetch(r.discordId);
      name = user.tag;
    } catch {
      name = r.discordId;
    }
    if (status === 'active') {
      return {
        id: r.discordId,
        name,
        startedAt: dayjs(r.startedAt).format('DD.MM.YYYY'),
      };
    }
    const started = dayjs(r.startedAt).format('DD.MM.YYYY');
    const updated = dayjs(r.updatedAt).format('DD.MM.YYYY');
    const result = r.result || '-';
    return {
      id: r.discordId,
      name,
      startedAt: started,
      result,
      updatedAt: updated,
    };
  }));
  res.json({ data });
});

router.get('/reports/voice', async (req, res) => {
  await sequelizeInit();
  const { registerVoice } = sequelize.models;
  const { userId } = req.query;
  const where = userId ? { discordId: userId } : {};
  const rows = await registerVoice.findAll({ where });
  const data = await Promise.all(rows.map(async r => {
    let name;
    try {
      const user = await discordClient.users.fetch(r.discordId);
      name = user.tag;
    } catch {
      name = r.discordId;
    }
    return {
      id: r.discordId,
      name,
      hours: ((r.registerTime || 0) / 3600).toFixed(2),
      totalHours: ((r.registerTotalTime || 0) / 3600).toFixed(2),
      updatedAt: dayjs(r.updatedAt).format('DD.MM.YYYY'),
    };
  }));
  res.json({ data });
});

module.exports = router;
