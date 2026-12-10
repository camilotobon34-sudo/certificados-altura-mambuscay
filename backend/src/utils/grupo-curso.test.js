import assert from 'node:assert/strict';
import { test } from 'node:test';
import { grupoCursoExcel } from './grupo-curso.js';

test('clasifica cursos por tipo de actividad y nivel', () => {
  assert.equal(grupoCursoExcel({ tipoActividadCodigo: 'REENTRENAMIENTO' }), 'reentrenamiento');
  assert.equal(grupoCursoExcel({ nivel: 'Trabajador autorizado' }), 'autorizado');
  assert.equal(grupoCursoExcel({ curso: 'Coordinador de trabajo en alturas' }), 'coordinador');
  assert.equal(grupoCursoExcel({ curso: 'Rescate industrial' }), 'otros');
});
