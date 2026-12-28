import type * as Where from '@where-org/where-common';

import type { App } from './app.js';
import type { Auth, JwtPayload } from './auth.js';

// where-server-app-module

// parameters

// ServerAppUser
export type ServerAppUser = {
  grantedScopes: { [scope: string]: 'read' | 'write' },
  [key: string]: any,
};

// ServerAppRef
export type ServerAppRef = {

  user       : ServerAppUser,
  ip         : string,
  protocol   : string,
  originalUrl: string,
  host?      : string,

  [key: string]: any,

};

// ServerAppScope
export type ServerAppScope = string;

// ServerAppFile
export type ServerAppFile = {

  fieldname   : string,
  originalname: string,
  encoding    : string,
  mimetype    : string,
  destination : string,
  filename    : string,
  path        : string,
  size        : number,

};

// ServerAppFiles
export type ServerAppFiles = ServerAppFile[];

// interface

// ServerApp
export interface ServerApp {

  get?
    (ref: ServerAppRef, scope: ServerAppScope, condition: Where.ConditionObject): Promise<Where.DataArray>;

  post?
    (ref: ServerAppRef, scope: ServerAppScope, data: Where.DataArray, files: ServerAppFiles): Promise<Where.DataArray>;

  put?
    (ref: ServerAppRef, scope: ServerAppScope, data: Where.DataArray, condition: Where.ConditionObject, files: ServerAppFiles): Promise<Where.DataArray>;

  delete?
    (ref: ServerAppRef, scope: ServerAppScope, condition: Where.ConditionObject): Promise<Where.DataArray>;

  end?
    (): Promise<void>;

}

// constructor parameters

// ServerAppConfig
export type ServerAppConfig = Where.ConfigObject & Where.Credentials;

// Env - where.env
export type Env = {
  SERVER_NAME: string, SERVER_VERSION: string, SERVER_MODE: string, SERVER_TMPDIR: string,
};

// Define - where.define
export type Define = {
  status: Where.Status,
};

// Common - where.common
export type Common = Omit<Where.Common, 'init'>;

// Cq - where.cq
export type Cq = Where.Cq;

// Da - where.da
export type Da = {
  filter: Where.DaFilter,
};

// ServerAppLib
export type ServerAppLib = {

  define: Define,
  env   : Env,
  cq    : Cq,
  da    : Da,
  app   : App,
  common: Common,
  emit  : Where.Emit,
  log   : Where.Log,

  ConfigurationException: typeof Where.ConfigurationException,
  ServerException       : typeof Where.ServerException,

};

// ServerAppDep
export type ServerAppDep = ServerApp & {

  once: Where.Once,
  on  : Where.On,
  off : Where.Off,

};

// ServerAppDepObject
export type ServerAppDepObject = {
  [key: string]: ServerAppDep,
};

// where-server-auth-module

// parameters

// ServerAuthRef
export type ServerAuthRef = Omit<ServerAppRef, 'user'>;

// ServerAuthToken
export type ServerAuthToken = {
  bearer?: string, apiKey?: string,
};

// ServerAuthResult
export type ServerAuthResult = Where.DataObject<any>;

// interface

// ServerAuth
export interface ServerAuth {

  login?
    (ref: ServerAuthRef, user: string, password: string): Promise<ServerAuthResult | false>;

  refresh?
    (ref: ServerAuthRef, refreshToken: string): Promise<ServerAuthResult | false>;

  verify
    (ref: ServerAuthRef, token: ServerAuthToken): Promise<JwtPayload | false>;

}

// constructor parameters

// ServerAuthConfig
export type ServerAuthConfig = Where.ConfigObject & Where.Credentials;

// ServerAuthLib
export type ServerAuthLib = {

  define: Define,
  env   : Env,
  cq    : Cq,
  da    : Da,
  auth  : Auth,
  common: Where.Common,
  log   : Where.Log,

  ConfigurationException: typeof Where.ConfigurationException,
  ServerException       : typeof Where.ServerException,

};
