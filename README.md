# Jira Excel Assigner MCP

This MCP server previews and assigns Jira Cloud issues from either:

- an Excel workbook (`.xlsx`) containing Jira issue keys or Jira issue URLs
- a Jira JQL string or Jira issue navigator URL, like the Lavelle URL you shared

Assignment tools default to `dryRun: true`, so the first run shows what would be assigned without changing Jira.

## MCP Functions

This server exposes five MCP tools. Use the preview tools first when you want to inspect the target issue set without changing Jira. Assignment tools default to `dryRun: true`.

### `find_jira_users`

Search Jira users and return `accountId` values that can be used for assignment.

Example:

```json
{
  "query": "bindushree.ext@lavellenetworks.com",
  "maxResults": 5
}
```

Codex prompt example:

```text
Use jira-excel-assigner to run find_jira_users with query "bindushree.ext@lavellenetworks.com" and maxResults 5
```

### `preview_jira_issues_from_excel`

Read an Excel workbook, optionally filter rows, and preview unique Jira issue keys. This never changes Jira.

Example, preview only Bugs from an Excel file:

```json
{
  "filePath": "/Users/divine/Downloads/PR26_Dhruv-excel.xlsx",
  "issueColumn": "Issue key",
  "filterColumn": "Issue Type",
  "filterValue": "Bug"
}
```

Optional Excel inputs:

```json
{
  "sheetName": "Sheet1",
  "issueColumn": "Issue key",
  "filterColumn": "Issue Type",
  "filterValue": "Bug",
  "filterCaseSensitive": false
}
```

Codex prompt example:

```text
Use jira-excel-assigner to run preview_jira_issues_from_excel with filePath /Users/divine/Downloads/PR26_Dhruv-excel.xlsx, issueColumn "Issue key", filterColumn "Issue Type", filterValue "Bug"
```

### `assign_jira_issues_from_excel`

Assign Jira issues listed in an Excel workbook to one Jira user. Use `dryRun: true` first, then switch to `dryRun: false` only when the preview is correct.

Safe dry-run example:

```json
{
  "filePath": "/Users/divine/Downloads/PR26_Dhruv-excel.xlsx",
  "issueColumn": "Issue key",
  "filterColumn": "Issue Type",
  "filterValue": "Bug",
  "assigneeAccountId": "712020:50c273de-5cd0-4685-8d8e-b92306850189",
  "dryRun": true
}
```

Real assignment example:

```json
{
  "filePath": "/Users/divine/Downloads/PR26_Dhruv-excel.xlsx",
  "issueColumn": "Issue key",
  "filterColumn": "Issue Type",
  "filterValue": "Bug",
  "assigneeAccountId": "712020:50c273de-5cd0-4685-8d8e-b92306850189",
  "dryRun": false,
  "continueOnError": true,
  "concurrency": 4
}
```

Codex prompt example:

```text
Use jira-excel-assigner to run assign_jira_issues_from_excel with filePath /Users/divine/Downloads/PR26_Dhruv-excel.xlsx, issueColumn "Issue key", filterColumn "Issue Type", filterValue "Bug", assigneeAccountId 712020:50c273de-5cd0-4685-8d8e-b92306850189, dryRun true
```

### `preview_jira_issues_from_jql`

Run a JQL string or Jira issue navigator/filter URL and preview matching issue keys. This never changes Jira.

Example with raw JQL:

```json
{
  "jqlOrUrl": "assignee = currentUser() AND statusCategory in (2, 4) order by updated DESC",
  "maxIssues": 50
}
```

Example with a Jira filter URL:

```json
{
  "jqlOrUrl": "https://lavelle.atlassian.net/issues?jql=assignee%20%3D%20712020%3A50c273de-5cd0-4685-8d8e-b92306850189%20AND%20statusCategory%20in%20%282%2C%204%29%20order%20by%20statusCategory%20DESC%2C%20updated%20DESC",
  "maxIssues": 100
}
```

Codex prompt example:

```text
Use jira-excel-assigner to run preview_jira_issues_from_jql with jqlOrUrl "https://lavelle.atlassian.net/issues?jql=assignee%20%3D%20712020%3A50c273de-5cd0-4685-8d8e-b92306850189%20AND%20statusCategory%20in%20%282%2C%204%29%20order%20by%20statusCategory%20DESC%2C%20updated%20DESC" and maxIssues 100
```

### `assign_jira_issues_from_jql`

Assign Jira issues returned by a JQL string or Jira issue navigator/filter URL to one Jira user.

Safe dry-run example:

```json
{
  "jqlOrUrl": "https://lavelle.atlassian.net/issues?jql=assignee%20%3D%20712020%3A50c273de-5cd0-4685-8d8e-b92306850189%20AND%20statusCategory%20in%20%282%2C%204%29%20order%20by%20statusCategory%20DESC%2C%20updated%20DESC",
  "assigneeAccountId": "5f55da3310d187006f17910a",
  "dryRun": true
}
```

Real assignment example:

```json
{
  "jqlOrUrl": "key in (PHX-1164, PHX-1095, PHX-1066, PHX-998, PHX-819)",
  "assigneeAccountId": "5f55da3310d187006f17910a",
  "dryRun": false,
  "continueOnError": true,
  "concurrency": 4
}
```

Codex prompt example:

```text
Use jira-excel-assigner to run assign_jira_issues_from_jql with jqlOrUrl "key in (PHX-1164, PHX-1095, PHX-1066, PHX-998, PHX-819)", assigneeAccountId 5f55da3310d187006f17910a, dryRun true
```

## Common Arguments

- `assigneeAccountId`: Jira Cloud account ID for the target assignee. Use `find_jira_users` when you only have a name or email.
- `dryRun`: defaults to `true`. Keep it `true` for preview, set `false` for real assignment.
- `maxIssues`: caps the number of issues processed.
- `continueOnError`: defaults to `true`, so one assignment failure does not stop the whole batch.
- `concurrency`: assignment parallelism, from `1` to `10`; default is `4`.
- `jiraBaseUrl`, `jiraEmail`, `jiraApiToken`: optional per-call overrides. Prefer `.env` for normal use.

## Excel Format

The workbook can contain one of these columns:

```text
Issue Key
Issue
Jira Key
Jira Issue
Issue URL
Jira URL
URL
Ticket
```

Example:

```text
Issue Key
OPS-123
OPS-124
https://lavelle.atlassian.net/browse/OPS-125
```

If your column has a different name, pass `issueColumn`.

## Setup

Use Node.js 20 or newer.

Install dependencies:

```bash
npm install
```

Create an Atlassian API token from your Atlassian account, then set:

```bash
export JIRA_BASE_URL="https://lavelle.atlassian.net"
export JIRA_EMAIL="you@example.com"
export JIRA_API_TOKEN="your_atlassian_api_token"
```

The Jira user behind the token needs permission to browse the issues and assign issues in the relevant projects.

## MCP Client Config

Use this server from an MCP client by pointing it at `src/server.js`:

```json
{
  "mcpServers": {
    "jira-excel-assigner": {
      "command": "node",
      "args": [
        "/Users/divine/Documents/code/jira-excel-assigner-mcp/src/server.js"
      ],
      "env": {
        "JIRA_BASE_URL": "https://lavelle.atlassian.net",
        "JIRA_EMAIL": "you@example.com",
        "JIRA_API_TOKEN": "your_atlassian_api_token"
      }
    }
  }
}
```

If your default `node` is older than Node 20, replace `"command": "node"` with the full path to a Node 20+ binary.

## Typical Flow

First find the target assignee account ID:

```json
{
  "query": "person@example.com",
  "maxResults": 5
}
```

Then dry-run assignment from your Jira issue navigator URL:

```json
{
  "jqlOrUrl": "https://lavelle.atlassian.net/issues/?jql=assignee%20%3D%20currentUser()%20AND%20statusCategory%20in%20(2%2C%204)%20order%20by%20statusCategory%20DESC%2C%20updated%20DESC",
  "assigneeAccountId": "TARGET_ACCOUNT_ID",
  "dryRun": true
}
```

When the dry-run output looks right, run the same call with:

```json
{
  "dryRun": false
}
```

For Excel assignment:

```json
{
  "filePath": "/absolute/path/to/issues.xlsx",
  "issueColumn": "Issue Key",
  "filterColumn": "Issue Type",
  "filterValue": "Bug",
  "assigneeAccountId": "TARGET_ACCOUNT_ID",
  "dryRun": true
}
```

For Jira filter URL assignment, use `assign_jira_issues_from_jql` with a Jira issue navigator URL:

```json
{
  "jqlOrUrl": "https://lavelle.atlassian.net/issues?jql=assignee%20%3D%20712020%3A50c273de-5cd0-4685-8d8e-b92306850189%20AND%20statusCategory%20in%20%282%2C%204%29%20order%20by%20statusCategory%20DESC%2C%20updated%20DESC",
  "assigneeAccountId": "TARGET_ACCOUNT_ID",
  "dryRun": true
}
```

Use `preview_jira_issues_from_jql` first when you only want to see which issues the URL returns.

## Local Commands

Run tests:

```bash
cd /Users/divine/Documents/code/jira-excel-assigner-mcp
npm test
```

Start the MCP server manually:

```bash
cd /Users/divine/Documents/code/jira-excel-assigner-mcp
npm start
```

`npm start` starts a stdio MCP server. It waits for an MCP client and does not open a web page.

## Notes

- Jira Cloud assignment requires the target assignee's `accountId`, not their display name.
- The JQL URL you shared resolves to this JQL:

```text
assignee = currentUser() AND statusCategory in (2, 4) order by statusCategory DESC, updated DESC
```

- The implementation uses Jira Cloud REST API v3:
  - `PUT /rest/api/3/issue/{issueIdOrKey}/assignee`
  - `GET /rest/api/3/search/jql`
  - `GET /rest/api/3/user/search`
