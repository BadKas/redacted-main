const { Sequelize, DataTypes } = require('sequelize');

class Warn extends Sequelize.Model {
  static init(sequelize) {
    return super.init({
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      discordId: DataTypes.STRING,
      rule: DataTypes.STRING,
      comment: DataTypes.STRING,
      moderatorId: DataTypes.STRING,
      messageId: DataTypes.STRING,
      createdAt: DataTypes.DATE,
    }, {
      sequelize,
      modelName: 'Warn',
      tableName: 'Warns',
      freezeTableName: true,
    });
  }
}

module.exports = Warn;
