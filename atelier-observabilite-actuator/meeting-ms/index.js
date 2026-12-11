const express = require('express');
const { Eureka } = require('eureka-js-client');
const pkg = require('./package.json');

// Le port est lu depuis PORT pour pouvoir lancer plusieurs instances
const PORT = parseInt(process.env.PORT || '8083', 10);
const HOST = process.env.HOST || 'localhost';
const EUREKA_HOST = process.env.EUREKA_HOST || 'localhost';
const EUREKA_PORT = parseInt(process.env.EUREKA_PORT || '8761', 10);
const BASE_URL = `http://${HOST}:${PORT}`;

const app = express();
app.use(express.json());

app.get('/api/meetings/hello', (req, res) => {
  res.json({ service: 'meeting', message: 'Hello from Meeting', port: PORT });
});

// Endpoint de sante (equivalent de /actuator/health)
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'UP' });
});

// Endpoint d'information (equivalent de /actuator/info), lu depuis package.json
app.get('/info', (req, res) => {
  res.json({
    app: {
      name: pkg.name,
      version: pkg.version,
      description: pkg.description,
    },
  });
});

const client = new Eureka({
  instance: {
    app: 'MEETING',
    instanceId: `${HOST}:meeting:${PORT}`,
    hostName: HOST,
    ipAddr: '127.0.0.1',
    port: { $: PORT, '@enabled': true },
    vipAddress: 'meeting',
    homePageUrl: `${BASE_URL}/`,
    // URL declarees a Eureka : sante et page de statut (lien du dashboard)
    healthCheckUrl: `${BASE_URL}/health`,
    statusPageUrl: `${BASE_URL}/info`,
    dataCenterInfo: {
      '@class': 'com.netflix.appinfo.InstanceInfo$DefaultDataCenterInfo',
      name: 'MyOwn',
    },
  },
  eureka: {
    host: EUREKA_HOST,
    port: EUREKA_PORT,
    servicePath: '/eureka/apps/',
    maxRetries: 10,
    requestRetryDelay: 2000,
  },
});

app.listen(PORT, () => {
  console.log(`Meeting service listening on port ${PORT}`);
  client.start((error) => {
    console.log(error ? `Eureka registration failed: ${error}` : 'Registered in Eureka as MEETING');
  });
});

// Desinscription propre a l'arret
const shutdown = () => client.stop(() => process.exit(0));
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
