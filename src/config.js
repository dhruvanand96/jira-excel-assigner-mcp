export function resolveJiraConfig(input = {}) {
  const jiraBaseUrl = input.jiraBaseUrl || process.env.JIRA_BASE_URL;
  const jiraEmail = input.jiraEmail || process.env.JIRA_EMAIL;
  const jiraApiToken = input.jiraApiToken || process.env.JIRA_API_TOKEN;

  const missing = [];
  if (!jiraBaseUrl) missing.push("JIRA_BASE_URL");
  if (!jiraEmail) missing.push("JIRA_EMAIL");
  if (!jiraApiToken) missing.push("JIRA_API_TOKEN");

  if (missing.length > 0) {
    throw new Error(
      `Missing Jira configuration: ${missing.join(", ")}. Set environment variables or pass them to the tool.`
    );
  }

  return {
    baseUrl: normalizeBaseUrl(jiraBaseUrl),
    email: jiraEmail,
    apiToken: jiraApiToken
  };
}

function normalizeBaseUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`Invalid Jira base URL: ${value}`);
  }

  if (url.protocol !== "https:") {
    throw new Error("Jira Cloud base URL must use https.");
  }

  url.pathname = url.pathname.replace(/\/+$/, "");
  url.search = "";
  url.hash = "";
  return url.toString().replace(/\/$/, "");
}
