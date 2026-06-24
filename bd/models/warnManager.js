const { Sequelize, DataTypes } = require("sequelize");

class warnManager extends Sequelize.Model {
    static init(sequelize) {
        return super.init({
            discordId: {
                type: DataTypes.STRING,
                primaryKey: true,
                allowNull: false,
            },
            manager: DataTypes.STRING,
            warnDescription: DataTypes.STRING,
            warnReason: DataTypes.STRING,
            createdAt: DataTypes.DATE,
        }, {
            sequelize,
            modelName: "warnManager",
            tableName: "WarnList",
            freezeTableName: true,
        });
    }

    static associate(models) {
        // this.belongsTo(models.RavenUsers, { foreignKey: "discordId", targetKey: "discordId" });
    }
}

module.exports = warnManager;
