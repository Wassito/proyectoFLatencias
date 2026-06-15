const mongoose = require('mongoose');
require('dotenv').config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const DB_NAME_A = process.env.DB_NAME_A || 'eventos_modelo_a';
const DB_NAME_B = process.env.DB_NAME_B || 'eventos_modelo_b';


function buildUri(baseUri, dbName) {
  // Separar query string si existe (?retryWrites=true&w=majority)
  const [hostPart, queryPart] = baseUri.split('?');

  // Quitar slash final si lo hay (ej: ".../?..." -> "...")
  const cleanHost = hostPart.replace(/\/$/, '');

  const uriWithDb = `${cleanHost}/${dbName}`;
  return queryPart ? `${uriWithDb}?${queryPart}` : uriWithDb;
}

const connOptions = {
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 8000,
  socketTimeoutMS: 45000,
};

// Conexión para Modelo A
const connA = mongoose.createConnection(buildUri(MONGODB_URI, DB_NAME_A), connOptions);

// Conexión para Modelo B
const connB = mongoose.createConnection(buildUri(MONGODB_URI, DB_NAME_B), connOptions);

connA.on('connected', () => console.log(`✅ Modelo A conectado a MongoDB (${DB_NAME_A})`));
connA.on('error', (err) => console.error('❌ Error Modelo A:', err.message));

connB.on('connected', () => console.log(`✅ Modelo B conectado a MongoDB (${DB_NAME_B})`));
connB.on('error', (err) => console.error('❌ Error Modelo B:', err.message));

module.exports = { connA, connB };
