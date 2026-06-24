const { Sequelize, DataTypes } = require('sequelize');

class RolePunishment extends Sequelize.Model {
  static init(sequelize) {
    return super.init({
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      discordId: DataTypes.STRING,
      roleId: DataTypes.STRING,
      warnId: DataTypes.INTEGER,
      expiresAt: DataTypes.DATE,
    }, {
      sequelize,
      modelName: 'RolePunishment',
      tableName: 'RolePunishments',
      freezeTableName: true,
      timestamps: false,
    });
  }
}

module.exports = RolePunishment;
