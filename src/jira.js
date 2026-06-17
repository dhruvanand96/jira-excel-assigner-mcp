export class JiraClient {
  constructor({ baseUrl, email, apiToken }) {
    this.baseUrl = baseUrl;
    this.authHeader = `Basic ${Buffer.from(`${email}:${apiToken}`).toString("base64")}`;
  }

  async searchUsers(query, maxResults = 10) {
    return this.request("GET", "/rest/api/3/user/search", {
      query: {
        query,
        maxResults: String(maxResults)
      }
    });
  }

  async searchIssuesByJql(jql, options = {}) {
    const maxIssues = options.maxIssues || 100;
    const pageSize = Math.min(Math.max(options.pageSize || 100, 1), 100);
    const issues = [];
    let nextPageToken = undefined;

    do {
      const payload = await this.request("GET", "/rest/api/3/search/jql", {
        query: {
          jql,
          fields: "key",
          maxResults: String(Math.min(pageSize, maxIssues - issues.length)),
          ...(nextPageToken ? { nextPageToken } : {})
        }
      });

      issues.push(...(payload.issues || []).map((issue) => issue.key));
      nextPageToken = payload.nextPageToken;

      if (payload.isLast || issues.length >= maxIssues) break;
    } while (nextPageToken);

    return issues.slice(0, maxIssues);
  }

  async assignIssue(issueKey, accountId) {
    await this.request("PUT", `/rest/api/3/issue/${encodeURIComponent(issueKey)}/assignee`, {
      body: { accountId },
      expectJson: false
    });
  }

  async request(method, path, options = {}) {
    const url = new URL(path, this.baseUrl);
    for (const [key, value] of Object.entries(options.query || {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, value);
      }
    }

    const response = await fetch(url, {
      method,
      headers: {
        Accept: "application/json",
        Authorization: this.authHeader,
        ...(options.body ? { "Content-Type": "application/json" } : {})
      },
      body: options.body ? JSON.stringify(options.body) : undefined
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Jira API ${method} ${url.pathname} failed with ${response.status}: ${text}`);
    }

    if (options.expectJson === false || response.status === 204) return null;
    return response.json();
  }
}

export async function assignIssues(client, issueKeys, accountId, options = {}) {
  const dryRun = options.dryRun !== false;
  const continueOnError = options.continueOnError !== false;
  const concurrency = Math.min(Math.max(options.concurrency || 4, 1), 10);

  if (dryRun) {
    return {
      dryRun: true,
      requested: issueKeys.length,
      assigned: 0,
      failed: 0,
      wouldAssign: issueKeys
    };
  }

  const successes = [];
  const failures = [];

  if (!continueOnError) {
    for (const issueKey of issueKeys) {
      await client.assignIssue(issueKey, accountId);
      successes.push(issueKey);
    }
  } else {
    await mapWithConcurrency(issueKeys, concurrency, async (issueKey) => {
      try {
        await client.assignIssue(issueKey, accountId);
        successes.push(issueKey);
      } catch (error) {
        failures.push({ issueKey, error: error.message });
      }
    });
  }

  return {
    dryRun: false,
    requested: issueKeys.length,
    assigned: successes.length,
    failed: failures.length,
    successes,
    failures
  };
}

async function mapWithConcurrency(items, limit, mapper) {
  const workers = Array.from({ length: Math.min(limit, items.length) }, async (_, workerIndex) => {
    for (let index = workerIndex; index < items.length; index += limit) {
      await mapper(items[index], index);
    }
  });

  await Promise.all(workers);
}
