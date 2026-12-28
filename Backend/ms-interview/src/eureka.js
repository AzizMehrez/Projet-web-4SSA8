const os = require('os');
const { Eureka } = require('eureka-js-client');

function guessIp() {
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    for (const entry of entries || []) {
      if (entry.family === 'IPv4' && !entry.internal) return entry.address;
    }
  }
  return '127.0.0.1';
}

function registerWithEureka(config, runtime) {
  const hostName = config.instanceHost;
  const ipAddr = hostName === 'localhost' ? '127.0.0.1' : guessIp();
  const port = config.port;
  const client = new Eureka({
    instance: {
      app: 'ms-interview',
      instanceId: `${hostName}:ms-interview:${port}`,
      hostName,
      ipAddr,
      statusPageUrl: `http://${hostName}:${port}/health`,
      healthCheckUrl: `http://${hostName}:${port}/health`,
      homePageUrl: `http://${hostName}:${port}/`,
      port: { $: port, '@enabled': true },
      securePort: { $: 443, '@enabled': false },
      vipAddress: 'ms-interview',
      dataCenterInfo: {
        '@class': 'com.netflix.appinfo.InstanceInfo$DefaultDataCenterInfo',
        name: 'MyOwn',
      },
    },
    eureka: {
      host: config.eurekaHost,
      port: config.eurekaPort,
      servicePath: '/eureka/apps/',
      fetchRegistry: false,
      registerWithEureka: true,
      maxRetries: 3,
      requestRetryDelay: 2000,
    },
  });

  let retry;
  let stopped = false;
  function complete(error) {
    if (stopped) return;
    if (error) {
      runtime.eureka = 'degraded';
      console.warn('Eureka registration failed, retrying in 10s:', error.message || error);
      retry = setTimeout(start, 10000);
      retry.unref();
      return;
    }
    runtime.eureka = 'registered';
    console.log('Registered with Eureka as ms-interview');
  }

  function start() {
    try {
      client.start(complete);
    } catch (error) {
      complete(error);
    }
  }

  start();
  return {
    stop() {
      stopped = true;
      clearTimeout(retry);
      client.stop();
    },
  };
}

module.exports = { registerWithEureka };
