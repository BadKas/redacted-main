require('dotenv').config();
const axios = require('axios');
const config = require('../../../config.json');
const API_KEY = process.env.BUNGIE_API_KEY;
const BASE_URL = 'https://www.bungie.net/Platform';

function parseMembershipId(bngLink) {
  const match = bngLink.match(/Profile\/(\d+)/i);
  return match ? match[1] : null;
}

/**
 * Возвращает данные профиля и статистику времени по персонажам.
 * field charTimes: [{ charId, minutes }]
 */
async function getUserInfo(bungieNetId) {
  console.log(`getUserInfo: start for ${bungieNetId}`);
  try {
    // Получаем платформу
    const mUrl = `${BASE_URL}/User/GetMembershipsById/${bungieNetId}/254/`;
    const mRes = await axios.get(mUrl, { headers: { 'X-API-Key': API_KEY } });
    const { bungieNetUser, destinyMemberships } = mRes.data.Response;
    const { membershipType, membershipId } = destinyMemberships[0];

    // Запрашиваем full stats
    const statsUrl = `${BASE_URL}/Destiny2/${membershipType}/Account/${membershipId}/Stats/`;
    const statsRes = await axios.get(statsUrl, { headers: { 'X-API-Key': API_KEY } });
    const resp = statsRes.data.Response;

    // Собираем по персонажам
    const charTimes = [];
    let totalSeconds = 0;
    if (resp.characters) {
      for (const [charId, charStats] of Object.entries(resp.characters)) {
        const s1 = charStats.merged?.allTime?.secondsPlayed?.basic?.value || 0;
        const s2 = charStats.mergedAllCharacters?.allTime?.secondsPlayed?.basic?.value || 0;
        const s3 = charStats.mergedDeletedCharacters?.allTime?.secondsPlayed?.basic?.value || 0;
        const sec = s1 + s2 + s3;
        totalSeconds += sec;
        charTimes.push({ charId, minutes: sec });
        console.log(`Char ${charId} seconds: ${sec}`);
      }
    }
    const minutesPlayed = Math.floor(totalSeconds / 60);

    const avatar = bungieNetUser.profilePicturePath
      ? `https://www.bungie.net${bungieNetUser.profilePicturePath}`
      : null;

    return { 
      bungieNetUser: { uniqueName: bungieNetUser.uniqueName },
      membershipType,
      membershipId,
      minutesPlayed,
      avatar,
      charTimes
    };
  } catch (err) {
    console.error('getUserInfo error:', err.message);
    return { bungieNetUser: { uniqueName: 'Unknown' }, membershipType: null, membershipId: null, minutesPlayed: 0, avatar: null, charTimes: [] };
  }
}

async function getClanActivityCount(membershipId, membershipType, clanMemberIds, since) {
  try {
    // Получаем список персонажей пользователя
    const profileRes = await axios.get(
      `${BASE_URL}/Destiny2/${membershipType}/Profile/${membershipId}/`,
      { headers: { 'X-API-Key': API_KEY }, params: { components: 'Characters' } }
    );
    const chars = profileRes.data.Response.characters?.data || {};
    const charIds = Object.keys(chars);

    let activities = [];
    for (const charId of charIds) {
      try {
        const res = await axios.get(
          `${BASE_URL}/Destiny2/${membershipType}/Account/${membershipId}/Character/${charId}/Stats/Activities/`,
          { headers: { 'X-API-Key': API_KEY }, params: { page: 0, mode: 0 } }
        );
        activities = activities.concat(res.data.Response.activities || []);
      } catch (charErr) {
        if (charErr.response && charErr.response.status === 404) {
          console.warn(`Для персонажа ${charId} нет активностей или профиль закрыт (Bungie API 404)`);
        } else {
          console.error('getClanActivityCount character error:', charErr.message, { charId });
        }
      }
    }

    const processed = new Set();
    let count = 0;

    for (const a of activities) {
      if (new Date(a.period) <= since) continue;
      const instanceId = a.activityDetails?.instanceId;
      if (!instanceId || processed.has(instanceId)) continue;
      processed.add(instanceId);

      try {
        const pgcrRes = await axios.get(
          `${BASE_URL}/Destiny2/Stats/PostGameCarnageReport/${instanceId}/`,
          { headers: { 'X-API-Key': API_KEY } }
        );
        const entries = pgcrRes.data.Response?.entries || [];
        const hasClanMate = entries.some(e =>
          clanMemberIds.includes(String(e.player.destinyUserInfo.membershipId)) &&
          String(e.player.destinyUserInfo.membershipId) !== String(membershipId)
        );
        if (hasClanMate) count++;
      } catch (pgErr) {
        if (pgErr.response && pgErr.response.status === 404) {
          console.warn(`PGCR для ${instanceId} не найден или профиль закрыт (Bungie API 404)`);
        } else {
          console.error('getClanActivityCount PGCR error:', pgErr.message, { instanceId });
        }
      }
    }

    return count;
  } catch (error) {
    // Если 404 - профиль не найден или закрыт – активностей нет
    if (error.response && error.response.status === 404) {
      console.warn(`Пользователь ${membershipId} не найден или профиль закрыт (Bungie API 404)`);
      return 0;
    }
    console.error('getClanActivityCount error:', error.message, {
      membershipId,
      membershipType
    });
    return 0;
  }
}

async function getClanMemberIds(clanId) {
    const res = await axios.get(
        `${BASE_URL}/GroupV2/${clanId}/Members/`,
        { headers: { 'X-API-Key': API_KEY } }
    );
    return res.data.Response.results.map(m => m.destinyUserInfo.membershipId);
}

module.exports = { parseMembershipId, getUserInfo, getClanActivityCount, getClanMemberIds };