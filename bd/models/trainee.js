const { Sequelize, DataTypes } = require("sequelize");

class Trainee extends Sequelize.Model {
    static init(sequelize) {
        return super.init({
            discordId: { type: DataTypes.STRING, primaryKey: true },
            bungieNetId: DataTypes.STRING,
            startedAt: DataTypes.DATE,
            status: { type: DataTypes.ENUM('active', 'completed', 'failed'), defaultValue: 'active' },
            result: DataTypes.STRING, // например: 'Success', 'No activity', ...
            comment: DataTypes.STRING, // комментарий модератора
        }, {
            sequelize,
            modelName: "Trainee",
            tableName: "Trainees",
            freezeTableName: true,
        });
    }
}
module.exports = Trainee;