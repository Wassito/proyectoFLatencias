const { performance } = require('perf_hooks');
const mongoose = require('mongoose');

/**
 * Controladores de LECTURA para Modelo B (optimizado con embedding y snapshots)
 */

// R1: GET /api/b/eventos - Listar eventos básicos
const listarEventos = async (req, res) => {
  const { EventoOpt } = req.models;
  const t0 = performance.now();
  
  // Proyección explícita, sin subdocumentos para listado básico
  const eventos = await EventoOpt.find({ estado: 'Activo' })
    .select('nombre_evento categoria_evento estado createdAt')
    .lean();
  
  const latencia = parseFloat((performance.now() - t0).toFixed(3));
  res.json({ 
    endpoint: 'R1', modelo: 'B',
    total: eventos.length,
    data: eventos,
    db_latency_ms: latencia 
  });
};

// R2: GET /api/b/eventos/:id/detalle - Evento con fechas, recinto y boletos (una sola consulta)
const detalleEvento = async (req, res) => {
  const { EventoOpt } = req.models;
  const t0 = performance.now();
  
  // Una sola consulta: fechas y boletos están embebidos
  const evento = await EventoOpt.findById(req.params.id).lean();
  
  const latencia = parseFloat((performance.now() - t0).toFixed(3));
  res.json({ 
    endpoint: 'R2', modelo: 'B',
    data: evento,
    db_latency_ms: latencia 
  });
};

// R3: GET /api/b/eventos/:id/disponibilidad - Disponibilidad de boletos (proyección de subdoc)
const disponibilidadEvento = async (req, res) => {
  const { EventoOpt } = req.models;
  const t0 = performance.now();
  
  const evento = await EventoOpt.findById(
    req.params.id,
    { 'boletos.id_boleto': 1, 'boletos.nombre_boleto': 1, 'boletos.precio': 1, 'boletos.cantidad_disponible': 1, 'boletos.cantidad_total': 1 }
  ).lean();
  
  const latencia = parseFloat((performance.now() - t0).toFixed(3));
  res.json({ 
    endpoint: 'R3', modelo: 'B',
    data: evento?.boletos || [],
    db_latency_ms: latencia 
  });
};

// R4: GET /api/b/eventos/:id/ventas - Ventas totales (sin $lookup, snapshot en orden)
const ventasEvento = async (req, res) => {
  const { OrdenOpt } = req.models;
  const t0 = performance.now();
  
  const ventas = await OrdenOpt.aggregate([
    { $match: { 
      id_evento: new mongoose.Types.ObjectId(req.params.id), 
      estado_orden: 'Completada' 
    }},
    { $group: {
      _id: '$id_evento',
      total_ventas: { $sum: '$total_orden' },
      total_ordenes: { $count: {} },
      total_boletos: { $sum: { $sum: '$items_orden.cantidad' } }
    }}
  ]);
  
  const latencia = parseFloat((performance.now() - t0).toFixed(3));
  res.json({ 
    endpoint: 'R4', modelo: 'B',
    data: ventas[0] || { total_ventas: 0, total_ordenes: 0, total_boletos: 0 },
    db_latency_ms: latencia 
  });
};

// R5: GET /api/b/fechas/:id/asistentes - Asistentes por fecha (snapshot, sin populate)
const asistentesPorFecha = async (req, res) => {
  const { AsistenteOpt } = req.models;
  const t0 = performance.now();
  
  // Sin populate: snapshot ya contiene toda la info necesaria
  const asistentes = await AsistenteOpt.find({ id_fecha: req.params.id })
    .lean();
  
  const latencia = parseFloat((performance.now() - t0).toFixed(3));
  res.json({ 
    endpoint: 'R5', modelo: 'B',
    total: asistentes.length,
    data: asistentes,
    db_latency_ms: latencia 
  });
};

module.exports = { listarEventos, detalleEvento, disponibilidadEvento, ventasEvento, asistentesPorFecha };
