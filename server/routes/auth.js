const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const router = express.Router();
const { getUserByLogin } = require('../utils/users');

const JWT_SECRET = process.env.JWT_SECRET || 'supersecret'; // заменишь на .env

// POST /login
router.post('/login', async (req, res) => {
    const { login, password } = req.body;
    const user = getUserByLogin(login);

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
        return res.status(401).json({ error: 'Неверный логин или пароль' });
    }

    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '1h' });

    res.json({ token });
});

module.exports = router;

