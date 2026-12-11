#!/usr/bin/env node
// MIG-03 · Migración de datos: respaldo JSON de la v1.4.0 (localStorage) -> tabla public.tickets (Supabase)
//
// Uso:
//   node scripts/migrar-respaldo.mjs <ruta-del-respaldo.json> [--simular]
//
//   --simular  Hace todas las validaciones y transformaciones, pero no escribe en la base de datos.
//
// El script es idempotente: si se ejecuta de nuevo, los tickets que ya existen (mismo #ID)
// no se duplican ni se sobrescriben.

import { mkdirSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { leerConfiguracion, crearClienteRest, leerRespaldo, clasificar, linea } from './comun.mjs';

const TAMANO_LOTE = 100;

async function main() {
  const args = process.argv.slice(2);
  const simular = args.includes('--simular');
  const ruta = args.find((a) => !a.startsWith('--'));
  if (!ruta) {
    console.error('Uso: node scripts/migrar-respaldo.mjs <ruta-del-respaldo.json> [--simular]');
    process.exit(2);
  }

  console.log(linea('='));
  console.log(`Migración de datos · Mesa de Ayuda 1.4.0 -> 2.0.0${simular ? '  [SIMULACIÓN]' : ''}`);
  console.log(linea('='));

  // 1. Extracción: leer el respaldo generado por la HU-05
  const respaldo = leerRespaldo(ruta);
  console.log(`[1/5] Origen     : ${basename(ruta)}`);
  console.log(`      Exportado  : ${respaldo.exportadoEn ?? 'sin fecha'} (formato v${respaldo.versionFormato ?? '?'})`);
  console.log(`      Tickets    : ${respaldo.tickets.length}`);

  // 2. Transformación y validación contra el esquema destino
  const { validos, rechazados } = clasificar(respaldo.tickets);
  console.log(`[2/5] Validación : ${validos.length} válidos, ${rechazados.length} rechazados`);
  for (const r of rechazados) {
    console.log(`      - Rechazado #${r.id} "${r.titulo}": ${r.motivos.join('; ')}`);
  }

  const { url, clave } = leerConfiguracion();
  const api = crearClienteRest({ url, clave });
  console.log(`[3/5] Destino    : ${url.replace(/^https?:\/\//, '')} · tabla public.tickets`);

  const existentes = await api.peticion('/tickets?select=id');
  const idsExistentes = new Set(existentes.map((f) => Number(f.id)));
  const nuevos = validos.filter((f) => !idsExistentes.has(f.id));
  const omitidos = validos.length - nuevos.length;
  console.log(`      Filas actuales en destino: ${existentes.length} · a insertar: ${nuevos.length} · ya existentes (se omiten): ${omitidos}`);

  // 3. Carga por lotes
  let insertados = 0;
  if (!simular) {
    for (let i = 0; i < nuevos.length; i += TAMANO_LOTE) {
      const lote = nuevos.slice(i, i + TAMANO_LOTE);
      const resultado = await api.peticion('/tickets?on_conflict=id', {
        method: 'POST',
        body: lote,
        prefer: 'resolution=ignore-duplicates,return=representation',
      });
      insertados += resultado.length;
    }
  }
  console.log(`[4/5] Carga      : ${simular ? 'omitida (simulación)' : `${insertados} filas insertadas`}`);

  // 4. Ajuste del consecutivo para que los nuevos tickets continúen desde el último #ID
  let secuencia = null;
  if (!simular) {
    secuencia = await api.peticion('/rpc/sincronizar_secuencia_tickets', { method: 'POST', body: {} });
  }
  console.log(`[5/5] Secuencia  : ${simular ? 'omitida (simulación)' : `siguiente #ID = ${Number(secuencia) + 1}`}`);

  // 5. Reporte
  const reporte = {
    fecha: new Date().toISOString(),
    simulacion: simular,
    origen: { archivo: basename(ruta), exportadoEn: respaldo.exportadoEn, tickets: respaldo.tickets.length },
    destino: { tabla: 'public.tickets', filasAntes: existentes.length },
    resultado: { validos: validos.length, insertados, omitidosPorExistir: omitidos, rechazados },
  };
  mkdirSync('reportes', { recursive: true });
  const archivoReporte = `reportes/migracion-${reporte.fecha.replace(/[:.]/g, '-')}.json`;
  writeFileSync(archivoReporte, JSON.stringify(reporte, null, 2));

  console.log(linea());
  console.log(`Resultado: ${simular ? 'SIMULACIÓN COMPLETA' : 'MIGRACIÓN COMPLETA'} · reporte en ${archivoReporte}`);
  if (rechazados.length) {
    console.log(`Atención: ${rechazados.length} ticket(s) no cumplen el esquema destino y quedan para corrección manual.`);
  }
}

main().catch((error) => {
  console.error(`ERROR: ${error.message}`);
  process.exit(1);
});
