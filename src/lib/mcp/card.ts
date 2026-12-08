import { DESCRIPTION, MCP_URL, REGISTRY_NAME, SERVER_INFO } from "./info";
import { PROTOCOLS } from "./protocol";

export const SERVER_CARD = {
  $schema: "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
  name: REGISTRY_NAME,
  title: SERVER_INFO.title,
  description: DESCRIPTION,
  version: SERVER_INFO.version,
  websiteUrl: SERVER_INFO.websiteUrl,
  remotes: [{ type: "streamable-http", url: MCP_URL, supportedProtocolVersions: PROTOCOLS }],
};
