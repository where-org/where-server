import { pipe } from './pipe.js';

const router = async (config, where, app, middleware, router) => {

  const { cq, da } = where;

  const { status } = where.define,
        { at, createRef } = where.server;

  const { precheck, upload } = middleware;

  const limit = { offset: 0, limit: config.server.api.limit ?? 1000 },
        r1 = /^[\w\-.+@|]+$/;

  const isCount = (v) => Number.isInteger(v) && v >= 0;

  // router.param
  ['name', 'scope'].forEach(v => {

    router.param(v, (req, res, next, value) => {
      if (!r1.test(value)) {
        throw new where.ServerException(status.code404.number);
      }
      next();
    });

  });

  /* auth */

  // login
  router.post('/:name', async (req, res, next) => {

    const { name } = req.params;

    if (!Object.hasOwn(app, name)) {
      throw new where.ServerException(status.code404.number);
    }

    if (!Object.hasOwn(app[name], 'login')) {
      throw new where.ServerException(status.code405.number);
    }

    const { user = '', password = '' } = req.body ?? {};

    const ref = createRef(req, res),
          result = await app[name].login(ref, user, password);

    if (!result) {
      throw new where.ServerException(status.code401.number);
    }

    return res.send(result);

  });

  // refresh
  router.put('/:name', async (req, res, next) => {

    const { name } = req.params;

    if (!Object.hasOwn(app, name)) {
      throw new where.ServerException(status.code404.number);
    }

    if (!Object.hasOwn(app[name], 'refresh')) {
      throw new where.ServerException(status.code405.number);
    }

    const { refreshToken = '' } = req.body ?? {};

    const ref = createRef(req, res),
          result = await app[name].refresh(ref, refreshToken);

    if (!result) {
      const additionalHeaders = {
        'WWW-Authenticate': 'Bearer realm="where-api", error="invalid_token", error_description="The access token is invalid or expired"',
      };

      throw new where.ServerException(status.code401.number, null, { additionalHeaders });
    }

    return res.send(result);

  });

  // logout
  //router.delete('/:name', async (req, res, next) => {

  //  if (!Object.hasOwn(app, name)) {
  //    throw new where.ServerException(status.code404.number);
  //  }

  //  if (!Object.hasOwn(app[name], 'logout')) {
  //    throw new where.ServerException(status.code405.number);
  //  }

  //});

  /* app */

  // get
  router.get('/:name/:scope', precheck, async (req, res, next) => {

    const { name } = req.params,
          [scope, ...chain] = req.params.scope.split('|');

    if (!Object.hasOwn(app[name], 'get') && !Object.hasOwn(at, scope)) {
      throw new where.ServerException(status.code405.number);
    }

    // condition
    const condition = { limit };

    // ;;; where.log.debug({ condition });

    const ref = createRef(req, res);

    const result = await (!Object.hasOwn(at, scope)
      ? app[name].get(ref, scope, condition): at[scope](config, where, ref, name, condition));

    return res.send(await chain.reduce(async (o, k) => {

      if (!Object.hasOwn(pipe, k)) {
        throw new where.ServerException(status.code404.number);
      }

      return await pipe[k](where, await o, condition);

    }, result));

  });

  router.get('/:name/:scope/*cs', precheck, async (req, res, next) => {

    const { name, cs: ca } = req.params,
          [scope, ...chain] = req.params.scope.split('|');

    const cs = ca.filter(v => v).join('/');

    if (!Object.hasOwn(app[name], 'get') && !Object.hasOwn(at, scope)) {
      throw new where.ServerException(status.code405.number);
    }

    // condition
    const { limit: l, ...swo } = await new Promise(r => r(cq.parse(cs))).catch(err => {
      throw new where.ServerException(status.code400.number);
    });

    const { offset = limit.offset, limit: rowLimit = limit.limit } = l ?? {};

    if (!isCount(offset) || !isCount(rowLimit)) {
      throw new where.ServerException(status.code400.number);
    }

    const condition = { ...swo, limit: { offset, limit: Math.min(rowLimit, limit.limit) } };

    // ;;; where.log.debug({ condition });

    const ref = createRef(req, res);

    const result = await (!Object.hasOwn(at, scope)
      ? app[name].get(ref, scope, condition): at[scope](config, where, ref, name, condition));

    return res.send(await chain.reduce(async (o, k) => {

      if (!Object.hasOwn(pipe, k)) {
        throw new where.ServerException(status.code404.number);
      }

      return await pipe[k](where, await o, condition);

    }, result));

  });

  // post
  router.post('/:name/:scope', precheck, upload, async (req, res, next) => {

    const { name, scope } = req.params;

    if (scope.includes('|')) {
      throw new where.ServerException(status.code404.number);
    }

    if (!Object.hasOwn(app[name], 'post') || Object.hasOwn(at, scope)) {
      throw new where.ServerException(status.code405.number);
    }

    // data
    const data = await new Promise(r => r(da.parse(req.body ?? {}, req.header('Content-Type')))).catch(err => {
      throw new where.ServerException(status.code400.number);
    });

    // ;;; where.log.debug({ data });

    const files = req.files || [];

    if (!data.length && !files.length) {
      return res.status(201).send([]);
    }

    const ref = createRef(req, res),
          result = await app[name].post(ref, scope, data, files);

    return res.status(201).send(result);

  });

  // put
  router.put('/:name/:scope/*cs', precheck, upload, async (req, res, next) => {

    const { name, scope, cs: ca } = req.params,
          cs = ca.filter(v => v).join('/');

    if (scope.includes('|')) {
      throw new where.ServerException(status.code404.number);
    }

    if (!Object.hasOwn(app[name], 'put') || Object.hasOwn(at, scope)) {
      throw new where.ServerException(status.code405.number);
    }

    // data
    const data = await new Promise(r => r(da.parse(req.body ?? {}, req.header('Content-Type')))).catch(err => {
      throw new where.ServerException(status.code400.number);
    });

    // condition
    const condition = await new Promise(r => r(cq.parse(cs))).catch(err => {
      throw new where.ServerException(status.code400.number);
    });

    // ;;; where.log.debug({ data, condition });

    const ref = createRef(req, res),
          result = await app[name].put(ref, scope, data, condition, req.files || []);

    return res.send(result);

  });

  // delete
  router.delete('/:name/:scope/*cs', precheck, async (req, res, next) => {

    const { name, scope, cs: ca } = req.params,
          cs = ca.filter(v => v).join('/');

    if (scope.includes('|')) {
      throw new where.ServerException(status.code404.number);
    }

    if (!Object.hasOwn(app[name], 'delete') || Object.hasOwn(at, scope)) {
      throw new where.ServerException(status.code405.number);
    }

    // condition
    const condition = await new Promise(r => r(cq.parse(cs))).catch(err => {
      throw new where.ServerException(status.code400.number);
    });

    // ;;; where.log.debug({ condition });

    const ref = createRef(req, res),
          result = await app[name].delete(ref, scope, condition);

    if (!result.length) {
      throw new where.ServerException(status.code404.number);
    }

    return res.send(result);

  });

  return router;

};

export { router };
