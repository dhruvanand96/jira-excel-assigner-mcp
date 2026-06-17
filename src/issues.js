const ISSUE_KEY_PATTERN = /\b([A-Z][A-Z0-9]+-\d+)\b/i;

export function extractIssueKey(value) {
  if (value === null || value === undefined) return null;

  const text = String(value).trim();
  if (!text) return null;

  const fromUrl = extractIssueKeyFromUrl(text);
  if (fromUrl) return fromUrl;

  const match = text.match(ISSUE_KEY_PATTERN);
  return match ? match[1].toUpperCase() : null;
}

export function extractIssueKeyFromUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }

  const pathMatch = decodeURIComponent(url.pathname).match(/\/browse\/([A-Z][A-Z0-9]+-\d+)/i);
  if (pathMatch) return pathMatch[1].toUpperCase();

  for (const key of ["selectedIssue", "issueKey", "issue"]) {
    const issueKey = extractIssueKey(url.searchParams.get(key));
    if (issueKey) return issueKey;
  }

  return null;
}

export function normalizeHeader(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function parseJqlInput(jqlOrUrl) {
  const input = String(jqlOrUrl || "").trim();
  if (!input) throw new Error("JQL or Jira issue navigator URL is required.");

  try {
    const url = new URL(input);
    const jql = url.searchParams.get("jql");
    if (!jql) {
      throw new Error("The Jira URL does not include a jql query parameter.");
    }
    return jql;
  } catch (error) {
    if (error.message.includes("jql query parameter")) throw error;
    return input;
  }
}

export function summarizeIssues(rows) {
  const seen = new Set();
  const issues = [];
  const duplicates = [];
  const missingRows = [];

  for (const row of rows) {
    const issueKey = extractIssueKey(row.value);
    if (!issueKey) {
      missingRows.push(row.rowNumber);
      continue;
    }

    if (seen.has(issueKey)) {
      duplicates.push({ issueKey, rowNumber: row.rowNumber, value: row.value });
      continue;
    }

    seen.add(issueKey);
    issues.push({ issueKey, rowNumber: row.rowNumber, value: row.value });
  }

  return {
    totalRows: rows.length,
    issueCount: issues.length,
    duplicateCount: duplicates.length,
    missingIssueCount: missingRows.length,
    issues,
    duplicates,
    missingRows
  };
}
