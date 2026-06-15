require('dotenv').config();
const dns = require('dns');

console.log('URI cargada:', process.env.MONGODB_URI ? 'Sí' : 'NO - falta .env');
console.log('URI:', process.env.MONGODB_URI?.replace(/:[^:@]+@/, ':****@'));

// Probar resolución SRV manualmente
dns.resolveSrv('_mongodb._tcp.cluster1.wznsodz.mongodb.net', (err, addresses) => {
  if (err) {
    console.log('❌ Error resolviendo SRV:', err.message);
  } else {
    console.log('✅ SRV resuelto:', addresses);
  }
});