const { test, expect } = require('@playwright/test');

async function login(page, user, pass) {
  await page.goto('/');
  await page.fill('#username', user);
  await page.fill('#password', pass);
  await page.click('#btn-login');
}

test('login con credenciales incorrectas muestra error', async ({ page }) => {
  await login(page, 'admin', 'incorrecta');
  await expect(page.locator('#msg')).not.toBeEmpty();
  await expect(page.locator('#app')).toBeHidden();
});

test('recepcionista no ve la sección de médicos', async ({ page }) => {
  await login(page, 'recepcion', 'recep123');
  await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('#who')).toHaveText('recepcionista');
  await expect(page.locator('#doctor-section')).toBeHidden();
});

test('flujo completo: registrar paciente y médico, agendar y cancelar cita', async ({ page }) => {
  const id = Date.now();
  const paciente = `Paciente ${id}`;
  const medico = `Dr. Prueba ${id}`;
  const especialidad = 'Cardiología';

  await login(page, 'admin', 'admin123');
  await expect(page.locator('#who')).toHaveText('administrador');
  await expect(page.locator('#doctor-section')).toBeVisible();

  // Registrar médico
  await page.fill('#d-name', medico);
  await page.fill('#d-spec', especialidad);
  await page.click('#btn-doctor');
  await expect(page.locator('#a-doctor')).toContainText(medico);

  // Registrar paciente
  await page.fill('#p-name', paciente);
  await page.fill('#p-cedula', '00112345678');
  await page.fill('#p-phone', '8095551234');
  await page.click('#btn-patient');
  await expect(page.locator('#patients')).toContainText(paciente);

  // Agendar cita
  await page.selectOption('#a-patient', { label: paciente });
  await page.selectOption('#a-doctor', { label: `${medico} - ${especialidad}` });
  await page.fill('#a-date', '2030-01-15');
  await page.fill('#a-time', '10:00');
  await page.click('#btn-appt');
  await expect(page.locator('#a-msg')).toHaveText('Cita agendada');

  const fila = page.locator('#appts tr', { hasText: paciente });
  await expect(fila).toContainText('activa');

  // Cancelar cita
  await fila.locator('.cancel').click();
  await expect(fila).toContainText('cancelada');
});

test('no permite agendar dos citas al mismo médico a la misma hora', async ({ page }) => {
  const id = Date.now();
  const paciente = `Paciente ${id}`;
  const medico = `Dr. Choque ${id}`;

  await login(page, 'admin', 'admin123');
  await page.fill('#d-name', medico);
  await page.fill('#d-spec', 'Pediatría');
  await page.click('#btn-doctor');
  await page.fill('#p-name', paciente);
  await page.click('#btn-patient');
  await expect(page.locator('#patients')).toContainText(paciente);

  await page.selectOption('#a-patient', { label: paciente });
  await page.selectOption('#a-doctor', { label: `${medico} - Pediatría` });
  await page.fill('#a-date', '2030-02-20');
  await page.fill('#a-time', '09:00');
  await page.click('#btn-appt');
  await expect(page.locator('#a-msg')).toHaveText('Cita agendada');

  await page.click('#btn-appt');
  await expect(page.locator('#a-msg')).toContainText('ocupado');
});