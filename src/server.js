#!/usr/bin/env node
import dotenv from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { resolveJiraConfig } from "./config.js";
import { readIssuesFromExcel } from "./excel.js";
import { parseJqlInput } from "./issues.js";
import { assignIssues, JiraClient } from "./jira.js";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: resolve(projectRoot, ".env") });

const jiraConfigShape = {
  jiraBaseUrl: z.string().url().optional(),
  jiraEmail: z.string().email().optional(),
  jiraApiToken: z.string().optional()
};

const assigneeShape = {
  assigneeAccountId: z
    .string()
    .min(1)
    .describe("Jira Cloud accountId for the target assignee. Use find_jira_users if you only have a name or email.")
};

const assignmentOptionsShape = {
  dryRun: z.boolean().default(true),
  maxIssues: z.number().int().min(1).max(10000).default(1000),
  concurrency: z.number().int().min(1).max(10).default(4),
  continueOnError: z.boolean().default(true)
};

const excelFilterShape = {
  filterColumn: z.string().optional(),
  filterValue: z.string().optional(),
  filterCaseSensitive: z.boolean().default(false)
};

const server = new McpServer({
  name: "jira-excel-assigner-mcp",
  version: "0.1.0"
});

server.tool(
  "find_jira_users",
  "Search Jira Cloud users and return accountIds that can be used for assignment.",
  {
    query: z.string().min(1),
    maxResults: z.number().int().min(1).max(50).default(10),
    ...jiraConfigShape
  },
  async (input) => {
    const client = createJiraClient(input);
    const users = await client.searchUsers(input.query, input.maxResults);
    return text({
      users: users.map((user) => ({
        accountId: user.accountId,
        displayName: user.displayName,
        emailAddress: user.emailAddress,
        active: user.active,
        accountType: user.accountType
      }))
    });
  }
);

server.tool(
  "preview_jira_issues_from_excel",
  "Read an Excel workbook and preview unique Jira issue keys before assignment.",
  {
    filePath: z.string().min(1),
    sheetName: z.string().optional(),
    issueColumn: z.string().optional(),
    ...excelFilterShape
  },
  async (input) => text(await readIssuesFromExcel(input.filePath, input))
);

server.tool(
  "preview_jira_issues_from_jql",
  "Run a Jira JQL string or issue navigator URL and preview matching issue keys.",
  {
    jqlOrUrl: z.string().min(1),
    maxIssues: z.number().int().min(1).max(10000).default(100),
    ...jiraConfigShape
  },
  async (input) => {
    const client = createJiraClient(input);
    const jql = parseJqlInput(input.jqlOrUrl);
    const issueKeys = await client.searchIssuesByJql(jql, { maxIssues: input.maxIssues });
    return text({ jql, issueCount: issueKeys.length, issueKeys });
  }
);

server.tool(
  "assign_jira_issues_from_excel",
  "Assign Jira Cloud issues listed in an Excel workbook. Dry-run is enabled by default.",
  {
    filePath: z.string().min(1),
    sheetName: z.string().optional(),
    issueColumn: z.string().optional(),
    ...excelFilterShape,
    ...assigneeShape,
    ...assignmentOptionsShape,
    ...jiraConfigShape
  },
  async (input) => {
    const client = createJiraClient(input);
    const preview = await readIssuesFromExcel(input.filePath, input);
    const issueKeys = preview.issues.slice(0, input.maxIssues).map((issue) => issue.issueKey);
    const result = await assignIssues(client, issueKeys, input.assigneeAccountId, input);
    return text({ source: "excel", preview, result });
  }
);

server.tool(
  "assign_jira_issues_from_jql",
  "Assign Jira Cloud issues returned by a JQL string or Jira issue navigator URL. Dry-run is enabled by default.",
  {
    jqlOrUrl: z.string().min(1),
    ...assigneeShape,
    ...assignmentOptionsShape,
    ...jiraConfigShape
  },
  async (input) => {
    const client = createJiraClient(input);
    const jql = parseJqlInput(input.jqlOrUrl);
    const issueKeys = await client.searchIssuesByJql(jql, { maxIssues: input.maxIssues });
    const result = await assignIssues(client, issueKeys, input.assigneeAccountId, input);
    return text({ source: "jql", jql, issueCount: issueKeys.length, issueKeys, result });
  }
);

function createJiraClient(input) {
  return new JiraClient(resolveJiraConfig(input));
}

function text(payload) {
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(payload, null, 2)
      }
    ]
  };
}

const transport = new StdioServerTransport();
await server.connect(transport);
