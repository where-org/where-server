import { cq, da } from '@where-org/where-common';

const operators = {

  '=': (k, v) => {
    const [first] = v;
    return (first === null) ? { '$and': [{ [k]: { '$exists': true } }, { [k]: null }] } : { [k]: { '$in': v } };
  },

  '!': (k, v) => {
    const [first] = v;
    return (first === null) ? { '$and': [{ [k]: { '$exists': true } }, { [k]: { '$ne': null } }] } : { [k]: { '$nin': v } };
  },

  '<': (k, v) => {
    const [v1] = v;
    return { [k]: { '$lt': v1 } };
  },

  '>': (k, v) => {
    const [v1] = v;
    return { [k]: { '$gt': v1 } };
  },

  '<=':(k, v) => {
    const [v1] = v;
    return { [k]: { '$lte': v1 } };
  },

  '>=': (k, v) => {
    const [v1] = v;
    return { [k]: { '$gte': v1 } };
  },

  '-': (k, v) => {
    const [v1, v2] = v;
    return { [k]: { '$gte': v1, '$lte': v2 } };
  },

  '*': (k, v) => {

    const [v1] = v;

    return { [k]: regexp(v1) };

  },

  '!*': (k, v) => {

    const [v1] = v;

    return { [k]: { '$not': regexp(v1) } };

  },

};

// '*' ga nai gawa ha ^ to $ de tomeru (BSON ha s flag wo okurenai node [\s\S] wo tsukau)
const regexp = (v) => {

  const source = String(v).replace(/[\\^$.+?()[\]{}|]/g, '\\$&'),
        [head, tail] = [source.startsWith('*') ? '' : '^', source.endsWith('*') ? '' : '$'];

  return new RegExp(`${head}${source.replace(/^\*+|\*+$/g, '').replace(/\*+/g, '[\\s\\S]*')}${tail}`, 'i');

};

// split
const split = da.split(Object.keys(operators));

// nosql
const nosql = {

  projection: (values) => {

    if (values.includes('*')) {
      return;
    }

    return values.reduce((o, k) => ({ ...o, [k]: true }), {});
  },

  select: (condition) => {

    if (!condition) {
      return {};
    }

    const { select: s, ...wol } = condition || {},
          select = (!s) ? {} : { projection: s };

    const build = { ...nosql.condition, projection: nosql.projection };

    const q = Object.entries({ ...select, ...wol }).reduce((o, [k, v]) => {

      const values = build[k](v);
      return values ? { ...o, [k]: values } : o;

    }, {});

    return q;

  },

  insert: (condition) => {
    return nosql.select(condition);
  },

  update: (condition) => {
    return nosql.select(condition);
  },

  delete: (condition) => {
    return nosql.select(condition);
  },

  condition: {

    where: (values) => {

      return {'$or': cq.branch(values).map((v) => {

        return { '$and': Object.entries(v).map(([ak, av]) => {
          const [k, op] = split(ak);
          return operators[op](k, Array.isArray(av) ? av : [av]);
        }) };

      })};

    },

    order: (values) => {

      return Object.entries(values).reduce((o, [k, v]) => {
        return { ...o, [k]: (v.toUpperCase() == 'DESC') ? -1 : 1 };
      }, {});

    },

    limit: (values) => {

      if (!Object.hasOwn(values, 'limit')) {
        return null;
      }

      const { offset: skip = 0, limit } = values;
      return { skip, limit };

    },

  },

};

export { nosql };
