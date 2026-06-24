const { Sequelize, DataTypes } = require("sequelize");

class UsersBNG extends Sequelize.Model {
    static init(sequelize) {
        return super.init({
            discordId: {
                type: DataTypes.STRING,
                primaryKey: true,
                allowNull: false,
            },
            membershipId: DataTypes.STRING,
            uniqueName: DataTypes.STRING,
            updatedAt: DataTypes.DATE,
        }, {
            sequelize,
            modelName: "UsersBNG",
            tableName: "UsersBNG",
            freezeTableName: true,
        });
    }

    static associate(models) {
        // Пример связи (если понадобится)
        // this.belongsTo(models.RavenUsers, { foreignKey: 'discordId', targetKey: 'discordId' });
    }
}

module.exports = UsersBNG;