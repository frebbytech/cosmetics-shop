import { createRequire } from 'node:module';
import path from 'node:path';

const args = process.argv.slice(2);
const mode = args[0] === 'start' ? 'start' : 'dev';

let port = process.env.PORT || '3000';
let host = '0.0.0.0';

for (let i = 1; i < args.length; i++) {
  const arg = args[i];
  if (arg === '--port' || arg === '-p') {
    if (args[i + 1] && !args[i + 1].startsWith('-')) {
      port = args[++i];
    }
  } else if (arg.startsWith('--port=')) {
    port = arg.slice('--port='.length);
  } else if (arg === '--host' || arg === '-H' || arg === '--hostname') {
    if (args[i + 1] && !args[i + 1].startsWith('-')) {
      host = args[++i];
    }
  } else if (arg.startsWith('--host=')) {
    host = arg.slice('--host='.length);
  } else if (arg.startsWith('--hostname=')) {
    host = arg.slice('--hostname='.length);
  }
}

if (!host || host === 'true') {
  host = '0.0.0.0';
}

const nextBin = path.resolve(process.cwd(), 'node_modules', 'next', 'dist', 'bin', 'next');
const nextArgs = [mode, ...(mode === 'dev' ? ['--webpack'] : []), '-p', port, '-H', host];
process.argv = [process.argv[0], nextBin, ...nextArgs];

const require = createRequire(import.meta.url);
require(nextBin);
