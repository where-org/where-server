import path from 'node:path';
import fs from 'node:fs/promises';

import express from 'express';
import morgan from 'morgan';

import expressIpFilter from 'express-ipfilter';
const { IpFilter, IpDeniedError } = expressIpFilter;

// common
import { common, cq, da, define,
        ConfigurationException, ServerException, ServerError } from '@where-org/where-common';

const { status } = define,
      file = { read: common.file.read };

const { filter } = da;

// server
import * as s from './server/index.js';
const { init, ...ls } = s;

// middleware
import { createPrecheck, createCors, createUpload } from './middleware/index.js';

// app
import * as a from './app/index.js';
const { resolve, ...la } = a;

// auth
import * as auth from './auth/index.js';

// mode
const mode = process.env.npm_config_mode || process.env.NODE_ENV || 'development',
      development = (mode === 'development');

// index
const indexAppModule = '#module/where-server-app-server-information',
      indexAppScope = 'apps';

/* log */
const log = common.init.log({ module: 'server', level: development ? 'debug' : 'info' });

/* loadConfig */
const loadConfig = async (dir) => {
  return await common.config.load(dir, mode, 'server');
};

/* mergeSpec */
const mergeSpec = async (appConfig, specConfig) => {

  const resolveImportPathAppConfig = Object.fromEntries(Object.entries(appConfig).map(([k, v]) => {

    const importPath = v.app.importPath.startsWith('#module')
      ? import.meta.resolve(v.app.importPath)
      : v.app.importPath;

    return [k, { ...v, app: { ...v.app, importPath } }];

  }));

  return await common.config.mergeSpec(resolveImportPathAppConfig, specConfig);

};

/* createServer */
const createServer = async (dir, c) => {

  // log level
  const level = c.server.log?.level ?? (development ? 'debug' : 'info');

  // env
  const { name, version } = await common.file.read.json(path.resolve(import.meta.dirname, '../package.json')),
         tmpdir = path.resolve(dir, c.server.http.tmpdir);

  const env = Object.fromEntries(Object.entries({ name, version, mode, tmpdir }).map(([k, v]) => {
    const key = common.util.casing.camelToSnake(k).toUpperCase();
    return [`SERVER_${key}`, v];
  }));

  // where object
  const where = {
    log: common.init.log({ module: 'server', level }),

    router: {
      define: { status }, cq, da, server: ls, log: common.init.log({ module: 'router', level }), 
      common, ServerException, ServerError,
    },

    app: {
      define: { status }, env, cq, da: { filter }, app: { resolve: resolve(dir), ...la }, auth,
      common: { ...common, file }, ConfigurationException, ServerException, 
    },

  };

  // where server app
  const apps = await init(c, where.app, level);

  // server
  const server = express();

  // signature
  server.disable('x-powered-by');

  // proxy
  server.set('trust proxy', true);

  // cors
  server.use(createCors(c.server.cors));

  // limit
  const reviver = (k, v) => (common.util.date.isIsoString(v)) ? new Date(v) : v;

  server.use(express.json({ limit: c.server.http.limit, reviver, extended: true }));
  server.use(express.urlencoded({ limit: c.server.http.limit, extended: true }));

  // json
  server.set('json spaces', development ? 2 : 0);

  // index
  if (c.server.http.index) {

    const [indexAppName] = Object.entries(c.app).map(
      ([k, v]) => v.app.module === indexAppModule ? k : null).filter(v => v);

    server.get(c.server.http.prefix, (req, res, next) => {

      if (!indexAppName) {
        throw new ServerException(status.code404.number);
      }

      req.url = path.join(
        c.server.http.prefix, c.server.api.version[c.server.api.version.length - 1], indexAppName, indexAppScope);

      next();

    });

    if (c.server.http.prefix !== '/') {
      server.use('/', express.Router().get('/', (req, res) => res.redirect(c.server.http.prefix)));
    }

  }

  // static
  server.use((
    c.server.static.prefix !== undefined) ? c.server.static.prefix : c.server.http.prefix || '',
    express.static(path.resolve(dir, c.server.static.dir || '../public'))
  );

  // logging
  morgan.token('date', () => {
    const [, p1, p2, p3, p4, p5] = new Date().toString().replace(/[A-Z]{3}\+/,'+').split(/ /);
    return `${p2}/${p1}/${p3}:${p4} ${p5}`;
  });

  const loggingExcludedPaths = Object.entries(c.app).map(([k, v]) => {

    if (!Object.hasOwn(v, 'logging') || !v.logging.skip) {
      return;
    }

    const { scope = [''] } = v.logging;

    return (Array.isArray(scope) ? scope : [scope]).map(scope => (
      c.server.api.version.map(v => path.join(c.server.http.prefix, v, k, scope))
    )).flat();

  }).filter(v => v).flat();

  const logging = morgan(development ? 'dev' : 'combined', {
    skip: (req, res) => loggingExcludedPaths.some(v => req.originalUrl.startsWith(v)),
  });

  server.use(logging);

  // ip filter
  const ipFilterOption = { mode: 'allow', log: false, detectIp: (req, res) => (
    req.headers['x-forwarded-for'] ? req.headers['x-forwarded-for'].split(',')[0] : req.ip
  ) };

  Object.entries(c.app).forEach(([k, v]) => {

    if (!Object.hasOwn(v, 'allow')) {
      return;
    }

    v.allow.forEach(v => {
      const { scope = [''], range } = v;

      const paths = (Array.isArray(scope) ? scope : [scope]).map(scope => (
        c.server.api.version.map(v => path.join(c.server.http.prefix, v, k, scope))
      ));

      server.use(paths, IpFilter([range], ipFilterOption));
    });

  });

  // middleware
  const middleware = {

    precheck: createPrecheck(c, where.router, apps),
    upload: createUpload(tmpdir, c.server.http.limit, define.filesKey),

  };

  // router
  const router = Object.fromEntries(await Promise.all(

    c.server.api.version.map(async k => {

      const { [`rest-${k}`]: router } = await import(`./router/index.js`);
      return [k, router];

    })

  ));

  await Promise.all(Object.entries(router).map(async ([k, v]) => {
    server.use(path.join(c.server.http.prefix, k), await v(c, where.router, apps, middleware, express.Router()));
  }));

  // 404 error handling
  server.use((req, res, next) => {
    return res.status(status.code404.number).send({ error: status.code404.message });
  });

  // error handling
  server.use((err, req, res, next) => {

    ;;; development ? console.error(err) : (err instanceof ServerException ? where.log.info : where.log.error)({ error: err.stack });

    // entity.too.large
    if (err.type && err.type === 'entity.too.large') {
      return res.status(status.code413.number).send({ error: status.code413.message });
    }

    // LIMIT_FILE_SIZE
    if (err.code && err.code === 'LIMIT_FILE_SIZE') {
      return res.status(status.code413.number).send({ error: status.code413.message });
    }

    // IpDeniedError
    if (err instanceof IpDeniedError) {
      return res.status(status.code404.number).send({ error: status.code404.message });
    }

    // Access-Control-Expose-Headers
    const accessControlExposeHeaders = 'Access-Control-Expose-Headers';

    const { additionalHeaders = {} }  = err,
          additionalHeaderKeys = Object.keys(additionalHeaders);

    // ServerException
    if (err instanceof ServerException) {

      const { header: xWhereServerException } = ServerException;

      res.set({
        [accessControlExposeHeaders]: [accessControlExposeHeaders, xWhereServerException, ...additionalHeaderKeys].join(','),
        [xWhereServerException]: encodeURIComponent(development && err.debug ? err.debug : ''),
        ...additionalHeaders,
      });

      return res.status(err.status.code.number).send({ error: err.status.code.message });

    }

    // ServerError
    const { header: xWhereServerError } = ServerError;

    res.set({
      [accessControlExposeHeaders]: [accessControlExposeHeaders, xWhereServerError, ...additionalHeaderKeys].join(','),
      ...additionalHeaders,
    });

    // ServerError wo itoteki ni hassei saseta baai
    if (err instanceof ServerError) {
      res.set(xWhereServerError, encodeURIComponent(development && err.debug ? err.debug : ''));
      return res.status(err.status.code.number).send({ error: err.status.code.message });
    }

    // where-server-app-module ga koketeiru
    res.set(xWhereServerError, encodeURIComponent(development ? `${err.name}: ${err.message}` : ''));
    return res.status(status.code500.number).send({ error: status.code500.message });

  });

  ;;; where.log.info({ message: 'Hello!', mode });

  // end
  const end = async (code) => {

    await Promise.all((await fs.readdir(tmpdir)).map(async v => {

      await fs.rm(path.join(tmpdir, v), { recursive: true, force: true }).catch(err => {
        ;;; where.log.warn({ error: err.message });
      });

    }));

    await Promise.all(Object.entries(apps).map(async([k, v]) => {
      if (v.end) {
        await v.end();
      }
    }));

    process.exit(code);

  }

  Object.entries({ SIGINT: 2, SIGTERM: 15 }).map(([k, v]) => {
    process.on(k, async () => await end(v));
  });

  process.on('exit', async (code) => {
    ;;; where.log.info({ message: 'See you!' });
  });

  return server;

};

export { createServer, loadConfig, mergeSpec, log, };
