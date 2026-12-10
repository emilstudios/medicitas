const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const db = new Database(process.env.DB_FILE || 'medicitas.db');

db.exec(`
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, username TEXT UNIQUE, password TEXT, role TEXT);
CREATE TABLE IF NOT EXISTS patients(id INTEGER PRIMARY KEY, name TEXT NOT NULL, cedula TEXT, phone TEXT);
CREATE TABLE IF NOT EXISTS doctors(id INTEGER PRIMARY KEY, name TEXT NOT NULL, specialty TEXT NOT NULL, start_hour INTEGER DEFAULT 8, end_hour INTEGER DEFAULT 17);
CREATE TABLE IF NOT EXISTS appointments(id INTEGER PRIMARY KEY, patient_id INTEGER, doctor_id INTEGER, date TEXT, time TEXT, status TEXT DEFAULT 'activa');
`);

if (!db.prepare('SELECT 1 FROM users WHERE username=?').get('admin')) {
  const ins = db.prepare('INSERT INTO users(username,password,role) VALUES(?,?,?)');
  ins.run('admin', bcrypt.hashSync('admin123', 10), 'administrador');
  ins.run('recepcion', bcrypt.hashSync('recep123', 10), 'recepcionista');
}
module.exports = db;