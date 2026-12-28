import { spawn } from 'node:child_process';

/** how a command line tool is run */
export interface ToolOptions {
  /** stops the tool when it is aborted */
  signal?: AbortSignal;
  /** receives each line the tool writes while it runs */
  onLine?: (line: string) => void;
}

/** what a tool wrote */
export interface ToolOutput {
  stdout: Buffer;
  stderr: string;
}

/** lines of the error output that explain a failure */
const ERROR_LINES = 12;

/**
 * runs a command line tool until it ends
 * @param command path or name of the tool
 * @param args arguments, passed on without a shell
 * @param options how to run it
 * @returns everything the tool wrote
 * @throws {Error} when the tool cannot start or fails, with its last messages
 */
export async function runTool(
  command: string,
  args: string[],
  options?: ToolOptions,
): Promise<ToolOutput> {
  const { signal, onLine } = { ...options };
  const child = spawn(command, args, {
    signal,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const stdout: Buffer[] = [];
  let stderr = '';
  let rest = '';

  child.stdout.on('data', (chunk: Buffer) => {
    if (onLine) {
      const lines = `${rest}${chunk.toString()}`.split('\n');

      rest = lines.pop()!;
      lines.forEach((line) => onLine(line));
    } else {
      stdout.push(chunk);
    }
  });
  child.stderr.on('data', (chunk: Buffer) => {
    stderr += chunk.toString();
  });

  await new Promise<void>((resolve, reject) => {
    child.on('error', reject);
    child.on('close', (code) =>
      code === 0
        ? resolve()
        : reject(
            new Error(
              [
                `${command} failed with code ${code}`,
                ...stderr.trim().split('\n').slice(-ERROR_LINES),
              ].join('\n'),
            ),
          ),
    );
  });

  return { stdout: Buffer.concat(stdout), stderr };
}
