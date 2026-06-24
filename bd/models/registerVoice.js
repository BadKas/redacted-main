const { Sequelize, DataTypes } = require("sequelize");

class registerVoice extends Sequelize.Model {
    static init(sequelize) {
        return super.init({
            discordId: {
                type: DataTypes.STRING,
                primaryKey: true,
                allowNull: false,
            },
            registerTime: DataTypes.INTEGER.UNSIGNED,
            registerTotalTime: DataTypes.INTEGER.UNSIGNED,
            updatedAt: DataTypes.DATE,
        }, {
            sequelize,
            modelName: "registerVoice",
            tableName: "Voice",
            freezeTableName: true,
        });
    }

    static associate(models) {
        // this.belongsTo(models.RavenUsers, { foreignKey: "discordId", targetKey: "discordId" });
    }
}

module.exports = registerVoice;
