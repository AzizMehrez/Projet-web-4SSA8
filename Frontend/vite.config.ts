/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * The browser only talks to this dev server. Requests are proxied:
 *   /api/**, /ms-notification/**  -> API Gateway (all business traffic)
 *   /svc/health/<service>          -> that service's health endpoint (System page)
 *   /svc/eureka                    -> Eureka registry (System page)
 * so no CORS configuration is needed on the backend.
 */
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const gateway = env.VITE_GATEWAY_URL || 'http://127.0.0.1:8080';
  const host = env.VITE_SERVICES_HOST || 'http://127.0.0.1';

  const health: Record<string, string> = {
    'api-gateway': `${gateway}/actuator/health`,
    'eureka-server': `${host}:8761/actuator/health`,
    'config-server': `${host}:8888/actuator/health`,
    'ms-candidate': `${host}:8081/actuator/health`,
    'ms-job': `${host}:8082/actuator/health`,
    'ms-application': `${host}:8083/actuator/health`,
    'ms-interview': `${host}:8084/health`,
    'ms-notification': `${host}:8085/health`,
  };

  const proxy: Record<string, ProxyOptions> = {
    '/api': { target: gateway, changeOrigin: true },
    '/ms-notification': { target: gateway, changeOrigin: true },
    '/svc/eureka': {
      target: `${host}:8761`,
      changeOrigin: true,
      rewrite: () => '/eureka/apps',
      headers: { Accept: 'application/json' },
    },
  };
  for (const [name, url] of Object.entries(health)) {
    const target = new URL(url);
    proxy[`/svc/health/${name}`] = {
      target: target.origin,
      changeOrigin: true,
      rewrite: () => target.pathname,
    };
  }

  return {
    plugins: [react()],
    server: { port: 5173, proxy },
    preview: { port: 4173, proxy },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      css: false,
    },
  };
});
