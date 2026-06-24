const { Sequelize } = require("sequelize");
const fs = require("fs");
const path = require("path");
require('dotenv').config();

const dbConfig = {
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    host: process.env.DB_HOST,
    dialect: "postgres",
    schema: "public",
};

const sequelize = new Sequelize(dbConfig.database, dbConfig.username, dbConfig.password, {
    host: dbConfig.host,
    dialect: dbConfig.dialect,
    dialectOptions: {
        options: `-c search_path=${dbConfig.schema}`,
    },
    logging: false,
    pool: {
        max: 400,
        min: 0,
    },
    define: {
        timestamps: true,
        createdAt: false,
        defaultValue: "Спизжено Саватун",
    },
});

// Автоматическая регистрация всех моделей
function loadModels(sequelizeInstance) {
    const modelsDir = path.join(__dirname, "models");

    fs.readdirSync(modelsDir)
        .filter(file => file.endsWith(".js"))
        .forEach(file => {
            const model = require(path.join(modelsDir, file));
            if (typeof model.init === "function") {
                model.init(sequelizeInstance);
            }
        });
}

// Инициализация базы и моделей
async function sequelizeInit() {
    try {
        await sequelize.authenticate();
        console.log("✅ БД подключена");
        loadModels(sequelize);

        // Пересоздаем таблицу в БД
        ; (async () => {

            await sequelize.sync({ })//alter: true
        })();
    } catch (e) {
        console.error("❌ Ошибка при подключении к БД:", e);
    }
}

module.exports = {
    sequelize,
    sequelizeInit
};