const request = require('supertest');
const app = require('../../server');

let tokenAdmin, tokenRecep, patientId, doctorId;
const FECHA = '2030-01-15';

const auth = t => ({ Authorization: 'Bearer ' + t });

describe('RF01 Login', () => {
  test('admin entra con credenciales válidas', async () => {
    const r = await request(app).post('/api/login').send({ username: 'admin', password: 'admin123' });
    expect(r.status).toBe(200);
    expect(r.body.role).toBe('administrador');
    tokenAdmin = r.body.token;
  });

  test('recepcionista entra con credenciales válidas', async () => {
    const r = await request(app).post('/api/login').send({ username: 'recepcion', password: 'recep123' });
    expect(r.status).toBe(200);
    tokenRecep = r.body.token;
  });

  test('rechaza contraseña incorrecta', async () => {
    const r = await request(app).post('/api/login').send({ username: 'admin', password: 'mala' });
    expect(r.status).toBe(401);
  });

  test('rechaza acceso sin token', async () => {
    const r = await request(app).get('/api/patients');
    expect(r.status).toBe(401);
  });
});

describe('RF02 Pacientes', () => {
  test('rechaza paciente sin nombre', async () => {
    const r = await request(app).post('/api/patients').set(auth(tokenRecep)).send({ cedula: '123' });
    expect(r.status).toBe(400);
  });

  test('registra paciente válido', async () => {
    const r = await request(app).post('/api/patients').set(auth(tokenRecep))
      .send({ name: 'Juan Pérez', cedula: '00112345678', phone: '8095551234' });
    expect(r.status).toBe(201);
    patientId = r.body.id;
  });
});

describe('RF03 Médicos', () => {
  test('recepcionista NO puede registrar médicos', async () => {
    const r = await request(app).post('/api/doctors').set(auth(tokenRecep))
      .send({ name: 'Dr. Test', specialty: 'Pediatría' });
    expect(r.status).toBe(403);
  });

  test('administrador registra médico', async () => {
    const r = await request(app).post('/api/doctors').set(auth(tokenAdmin))
      .send({ name: 'Dra. Rosa Díaz', specialty: 'Cardiología' });
    expect(r.status).toBe(201);
    doctorId = r.body.id;
  });
});

describe('RF04 Agendar cita', () => {
  const cita = (time) => ({ patient_id: patientId, doctor_id: doctorId, date: FECHA, time });

  test('agenda una cita válida', async () => {
    const r = await request(app).post('/api/appointments').set(auth(tokenRecep)).send(cita('09:00'));
    expect(r.status).toBe(201);
  });

  test('rechaza hora fuera del horario del médico', async () => {
    const r = await request(app).post('/api/appointments').set(auth(tokenRecep)).send(cita('20:00'));
    expect(r.status).toBe(400);
  });

  test('rechaza choque de horario con el mismo médico', async () => {
    const r = await request(app).post('/api/appointments').set(auth(tokenRecep)).send(cita('09:00'));
    expect(r.status).toBe(409);
  });
});

describe('RF05 y RF06 Buscar y cancelar', () => {
  let citaId;

  test('busca citas por nombre de paciente', async () => {
    const r = await request(app).get('/api/appointments?q=Juan').set(auth(tokenRecep));
    expect(r.status).toBe(200);
    expect(r.body.length).toBeGreaterThan(0);
    citaId = r.body[0].id;
  });

  test('cancela una cita', async () => {
    const r = await request(app).put(`/api/appointments/${citaId}/cancel`).set(auth(tokenRecep));
    expect(r.status).toBe(200);
  });

  test('el horario cancelado se puede volver a usar', async () => {
    const r = await request(app).post('/api/appointments').set(auth(tokenRecep))
      .send({ patient_id: patientId, doctor_id: doctorId, date: FECHA, time: '09:00' });
    expect(r.status).toBe(201);
  });
});