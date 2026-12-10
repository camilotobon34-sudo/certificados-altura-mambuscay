export const agruparPorFechaExpedicion = (filas) => {
  const porFecha = new Map();

  for (const fila of filas) {
    const valor = fila.fechaExpedicion;
    const fecha = valor instanceof Date
      ? Number.isNaN(valor.getTime()) ? '' : valor.toISOString().slice(0, 10)
      : String(valor ?? '').slice(0, 10);
    const fechaParseada = new Date(`${fecha}T00:00:00Z`);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)
      || Number.isNaN(fechaParseada.getTime())
      || fechaParseada.toISOString().slice(0, 10) !== fecha) {
      throw new TypeError(`Fecha de expedición inválida: ${valor}`);
    }

    if (!porFecha.has(fecha)) porFecha.set(fecha, []);
    porFecha.get(fecha).push(fila);
  }

  return porFecha;
};
