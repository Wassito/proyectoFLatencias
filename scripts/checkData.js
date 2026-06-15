require('dotenv').config();
const { connA, connB } = require('../config/database');

async function main() {
  await Promise.all([
    new Promise((resolve, reject) => {
      if (connA.readyState === 1) return resolve();
      connA.once('connected', resolve);
      connA.once('error', reject);
    }),
    new Promise((resolve, reject) => {
      if (connB.readyState === 1) return resolve();
      connB.once('connected', resolve);
      connB.once('error', reject);
    })
  ]);

  console.log('\n MODELO A (eventos_modelo_a)');
  console.log('─'.repeat(40));
  const collsA = await connA.db.listCollections().toArray();
  for (const c of collsA) {
    const count = await connA.db.collection(c.name).countDocuments();
    console.log(`  ${c.name.padEnd(20)} → ${count.toLocaleString()} documentos`);
  }
  if (collsA.length === 0) console.log('  (sin colecciones)');

  console.log('\n⚡ MODELO B (eventos_modelo_b)');
  console.log('─'.repeat(40));
  const collsB = await connB.db.listCollections().toArray();
  for (const c of collsB) {
    const count = await connB.db.collection(c.name).countDocuments();
    console.log(`  ${c.name.padEnd(20)} → ${count.toLocaleString()} documentos`);
  }
  if (collsB.length === 0) console.log('  (sin colecciones)');

  console.log('');
  process.exit(0);
}

main().catch(err => {
  console.error(' Error:', err.message);
  process.exit(1);
});