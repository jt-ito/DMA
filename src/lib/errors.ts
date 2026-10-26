// Maps raw docker/compose stderr to a short, human-readable explanation.
const RULES: { test: RegExp; summary: string }[] = [
  { test: /port is already allocated|address already in use|bind: .*in use/i, summary: 'A port is already in use by another container or program. Free it or change the port mapping.' },
  { test: /no configuration file provided|no such file or directory.*compose|cannot find.*compose/i, summary: 'The compose file could not be found. Check that the project folder still exists.' },
  { test: /yaml:|services\..*(must|invalid)|invalid compose project|validating .*:/i, summary: 'The compose file is invalid. Check it for syntax or configuration errors.' },
  { test: /variable is not set|env file .* not found|couldn't find env file/i, summary: 'A required environment variable or .env file is missing.' },
  { test: /pull access denied|repository does not exist|manifest unknown|not found: manifest|requested access to the resource is denied/i, summary: 'An image could not be pulled. Check the image name/tag and your registry login.' },
  { test: /toomanyrequests|rate limit/i, summary: 'The registry rate limit was reached. Wait a while or log in to the registry.' },
  { test: /no space left on device/i, summary: 'The host is out of disk space.' },
  { test: /cannot connect to the docker daemon|docker daemon is not running|error during connect/i, summary: 'Docker is not running or unreachable.' },
  { test: /permission denied/i, summary: 'Permission denied. Check file and Docker socket permissions.' },
  { test: /network .* (not found|declared as external)|could not find an available.*subnet|pool overlaps/i, summary: 'A Docker network is missing or conflicts with another one.' },
  { test: /is already in use by container|conflict\. the container name/i, summary: 'A container with the same name already exists.' },
  { test: /ssh|ECONNREFUSED|ETIMEDOUT|ENOTFOUND|authentication/i, summary: 'Could not connect to the environment. Check the host and credentials.' },
];

export function explainError(raw: string): { summary: string; details: string } {
  const details = raw.trim();
  const hit = RULES.find(r => r.test.test(details));
  if (hit) return { summary: hit.summary, details };
  // Fall back to the last meaningful line, which is usually the actual error.
  const last = details.split('\n').map(l => l.trim()).filter(Boolean).pop() || 'Something went wrong.';
  return { summary: last.length > 200 ? last.slice(0, 200) + '…' : last, details };
}
