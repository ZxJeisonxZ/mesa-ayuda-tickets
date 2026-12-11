#!/usr/bin/env node
// MIG-03 · Verificación de la migración de datos
//
// Compara, ticket por ticket y campo por campo, el respaldo de origen con la tabla
// public.tickets en Supabase. Termina con código 0 si todo coincide y 1 si no.
//
// Uso:
//   node scripts/verificar-migracion.mjs <ruta-del-respaldo.json>

import { leerConfiguracion, crearClienteRest, leerRespaldo, clasificar, huella, linea } from './comun.mjs';

async function main() {
  const ruta = process.argv[2];
  if (!ruta) {
    console.error('Uso: node scripts/verificar-migracion.mjs <ruta-del-respaldo.json>');
    process.exit(2);
  }

  const respaldo = leerRespaldo(ruta);
  const { validos, rechazados } = clasificar(respaldo.tickets);
  validos.sort((a, b) => a.id - b.id);
  const api = crearClienteRest(leerConfiguracion());
  const destino = await api.peticion('/tickets?select=*&order=id.asc');
  const porId = new Map(destino.map((f) => [Number(f.id), f]));

  const faltantes = [];
  const diferentes = [];
  for (const esperado of validos) {
    const real = porId.get(esperado.id);
    if (!real) faltantes.push(esperado.id);
    else if (huella(real) !== huella(esperado)) diferentes.push(esperado.id);
  }
  const idsOrigen = new Set(validos.map((f) => f.id));
  const adicionales = destino.filter((f) => !idsOrigen.has(Number(f.id))).map((f) => Number(f.id));

  const conteo = (lista, campo) =>
    lista.reduce((acc, f) => ({ ...acc, [f[campo]]: (acc[f[campo]] ?? 0) + 1 }), {});
  const migrados = destino.filter((f) => idsOrigen.has(Number(f.id)));

  console.log(linea('='));
  console.log('Verificación de la migración · origen (respaldo JSON) vs destino (Supabase)');
  console.log(linea('='));
  console.log(`Tickets en el respaldo             : ${respaldo.tickets.length}`);
  console.log(`Rechazados por el esquema (esperado): ${rechazados.length}${rechazados.length ? ` (#${rechazados.map((r) => r.id).join(', #')})` : ''}`);
  console.log(`Tickets válidos a comparar         : ${validos.length}`);
  console.log(`Filas en public.tickets            : ${destino.length}`);
  console.log(linea());
  const fila = (nombre, ok, detalle) => console.log(`${ok ? '[OK]   ' : '[FALLA]'} ${nombre.padEnd(34)} ${detalle}`);
  fila('Todos los tickets válidos migrados', faltantes.length === 0, faltantes.length ? `faltan #${faltantes.join(', #')}` : `${validos.length}/${validos.length}`);
  fila('Contenido idéntico campo a campo', diferentes.length === 0, diferentes.length ? `difieren #${diferentes.join(', #')}` : '10 campos por ticket');
  fila('#ID originales conservados', faltantes.length === 0, `rango #${Math.min(...idsOrigen)} a #${Math.max(...idsOrigen)}`);
  console.log(linea());
  console.log('Distribución por estado    origen / destino');
  const eo = conteo(validos, 'estado');
  const ed = conteo(migrados, 'estado');
  for (const e of ['abierto', 'en_progreso', 'resuelto', 'cerrado']) {
    console.log(`  ${e.padEnd(24)} ${String(eo[e] ?? 0).padStart(6)} / ${ed[e] ?? 0}`);
  }
  console.log('Distribución por prioridad origen / destino');
  const po = conteo(validos, 'prioridad');
  const pd = conteo(migrados, 'prioridad');
  for (const p of ['baja', 'media', 'alta', 'critica']) {
    console.log(`  ${p.padEnd(24)} ${String(po[p] ?? 0).padStart(6)} / ${pd[p] ?? 0}`);
  }
  if (adicionales.length) {
    console.log(linea());
    console.log(`Información: hay ${adicionales.length} ticket(s) en destino que no vienen del respaldo (#${adicionales.join(', #')}), creados después de la migración.`);
  }
  console.log(linea());
  const exito = faltantes.length === 0 && diferentes.length === 0;
  console.log(`Resultado: ${exito ? 'VERIFICACIÓN EXITOSA' : 'VERIFICACIÓN FALLIDA'}`);
  process.exit(exito ? 0 : 1);
}

main().catch((error) => {
  console.error(`ERROR: ${error.message}`);
  process.exit(1);
});
