const bcrypt = require('bcryptjs');

const users = [
  {
    id: 1,
    login: 'Kas',
    passwordHash: bcrypt.hashSync('urk9!Z7SQ!R8=Pz!CHSkVPkXl2blMM9Utd', 10),
  },
];

function getUserByLogin(login) {
  return users.find(u => u.login === login);
}

module.exports = { getUserByLogin };
