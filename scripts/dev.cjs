const { spawn } = require('child_process');
const net = require('net');
const path = require('path');

const root = path.resolve(__dirname, '..');
const isWindows = process.platform === 'win32';

function findFreePort(startPort) {
  return new Promise((resolve) => {
    const tryPort = (port) => {
      const server = net.createServer();
      server.once('error', () => tryPort(port + 1));
      server.once('listening', () => {
        server.close(() => resolve(port));
      });
      server.listen(port, '127.0.0.1');
    };
    tryPort(startPort);
  });
}

function spawnProcess(command, args, env = {}) {
  const child = spawn(command, args, {
    cwd: root,
    stdio: 'inherit',
    shell: isWindows,
    env: {
      ...process.env,
      ...env
    }
  });
  return child;
}

function waitForHttp(url, timeoutMs = 30000) {
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      fetch(url)
        .then((res) => {
          if (res.ok) {
            resolve();
          } else {
            retry();
          }
        })
        .catch(retry);
    };

    const retry = () => {
      if (Date.now() - startedAt > timeoutMs) {
        reject(new Error(`Timed out waiting for ${url}`));
        return;
      }
      setTimeout(check, 300);
    };

    check();
  });
}

async function main() {
  const port = await findFreePort(Number(process.env.VITE_PORT || 5173));
  const devServerUrl = `http://127.0.0.1:${port}`;
  const viteBin = path.join(root, 'node_modules', '.bin', isWindows ? 'vite.cmd' : 'vite');
  const tscBin = path.join(root, 'node_modules', '.bin', isWindows ? 'tsc.cmd' : 'tsc');
  const electronBin = path.join(root, 'node_modules', '.bin', isWindows ? 'electron.cmd' : 'electron');

  console.log(`Starting Vite on ${devServerUrl}`);
  const vite = spawnProcess(viteBin, ['--host', '127.0.0.1', '--port', String(port), '--strictPort']);

  const shutdown = () => {
    vite.kill();
    if (electron && !electron.killed) electron.kill();
  };

  let electron;
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  process.on('exit', shutdown);

  try {
    await waitForHttp(devServerUrl);
    const tsc = spawnProcess(tscBin, ['-p', 'tsconfig.main.json']);
    const tscCode = await new Promise((resolve) => tsc.on('exit', resolve));
    if (tscCode !== 0) {
      vite.kill();
      process.exit(tscCode || 1);
    }

    electron = spawnProcess(electronBin, ['.'], {
      VITE_DEV_SERVER_URL: devServerUrl
    });
    const electronCode = await new Promise((resolve) => electron.on('exit', resolve));
    vite.kill();
    process.exit(electronCode || 0);
  } catch (err) {
    console.error(err);
    vite.kill();
    process.exit(1);
  }
}

main();
