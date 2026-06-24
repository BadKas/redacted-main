const { Sequelize, DataTypes } = require("sequelize");

class RavenUsers extends Sequelize.Model {
    static init(sequelize) {
        return super.init({
            discordId: {
                type: DataTypes.STRING,
                primaryKey: true,
                allowNull: false,
            },
            status: DataTypes.STRING,
            joinedat: DataTypes.DATE,
        }, {
            sequelize,
            modelName: "RavenUsers",
            tableName: "RavenUsers",
            freezeTableName: true,
        });
    }
}

module.exports = RavenUsers;