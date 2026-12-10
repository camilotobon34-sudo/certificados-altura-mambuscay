export const GRUPOS_CURSO = Object.freeze({
  reentrenamiento: 'Reentrenamiento',
  autorizado: 'Autorizado',
  coordinador: 'Coordinador',
  otros: 'Otros cursos',
});

export const grupoCursoExcel = (fila = {}) => {
  const texto = `${fila.curso || ''} ${fila.nivel || ''} ${fila.tipoActividad || ''}`;
  if (fila.tipoActividadCodigo === 'REENTRENAMIENTO' || /reentrenamiento/i.test(texto)) return 'reentrenamiento';
  if (/coordinador/i.test(texto)) return 'coordinador';
  if (/autorizado/i.test(texto)) return 'autorizado';
  return 'otros';
};
