const mongoose = require('mongoose');

const EventoSchema = new mongoose.Schema({
  nombre_evento: { type: String, required: true, index: true },
  categoria_evento: { type: String },
  imagen_portada: { type: String },
  descripcion: { type: String },
  estado: { type: String, enum: ['Activo', 'Cancelado', 'Finalizado'], default: 'Activo' },
  creado_en: { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = (conn) => conn.model('Evento', EventoSchema);
