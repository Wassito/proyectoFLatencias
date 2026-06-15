const mongoose = require('mongoose');

const AsistenteSchema = new mongoose.Schema({
  id_fecha_evento: { type: mongoose.Schema.Types.ObjectId, ref: 'FechaEvento', required: true, index: true },
  id_orden: { type: mongoose.Schema.Types.ObjectId, ref: 'Orden', required: true, index: true },
  id_usuario: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true, index: true },
  id_boleto: { type: mongoose.Schema.Types.ObjectId, ref: 'TipoBoleto' },
  estado_checkin: { type: String, enum: ['Pendiente', 'Registrado', 'Ausente'], default: 'Pendiente' },
  fecha_checkin: { type: Date }
}, { timestamps: true });

AsistenteSchema.index({ id_fecha_evento: 1, id_orden: 1 });
AsistenteSchema.index({ id_fecha_evento: 1, estado_checkin: 1 });

module.exports = (conn) => conn.model('Asistente', AsistenteSchema);
