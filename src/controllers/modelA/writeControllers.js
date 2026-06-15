const { performance } = require('perf_hooks');
const mongoose = require('mongoose');

/**
 * Controladores de ESCRITURA para Modelo A (referenciado)
 */

// W1: POST /api/a/usuarios - Registrar usuario
const registrarUsuario = async (req, res) => {
  const { Usuario } = req.models;
  const t0 = performance.now();
  
  const usuario = new Usuario(req.body);
  await usuario.save();
  
  const latencia = parseFloat((performance.now() - t0).toFixed(3));
  res.status(201).json({ 
    endpoint: 'W1', modelo: 'A',
    data: usuario,
    db_latency_ms: latencia 
  });
};

// W2: POST /api/a/eventos - Crear evento con fechas y boletos
const crearEvento = async (req, res) => {
  const { Evento, FechaEvento, TipoBoleto } = req.models;
  const t0 = performance.now();
  
  const { fechas = [], boletos = [], ...eventoData } = req.body;
  
  // Crear evento principal
  const evento = new Evento(eventoData);
  await evento.save();
  
  // Crear fechas y boletos referenciando el evento
  const fechasConEvento = fechas.map(f => ({ ...f, id_evento: evento._id }));
  const boletosConEvento = boletos.map(b => ({ ...b, id_evento: evento._id }));
  
  const [fechasCreadas, boletosCreados] = await Promise.all([
    FechaEvento.insertMany(fechasConEvento, { lean: true }),
    TipoBoleto.insertMany(boletosConEvento, { lean: true })
  ]);
  
  const latencia = parseFloat((performance.now() - t0).toFixed(3));
  res.status(201).json({ 
    endpoint: 'W2', modelo: 'A',
    data: { evento, fechas: fechasCreadas, boletos: boletosCreados },
    db_latency_ms: latencia 
  });
};

// W3: POST /api/a/ordenes - Procesar compra
const procesarOrden = async (req, res) => {
  const { Orden, TipoBoleto, Asistente } = req.models;
  const t0 = performance.now();
  
  const { id_usuario, id_evento, items_orden } = req.body;
  
  // Calcular total
  const total_orden = items_orden.reduce((sum, item) => sum + item.total_linea, 0);
  
  const orden = new Orden({
    id_usuario,
    id_evento,
    estado_orden: 'Completada',
    total_orden,
    items_orden
  });
  await orden.save();
  
  // Actualizar disponibilidad de boletos
  const updateOps = items_orden.map(item =>
    TipoBoleto.updateOne(
      { _id: item.id_tipo_boleto },
      { $inc: { cantidad_disponible: -item.cantidad } }
    )
  );
  await Promise.all(updateOps);
  
  const latencia = parseFloat((performance.now() - t0).toFixed(3));
  res.status(201).json({ 
    endpoint: 'W3', modelo: 'A',
    data: orden,
    db_latency_ms: latencia 
  });
};

// W4: PATCH /api/a/boletos/:id/disponibilidad - Actualizar disponibilidad
const actualizarDisponibilidad = async (req, res) => {
  const { TipoBoleto } = req.models;
  const t0 = performance.now();
  
  const { cantidad } = req.body;
  const boleto = await TipoBoleto.findByIdAndUpdate(
    req.params.id,
    { $inc: { cantidad_disponible: cantidad } },
    { new: true }
  ).lean();
  
  const latencia = parseFloat((performance.now() - t0).toFixed(3));
  res.json({ 
    endpoint: 'W4', modelo: 'A',
    data: boleto,
    db_latency_ms: latencia 
  });
};

// W5: POST /api/a/asistentes/checkin - Registrar check-in
const registrarCheckin = async (req, res) => {
  const { Asistente } = req.models;
  const t0 = performance.now();
  
  const asistente = await Asistente.findOneAndUpdate(
    { id_orden: req.body.id_orden, id_usuario: req.body.id_usuario },
    { estado_checkin: 'Registrado', fecha_checkin: new Date() },
    { new: true, upsert: true }
  ).lean();
  
  const latencia = parseFloat((performance.now() - t0).toFixed(3));
  res.json({ 
    endpoint: 'W5', modelo: 'A',
    data: asistente,
    db_latency_ms: latencia 
  });
};

module.exports = { registrarUsuario, crearEvento, procesarOrden, actualizarDisponibilidad, registrarCheckin };
