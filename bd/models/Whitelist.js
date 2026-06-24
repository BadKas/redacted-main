const { Sequelize, DataTypes } = require("sequelize");

class Whitelist extends Sequelize.Model {
    static init(sequelize) {
        return super.init({
            discordId: {
                type: DataTypes.STRING,
                unique: true,
                allowNull: false,
            },
            createdAt: DataTypes.DATE,
        }, {
            sequelize,
            modelName: "Whitelist",
            tableName: "Whitelist",
            freezeTableName: true,
        });
    }
}

module.exports = Whitelist;