const axios = require('axios');
const config = require('../../../config.json');           // ваш root-config
const API_KEY = config.bungieApiKey;
const BASE    = 'https://www.bungie.net/Platform';

/**
 * Собирает K/D, точность и число матчей за последние 7 дней (PvP).
 * @param {number} membershipType – 1=Xbox,2=PSN,3=Steam
 * @param {string} membershipId   – BungieNet membershipId
 * @returns {{kd:string,acc:number,matches:number}|null}
 */
async function getWeeklyReport(membershipType, membershipId) {
  const url = `${BASE}/Destiny2/${membershipType}/Account/${membershipId}/Stats/`;
  const params = {
    groups: [1, 2],       // all characters + merged
    mode: 5,              // PvP
    periodType: 'RecentActivity'
  };
  const res = await axios.get(url, {
    params,
    headers: { 'X-API-Key': API_KEY }
  });
  const acts = res.data.Response?.mergedAllCharacters?.activities || [];
  if (!acts.length) return null;

  const kills  = acts.reduce((sum, a) => sum + a.values.kills.basic.value, 0);
  const deaths = acts.reduce((sum, a) => sum + a.values.deaths.basic.value, 0);
  const prec   = acts.reduce((sum, a) => sum + a.values.precisionKills.basic.value, 0);

  return {
    kd: deaths ? (kills / deaths).toFixed(2) : '∞',
    acc: kills ? Math.round((prec / kills) * 100) : 0,
    matches: acts.length,
  };
}

module.exports = { getWeeklyReport };