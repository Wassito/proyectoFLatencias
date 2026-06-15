const express = require('express');
const router = express.Router();
const readCtrl = require('../../controllers/modelA/readControllers');
const writeCtrl = require('../../controllers/modelA/writeControllers');

// Inyectar modelos en req
const injectModels = (models) => (req, res, next) => {
  req.models = models;
  next();
};

module.exports = (models) => {
  router.use(injectModels(models));

  // --- LECTURA ---
  router.get('/eventos',                       readCtrl.listarEventos);         // R1
  router.get('/eventos/:id/detalle',           readCtrl.detalleEvento);         // R2
  router.get('/eventos/:id/disponibilidad',    readCtrl.disponibilidadEvento);  // R3
  router.get('/eventos/:id/ventas',            readCtrl.ventasEvento);          // R4
  router.get('/fechas/:id/asistentes',         readCtrl.asistentesPorFecha);    // R5

  // --- ESCRITURA ---
  router.post('/usuarios',                     writeCtrl.registrarUsuario);     // W1
  router.post('/eventos',                      writeCtrl.crearEvento);          // W2
  router.post('/ordenes',                      writeCtrl.procesarOrden);        // W3
  router.patch('/boletos/:id/disponibilidad',  writeCtrl.actualizarDisponibilidad); // W4
  router.post('/asistentes/checkin',           writeCtrl.registrarCheckin);     // W5

  return router;
};
