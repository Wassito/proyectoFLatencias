const mongoose = require('mongoose');

const ItemOrdenSchema = new mongoose.Schema({
  id_tipo_boleto: { type: mongoose.Schema.Types.ObjectId, ref: 'TipoBoleto', required: true },
  id_fecha_evento: { type: mongoose.Schema.Types.ObjectId, ref: 'FechaEvento', required: true },
  cantidad: { type: Number, required: true, min: 1 },
  precio_unitario: { type: Number, required: true },
  total_linea: { type: Number, required: true }
}, { _id: false });

const OrdenSchema = new mongoose.Schema({
  id_usuario: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true, index: true },
  id_evento: { type: mongoose.Schema.Types.ObjectId, ref: 'Evento', required: true, index: true },
  fecha_orden: { type: Date, default: Date.now, index: true },
  estado_orden: { 
    type: String, 
    enum: ['Pendiente', 'Completada', 'Cancelada', 'Reembolsada'], 
    default: 'Pendiente' 
  },
  total_orden: { type: Number, required: true },
  items_orden: [ItemOrdenSchema]
}, { timestamps: true });

OrdenSchema.index({ id_usuario: 1, fecha_orden: -1 });
OrdenSchema.index({ id_evento: 1, estado_orden: 1 });
OrdenSchema.index({ 'items_orden.id_tipo_boleto': 1 });

module.exports = (conn) => conn.model('Orden', OrdenSchema);
