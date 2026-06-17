import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("server exposes Jira assignment tools", async () => {
  const client = new Client({
    name: "jira-excel-assigner-test-client",
    version: "0.1.0"
  });

  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [path.join(projectRoot, "src/server.js")],
    cwd: projectRoot,
    env: {
      ...process.env,
      JIRA_BASE_URL: "https://your-domain.atlassian.net",
      JIRA_EMAIL: "test@example.com",
      JIRA_API_TOKEN: "test-token"
    }
  });

  await client.connect(transport);

  try {
    const response = await client.listTools();
    const toolNames = response.tools.map((tool) => tool.name).sort();

    assert.deepEqual(toolNames, [
      "assign_jira_issues_from_excel",
      "assign_jira_issues_from_jql",
      "find_jira_users",
      "preview_jira_issues_from_excel",
      "preview_jira_issues_from_jql"
    ]);
  } finally {
    await client.close();
  }
});
