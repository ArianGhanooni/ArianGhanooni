import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const configPath = path.join(__dirname, "config.json");
const outDir = path.join(__dirname, "data");
const outPath = path.join(outDir, "github.json");

// Use PROFILE_TOKEN (classic PAT with `repo` scope or fine-grained token) to include private repos.
// Falls back to built-in GITHUB_TOKEN (public repos only).
const token = process.env.PROFILE_TOKEN || process.env.GITHUB_TOKEN;
const usingCustomToken = Boolean(process.env.PROFILE_TOKEN);

if (!token) {
  console.log("No PROFILE_TOKEN or GITHUB_TOKEN found; skipping fetch and exiting cleanly (render will use sample data).");
  process.exit(0);
}

const config = JSON.parse(await fs.readFile(configPath, "utf8"));
const username = config.username;

const headers = {
  Authorization: `Bearer ${token}`,
  "Content-Type": "application/json",
  "User-Agent": "github-profile-cards",
};

const query = `
  query($login: String!) {
    user(login: $login) {
      followers { totalCount }
      repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: { field: STARGAZERS, direction: DESC }) {
        totalCount
        nodes {
          name
          isPrivate
          stargazerCount
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node {
                name
                color
              }
            }
          }
        }
      }
      pullRequests(states: [OPEN, CLOSED, MERGED]) { totalCount }
      issues(states: [OPEN, CLOSED]) { totalCount }
      contributionsCollection {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        restrictedContributionsCount
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }
    }
  }
`;

async function graphql(q, variables) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers,
    body: JSON.stringify({ query: q, variables }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub GraphQL error ${res.status}: ${text}`);
  }
  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }
  return json.data;
}

function relativeDate(iso) {
  const now = Date.now();
  const then = new Date(iso).getTime();
  const diffMin = Math.max(0, Math.floor((now - then) / 60000));
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return "yesterday";
  if (diffDay < 30) return `${diffDay}d ago`;
  const diffMo = Math.floor(diffDay / 30);
  if (diffMo < 12) return `${diffMo}mo ago`;
  return new Date(iso).getUTCFullYear().toString();
}

async function fetchLatestCommits(limit = 4) {
  const reposQuery = `
    query($login: String!) {
      user(login: $login) {
        repositories(
          first: 20
          ownerAffiliations: [OWNER, COLLABORATOR]
          isFork: false
          orderBy: { field: PUSHED_AT, direction: DESC }
        ) {
          nodes {
            nameWithOwner
            isPrivate
            pushedAt
            defaultBranchRef {
              target {
                ... on Commit {
                  history(first: 10) {
                    nodes {
                      oid
                      messageHeadline
                      committedDate
                      author {
                        user {
                          login
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  `;

  const data = await graphql(reposQuery, { login: username });
  const repos = data?.user?.repositories?.nodes || [];
  const all = [];

  for (const repo of repos) {
    const commits = repo?.defaultBranchRef?.target?.history?.nodes || [];
    for (const c of commits) {
      // Skip unrelated authors when reading collaborator repos
      const authorLogin = c?.author?.user?.login;
      if (authorLogin && authorLogin.toLowerCase() !== username.toLowerCase()) continue;
      // Skip automated profile-card update commits from the bot
      if (authorLogin && authorLogin.toLowerCase() === "github-actions[bot]") continue;
      const headline = String(c.messageHeadline || "").trim();
      if (!headline) continue;
      if (headline.toLowerCase() === "update profile cards") continue;
      all.push({
        hash: String(c.oid || "").slice(0, 7),
        title: headline,
        date: relativeDate(c.committedDate),
        committedDate: c.committedDate,
      });
    }
  }

  all.sort((a, b) => new Date(b.committedDate) - new Date(a.committedDate));

  // Deduplicate identical oid just in case
  const seen = new Set();
  const latest = [];
  for (const item of all) {
    if (seen.has(item.hash)) continue;
    seen.add(item.hash);
    latest.push({
      hash: item.hash,
      message: item.title,
      date: item.date,
    });
    if (latest.length >= limit) break;
  }

  return latest;
}

const data = await graphql(query, { login: username });
const user = data?.user;
if (!user) {
  throw new Error(`GitHub user "${username}" not found.`);
}

const stars = user.repositories.nodes.reduce((sum, r) => sum + (r.stargazerCount || 0), 0);
const langSizes = new Map();
for (const repo of user.repositories.nodes) {
  for (const edge of repo.languages.edges) {
    const name = edge.node.name;
    const prev = langSizes.get(name) || { name, size: 0, color: edge.node.color || "#E1141A" };
    prev.size += edge.size;
    langSizes.set(name, prev);
  }
}

const languages = [...langSizes.values()].sort((a, b) => b.size - a.size);
const totalLangSize = languages.reduce((s, l) => s + l.size, 0);
const latestCommits = await fetchLatestCommits(4);

const payload = {
  fetchedAt: new Date().toISOString(),
  username,
  includesPrivate: usingCustomToken,
  followers: user.followers.totalCount,
  stats: {
    commits:
      user.contributionsCollection.totalCommitContributions +
      user.contributionsCollection.restrictedContributionsCount,
    prs: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    stars,
    repos: user.repositories.totalCount,
  },
  languages: languages.map((l) => ({
    name: l.name,
    size: l.size,
    percent: totalLangSize > 0 ? (l.size / totalLangSize) * 100 : 0,
    color: l.color,
  })),
  latestCommits,
  calendar: user.contributionsCollection.contributionCalendar,
};

await fs.mkdir(outDir, { recursive: true });
await fs.writeFile(outPath, JSON.stringify(payload, null, 2) + "\n", "utf8");
console.log(
  `Saved GitHub data for ${username} (${usingCustomToken ? "public + private" : "public only"}) with ${latestCommits.length} latest commit(s) to ${path.relative(rootDir, outPath)}.`
);
