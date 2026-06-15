const mongoose = require('mongoose');

// Colección opcional para manejo de concurrencia en disponibilidad de boletos
const InventarioBoletoOptSchema = new mongoose.Schema({
  id_evento: { type: mongoose.Schema.Types.ObjectId, ref: 'EventoOpt', required: true },
  id_boleto: { type: String, required: true },
  nombre_boleto: { type: String },
  cantidad_total: { type: Number, required: true },
  cantidad_disponible: { type: Number, required: true },
  cantidad_vendida: { type: Number, default: 0 },
  ultima_actualizacion: { type: Date, default: Date.now }
}, { timestamps: true });

InventarioBoletoOptSchema.index({ id_evento: 1, id_boleto: 1 }, { unique: true });
InventarioBoletoOptSchema.index({ cantidad_disponible: 1 });

module.exports = (conn) => conn.model('InventarioBoletoOpt', InventarioBoletoOptSchema);
