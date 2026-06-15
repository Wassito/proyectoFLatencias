const mongoose = require('mongoose');

const RecintoSchema = new mongoose.Schema({
  nombre: String,
  direccion: String,
  ciudad: String,
  capacidad: Number
}, { _id: false });

const FechaEventoSchema = new mongoose.Schema({
  id_evento: { type: mongoose.Schema.Types.ObjectId, ref: 'Evento', required: true, index: true },
  nombre_fecha: { type: String, required: true },
  fecha_inicio: { type: Date, required: true, index: true },
  fecha_fin: { type: Date, required: true },
  recinto: RecintoSchema,
  capacidad: { type: Number, default: 0 },
  estado: { type: String, enum: ['Programada', 'En curso', 'Finalizada', 'Cancelada'], default: 'Programada' }
}, { timestamps: true });

FechaEventoSchema.index({ id_evento: 1, fecha_inicio: 1 });

module.exports = (conn) => conn.model('FechaEvento', FechaEventoSchema);
