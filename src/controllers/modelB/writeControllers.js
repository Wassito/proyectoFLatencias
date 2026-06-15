const { performance } = require('perf_hooks');

/**
 * Controladores de ESCRITURA para Modelo B (optimizado)
 */

// W1: POST /api/b/usuarios - Registrar usuario
const registrarUsuario = async (req, res) => {
  const { UsuarioOpt } = req.models;
  const t0 = performance.now();
  
  const usuario = new UsuarioOpt(req.body);
  await usuario.save();
  
  const latencia = parseFloat((performance.now() - t0).toFixed(3));
  res.status(201).json({ 
    endpoint: 'W1', modelo: 'B',
    data: usuario,
    db_latency_ms: latencia 
  });
};

// W2: POST /api/b/eventos - Crear evento con fechas y boletos embebidos (una sola escritura)
const crearEvento = async (req, res) => {
  const { EventoOpt, InventarioBoletoOpt } = req.models;
  const t0 = performance.now();
  
  const evento = new EventoOpt(req.body);
  await evento.save();
  
  // Crear registros de inventario para control de concurrencia (opcional)
  if (req.body.boletos && req.body.boletos.length > 0) {
    const inventarios = req.body.boletos.map(b => ({
      id_evento: evento._id,
      id_boleto: b.id_boleto,
      nombre_boleto: b.nombre_boleto,
      cantidad_total: b.cantidad_total,
      cantidad_disponible: b.cantidad_disponible,
      cantidad_vendida: 0
    }));
    await InventarioBoletoOpt.insertMany(inventarios, { lean: true });
  }
  
  const latencia = parseFloat((performance.now() - t0).toFixed(3));
  res.status(201).json({ 
    endpoint: 'W2', modelo: 'B',
    data: evento,
    db_latency_ms: latencia 
  });
};

// W3: POST /api/b/ordenes - Procesar compra con snapshot
const procesarOrden = async (req, res) => {
  const { OrdenOpt, EventoOpt, InventarioBoletoOpt } = req.models;
  const t0 = performance.now();
  
  const { id_usuario, usuario_snapshot, id_evento, items_orden } = req.body;
  const total_orden = items_orden.reduce((sum, item) => sum + item.total_linea, 0);
  
  const orden = new OrdenOpt({
    id_usuario,
    usuario_snapshot,
    id_evento,
    nombre_evento: items_orden[0]?.nombre_evento,
    estado_orden: 'Completada',
    total_orden,
    items_orden
  });
  await orden.save();
  
  // Actualizar inventario en colección separada (evita modificar arrays en EventoOpt)
  const updateOps = items_orden.map(item =>
    InventarioBoletoOpt.updateOne(
      { id_evento, id_boleto: item.id_boleto },
      { 
        $inc: { cantidad_disponible: -item.cantidad, cantidad_vendida: item.cantidad },
        $set: { ultima_actualizacion: new Date() }
      }
    )
  );
  await Promise.all(updateOps);
  
  const latencia = parseFloat((performance.now() - t0).toFixed(3));
  res.status(201).json({ 
    endpoint: 'W3', modelo: 'B',
    data: orden,
    db_latency_ms: latencia 
  });
};

// W4: PATCH /api/b/boletos/:id/disponibilidad - Actualizar disponibilidad via inventario
const actualizarDisponibilidad = async (req, res) => {
  const { InventarioBoletoOpt } = req.models;
  const t0 = performance.now();
  
  const { cantidad, id_evento } = req.body;
  const inventario = await InventarioBoletoOpt.findOneAndUpdate(
    { id_evento, id_boleto: req.params.id },
    { $inc: { cantidad_disponible: cantidad }, $set: { ultima_actualizacion: new Date() } },
    { new: true }
  ).lean();
  
  const latencia = parseFloat((performance.now() - t0).toFixed(3));
  res.json({ 
    endpoint: 'W4', modelo: 'B',
    data: inventario,
    db_latency_ms: latencia 
  });
};

// W5: POST /api/b/asistentes/checkin - Check-in con snapshot (sin necesidad de buscar datos)
const registrarCheckin = async (req, res) => {
  const { AsistenteOpt } = req.models;
  const t0 = performance.now();
  
  const asistente = await AsistenteOpt.findOneAndUpdate(
    { id_orden: req.body.id_orden, id_usuario: req.body.id_usuario },
    { 
      estado_checkin: 'Registrado', 
      fecha_checkin: new Date(),
      ...req.body  // snapshot ya viene en el request
    },
    { new: true, upsert: true }
  ).lean();
  
  const latencia = parseFloat((performance.now() - t0).toFixed(3));
  res.json({ 
    endpoint: 'W5', modelo: 'B',
    data: asistente,
    db_latency_ms: latencia 
  });
};

module.exports = { registrarUsuario, crearEvento, procesarOrden, actualizarDisponibilidad, registrarCheckin };
