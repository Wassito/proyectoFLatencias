/**
 * Script de Experimentación - Medición de latencia
 * Ejecuta 35 iteraciones por endpoint, por modelo, por volumen
 * Guarda resultados en CSV
 * 
 * Uso: node scripts/runExperiment.js [volumen]
 * Ejemplo: node scripts/runExperiment.js 1000
 */
require('dotenv').config();
const axios = require('axios');
const { performance } = require('perf_hooks');
const fs = require('fs');
const path = require('path');

const BASE_URL = process.env.API_URL || 'http://localhost:3000';
const ITERACIONES = 35;
const DELAY_MS = 50; // delay entre peticiones para evitar saturación
const VOLUME = parseInt(process.argv[2]) || 1000;

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// ============================================================
// GENERADORES DE PAYLOAD para endpoints de escritura
// ============================================================
function generarUsuario() {
  return {
    nombre_completo: `Test User ${Date.now()}`,
    correo_electronico: `test_${Date.now()}_${Math.random().toString(36).substr(2,5)}@test.com`,
    telefono: `+521${Math.floor(Math.random() * 9000000000) + 1000000000}`,
    estado: 'Activo'
  };
}

function generarEvento(modelo) {
  const ts = Date.now();
  if (modelo === 'B') {
    return {
      nombre_evento: `Evento Test B ${ts}`,
      categoria_evento: 'Conference',
      estado: 'Activo',
      fechas: [{
        id_fecha: `FECHA-TEST-${ts}`,
        nombre_fecha: 'Día Principal',
        fecha_inicio: new Date(Date.now() + 30 * 86400000),
        fecha_fin: new Date(Date.now() + 30 * 86400000 + 4 * 3600000),
        recinto: { nombre: 'Auditorio Test', direccion: 'Av. Test 123', ciudad: 'Guadalajara' },
        capacidad: 200
      }],
      boletos: [{
        id_boleto: `TICKET-TEST-${ts}`,
        nombre_boleto: 'General Pass',
        precio: 150,
        cantidad_total: 100,
        cantidad_disponible: 100,
        venta_inicio: new Date(),
        venta_fin: new Date(Date.now() + 20 * 86400000)
      }]
    };
  } else {
    return {
      nombre_evento: `Evento Test A ${ts}`,
      categoria_evento: 'Conference',
      estado: 'Activo',
      fechas: [{
        nombre_fecha: 'Día Principal',
        fecha_inicio: new Date(Date.now() + 30 * 86400000),
        fecha_fin: new Date(Date.now() + 30 * 86400000 + 4 * 3600000),
        recinto: { nombre: 'Auditorio Test', direccion: 'Av. Test 123', ciudad: 'Guadalajara' },
        capacidad: 200
      }],
      boletos: [{
        nombre_boleto: 'General Pass',
        precio: 150,
        cantidad_total: 100,
        cantidad_disponible: 100,
        venta_inicio: new Date(),
        venta_fin: new Date(Date.now() + 20 * 86400000)
      }]
    };
  }
}

// ============================================================
// CARGADOR DE IDs de referencia
// ============================================================
function cargarMeta(volume) {
  const metaPath = path.join(__dirname, `seed_meta_${volume}.json`);
  if (!fs.existsSync(metaPath)) {
    throw new Error(`❌ No se encontró seed_meta_${volume}.json. Ejecuta primero: npm run seed:${volume}`);
  }
  return JSON.parse(fs.readFileSync(metaPath, 'utf8'));
}

// ============================================================
// RUNNER de iteraciones para un endpoint
// ============================================================
async function medirEndpoint(config) {
  const { label, method, urlFn, bodyFn, modelo, volumen } = config;
  const mediciones = [];

  process.stdout.write(`  ${label} (${ITERACIONES} iter): `);

  for (let i = 0; i < ITERACIONES; i++) {
    const url = typeof urlFn === 'function' ? urlFn() : urlFn;
    const body = bodyFn ? bodyFn() : undefined;
    
    const t0 = performance.now();
    try {
      const resp = await axios({
        method,
        url,
        data: body,
        timeout: 30000,
        validateStatus: () => true
      });
      const t1 = performance.now();
      
      // Preferir latencia interna de DB si está disponible
      const dbLatency = resp.data?.db_latency_ms;
      const httpLatency = parseFloat((t1 - t0).toFixed(3));
      
      mediciones.push({
        modelo,
        volumen,
        endpoint: label,
        iteracion: i + 1,
        http_latency_ms: httpLatency,
        db_latency_ms: dbLatency || httpLatency,
        status: resp.status
      });
      
      process.stdout.write(i % 7 === 6 ? '.' : '');
    } catch (err) {
      mediciones.push({
        modelo,
        volumen,
        endpoint: label,
        iteracion: i + 1,
        http_latency_ms: -1,
        db_latency_ms: -1,
        status: 0,
        error: err.message
      });
    }
    
    await sleep(DELAY_MS);
  }
  
  const validas = mediciones.filter(m => m.db_latency_ms > 0);
  const media = validas.length > 0 
    ? (validas.reduce((s, m) => s + m.db_latency_ms, 0) / validas.length).toFixed(2)
    : 'N/A';
  
  console.log(` ✓  media=${media}ms`);
  return mediciones;
}

// ============================================================
// EXPERIMENTO PRINCIPAL
// ============================================================
async function runExperiment(volume) {
  console.log(`\n🔬 Iniciando experimento - Volumen: ${volume.toLocaleString()} documentos`);
  console.log(`📍 API: ${BASE_URL} | Iteraciones: ${ITERACIONES} | Delay: ${DELAY_MS}ms\n`);
  
  let meta;
  try {
    meta = cargarMeta(volume);
  } catch(e) {
    console.error(e.message);
    process.exit(1);
  }
  
  const { modelA, modelB } = meta;
  const allMeasurements = [];

  // ── MODELO A ──────────────────────────────────────────────
  console.log('━━━ MODELO A (Referenciado) ━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  const endpointsA = [
    { label: 'R1', method: 'GET', urlFn: `${BASE_URL}/api/a/eventos` },
    { label: 'R2', method: 'GET', urlFn: `${BASE_URL}/api/a/eventos/${modelA.sampleEventoId}/detalle` },
    { label: 'R3', method: 'GET', urlFn: `${BASE_URL}/api/a/eventos/${modelA.sampleEventoId}/disponibilidad` },
    { label: 'R4', method: 'GET', urlFn: `${BASE_URL}/api/a/eventos/${modelA.sampleEventoId}/ventas` },
    { label: 'R5', method: 'GET', urlFn: `${BASE_URL}/api/a/fechas/${modelA.sampleFechaId}/asistentes` },
    { label: 'W1', method: 'POST', urlFn: `${BASE_URL}/api/a/usuarios`, bodyFn: () => generarUsuario() },
    { label: 'W2', method: 'POST', urlFn: `${BASE_URL}/api/a/eventos`, bodyFn: () => generarEvento('A') },
    { label: 'W3', method: 'POST', urlFn: `${BASE_URL}/api/a/ordenes`, bodyFn: () => ({
      id_usuario: modelA.sampleUsuarioId,
      id_evento: modelA.sampleEventoId,
      items_orden: [{
        id_tipo_boleto: modelA.sampleBoletoId,
        id_fecha_evento: modelA.sampleFechaId,
        cantidad: 1,
        precio_unitario: 150,
        total_linea: 150
      }]
    })},
    { label: 'W4', method: 'PATCH', urlFn: `${BASE_URL}/api/a/boletos/${modelA.sampleBoletoId}/disponibilidad`, bodyFn: () => ({ cantidad: 1 }) },
    { label: 'W5', method: 'POST', urlFn: `${BASE_URL}/api/a/asistentes/checkin`, bodyFn: () => ({
      id_orden: modelA.sampleUsuarioId, // reuse ID for test
      id_usuario: modelA.sampleUsuarioId,
      id_fecha_evento: modelA.sampleFechaId
    })},
  ];

  for (const ep of endpointsA) {
    const results = await medirEndpoint({ ...ep, modelo: 'A', volumen: volume });
    allMeasurements.push(...results);
  }

  // ── MODELO B ──────────────────────────────────────────────
  console.log('\n━━━ MODELO B (Optimizado) ━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  const endpointsB = [
    { label: 'R1', method: 'GET', urlFn: `${BASE_URL}/api/b/eventos` },
    { label: 'R2', method: 'GET', urlFn: `${BASE_URL}/api/b/eventos/${modelB.sampleEventoId}/detalle` },
    { label: 'R3', method: 'GET', urlFn: `${BASE_URL}/api/b/eventos/${modelB.sampleEventoId}/disponibilidad` },
    { label: 'R4', method: 'GET', urlFn: `${BASE_URL}/api/b/eventos/${modelB.sampleEventoId}/ventas` },
    { label: 'R5', method: 'GET', urlFn: `${BASE_URL}/api/b/fechas/${modelB.sampleFechaId}/asistentes` },
    { label: 'W1', method: 'POST', urlFn: `${BASE_URL}/api/b/usuarios`, bodyFn: () => generarUsuario() },
    { label: 'W2', method: 'POST', urlFn: `${BASE_URL}/api/b/eventos`, bodyFn: () => generarEvento('B') },
    { label: 'W3', method: 'POST', urlFn: `${BASE_URL}/api/b/ordenes`, bodyFn: () => ({
      id_usuario: modelB.sampleUsuarioId,
      usuario_snapshot: { nombre_completo: 'Test User', correo_electronico: 'test@test.com' },
      id_evento: modelB.sampleEventoId,
      items_orden: [{
        id_evento: modelB.sampleEventoId,
        nombre_evento: 'Evento Test',
        id_fecha: modelB.sampleFechaId,
        nombre_fecha: 'Día Principal',
        id_boleto: modelB.sampleBoletoId,
        nombre_boleto: 'General Pass',
        cantidad: 1,
        precio_unitario: 150,
        total_linea: 150
      }]
    })},
    { label: 'W4', method: 'PATCH', urlFn: `${BASE_URL}/api/b/boletos/${modelB.sampleBoletoId}/disponibilidad`, bodyFn: () => ({
      cantidad: 1,
      id_evento: modelB.sampleEventoParaBoleto
    })},
    { label: 'W5', method: 'POST', urlFn: `${BASE_URL}/api/b/asistentes/checkin`, bodyFn: () => ({
      id_orden: modelB.sampleUsuarioId,
      id_usuario: modelB.sampleUsuarioId,
      id_evento: modelB.sampleEventoId,
      id_fecha: modelB.sampleFechaId,
      nombre_evento: 'Evento Test',
      nombre_fecha: 'Día Principal',
      nombre_usuario: 'Test User',
      correo_usuario: 'test@test.com',
      nombre_boleto: 'General Pass'
    })},
  ];

  for (const ep of endpointsB) {
    const results = await medirEndpoint({ ...ep, modelo: 'B', volumen: volume });
    allMeasurements.push(...results);
  }

  return allMeasurements;
}

// ============================================================
// GUARDAR EN CSV
// ============================================================
function guardarCSV(measurements, volume, append = false) {
  const csvPath = path.join(__dirname, '..', `resultados_latencia.csv`);
  const volPath = path.join(__dirname, '..', `resultados_${volume}.csv`);
  
  const header = 'modelo,volumen,endpoint,iteracion,http_latency_ms,db_latency_ms,status\n';
  const rows = measurements.map(m =>
    `${m.modelo},${m.volumen},${m.endpoint},${m.iteracion},${m.http_latency_ms},${m.db_latency_ms},${m.status}`
  ).join('\n');
  
  // Archivo por volumen
  fs.writeFileSync(volPath, header + rows);
  
  // Archivo acumulado (para cuando se ejecutan todos los volúmenes)
  if (append && fs.existsSync(csvPath)) {
    fs.appendFileSync(csvPath, '\n' + rows);
  } else {
    fs.writeFileSync(csvPath, header + rows);
  }
  
  console.log(`\n💾 CSV guardado: resultados_${volume}.csv`);
  console.log(`📊 Total mediciones: ${measurements.length}`);
}

// ============================================================
// MAIN
// ============================================================
async function main() {
  // Verificar que el servidor esté corriendo
  try {
    await axios.get(`${BASE_URL}/health`, { timeout: 5000 });
  } catch (err) {
    console.error(`\n❌ No se puede conectar al servidor en ${BASE_URL}`);
    console.error('   Asegúrate de que el servidor esté corriendo: npm start\n');
    process.exit(1);
  }

  const measurements = await runExperiment(VOLUME);
  guardarCSV(measurements, VOLUME);
  
  console.log('\n✅ Experimento completado. Ejecuta: node scripts/calculateStats.js para ver estadísticos\n');
  process.exit(0);
}

main().catch(err => {
  console.error('❌ Error en experimento:', err);
  process.exit(1);
});
