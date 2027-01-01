#!/usr/bin/env node

import http from 'node:http';
import path from 'node:path';

import * as where from '../index.js';

const resolve = (module) => {
  return !module.startsWith('#module') ? import.meta.resolve(module) : module;
};

// main
const main = async (dir) => {

  // config
  const serverConfig = await where.loadConfig(dir);

  const port = serverConfig.server.http.port ?? 5570,
        bind = serverConfig.server.http.bind ?? '0.0.0.0';

  const serverAppConfig = Object.fromEntries(Object.entries(serverConfig.app).map(([k, v]) => {

    const app = { ...v.app, importPath: resolve(v.app.module) },
          auth = !v.auth ? v.auth : { ...v.auth, importPath: resolve(v.auth.module) };

    return [k, { ...v, app, auth }];

  }));

  const serverAppMergedConfig = await where.mergeSpec(serverAppConfig, serverConfig.spec);

  // server
  const httpServer = http.createServer(
    await where.createServer(dir, { ...serverConfig, app: serverAppMergedConfig })
  );

  // socket
  const socket = await import('@where-org/where-socket').catch(err => {

    if (err.code !== 'ERR_MODULE_NOT_FOUND') {
      ;;; where.log.error({ error: err.stack });
    }
    return null;

  });

  if (socket) {

    const socketConfig = await socket.loadConfig(dir);

    const socketAppConfig = Object.fromEntries(Object.entries(socketConfig.app).map(([k, v]) => (
      [k, { app:  { ...v.app, importPath: resolve(v.app.module) } }]
    )));

    const socketAppMergedConfig = await socket.mergeSpec(socketAppConfig, socketConfig.spec);

    const webSocketServer = await socket.createSocket(
        { ...socketConfig, app: socketAppMergedConfig }, httpServer).catch(err => {

      if (!(err instanceof AggregateError)) {
        throw err;
      }
      ;;; where.log.error({ error: err.message });
    });

  }

  httpServer.listen(port, bind, () => {
    ;;; where.log.info(`Listening on ${bind}:${port}`);
  });

  httpServer.on('error', (err) => {

    const { code, syscall } = err;

    if (syscall !== 'listen') {
      throw err;
    }

    const { [code]: error } = {
      EACCES    : `Bind ${port} requires elevated privileges`,
      EADDRINUSE: `Port ${port} is already in use`
    };

    if (!error) {
      throw err;
    }

    ;;; where.log.error({ error });
    process.exit(1);
  });

};

const [, , dir] = process.argv;
main(path.resolve(...(dir ? [dir] : [import.meta.dirname, '../config'])));
