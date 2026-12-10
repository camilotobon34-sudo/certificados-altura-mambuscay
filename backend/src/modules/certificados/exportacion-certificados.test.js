import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import ExcelJS from 'exceljs';
import { generarExcelCertificados } from './certificados.service.js';
import { pool } from '../../config/db.js';

after(() => pool.end());

const fila = (overrides = {}) => ({
  tipoDocumento: 'CC',
  cc: '123456789',
  nombres: 'ANA MARIA',
  apellidos: 'PEREZ LOPEZ',
  genero: 'F',
  fechaNacimiento: '1990-04-15',
  empresa: 'EMPRESA DE PRUEBA',
  arl: 'SURA',
  curso: 'Trabajo en alturas',
  nivel: 'Trabajador autorizado',
  tipoActividad: 'Formación',
  tipoActividadCodigo: 'BASICO',
  numeroCertificado: 'MAM-2026-001',
  estado: 'VIGENTE',
  fechaRegistro: '2026-11-25',
  horaRegistro: '10:15:30',
  fechaExpedicion: '2026-11-25',
  fechaVencimiento: '2027-11-25',
  ...overrides,
});

const fechaIso = (value) => value.toISOString().slice(0, 10);

test('genera hojas por clasificación y fecha real, con reconteo diario', async () => {
  const filas = [
    fila({
      fechaExpedicion: '2026-11-20',
      curso: 'Reentrenamiento en alturas',
      tipoActividadCodigo: 'REENTRENAMIENTO',
      nivel: 'Reentrenamiento',
    }),
    fila({ fechaExpedicion: '2026-11-24' }),
    fila({
      fechaExpedicion: '2026-11-24',
      curso: 'Trabajo en alturas - Coordinador',
      nivel: 'Coordinador',
    }),
  ];

  const contenido = await generarExcelCertificados(filas);
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(contenido);

  assert.deepEqual(libro.worksheets.map((hoja) => hoja.name), [
    'Reconteo',
    'Reentrenamiento',
    'Autorizado',
    'Coordinador',
    'Otros cursos',
    '24-11-2026',
    '20-11-2026',
  ]);
  assert.equal(libro.getWorksheet('24-11-2026').rowCount, 3);
  assert.equal(libro.getWorksheet('20-11-2026').rowCount, 2);
  assert.equal(libro.getWorksheet('Reentrenamiento').rowCount, 2);
  assert.equal(libro.getWorksheet('Autorizado').rowCount, 2);
  assert.equal(libro.getWorksheet('Coordinador').rowCount, 2);

  const reconteo = libro.getWorksheet('Reconteo');
  assert.deepEqual(reconteo.getRow(2).values.slice(1), [
    'Fecha',
    'Reentrenamiento',
    'Autorizado',
    'Coordinador',
    'Otros cursos',
    'Total',
  ]);
  assert.equal(fechaIso(reconteo.getCell('A3').value), '2026-11-24');
  assert.deepEqual(reconteo.getRow(3).values.slice(2), [0, 1, 1, 0, 2]);
  assert.equal(fechaIso(reconteo.getCell('A4').value), '2026-11-20');
  assert.deepEqual(reconteo.getRow(4).values.slice(2), [1, 0, 0, 0, 1]);
});

test('conserva el orden de columnas de plantilla y los campos de control', async () => {
  const contenido = await generarExcelCertificados([fila({
    fechaRegistro: '2026-11-25',
    horaRegistro: '10:15:30',
    fechaExpedicion: '2026-11-20',
  })]);
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(contenido);
  const hoja = libro.getWorksheet('20-11-2026');

  assert.deepEqual(hoja.getRow(1).values.slice(1, 16), [
    'tipo_documento',
    'documento',
    'priner nombre',
    'segundo nombre',
    'primer apellido',
    'segundo apellido',
    'genero',
    'pais nacimiento',
    'fecha',
    'nivel educativo',
    'area de trabajo',
    'cargo actual',
    'SECTOR',
    'EMPLEADOR',
    'ARL',
  ]);
  assert.equal(fechaIso(hoja.getCell('P2').value), '1990-04-15');
  assert.equal(hoja.getCell('I2').value.toISOString().slice(0, 10), '2026-11-20');
  assert.equal(hoja.getCell('U2').value.toISOString().slice(0, 10), '2026-11-25');
  assert.equal(hoja.getCell('V2').value, '10:15:30');
});

test('rejects invalid issue dates instead of grouping them under the wrong day', () => {
  assert.throws(
    () => generarExcelCertificados([fila({ fechaExpedicion: '2026-02-30' })]),
    /Fecha de expedición inválida/,
  );
});
