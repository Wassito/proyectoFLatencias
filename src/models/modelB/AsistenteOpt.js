const mongoose = require('mongoose');

const AsistenteOptSchema = new mongoose.Schema({
  id_evento: { type: mongoose.Schema.Types.ObjectId, ref: 'EventoOpt', required: true, index: true },
  id_fecha: { type: String, required: true, index: true },
  id_orden: { type: mongoose.Schema.Types.ObjectId, ref: 'OrdenOpt', required: true, index: true },
  id_usuario: { type: mongoose.Schema.Types.ObjectId, ref: 'UsuarioOpt', required: true },
  // Snapshot mínimo para evitar joins
  nombre_evento: String,
  nombre_fecha: String,
  nombre_usuario: String,
  correo_usuario: String,
  nombre_boleto: String,
  estado_checkin: { type: String, enum: ['Pendiente', 'Registrado', 'Ausente'], default: 'Pendiente' },
  fecha_checkin: { type: Date }
}, { timestamps: true });

AsistenteOptSchema.index({ id_evento: 1, id_fecha: 1 });
AsistenteOptSchema.index({ id_evento: 1, estado_checkin: 1 });

module.exports = (conn) => conn.model('AsistenteOpt', AsistenteOptSchema);
