import { randomBytes } from "node:crypto";
import {
  discoverAuthorizationServerMetadata, discoverOAuthProtectedResourceMetadata, exchangeAuthorization, registerClient, startAuthorization,
} from "@modelcontextprotocol/sdk/client/auth.js";
import type { OAuthClientInformationMixed } from "@modelcontextprotocol/sdk/shared/auth.js";
import { siteUrl } from "./env.ts";

/** https://help.tsenta.com/connect-claude-chatgpt-mcp */
export const TSENTA_MCP = "https://api.tsenta.com/api/v1/mcp";

/** Read access to applications and to job emails. Nothing that can apply, send or change. */
const SCOPE = "jobs:read inbox:read";

const secret = () => process.env.SESSION_SECRET ?? "";
export const sessionSecret = secret;
export const tsentaReady = (): boolean => process.env.TSENTA_CONNECT === "on" && secret().length >= 32;

export const FLOW_COOKIE = "second-look-tsenta-flow";
export const TOKEN_COOKIE = "second-look-tsenta";

/** What has to survive the trip to Tsenta and back. Kept in an encrypted cookie for ten minutes. */
export interface Flow {
  state: string;
  verifier: string;
  issuer: string;
  client: OAuthClientInformationMixed;
}
export interface Token {
  accessToken: string;
  expiresAt: number;
}

export const redirectUrl = (): string => `${siteUrl()}/api/tsenta/callback`;

/** OAuth 2.1 with PKCE, registering this copy as a public client, as Tsenta's server metadata describes. */
export async function begin(mcp = TSENTA_MCP): Promise<{ url: URL; flow: Flow }> {
  const resource = await discoverOAuthProtectedResourceMetadata(mcp);
  const issuer = resource.authorization_servers?.[0] ?? new URL(mcp).origin;
  const metadata = await discoverAuthorizationServerMetadata(issuer);
  if (!metadata) throw new Error("No sign-in server found");
  const client: OAuthClientInformationMixed = process.env.TSENTA_CLIENT_ID
    ? { client_id: process.env.TSENTA_CLIENT_ID }
    : await registerClient(issuer, {
        metadata,
        clientMetadata: {
          client_name: "Second Look",
          redirect_uris: [redirectUrl()],
          grant_types: ["authorization_code"],
          response_types: ["code"],
          token_endpoint_auth_method: "none",
          scope: SCOPE,
        },
      });
  const state = randomBytes(24).toString("base64url");
  const { authorizationUrl, codeVerifier } = await startAuthorization(issuer, {
    metadata, clientInformation: client, redirectUrl: redirectUrl(), scope: SCOPE, state, resource: new URL(resource.resource),
  });
  return { url: authorizationUrl, flow: { state, verifier: codeVerifier, issuer, client } };
}

/** Swap the code for a token. Any refresh token is dropped: one import is all we need. */
export async function finish(flow: Flow, code: string, mcp = TSENTA_MCP): Promise<Token> {
  const metadata = await discoverAuthorizationServerMetadata(flow.issuer);
  const tokens = await exchangeAuthorization(flow.issuer, {
    ...(metadata ? { metadata } : {}),
    clientInformation: flow.client, authorizationCode: code, codeVerifier: flow.verifier, redirectUri: redirectUrl(), resource: new URL(mcp),
  });
  return { accessToken: tokens.access_token, expiresAt: Date.now() + Math.min(tokens.expires_in ?? 3600, 3600) * 1000 };
}
