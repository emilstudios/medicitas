const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const path = require('path');
const db = require('./db');

const SECRET = process.env.JWT_SECRET || 'medicitas-dev';
const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const auth = (roles) => (req, res, next) => {
  try {
    const token = (req.headers.authorization || '').replace('Bearer ', '');
    const u = jwt.verify(token, SECRET);
    if (roles && !roles.includes(u.role)) return res.status(403).json({ error: 'Sin permiso' });
    req.user = u; next();
  } catch { res.status(401).json({ error: 'No autenticado' }); }
};

// RF01 Login
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const u = db.prepare('SELECT * FROM users WHERE username=?').get(username || '');
  if (!u || !bcrypt.compareSync(password || '', u.password))
    return res.status(401).json({ error: 'Credenciales inválidas' });
  const token = jwt.sign({ id: u.id, role: u.role, username: u.username }, SECRET, { expiresIn: '8h' });
  res.json({ token, role: u.role });
});

// RF02 Pacientes
app.get('/api/patients', auth(), (req, res) =>
  res.json(db.prepare('SELECT * FROM patients ORDER BY id DESC').all()));

app.post('/api/patients', auth(), (req, res) => {
  const { name, cedula, phone } = req.body;
  if (!name) return res.status(400).json({ error: 'El nombre es obligatorio' });
  const r = db.prepare('INSERT INTO patients(name,cedula,phone) VALUES(?,?,?)').run(name, cedula || '', phone || '');
  res.status(201).json({ id: r.lastInsertRowid, name, cedula, phone });
});

app.put('/api/patients/:id', auth(), (req, res) => {
  const { name, cedula, phone } = req.body;
  if (!name) return res.status(400).json({ error: 'El nombre es obligatorio' });
  const r = db.prepare('UPDATE patients SET name=?,cedula=?,phone=? WHERE id=?').run(name, cedula || '', phone || '', req.params.id);
  if (!r.changes) return res.status(404).json({ error: 'Paciente no existe' });
  res.json({ ok: true });
});

// RF03 Médicos (solo administrador crea)
app.get('/api/doctors', auth(), (req, res) =>
  res.json(db.prepare('SELECT * FROM doctors ORDER BY name').all()));

app.post('/api/doctors', auth(['administrador']), (req, res) => {
  const { name, specialty, start_hour = 8, end_hour = 17 } = req.body;
  if (!name || !specialty) return res.status(400).json({ error: 'Nombre y especialidad son obligatorios' });
  const r = db.prepare('INSERT INTO doctors(name,specialty,start_hour,end_hour) VALUES(?,?,?,?)').run(name, specialty, start_hour, end_hour);
  res.status(201).json({ id: r.lastInsertRowid, name, specialty });
});

// RF04 Agendar cita con validación de choques
app.post('/api/appointments', auth(), (req, res) => {
  const { patient_id, doctor_id, date, time } = req.body;
  if (!patient_id || !doctor_id || !date || !time) return res.status(400).json({ error: 'Faltan datos de la cita' });
  const doc = db.prepare('SELECT * FROM doctors WHERE id=?').get(doctor_id);
  const pat = db.prepare('SELECT 1 FROM patients WHERE id=?').get(patient_id);
  if (!doc || !pat) return res.status(404).json({ error: 'Paciente o médico no existe' });
  const hour = parseInt(time.split(':')[0], 10);
  if (hour < doc.start_hour || hour >= doc.end_hour)
    return res.status(400).json({ error: 'Hora fuera del horario del médico' });
  const busy = db.prepare("SELECT 1 FROM appointments WHERE doctor_id=? AND date=? AND time=? AND status='activa'").get(doctor_id, date, time);
  if (busy) return res.status(409).json({ error: 'El médico ya tiene una cita a esa hora (horario ocupado)' });
  const r = db.prepare('INSERT INTO appointments(patient_id,doctor_id,date,time) VALUES(?,?,?,?)').run(patient_id, doctor_id, date, time);
  res.status(201).json({ id: r.lastInsertRowid });
});

// RF05 Listar y buscar
app.get('/api/appointments', auth(), (req, res) => {
  const q = req.query.q || '', date = req.query.date || '';
  const rows = db.prepare(`
    SELECT a.id,a.date,a.time,a.status,p.name AS patient,d.name AS doctor
    FROM appointments a JOIN patients p ON p.id=a.patient_id JOIN doctors d ON d.id=a.doctor_id
    WHERE (?='' OR p.name LIKE '%'||?||'%' OR d.name LIKE '%'||?||'%') AND (?='' OR a.date=?)
    ORDER BY a.date,a.time`).all(q, q, q, date, date);
  res.json(rows);
});

// RF06 Cancelar
app.put('/api/appointments/:id/cancel', auth(), (req, res) => {
  const r = db.prepare("UPDATE appointments SET status='cancelada' WHERE id=?").run(req.params.id);
  if (!r.changes) return res.status(404).json({ error: 'Cita no existe' });
  res.json({ ok: true });
});

module.exports = app;
if (require.main === module) app.listen(3000, () => console.log('MediCitas en http://localhost:3000'));