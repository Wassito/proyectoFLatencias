/**
 * Middleware para medir latencia de endpoints usando performance.now()
 * Agrega el tiempo de respuesta a los headers y lo registra en consola
 */
const { performance } = require('perf_hooks');

const latencyMiddleware = (req, res, next) => {
  const start = performance.now();
  
  // Interceptar el método json() para capturar el tiempo exacto de envío
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    const end = performance.now();
    const latencyMs = parseFloat((end - start).toFixed(3));
    
    res.setHeader('X-Response-Time', `${latencyMs}ms`);
    res.setHeader('X-Response-Time-Raw', latencyMs);
    
    // Incluir latencia en el body si es un objeto
    if (body && typeof body === 'object' && !Array.isArray(body)) {
      body._latency_ms = latencyMs;
    }
    
    return originalJson(body);
  };
  
  next();
};

module.exports = latencyMiddleware;
