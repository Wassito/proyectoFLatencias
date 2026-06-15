const mongoose = require('mongoose');

const UsuarioSnapshotSchema = new mongoose.Schema({
  nombre_completo: String,
  correo_electronico: String
}, { _id: false });

const ItemOrdenOptSchema = new mongoose.Schema({
  id_evento: { type: mongoose.Schema.Types.ObjectId },
  nombre_evento: String,
  id_fecha: String,
  nombre_fecha: String,
  id_boleto: String,
  nombre_boleto: String,
  cantidad: { type: Number, min: 1 },
  precio_unitario: Number,
  total_linea: Number
}, { _id: false });

const OrdenOptSchema = new mongoose.Schema({
  id_usuario: { type: mongoose.Schema.Types.ObjectId, ref: 'UsuarioOpt', required: true, index: true },
  usuario_snapshot: UsuarioSnapshotSchema,
  id_evento: { type: mongoose.Schema.Types.ObjectId, ref: 'EventoOpt', index: true },
  nombre_evento: String,
  fecha_orden: { type: Date, default: Date.now, index: true },
  estado_orden: { 
    type: String, 
    enum: ['Pendiente', 'Completada', 'Cancelada', 'Reembolsada'], 
    default: 'Pendiente' 
  },
  total_orden: { type: Number, required: true },
  items_orden: [ItemOrdenOptSchema]
}, { timestamps: true });

OrdenOptSchema.index({ id_usuario: 1, fecha_orden: -1 });
OrdenOptSchema.index({ id_evento: 1, estado_orden: 1 });
OrdenOptSchema.index({ 'items_orden.id_evento': 1 });
OrdenOptSchema.index({ 'items_orden.id_fecha': 1 });

module.exports = (conn) => conn.model('OrdenOpt', OrdenOptSchema);
