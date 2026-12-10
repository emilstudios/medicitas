const db = require('./db');
const bcrypt = require('bcryptjs');

const up = db.prepare(`
  INSERT INTO users(username, password, role) VALUES(?,?,?)
  ON CONFLICT(username) DO UPDATE SET password = excluded.password, role = excluded.role
`);
up.run('admin', bcrypt.hashSync('admin123', 10), 'administrador');
up.run('recepcion', bcrypt.hashSync('recep123', 10), 'recepcionista');

console.log(db.prepare('SELECT id, username, role FROM users').all());