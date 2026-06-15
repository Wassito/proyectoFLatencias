const mongoose = require('mongoose');

const TipoBoletoSchema = new mongoose.Schema({
  id_evento: { type: mongoose.Schema.Types.ObjectId, ref: 'Evento', required: true, index: true },
  nombre_boleto: { type: String, required: true },
  precio: { type: Number, required: true },
  cantidad_total: { type: Number, required: true },
  cantidad_disponible: { type: Number, required: true },
  venta_inicio: { type: Date },
  venta_fin: { type: Date },
  descripcion: { type: String }
}, { timestamps: true });

TipoBoletoSchema.index({ id_evento: 1, cantidad_disponible: 1 });

module.exports = (conn) => conn.model('TipoBoleto', TipoBoletoSchema);
