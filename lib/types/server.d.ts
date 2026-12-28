import type * as Where from '@where-org/where-common';
import type { Express } from 'express';

// lib/server.js

export type ServerConfig = {
  server: Where.ConfigObject, app: Where.ConfigObject, spec: Where.ConfigObject,
};

export type Server = Express;

export type LoadConfig = (dir: string) => Promise<ServerConfig>;
export type MergeSpec = <T = Where.ConfigObject>(appConfig: T, specConfig: Where.ConfigObject) => Promise<T>;
export type CreateServer = (dir: string, config: ServerConfig) => Promise<Server>;

// const

export declare const createServer: CreateServer;
export declare const loadConfig: LoadConfig;
export declare const mergeSpec: MergeSpec;
export declare const log: Where.Log;
