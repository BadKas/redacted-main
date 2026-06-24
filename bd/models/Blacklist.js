const { Sequelize, DataTypes } = require("sequelize");

class Blacklist extends Sequelize.Model {
    static init(sequelize) {
        return super.init({
            discordId: {
                type: DataTypes.STRING,
                primaryKey: true,
                allowNull: false,
            },
            membershipId: DataTypes.STRING,
            reason: DataTypes.STRING,
            moderatorId: DataTypes.STRING,
            createdAt: DataTypes.DATE,
        }, {
            sequelize,
            modelName: "Blacklist",
            tableName: "Blacklist",
            freezeTableName: true,
        });
    }
}

module.exports = Blacklist;