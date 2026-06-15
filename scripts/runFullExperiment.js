/**
 * Ejecuta el experimento completo para los 3 volúmenes
 * Genera el CSV unificado con las 2,100 mediciones
 * Uso: node scripts/runFullExperiment.js
 */
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const VOLUMES = [1000, 10000, 100000];
const csvPath = path.join(__dirname, '..', 'resultados_latencia.csv');

async function main() {
  console.log('🚀 EXPERIMENTO COMPLETO - Sistema de Gestión de Eventos y Boletos');
  console.log('═'.repeat(60));
  console.log(`Volúmenes: ${VOLUMES.join(', ')} | 35 iter × 10 endpoints × 2 modelos`);
  console.log(`Total esperado: 2,100 mediciones\n`);

  // Limpiar CSV existente
  if (fs.existsSync(csvPath)) {
    fs.unlinkSync(csvPath);
  }

  for (const vol of VOLUMES) {
    console.log(`\n${'═'.repeat(60)}`);
    console.log(`📦 SEMBRANDO ${vol.toLocaleString()} DOCUMENTOS`);
    console.log('═'.repeat(60));
    
    try {
      execSync(`node scripts/seed.js ${vol}`, { stdio: 'inherit' });
    } catch (e) {
      console.error(`❌ Error en seed ${vol}:`, e.message);
      process.exit(1);
    }

    console.log(`\n${'─'.repeat(60)}`);
    console.log(`🔬 MIDIENDO LATENCIA - ${vol.toLocaleString()} DOCUMENTOS`);
    console.log('─'.repeat(60));
    
    try {
      execSync(`node scripts/runExperiment.js ${vol}`, { stdio: 'inherit' });
    } catch (e) {
      console.error(`❌ Error en experimento ${vol}:`, e.message);
      process.exit(1);
    }

    // Consolidar en CSV único
    const partialCsv = path.join(__dirname, '..', `resultados_${vol}.csv`);
    if (fs.existsSync(partialCsv)) {
      const content = fs.readFileSync(partialCsv, 'utf8');
      const lines = content.split('\n');
      // Skip header after first file
      const dataLines = fs.existsSync(csvPath) ? lines.slice(1) : lines;
      fs.appendFileSync(csvPath, (fs.existsSync(csvPath) ? '\n' : '') + dataLines.join('\n'));
    }
  }

  console.log('\n' + '═'.repeat(60));
  console.log('✅ EXPERIMENTO COMPLETO TERMINADO');
  console.log('═'.repeat(60));
  
  // Contar mediciones
  if (fs.existsSync(csvPath)) {
    const lines = fs.readFileSync(csvPath, 'utf8').split('\n').filter(l => l.trim() && !l.startsWith('modelo'));
    console.log(`📊 Total mediciones registradas: ${lines.length.toLocaleString()}`);
  }
  
  console.log('\nSiguientes pasos:');
  console.log('  node scripts/calculateStats.js   → Calcular estadísticos');
  console.log('  node scripts/generateReport.js   → Generar reporte HTML\n');
}

main().catch(err => {
  console.error('❌ Error:', err);
  process.exit(1);
});
