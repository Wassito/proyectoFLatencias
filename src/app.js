require('dotenv').config();
require('express-async-errors');

const express = require('express');
const cors = require('cors');
const { connA, connB } = require('../config/database');
const latencyMiddleware = require('./middleware/latency');

// Modelos Modelo A
const EventoA = require('./models/modelA/Evento');
const FechaEventoA = require('./models/modelA/FechaEvento');
const TipoBoletoA = require('./models/modelA/TipoBoleto');
const UsuarioA = require('./models/modelA/Usuario');
const OrdenA = require('./models/modelA/Orden');
const AsistenteA = require('./models/modelA/Asistente');

// Modelos Modelo B
const EventoOptB = require('./models/modelB/EventoOpt');
const UsuarioOptB = require('./models/modelB/UsuarioOpt');
const OrdenOptB = require('./models/modelB/OrdenOpt');
const AsistenteOptB = require('./models/modelB/AsistenteOpt');
const InventarioBoletoOptB = require('./models/modelB/InventarioBoletoOpt');

// Inicializar modelos con sus conexiones
const modelsA = {
  Evento: EventoA(connA),
  FechaEvento: FechaEventoA(connA),
  TipoBoleto: TipoBoletoA(connA),
  Usuario: UsuarioA(connA),
  Orden: OrdenA(connA),
  Asistente: AsistenteA(connA),
};

const modelsB = {
  EventoOpt: EventoOptB(connB),
  UsuarioOpt: UsuarioOptB(connB),
  OrdenOpt: OrdenOptB(connB),
  AsistenteOpt: AsistenteOptB(connB),
  InventarioBoletoOpt: InventarioBoletoOptB(connB),
};

const routesA = require('./routes/modelA')(modelsA);
const routesB = require('./routes/modelB')(modelsB);

const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(latencyMiddleware);

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    connections: {
      modelA: connA.readyState === 1 ? 'connected' : 'disconnected',
      modelB: connB.readyState === 1 ? 'connected' : 'disconnected'
    }
  });
});

// Rutas
app.use('/api/a', routesA);
app.use('/api/b', routesB);

// Error handler
app.use((err, req, res, next) => {
  console.error('❌ Error:', err.message);
  res.status(err.status || 500).json({ error: err.message, stack: process.env.NODE_ENV === 'development' ? err.stack : undefined });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🚀 Servidor corriendo en http://localhost:${PORT}`);
  console.log(`📊 Modelo A: http://localhost:${PORT}/api/a`);
  console.log(`⚡ Modelo B: http://localhost:${PORT}/api/b`);
  console.log(`🏥 Health:   http://localhost:${PORT}/health\n`);
});

module.exports = { app, modelsA, modelsB };
