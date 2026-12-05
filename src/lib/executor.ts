import { NodeSSH } from 'node-ssh';
import { exec, execFile } from 'child_process';
import util from 'util';
import { writeFile } from 'fs/promises';
import { checkHostKey, knownHostsFile } from './known-hosts';

const execAsync = util.promisify(exec);
const execFileAsync = util.promisify(execFile);

export interface Environment {
  id: string;
  name: string;
  type: 'local' | 'remote';
  host?: string;
  username?: string;
  password?: string;
  privateKey?: string;
  composeYaml?: string;
  composeFilePath?: string;
  envFilePath?: string;
  pruneImagesOnDeploy?: boolean;
  disabled?: boolean;
}

function escapeShellArg(arg: string) {
  // Safe single-quoting for bash: 'arg' with inner single quotes escaped as '\''
  return `'${arg.replace(/'/g, "'\\''")}'`;
}

async function connect(env: Environment): Promise<NodeSSH> {
  const ssh = new NodeSSH();
  const host = `${env.host}:22`;
  let keyRejected = false;
  try {
    await ssh.connect({
      host: env.host,
      username: env.username,
      password: env.password,
      privateKey: env.privateKey,
      hostHash: 'sha256',
      hostVerifier: (fingerprint: string) => {
        const ok = checkHostKey(host, fingerprint);
        keyRejected = !ok;
        return ok;
      },
    });
  } catch (e) {
    if (!keyRejected) throw e;
    throw new Error(`SSH host key for ${env.host} has changed, so the connection was refused. If you reinstalled that server, remove its entry from ${knownHostsFile}.`);
  }
  return ssh;
}

// Writes a text file. Remote content travels over stdin, so nothing in it or in the path is run by the shell.
export async function writeTextFile(env: Environment, filePath: string, content: string): Promise<void> {
  if (env.type === 'local') {
    const os = await import('os');
    return writeFile(/*turbopackIgnore: true*/ filePath.replace(/^~(?=$|[\\/])/, os.homedir()), content);
  }
  const target = /^~(?=$|\/)/.test(filePath) ? `"$HOME"${escapeShellArg(filePath.slice(1))}` : escapeShellArg(filePath);
  const ssh = await connect(env);
  const result = await ssh.execCommand(`cat > ${target}`, { stdin: content });
  ssh.dispose();
  if (result.code !== 0) throw new Error(result.stderr || `Could not write ${filePath}`);
}

export async function executeCommand(env: Environment, command: string, args?: string[], cwd?: string, timeout?: number): Promise<{ stdout: string; stderr: string }> {
  if (env.type === 'local') {
    if (args) {
      return execFileAsync(command, args, { cwd, timeout, maxBuffer: 1024 * 1024 * 50 });
    } else {
      // Fallback for debug endpoint or complex bash pipes
      return execAsync(command, { cwd, maxBuffer: 1024 * 1024 * 50 });
    }
  } else {
    const ssh = await connect(env);
    
    let finalCommand = command;
    if (args) {
      finalCommand = `${command} ${args.map(escapeShellArg).join(' ')}`;
    }
    
    if (cwd) {
      finalCommand = `cd ${escapeShellArg(cwd)} && ${finalCommand}`;
    }
    
    let killed = false;
    const timer = timeout ? setTimeout(() => { killed = true; ssh.dispose(); }, timeout) : undefined;
    const result = await ssh.execCommand(finalCommand).catch(e => {
      if (!killed) throw e;
      return { stdout: '', stderr: '', code: null };
    });
    clearTimeout(timer);
    ssh.dispose();
    if (killed) throw Object.assign(new Error('Command timed out'), { killed: true });
    
    if (result.code !== 0) {
       const err: any = new Error(result.stderr || `Command failed with code ${result.code}`);
       err.stdout = result.stdout;
       err.stderr = result.stderr;
       err.code = result.code;
       throw err;
    }
    
    return {
      stdout: result.stdout,
      stderr: result.stderr
    };
  }
}
