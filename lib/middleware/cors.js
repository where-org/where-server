const allowHeaders = 'Origin, Authorization, Accept, Content-Type, X-Requested-With, X-API-Key';

const createCors = (cors) => {

  const any = cors.origin.includes('*');

  const middleware = async (req, res, next) => {

    const origin = req.headers.origin || '';

    if (!any) {
      res.vary('Origin');
    }

    if (origin === '' || !any && !cors.origin.includes(origin)) {
      return next();
    }

    res.header('Access-Control-Allow-Origin' , any ? '*' : origin);
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', allowHeaders);

    return next();

  };

  return middleware;

}

export { createCors };
