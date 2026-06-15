
const fs = require('fs');
const path = require('path');

const csvFile = process.argv[2] || path.join(__dirname, '..', 'resultados_latencia.csv');

// ── Utilidades estadísticas ──────────────────────────────────
function mean(arr) {
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function median(sorted) {
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function stdDev(arr, mu) {
  const m = mu ?? mean(arr);
  return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length);
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return lo === hi ? sorted[lo] : sorted[lo] + (idx - lo) * (sorted[hi] - sorted[lo]);
}

function calcStats(values) {
  if (!values || values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mu = mean(sorted);
  const sd = stdDev(sorted, mu);
  return {
    n: sorted.length,
    media: parseFloat(mu.toFixed(3)),
    mediana: parseFloat(median(sorted).toFixed(3)),
    desv_est: parseFloat(sd.toFixed(3)),
    min: parseFloat(sorted[0].toFixed(3)),
    max: parseFloat(sorted[sorted.length - 1].toFixed(3)),
    p95: parseFloat(percentile(sorted, 95).toFixed(3)),
    cv: parseFloat((sd / mu).toFixed(4))
  };
}

function interpretarCV(cv, mediaA, mediaB) {
  const mejor = mediaA <= mediaB ? 'A' : 'B';
  const dif = Math.abs(((mediaB - mediaA) / mediaA) * 100).toFixed(1);
  const estabilidad = cv < 0.15 ? 'estable' : cv < 0.30 ? 'moderado' : 'variable';
  return `Modelo ${mejor} ${dif}% más rápido; CV ${estabilidad}`;
}

// ── Parsear CSV ───────────────────────────────────────────────
function parsearCSV(filepath) {
  if (!fs.existsSync(filepath)) {
    throw new Error(`Archivo no encontrado: ${filepath}`);
  }
  
  const lines = fs.readFileSync(filepath, 'utf8').trim().split('\n');
  const headers = lines[0].split(',');
  
  return lines.slice(1)
    .filter(l => l.trim())
    .map(line => {
      const vals = line.split(',');
      return {
        modelo: vals[0]?.trim(),
        volumen: parseInt(vals[1]),
        endpoint: vals[2]?.trim(),
        iteracion: parseInt(vals[3]),
        http_latency_ms: parseFloat(vals[4]),
        db_latency_ms: parseFloat(vals[5]),
        status: parseInt(vals[6])
      };
    })
    .filter(r => r.db_latency_ms > 0 && !isNaN(r.db_latency_ms));
}

// ── Main ────────────────────────────────────────────────────
function main() {
  console.log(`\n📊 Calculando estadísticos desde: ${path.basename(csvFile)}`);
  
  const rows = parsearCSV(csvFile);
  console.log(`✅ ${rows.length.toLocaleString()} mediciones válidas cargadas\n`);

  const MODELOS = ['A', 'B'];
  const VOLUMENES = [...new Set(rows.map(r => r.volumen))].sort((a,b) => a-b);
  const ENDPOINTS = ['R1','R2','R3','R4','R5','W1','W2','W3','W4','W5'];

  const statsTable = [];

  MODELOS.forEach(modelo => {
    VOLUMENES.forEach(vol => {
      ENDPOINTS.forEach(ep => {
        const vals = rows
          .filter(r => r.modelo === modelo && r.volumen === vol && r.endpoint === ep)
          .map(r => r.db_latency_ms);
        
        const s = calcStats(vals);
        if (s) {
          statsTable.push({ modelo, volumen: vol, endpoint: ep, ...s });
        }
      });
    });
  });

  // ── Imprimir tabla ───────────────────────────────────────
  console.log('┌' + '─'.repeat(110) + '┐');
  console.log('│ TABLA DE ESTADÍSTICOS - Latencia (ms)' + ' '.repeat(73) + '│');
  console.log('├' + '─'.repeat(110) + '┤');
  console.log('│ Modelo │ Volumen    │ Endpoint │  Media  │ Mediana │ Desv.Est │   Mín   │   Máx   │   P95   │   CV   │');
  console.log('├' + '─'.repeat(110) + '┤');

  VOLUMENES.forEach(vol => {
    MODELOS.forEach(modelo => {
      ENDPOINTS.forEach(ep => {
        const s = statsTable.find(r => r.modelo === modelo && r.volumen === vol && r.endpoint === ep);
        if (s) {
          const row = [
            modelo.padEnd(6),
            vol.toLocaleString().padEnd(10),
            ep.padEnd(8),
            s.media.toFixed(2).padStart(7),
            s.mediana.toFixed(2).padStart(7),
            s.desv_est.toFixed(2).padStart(8),
            s.min.toFixed(2).padStart(7),
            s.max.toFixed(2).padStart(7),
            s.p95.toFixed(2).padStart(7),
            s.cv.toFixed(3).padStart(6)
          ].join(' │ ');
          console.log(`│ ${row} │`);
        }
      });
      console.log('├' + '─'.repeat(110) + '┤');
    });
  });
  console.log('└' + '─'.repeat(110) + '┘');

  // ── Comparativa A vs B ──────────────────────────────────
  console.log('\n📈 COMPARATIVA MODELO A vs MODELO B (media y P95)\n');
  console.log('┌' + '─'.repeat(90) + '┐');
  console.log('│ Volumen    │ Endpoint │ Media A  │ Media B  │ Δ media% │  P95 A  │  P95 B  │  Δ P95% │ Ganador │');
  console.log('├' + '─'.repeat(90) + '┤');

  VOLUMENES.forEach(vol => {
    ENDPOINTS.forEach(ep => {
      const sA = statsTable.find(r => r.modelo === 'A' && r.volumen === vol && r.endpoint === ep);
      const sB = statsTable.find(r => r.modelo === 'B' && r.volumen === vol && r.endpoint === ep);
      if (sA && sB) {
        const deltaMedia = (((sB.media - sA.media) / sA.media) * 100).toFixed(1);
        const deltaP95 = (((sB.p95 - sA.p95) / sA.p95) * 100).toFixed(1);
        const ganador = sA.media <= sB.media ? '  A  ' : '  B  ';
        const dRow = [
          vol.toLocaleString().padEnd(10),
          ep.padEnd(8),
          sA.media.toFixed(2).padStart(8),
          sB.media.toFixed(2).padStart(8),
          `${deltaMedia}%`.padStart(8),
          sA.p95.toFixed(2).padStart(7),
          sB.p95.toFixed(2).padStart(7),
          `${deltaP95}%`.padStart(8),
          ganador
        ].join(' │ ');
        console.log(`│ ${dRow} │`);
      }
    });
    console.log('├' + '─'.repeat(90) + '┤');
  });
  console.log('└' + '─'.repeat(90) + '┘');

  // ── Guardar JSON ─────────────────────────────────────────
  const jsonPath = path.join(__dirname, '..', 'stats_resumen.json');
  fs.writeFileSync(jsonPath, JSON.stringify(statsTable, null, 2));
  
  // ── Guardar CSV estadísticos ──────────────────────────────
  const csvStatsPath = path.join(__dirname, '..', 'stats_resumen.csv');
  const csvHeader = 'modelo,volumen,endpoint,n,media,mediana,desv_est,min,max,p95,cv\n';
  const csvRows = statsTable.map(s =>
    `${s.modelo},${s.volumen},${s.endpoint},${s.n},${s.media},${s.mediana},${s.desv_est},${s.min},${s.max},${s.p95},${s.cv}`
  ).join('\n');
  fs.writeFileSync(csvStatsPath, csvHeader + csvRows);

  console.log(`\n💾 Archivos generados:`);
  console.log(`   stats_resumen.json`);
  console.log(`   stats_resumen.csv`);
  console.log('\nEjecuta: node scripts/generateReport.js para ver el reporte HTML\n');
}

main();
