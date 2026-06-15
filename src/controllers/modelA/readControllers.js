const { performance } = require('perf_hooks');

/**
 * Controladores de LECTURA para Modelo A (referenciado)
 * Todos usan performance.now() para medir latencia interna
 */

// R1: GET /api/a/eventos - Listar eventos básicos
const listarEventos = async (req, res) => {
  const { Evento } = req.models;
  const t0 = performance.now();
  
  const eventos = await Evento.find({ estado: 'Activo' })
    .select('nombre_evento categoria_evento estado creado_en')
    .lean();
  
  const latencia = parseFloat((performance.now() - t0).toFixed(3));
  res.json({ 
    endpoint: 'R1', modelo: 'A', 
    total: eventos.length, 
    data: eventos,
    db_latency_ms: latencia 
  });
};

// R2: GET /api/a/eventos/:id/detalle - Evento con fechas, recinto y boletos
const detalleEvento = async (req, res) => {
  const { Evento, FechaEvento, TipoBoleto } = req.models;
  const t0 = performance.now();
  
  const [evento, fechas, boletos] = await Promise.all([
    Evento.findById(req.params.id).lean(),
    FechaEvento.find({ id_evento: req.params.id }).lean(),
    TipoBoleto.find({ id_evento: req.params.id }).lean()
  ]);
  
  const latencia = parseFloat((performance.now() - t0).toFixed(3));
  res.json({ 
    endpoint: 'R2', modelo: 'A',
    data: { ...evento, fechas, boletos },
    db_latency_ms: latencia 
  });
};

// R3: GET /api/a/eventos/:id/disponibilidad - Disponibilidad de boletos
const disponibilidadEvento = async (req, res) => {
  const { TipoBoleto } = req.models;
  const t0 = performance.now();
  
  const boletos = await TipoBoleto.find(
    { id_evento: req.params.id },
    { nombre_boleto: 1, cantidad_total: 1, cantidad_disponible: 1, precio: 1 }
  ).lean();
  
  const latencia = parseFloat((performance.now() - t0).toFixed(3));
  res.json({ 
    endpoint: 'R3', modelo: 'A',
    data: boletos,
    db_latency_ms: latencia 
  });
};

// R4: GET /api/a/eventos/:id/ventas - Ventas totales por evento
const ventasEvento = async (req, res) => {
  const { Orden } = req.models;
  const t0 = performance.now();
  
  const ventas = await Orden.aggregate([
    { $match: { id_evento: new (require('mongoose').Types.ObjectId)(req.params.id), estado_orden: 'Completada' } },
    { $group: {
      _id: '$id_evento',
      total_ventas: { $sum: '$total_orden' },
      total_ordenes: { $count: {} },
      total_boletos: { $sum: { $sum: '$items_orden.cantidad' } }
    }}
  ]);
  
  const latencia = parseFloat((performance.now() - t0).toFixed(3));
  res.json({ 
    endpoint: 'R4', modelo: 'A',
    data: ventas[0] || { total_ventas: 0, total_ordenes: 0, total_boletos: 0 },
    db_latency_ms: latencia 
  });
};

// R5: GET /api/a/fechas/:id/asistentes - Asistentes por fecha del evento
const asistentesPorFecha = async (req, res) => {
  const { Asistente } = req.models;
  const t0 = performance.now();
  
  const asistentes = await Asistente.find({ id_fecha_evento: req.params.id })
    .populate('id_usuario', 'nombre_completo correo_electronico')
    .populate('id_boleto', 'nombre_boleto precio')
    .lean();
  
  const latencia = parseFloat((performance.now() - t0).toFixed(3));
  res.json({ 
    endpoint: 'R5', modelo: 'A',
    total: asistentes.length,
    data: asistentes,
    db_latency_ms: latencia 
  });
};

module.exports = { listarEventos, detalleEvento, disponibilidadEvento, ventasEvento, asistentesPorFecha };
