const { Events } = require('discord.js');

const init = require('../functions/core/init.js');
const error = require('../functions/subFunctions/error.js');

module.exports = {
	name: Events.GuildMemberAdd,
	async execute(GuildMember) {
    init.GuildMemberAdd(GuildMember)
    .then(result => { 
      
  })
  .catch(result => { 
    console.log(result)
  });

    }

};

