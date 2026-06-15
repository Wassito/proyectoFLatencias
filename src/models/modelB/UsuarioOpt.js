const mongoose = require('mongoose');

const UsuarioOptSchema = new mongoose.Schema({
  nombre_completo: { type: String, required: true },
  correo_electronico: { type: String, required: true, unique: true, index: true },
  telefono: { type: String },
  fecha_registro: { type: Date, default: Date.now },
  estado: { type: String, enum: ['Activo', 'Inactivo'], default: 'Activo' }
}, { timestamps: true });

module.exports = (conn) => conn.model('UsuarioOpt', UsuarioOptSchema);
