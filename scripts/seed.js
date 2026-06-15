/**
 * Script de carga de datos (seed)
 * Genera datos para ambos modelos (A y B) en los volúmenes especificados
 * Uso: node scripts/seed.js [volumen]
 * Ejemplo: node scripts/seed.js 1000
 */
require('dotenv').config();
const mongoose = require('mongoose');
const { performance } = require('perf_hooks');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017';

/**
 * Construye la URI final insertando el nombre de la base de datos,
 * soportando tanto URIs locales (mongodb://) como Atlas (mongodb+srv://...?params)
 */
function buildUri(baseUri, dbName) {
  const [hostPart, queryPart] = baseUri.split('?');
  const cleanHost = hostPart.replace(/\/$/, '');
  const uriWithDb = `${cleanHost}/${dbName}`;
  return queryPart ? `${uriWithDb}?${queryPart}` : uriWithDb;
}
const VOLUME = parseInt(process.argv[2]) || 1000;

// Paleta de datos realistas
const CATEGORIAS = ['Conference', 'Concert', 'Workshop', 'Festival', 'Expo', 'Sports'];
const RECINTOS = [
  { nombre: 'Grand Horizon Convention Center', direccion: '2000 Expo Way', ciudad: 'Guadalajara' },
  { nombre: 'Auditorio Telmex', direccion: 'Av. Mariano Otero 1499', ciudad: 'Guadalajara' },
  { nombre: 'Centro Banamex', direccion: 'Av. del Conscripto 311', ciudad: 'Ciudad de México' },
  { nombre: 'Palacio de los Deportes', direccion: 'Añil S/N', ciudad: 'Ciudad de México' },
  { nombre: 'Foro Sol', direccion: 'Viaducto Río de la Piedad', ciudad: 'Ciudad de México' },
];
const TIPOS_BOLETO = ['VIP', 'General', 'Early Bird', 'Platino', 'Economy'];
const NOMBRES_EVENTO = ['Tech Summit', 'Music Festival', 'Innovation Expo', 'Sports Championship', 'Cultural Fair', 'Startup Week'];
const NOMBRES_PERSONA = ['Sophia Martin', 'Carlos García', 'Ana López', 'John Smith', 'María González', 'Luis Torres', 'Emma Wilson'];
const ESTADOS_ORDEN = ['Completada', 'Pendiente', 'Cancelada'];

function rnd(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function rndInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function rndPrice() { return parseFloat((Math.random() * 500 + 50).toFixed(2)); }
function futureDateRange(daysFromNow = 30, durationHours = 4) {
  const start = new Date(Date.now() + daysFromNow * 86400000 + rndInt(0, 30) * 86400000);
  const end = new Date(start.getTime() + durationHours * 3600000);
  return { inicio: start, fin: end };
}

function generateEventData(index) {
  const nombre = `${rnd(NOMBRES_EVENTO)} ${index}`;
  const categoria = rnd(CATEGORIAS);
  const numFechas = rndInt(1, 3);
  const numBoletos = rndInt(2, 4);

  const fechas = Array.from({ length: numFechas }, (_, fi) => {
    const { inicio, fin } = futureDateRange(rndInt(10, 90));
    const recinto = rnd(RECINTOS);
    return {
      nombre_fecha: fi === 0 ? 'Día Principal' : `Día ${fi + 1}`,
      fecha_inicio: inicio,
      fecha_fin: fin,
      recinto,
      capacidad: rndInt(100, 5000),
      estado: 'Programada'
    };
  });

  const boletos = Array.from({ length: numBoletos }, (_, bi) => {
    const qty = rndInt(50, 500);
    const { inicio } = futureDateRange(-30);
    const { inicio: fin } = futureDateRange(rndInt(-5, -1));
    return {
      nombre_boleto: `${rnd(TIPOS_BOLETO)} Pass`,
      precio: rndPrice(),
      cantidad_total: qty,
      cantidad_disponible: rndInt(0, qty),
      venta_inicio: new Date(Date.now() - 30 * 86400000),
      venta_fin: new Date(Date.now() + 5 * 86400000),
      descripcion: `Acceso ${rnd(TIPOS_BOLETO)} al evento`
    };
  });

  return { nombre, categoria, fechas, boletos };
}

async function seedModelA(connA, volume) {
  console.log(`\n📦 Sembrando Modelo A (${volume.toLocaleString()} eventos)...`);
  const t0 = performance.now();

  // Registrar modelos
  const EventoModel = require('../src/models/modelA/Evento')(connA);
  const FechaModel = require('../src/models/modelA/FechaEvento')(connA);
  const BoletoModel = require('../src/models/modelA/TipoBoleto')(connA);
  const UsuarioModel = require('../src/models/modelA/Usuario')(connA);
  const OrdenModel = require('../src/models/modelA/Orden')(connA);
  const AsistenteModel = require('../src/models/modelA/Asistente')(connA);

  // Limpiar colecciones
  await Promise.all([
    EventoModel.deleteMany({}),
    FechaModel.deleteMany({}),
    BoletoModel.deleteMany({}),
    UsuarioModel.deleteMany({}),
    OrdenModel.deleteMany({}),
    AsistenteModel.deleteMany({})
  ]);

  const BATCH = 500;
  const eventoIds = [];
  const fechaIds = [];
  const boletoIds = [];
  const usuarioIds = [];

  // Insertar eventos, fechas y boletos
  for (let i = 0; i < volume; i += BATCH) {
    const batchSize = Math.min(BATCH, volume - i);
    const eventosData = Array.from({ length: batchSize }, (_, j) => generateEventData(i + j));

    const eventosInserted = await EventoModel.insertMany(
      eventosData.map(e => ({ nombre_evento: e.nombre, categoria_evento: e.categoria, estado: 'Activo' })),
      { lean: true }
    );

    const fechasData = [];
    const boletosData = [];
    eventosInserted.forEach((ev, idx) => {
      eventoIds.push(ev._id);
      eventosData[idx].fechas.forEach(f => fechasData.push({ ...f, id_evento: ev._id }));
      eventosData[idx].boletos.forEach(b => boletosData.push({ ...b, id_evento: ev._id }));
    });

    const fechasInserted = await FechaModel.insertMany(fechasData, { lean: true });
    const boletosInserted = await BoletoModel.insertMany(boletosData, { lean: true });
    fechasInserted.forEach(f => fechaIds.push(f._id));
    boletosInserted.forEach(b => boletoIds.push(b._id));

    if ((i + BATCH) % 5000 === 0 || i + BATCH >= volume) {
      process.stdout.write(`  ✔ ${Math.min(i + BATCH, volume).toLocaleString()} eventos procesados\r`);
    }
  }

  // Insertar usuarios
  const numUsuarios = Math.max(100, Math.floor(volume * 0.1));
  const usuariosData = Array.from({ length: numUsuarios }, (_, i) => ({
    nombre_completo: `${rnd(NOMBRES_PERSONA)} ${i}`,
    correo_electronico: `user_${i}_${Date.now()}@example.com`,
    telefono: `+521${rndInt(1000000000, 9999999999)}`,
    estado: 'Activo'
  }));
  const usuariosInserted = await UsuarioModel.insertMany(usuariosData, { lean: true });
  usuariosInserted.forEach(u => usuarioIds.push(u._id));

  // Insertar órdenes y asistentes
  const numOrdenes = Math.floor(volume * 0.5);
  const ordenesBatch = [];
  const asistentesBatch = [];

  for (let i = 0; i < numOrdenes; i++) {
    const eventoId = rnd(eventoIds);
    const usuarioId = rnd(usuarioIds);
    const boletoId = rnd(boletoIds);
    const fechaId = rnd(fechaIds);
    const cantidad = rndInt(1, 3);
    const precio = rndPrice();
    const totalLinea = parseFloat((cantidad * precio).toFixed(2));

    const orden = {
      id_usuario: usuarioId,
      id_evento: eventoId,
      fecha_orden: new Date(Date.now() - rndInt(0, 30) * 86400000),
      estado_orden: rnd(ESTADOS_ORDEN),
      total_orden: totalLinea,
      items_orden: [{ id_tipo_boleto: boletoId, id_fecha_evento: fechaId, cantidad, precio_unitario: precio, total_linea: totalLinea }]
    };
    ordenesBatch.push(orden);

    if (ordenesBatch.length === BATCH || i === numOrdenes - 1) {
      const ordenesInserted = await OrdenModel.insertMany(ordenesBatch, { lean: true });
      ordenesInserted.forEach((ord, idx) => {
        if (ord.estado_orden === 'Completada') {
          asistentesBatch.push({
            id_fecha_evento: ordenesBatch[idx].items_orden[0].id_fecha_evento,
            id_orden: ord._id,
            id_usuario: ord.id_usuario,
            id_boleto: ordenesBatch[idx].items_orden[0].id_tipo_boleto,
            estado_checkin: rnd(['Pendiente', 'Registrado', 'Ausente'])
          });
        }
      });
      ordenesBatch.length = 0;
    }
  }

  if (asistentesBatch.length > 0) {
    for (let i = 0; i < asistentesBatch.length; i += BATCH) {
      await AsistenteModel.insertMany(asistentesBatch.slice(i, i + BATCH), { lean: true });
    }
  }

  const elapsed = ((performance.now() - t0) / 1000).toFixed(1);
  console.log(`  ✅ Modelo A sembrado en ${elapsed}s`);
  return { eventoIds, fechaIds, boletoIds, usuarioIds };
}

async function seedModelB(connB, volume) {
  console.log(`\n⚡ Sembrando Modelo B (${volume.toLocaleString()} eventos)...`);
  const t0 = performance.now();

  const EventoOptModel = require('../src/models/modelB/EventoOpt')(connB);
  const UsuarioOptModel = require('../src/models/modelB/UsuarioOpt')(connB);
  const OrdenOptModel = require('../src/models/modelB/OrdenOpt')(connB);
  const AsistenteOptModel = require('../src/models/modelB/AsistenteOpt')(connB);
  const InventarioModel = require('../src/models/modelB/InventarioBoletoOpt')(connB);

  await Promise.all([
    EventoOptModel.deleteMany({}),
    UsuarioOptModel.deleteMany({}),
    OrdenOptModel.deleteMany({}),
    AsistenteOptModel.deleteMany({}),
    InventarioModel.deleteMany({})
  ]);

  const BATCH = 500;
  const eventoIds = [];
  const fechaIds = [];
  const boletoIds = [];
  const usuarioIds = [];
  const usuarioSnapshots = [];

  // Insertar eventos con fechas y boletos embebidos
  for (let i = 0; i < volume; i += BATCH) {
    const batchSize = Math.min(BATCH, volume - i);
    const eventosData = Array.from({ length: batchSize }, (_, j) => {
      const e = generateEventData(i + j);
      return {
        nombre_evento: e.nombre,
        categoria_evento: e.categoria,
        estado: 'Activo',
        fechas: e.fechas.map((f, fi) => ({ id_fecha: `FECHA-${i+j}-${fi}`, ...f })),
        boletos: e.boletos.map((b, bi) => ({ id_boleto: `TICKET-${i+j}-${bi}`, ...b }))
      };
    });

    const inserted = await EventoOptModel.insertMany(eventosData, { lean: true });
    const inventarios = [];

    inserted.forEach((ev, idx) => {
      eventoIds.push(ev._id);
      eventosData[idx].fechas.forEach(f => fechaIds.push(f.id_fecha));
      eventosData[idx].boletos.forEach(b => {
        boletoIds.push({ id_boleto: b.id_boleto, id_evento: ev._id });
        inventarios.push({
          id_evento: ev._id,
          id_boleto: b.id_boleto,
          nombre_boleto: b.nombre_boleto,
          cantidad_total: b.cantidad_total,
          cantidad_disponible: b.cantidad_disponible,
          cantidad_vendida: 0
        });
      });
    });

    await InventarioModel.insertMany(inventarios, { lean: true });

    if ((i + BATCH) % 5000 === 0 || i + BATCH >= volume) {
      process.stdout.write(`  ✔ ${Math.min(i + BATCH, volume).toLocaleString()} eventos procesados\r`);
    }
  }

  // Usuarios
  const numUsuarios = Math.max(100, Math.floor(volume * 0.1));
  const usuariosData = Array.from({ length: numUsuarios }, (_, i) => ({
    nombre_completo: `${rnd(NOMBRES_PERSONA)} ${i}`,
    correo_electronico: `user_b_${i}_${Date.now()}@example.com`,
    estado: 'Activo'
  }));
  const usuariosInserted = await UsuarioOptModel.insertMany(usuariosData, { lean: true });
  usuariosInserted.forEach(u => {
    usuarioIds.push(u._id);
    usuarioSnapshots.push({ id: u._id, nombre_completo: u.nombre_completo, correo: u.correo_electronico });
  });

  // Órdenes con snapshots
  const numOrdenes = Math.floor(volume * 0.5);
  const ordenesBatch = [];
  const asistentesBatch = [];

  for (let i = 0; i < numOrdenes; i++) {
    const eventoId = rnd(eventoIds);
    const usuario = rnd(usuarioSnapshots);
    const boleto = rnd(boletoIds);
    const fechaId = rnd(fechaIds);
    const cantidad = rndInt(1, 3);
    const precio = rndPrice();
    const totalLinea = parseFloat((cantidad * precio).toFixed(2));

    const orden = {
      id_usuario: usuario.id,
      usuario_snapshot: { nombre_completo: usuario.nombre_completo, correo_electronico: usuario.correo },
      id_evento: eventoId,
      nombre_evento: `Evento ${rnd(NOMBRES_EVENTO)}`,
      estado_orden: rnd(ESTADOS_ORDEN),
      total_orden: totalLinea,
      items_orden: [{
        id_evento: eventoId,
        nombre_evento: `Evento Opt`,
        id_fecha: fechaId,
        nombre_fecha: 'Día Principal',
        id_boleto: boleto.id_boleto,
        nombre_boleto: `${rnd(TIPOS_BOLETO)} Pass`,
        cantidad,
        precio_unitario: precio,
        total_linea: totalLinea
      }]
    };
    ordenesBatch.push(orden);

    if (ordenesBatch.length === BATCH || i === numOrdenes - 1) {
      const insertadas = await OrdenOptModel.insertMany(ordenesBatch, { lean: true });
      insertadas.forEach((ord, idx) => {
        if (ord.estado_orden === 'Completada') {
          asistentesBatch.push({
            id_evento: eventoId,
            id_fecha: ordenesBatch[idx].items_orden[0].id_fecha,
            id_orden: ord._id,
            id_usuario: ord.id_usuario,
            nombre_evento: ordenesBatch[idx].nombre_evento,
            nombre_fecha: 'Día Principal',
            nombre_usuario: ordenesBatch[idx].usuario_snapshot.nombre_completo,
            correo_usuario: ordenesBatch[idx].usuario_snapshot.correo_electronico,
            nombre_boleto: `${rnd(TIPOS_BOLETO)} Pass`,
            estado_checkin: rnd(['Pendiente', 'Registrado', 'Ausente'])
          });
        }
      });
      ordenesBatch.length = 0;
    }
  }

  if (asistentesBatch.length > 0) {
    for (let i = 0; i < asistentesBatch.length; i += BATCH) {
      await AsistenteOptModel.insertMany(asistentesBatch.slice(i, i + BATCH), { lean: true });
    }
  }

  const elapsed = ((performance.now() - t0) / 1000).toFixed(1);
  console.log(`  ✅ Modelo B sembrado en ${elapsed}s`);
  return { eventoIds, fechaIds, boletoIds, usuarioIds };
}

async function main() {
  console.log(`\n🌱 Iniciando seed con ${VOLUME.toLocaleString()} documentos...`);
  
  const connA = mongoose.createConnection(buildUri(MONGODB_URI, process.env.DB_NAME_A || 'eventos_modelo_a'));
  const connB = mongoose.createConnection(buildUri(MONGODB_URI, process.env.DB_NAME_B || 'eventos_modelo_b'));

  await Promise.all([
    new Promise(r => connA.once('connected', r)),
    new Promise(r => connB.once('connected', r))
  ]);

  const totalStart = performance.now();
  const seedDataA = await seedModelA(connA, VOLUME);
  const seedDataB = await seedModelB(connB, VOLUME);
  
  const totalElapsed = ((performance.now() - totalStart) / 1000).toFixed(1);
  
  // Guardar IDs de referencia para el experimento
  const fs = require('fs');
  const seedMeta = {
    volume: VOLUME,
    timestamp: new Date().toISOString(),
    modelA: {
      sampleEventoId: seedDataA.eventoIds[0]?.toString(),
      sampleFechaId: seedDataA.fechaIds[0]?.toString(),
      sampleBoletoId: seedDataA.boletoIds[0]?.toString(),
      sampleUsuarioId: seedDataA.usuarioIds[0]?.toString(),
    },
    modelB: {
      sampleEventoId: seedDataB.eventoIds[0]?.toString(),
      sampleFechaId: seedDataB.fechaIds[0]?.toString(),
      sampleBoletoId: seedDataB.boletoIds[0]?.id_boleto,
      sampleEventoParaBoleto: seedDataB.boletoIds[0]?.id_evento?.toString(),
      sampleUsuarioId: seedDataB.usuarioIds[0]?.toString(),
    }
  };
  
  fs.writeFileSync(`./scripts/seed_meta_${VOLUME}.json`, JSON.stringify(seedMeta, null, 2));
  
  console.log(`\n✅ Seed completado en ${totalElapsed}s`);
  console.log(`📄 Metadatos guardados en scripts/seed_meta_${VOLUME}.json\n`);
  
  await Promise.all([connA.close(), connB.close()]);
  process.exit(0);
}

main().catch(err => {
  console.error('❌ Error en seed:', err);
  process.exit(1);
});
