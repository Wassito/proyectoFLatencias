const mongoose = require('mongoose');

const RecintoSchema = new mongoose.Schema({
  nombre: String,
  direccion: String,
  ciudad: String
}, { _id: false });

const FechaSchema = new mongoose.Schema({
  id_fecha: { type: String, required: true },
  nombre_fecha: { type: String },
  fecha_inicio: { type: Date },
  fecha_fin: { type: Date },
  recinto: RecintoSchema,
  capacidad: { type: Number, default: 0 },
  estado: { type: String, default: 'Programada' }
}, { _id: false });

const BoletoSchema = new mongoose.Schema({
  id_boleto: { type: String, required: true },
  nombre_boleto: { type: String },
  precio: { type: Number },
  cantidad_total: { type: Number },
  cantidad_disponible: { type: Number },
  venta_inicio: { type: Date },
  venta_fin: { type: Date }
}, { _id: false });

const EventoOptSchema = new mongoose.Schema({
  nombre_evento: { type: String, required: true, index: true },
  categoria_evento: { type: String },
  imagen_portada: { type: String },
  descripcion: { type: String },
  estado: { type: String, enum: ['Activo', 'Cancelado', 'Finalizado'], default: 'Activo' },
  fechas: [FechaSchema],
  boletos: [BoletoSchema]
}, { timestamps: true });

// Índices compuestos para subdocumentos
EventoOptSchema.index({ 'fechas.id_fecha': 1 });
EventoOptSchema.index({ 'boletos.id_boleto': 1 });
EventoOptSchema.index({ 'boletos.cantidad_disponible': 1 });

module.exports = (conn) => conn.model('EventoOpt', EventoOptSchema);
