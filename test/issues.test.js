import test from "node:test";
import assert from "node:assert/strict";
import { extractIssueKey, parseJqlInput, summarizeIssues } from "../src/issues.js";

test("extracts issue keys from raw keys", () => {
  assert.equal(extractIssueKey("LAV-123"), "LAV-123");
  assert.equal(extractIssueKey("please check lavelle-456"), "LAVELLE-456");
});

test("extracts issue keys from Jira browse URLs", () => {
  assert.equal(extractIssueKey("https://lavelle.atlassian.net/browse/OPS-42"), "OPS-42");
});

test("extracts issue keys from issue navigator URLs with selectedIssue", () => {
  assert.equal(
    extractIssueKey("https://lavelle.atlassian.net/issues/?selectedIssue=FIN-77"),
    "FIN-77"
  );
});

test("parses JQL out of a Jira issue navigator URL", () => {
  const jql = parseJqlInput(
    "https://lavelle.atlassian.net/issues/?jql=assignee%20%3D%20currentUser()%20AND%20statusCategory%20in%20(2%2C%204)"
  );
  assert.equal(jql, "assignee = currentUser() AND statusCategory in (2, 4)");
});

test("parses JQL out of a Jira filter URL without a trailing slash", () => {
  const jql = parseJqlInput(
    "https://lavelle.atlassian.net/issues?jql=assignee%20%3D%20712020%3A50c273de-5cd0-4685-8d8e-b92306850189%20AND%20statusCategory%20in%20%282%2C%204%29%20order%20by%20statusCategory%20DESC%2C%20updated%20DESC"
  );
  assert.equal(
    jql,
    "assignee = 712020:50c273de-5cd0-4685-8d8e-b92306850189 AND statusCategory in (2, 4) order by statusCategory DESC, updated DESC"
  );
});

test("summarizes unique, duplicate, and missing issue rows", () => {
  const summary = summarizeIssues([
    { rowNumber: 2, value: "OPS-1" },
    { rowNumber: 3, value: "https://lavelle.atlassian.net/browse/OPS-2" },
    { rowNumber: 4, value: "OPS-1" },
    { rowNumber: 5, value: "" }
  ]);

  assert.equal(summary.issueCount, 2);
  assert.equal(summary.duplicateCount, 1);
  assert.deepEqual(summary.missingRows, [5]);
});
