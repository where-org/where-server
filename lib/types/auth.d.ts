import type { JWTPayload, createRemoteJWKSet } from 'jose';

// lib/auth/jwt.js

export type JwtAlgorithm = 'HS256' | 'HS384' | 'HS512';

export type JwtKeys = {
  accessKey: CryptoKey, refreshKey: CryptoKey,
};

export type JwtSignOption = {
  expiresIn: string | number, refreshExpiresIn: string | number, issuer: string, audience: string, algorithm?: JwtAlgorithm,
};

export type JwtVerifyOption = {
  issuer: string, audience: string, algorithms: string[],
};

export type JwtToken = {
  accessToken: string, refreshToken: string,
};

export type JwtPayload = {
  sub: string, scp: string, [key: string]: any,
};

export type JwtJWKS = ReturnType<typeof createRemoteJWKSet>;

export type AuthJwtDeriveKey = (secret: string, usage: string, algorithm?: JwtAlgorithm) => Promise<CryptoKey>;
export type AuthJwtCreateJWKS = (jwksUri: string) => Promise<JwtJWKS>;
export type AuthJwtPayload = (sub: string, scp: string, option?: { [key: string]: any }) => JwtPayload;
export type AuthJwtSign = (payload: JwtPayload, keys: JwtKeys, option: JwtSignOption) => Promise<JwtToken>;
export type AuthJwtVerify = (token: string, key: CryptoKey | JwtJWKS, option: JwtVerifyOption) => Promise<JWTPayload>;

export type AuthJwt = {
  deriveKey: AuthJwtDeriveKey,
  createJWKS: AuthJwtCreateJWKS,
  payload: AuthJwtPayload,
  sign: AuthJwtSign,
  verify: AuthJwtVerify,
};

// lib/auth/index.js

export type Auth = {
  jwt: AuthJwt,
};
