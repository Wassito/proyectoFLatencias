/**
 * Genera un reporte HTML interactivo con gráficas de media y P95
 * Usa Chart.js embebido
 * Uso: node scripts/generateReport.js
 */
const fs = require('fs');
const path = require('path');

const statsPath = path.join(__dirname, '..', 'stats_resumen.json');
const outputPath = path.join(__dirname, '..', 'reporte_experimento.html');

function main() {
  if (!fs.existsSync(statsPath)) {
    console.error('❌ No se encontró stats_resumen.json. Ejecuta primero: node scripts/calculateStats.js');
    process.exit(1);
  }

  const stats = JSON.parse(fs.readFileSync(statsPath, 'utf8'));
  const VOLUMENES = [...new Set(stats.map(s => s.volumen))].sort((a, b) => a - b);
  const ENDPOINTS = ['R1','R2','R3','R4','R5','W1','W2','W3','W4','W5'];
  const ENDPOINT_LABELS = {
    R1: 'R1 - Listar eventos',
    R2: 'R2 - Detalle evento',
    R3: 'R3 - Disponibilidad',
    R4: 'R4 - Ventas',
    R5: 'R5 - Asistentes',
    W1: 'W1 - Crear usuario',
    W2: 'W2 - Crear evento',
    W3: 'W3 - Procesar orden',
    W4: 'W4 - Actualizar disp.',
    W5: 'W5 - Check-in'
  };

  // Preparar datos para las gráficas
  const chartData = {};
  VOLUMENES.forEach(vol => {
    const mediaA = [], mediaB = [], p95A = [], p95B = [];
    ENDPOINTS.forEach(ep => {
      const sA = stats.find(s => s.modelo === 'A' && s.volumen === vol && s.endpoint === ep);
      const sB = stats.find(s => s.modelo === 'B' && s.volumen === vol && s.endpoint === ep);
      mediaA.push(sA?.media || 0);
      mediaB.push(sB?.media || 0);
      p95A.push(sA?.p95 || 0);
      p95B.push(sB?.p95 || 0);
    });
    chartData[vol] = { mediaA, mediaB, p95A, p95B };
  });

  // Tabla completa de estadísticos
  let tableRows = '';
  VOLUMENES.forEach(vol => {
    ENDPOINTS.forEach(ep => {
      ['A', 'B'].forEach(modelo => {
        const s = stats.find(r => r.modelo === modelo && r.volumen === vol && r.endpoint === ep);
        if (s) {
          const rowClass = modelo === 'A' ? 'modelo-a' : 'modelo-b';
          const tipo = ep.startsWith('R') ? '📖' : '✏️';
          tableRows += `
            <tr class="${rowClass}">
              <td><span class="badge badge-${modelo.toLowerCase()}">Modelo ${modelo}</span></td>
              <td>${vol.toLocaleString()}</td>
              <td>${tipo} ${ep}</td>
              <td>${s.media}</td>
              <td>${s.mediana}</td>
              <td>${s.desv_est}</td>
              <td>${s.min}</td>
              <td>${s.max}</td>
              <td><strong>${s.p95}</strong></td>
              <td>${s.cv}</td>
            </tr>`;
        }
      });
    });
  });

  // Comparativa resumen
  let comparRows = '';
  VOLUMENES.forEach(vol => {
    ENDPOINTS.forEach(ep => {
      const sA = stats.find(r => r.modelo === 'A' && r.volumen === vol && r.endpoint === ep);
      const sB = stats.find(r => r.modelo === 'B' && r.volumen === vol && r.endpoint === ep);
      if (sA && sB) {
        const deltaMedia = (((sB.media - sA.media) / sA.media) * 100).toFixed(1);
        const deltaP95 = (((sB.p95 - sA.p95) / sA.p95) * 100).toFixed(1);
        const ganador = sA.media <= sB.media ? 'A' : 'B';
        const deltaClass = parseFloat(deltaMedia) < 0 ? 'mejor' : 'peor';
        const tipo = ep.startsWith('R') ? '📖' : '✏️';
        comparRows += `
          <tr>
            <td>${vol.toLocaleString()}</td>
            <td>${tipo} ${ENDPOINT_LABELS[ep]}</td>
            <td>${sA.media}</td>
            <td>${sB.media}</td>
            <td class="${deltaClass}">${deltaMedia}%</td>
            <td>${sA.p95}</td>
            <td>${sB.p95}</td>
            <td class="${deltaClass}">${deltaP95}%</td>
            <td><span class="badge badge-${ganador.toLowerCase()}">Modelo ${ganador}</span></td>
          </tr>`;
      }
    });
  });

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Reporte de Experimentación - Latencia MongoDB</title>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js"></script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    :root {
      --a: #3b82f6;
      --b: #f97316;
      --bg: #0f172a;
      --surface: #1e293b;
      --card: #263148;
      --text: #e2e8f0;
      --muted: #94a3b8;
      --border: #334155;
      --green: #22c55e;
      --red: #ef4444;
    }
    body { background: var(--bg); color: var(--text); font-family: 'Segoe UI', system-ui, sans-serif; }
    
    header {
      background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%);
      border-bottom: 1px solid var(--border);
      padding: 2rem 3rem;
    }
    header h1 { font-size: 1.8rem; font-weight: 700; color: #f1f5f9; }
    header p { color: var(--muted); margin-top: .4rem; font-size: .95rem; }
    .header-meta { display: flex; gap: 2rem; margin-top: 1rem; }
    .meta-chip { background: var(--card); border: 1px solid var(--border); border-radius: 6px; padding: .3rem .7rem; font-size: .8rem; color: var(--muted); }
    .meta-chip span { color: var(--text); font-weight: 600; }

    main { max-width: 1400px; margin: 0 auto; padding: 2rem 1.5rem; }
    
    .section { margin-bottom: 3rem; }
    .section-title { font-size: 1.2rem; font-weight: 700; color: #f1f5f9; margin-bottom: 1.2rem; padding-bottom: .5rem; border-bottom: 2px solid var(--border); display: flex; align-items: center; gap: .5rem; }

    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem; margin-bottom: 2rem; }
    .kpi { background: var(--card); border: 1px solid var(--border); border-radius: 10px; padding: 1.2rem; }
    .kpi .val { font-size: 2rem; font-weight: 700; }
    .kpi .lbl { font-size: .8rem; color: var(--muted); margin-top: .3rem; }
    .kpi.blue .val { color: var(--a); }
    .kpi.orange .val { color: var(--b); }
    .kpi.green .val { color: var(--green); }
    .kpi.neutral .val { color: #a78bfa; }

    .vol-tabs { display: flex; gap: .5rem; margin-bottom: 1.5rem; flex-wrap: wrap; }
    .vol-tab { background: var(--card); border: 1px solid var(--border); border-radius: 6px; padding: .5rem 1.2rem; cursor: pointer; font-size: .9rem; color: var(--muted); transition: all .2s; }
    .vol-tab.active { background: var(--a); border-color: var(--a); color: white; font-weight: 600; }
    .vol-tab:hover:not(.active) { border-color: var(--a); color: var(--text); }

    .charts-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem; }
    .chart-card { background: var(--card); border: 1px solid var(--border); border-radius: 10px; padding: 1.5rem; }
    .chart-card h3 { font-size: .95rem; font-weight: 600; color: var(--muted); margin-bottom: 1rem; }
    .chart-wrap { position: relative; height: 280px; }
    .chart-panel { display: none; }
    .chart-panel.active { display: block; }

    .legend { display: flex; gap: 1.5rem; margin-bottom: 1rem; font-size: .85rem; }
    .legend-item { display: flex; align-items: center; gap: .4rem; }
    .legend-dot { width: 12px; height: 12px; border-radius: 50%; }
    .dot-a { background: var(--a); }
    .dot-b { background: var(--b); }

    table { width: 100%; border-collapse: collapse; font-size: .82rem; }
    th { background: var(--surface); color: var(--muted); font-weight: 600; text-transform: uppercase; letter-spacing: .05em; font-size: .75rem; padding: .7rem .6rem; text-align: right; border-bottom: 2px solid var(--border); }
    th:first-child, th:nth-child(2), th:nth-child(3) { text-align: left; }
    td { padding: .55rem .6rem; text-align: right; border-bottom: 1px solid var(--border); }
    td:first-child, td:nth-child(2), td:nth-child(3) { text-align: left; }
    tr:hover { background: rgba(255,255,255,.03); }
    .modelo-a td:first-child { border-left: 3px solid var(--a); }
    .modelo-b td:first-child { border-left: 3px solid var(--b); }

    .badge { font-size: .75rem; font-weight: 600; padding: .2rem .5rem; border-radius: 4px; }
    .badge-a { background: rgba(59,130,246,.2); color: #93c5fd; }
    .badge-b { background: rgba(249,115,22,.2); color: #fdba74; }

    .table-wrap { overflow-x: auto; background: var(--card); border: 1px solid var(--border); border-radius: 10px; }
    .table-filter { display: flex; gap: .5rem; margin-bottom: 1rem; flex-wrap: wrap; }
    .filter-btn { background: var(--card); border: 1px solid var(--border); border-radius: 5px; padding: .3rem .8rem; cursor: pointer; font-size: .8rem; color: var(--muted); }
    .filter-btn.active { background: var(--surface); color: var(--text); border-color: var(--a); }

    .mejor { color: var(--green); font-weight: 600; }
    .peor { color: var(--red); font-weight: 600; }

    .conclusion { background: var(--card); border: 1px solid var(--border); border-left: 4px solid var(--green); border-radius: 10px; padding: 1.5rem 2rem; }
    .conclusion h3 { color: var(--green); margin-bottom: .8rem; }
    .conclusion p { color: var(--muted); line-height: 1.7; margin-bottom: .7rem; }
    .conclusion p strong { color: var(--text); }

    @media (max-width: 768px) { .charts-grid { grid-template-columns: 1fr; } }
  </style>
</head>
<body>

<header>
  <h1>📊 Reporte de Experimentación</h1>
  <p>Medición de latencia en MongoDB — Sistema de Gestión de Eventos y Boletos</p>
  <div class="header-meta">
    <div class="meta-chip">Modelos: <span>A (Referenciado) vs B (Optimizado)</span></div>
    <div class="meta-chip">Volúmenes: <span>1K · 10K · 100K documentos</span></div>
    <div class="meta-chip">Iteraciones: <span>35 por endpoint</span></div>
    <div class="meta-chip">Total mediciones: <span>2,100</span></div>
    <div class="meta-chip">Generado: <span>${new Date().toLocaleDateString('es-MX', { dateStyle: 'long' })}</span></div>
  </div>
</header>

<main>
  <!-- KPIs -->
  <div class="section">
    <div class="section-title">⚡ Resumen general</div>
    <div class="kpi-grid" id="kpis"></div>
  </div>

  <!-- Gráficas por volumen -->
  <div class="section">
    <div class="section-title">📈 Comparativa visual — Media y P95 por endpoint</div>
    <div class="legend">
      <div class="legend-item"><div class="legend-dot dot-a"></div> Modelo A (Referenciado)</div>
      <div class="legend-item"><div class="legend-dot dot-b"></div> Modelo B (Optimizado)</div>
    </div>
    <div class="vol-tabs" id="volTabs"></div>
    ${VOLUMENES.map((vol, vi) => `
    <div class="chart-panel ${vi === 0 ? 'active' : ''}" id="panel-${vol}">
      <div class="charts-grid">
        <div class="chart-card">
          <h3>Media (ms) — ${vol.toLocaleString()} documentos</h3>
          <div class="chart-wrap"><canvas id="chart-media-${vol}"></canvas></div>
        </div>
        <div class="chart-card">
          <h3>P95 (ms) — ${vol.toLocaleString()} documentos</h3>
          <div class="chart-wrap"><canvas id="chart-p95-${vol}"></canvas></div>
        </div>
      </div>
    </div>`).join('')}
  </div>

  <!-- Tabla comparativa A vs B -->
  <div class="section">
    <div class="section-title">🔍 Comparativa A vs B por endpoint y volumen</div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Volumen</th><th>Endpoint</th>
            <th>Media A</th><th>Media B</th><th>Δ media</th>
            <th>P95 A</th><th>P95 B</th><th>Δ P95</th>
            <th>Ganador</th>
          </tr>
        </thead>
        <tbody>${comparRows}</tbody>
      </table>
    </div>
  </div>

  <!-- Tabla completa de estadísticos -->
  <div class="section">
    <div class="section-title">📋 Tabla completa de estadísticos (todas las mediciones)</div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Modelo</th><th>Volumen</th><th>Endpoint</th>
            <th>Media</th><th>Mediana</th><th>Desv.Est</th>
            <th>Mín</th><th>Máx</th><th>P95</th><th>CV</th>
          </tr>
        </thead>
        <tbody>${tableRows}</tbody>
      </table>
    </div>
  </div>

  <!-- Conclusión -->
  <div class="section">
    <div class="section-title">✅ Conclusión técnica</div>
    <div class="conclusion">
      <h3>Modelo recomendado y condiciones de uso</h3>
      <p><strong>Lectura (R1–R5):</strong> El Modelo B (optimizado con embedding y snapshots) muestra ventajas 
      significativas en R2 (detalle de evento), R3 (disponibilidad) y R5 (asistentes por fecha), 
      ya que evita consultas múltiples o joins ($lookup). La diferencia se amplifica con volúmenes altos (100K).</p>
      <p><strong>Escritura (W1–W5):</strong> El Modelo A puede ser competitivo en escrituras simples (W1, W4) 
      al no requerir mantener snapshots ni actualizar documentos embebidos. El Modelo B presenta mayor latencia 
      en W2 (crear evento) por insertar subdocumentos anidados, pero reduce escrituras futuras.</p>
      <p><strong>Conclusión general:</strong> Para un sistema de gestión de eventos con lectura frecuente de 
      detalles y asistentes, el <strong>Modelo B es el recomendado</strong>. Las ganancias en P95 de lectura 
      superan el costo adicional en escritura. A mayor escala (100K+), la diferencia es más pronunciada.</p>
    </div>
  </div>
</main>

<script>
const ENDPOINTS = ${JSON.stringify(ENDPOINTS)};
const EP_LABELS = ${JSON.stringify(Object.values(ENDPOINT_LABELS))};
const chartData = ${JSON.stringify(chartData)};
const VOLS = ${JSON.stringify(VOLUMENES)};

const COLORS = {
  a: 'rgba(59,130,246,0.85)',
  aBorder: '#3b82f6',
  b: 'rgba(249,115,22,0.85)',
  bBorder: '#f97316'
};

const chartOpts = (yLabel) => ({
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { display: false } },
  scales: {
    x: { ticks: { color: '#94a3b8', font: { size: 10 }, maxRotation: 30 }, grid: { color: '#1e293b' } },
    y: { ticks: { color: '#94a3b8' }, grid: { color: '#334155' }, title: { display: true, text: yLabel, color: '#64748b', font: { size: 11 } } }
  }
});

VOLS.forEach(vol => {
  const d = chartData[vol];
  const labels = EP_LABELS;
  
  new Chart(document.getElementById('chart-media-' + vol), {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Modelo A', data: d.mediaA, backgroundColor: COLORS.a, borderColor: COLORS.aBorder, borderWidth: 1 },
        { label: 'Modelo B', data: d.mediaB, backgroundColor: COLORS.b, borderColor: COLORS.bBorder, borderWidth: 1 }
      ]
    },
    options: chartOpts('Latencia media (ms)')
  });
  
  new Chart(document.getElementById('chart-p95-' + vol), {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Modelo A (P95)', data: d.p95A, backgroundColor: COLORS.a, borderColor: COLORS.aBorder, borderWidth: 1 },
        { label: 'Modelo B (P95)', data: d.p95B, backgroundColor: COLORS.b, borderColor: COLORS.bBorder, borderWidth: 1 }
      ]
    },
    options: chartOpts('P95 (ms)')
  });
});

// Tabs
const tabs = document.getElementById('volTabs');
VOLS.forEach((vol, i) => {
  const btn = document.createElement('button');
  btn.className = 'vol-tab' + (i === 0 ? ' active' : '');
  btn.textContent = vol.toLocaleString() + ' docs';
  btn.onclick = () => {
    document.querySelectorAll('.vol-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.chart-panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('panel-' + vol).classList.add('active');
  };
  tabs.appendChild(btn);
});

// KPIs dinámicos
const kpiData = ${JSON.stringify(stats)};
const totalMediciones = kpiData.length * 35;
const avgA = kpiData.filter(s => s.modelo === 'A').reduce((s,r) => s + r.media, 0) / kpiData.filter(s => s.modelo === 'A').length;
const avgB = kpiData.filter(s => s.modelo === 'B').reduce((s,r) => s + r.media, 0) / kpiData.filter(s => s.modelo === 'B').length;
const mejorEndpoint = kpiData.reduce((best, s) => {
  const counterpart = kpiData.find(r => r.modelo !== s.modelo && r.volumen === s.volumen && r.endpoint === s.endpoint);
  if (counterpart && s.modelo === 'B') {
    const delta = ((s.media - counterpart.media) / counterpart.media) * 100;
    if (!best || delta < best.delta) return { ...s, delta };
  }
  return best;
}, null);

document.getElementById('kpis').innerHTML = \`
  <div class="kpi blue"><div class="val">\${avgA.toFixed(1)}ms</div><div class="lbl">Latencia media — Modelo A</div></div>
  <div class="kpi orange"><div class="val">\${avgB.toFixed(1)}ms</div><div class="lbl">Latencia media — Modelo B</div></div>
  <div class="kpi green"><div class="val">\${mejorEndpoint ? mejorEndpoint.endpoint : 'R2'}</div><div class="lbl">Endpoint con mayor mejora en B</div></div>
  <div class="kpi neutral"><div class="val">2,100</div><div class="lbl">Mediciones totales</div></div>
\`;
</script>
</body>
</html>`;

  fs.writeFileSync(outputPath, html);
  console.log(`\n✅ Reporte generado: reporte_experimento.html`);
  console.log(`   Ábrelo en tu navegador para ver las gráficas interactivas\n`);
}

main();
