const { Sequelize, DataTypes } = require("sequelize");

class tableConstant extends Sequelize.Model {
    static init(sequelize) {
        return super.init({
            NameConst: {
                type: DataTypes.STRING,
                primaryKey: true,
                allowNull: false,
            },
            ValueConst: DataTypes.STRING,
        }, {
            sequelize,
            modelName: "tableConstant",
            tableName: "tableConstant",
            freezeTableName: true,
        });
    }

    static associate(models) {
        // нет связей по умолчанию
    }
}

module.exports = tableConstant;
