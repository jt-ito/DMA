// Splits a console line into docker arguments so it can run without a shell. Quotes group words;
// ;, |, &&, $() and redirects are plain text, so nothing but docker can be started.
export function parseDockerCommand(line: string): string[] {
  if ((line.match(/"[^"]*"|'[^']*'|["']/g) || []).some(q => q.length === 1)) {
    throw new Error('Unclosed quote.');
  }
  const [program, ...args] = (line.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) || [])
    .map(word => word.replace(/"([^"]*)"|'([^']*)'/g, (_, double, single) => double ?? single));
  if (program !== 'docker') {
    throw new Error('Only docker commands are allowed. Start the command with "docker".');
  }
  return args;
}
