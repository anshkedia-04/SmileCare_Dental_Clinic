import net from 'node:net';
import { spawn } from 'node:child_process';

const isPortOpen = (port) =>
  new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(800);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, '127.0.0.1');
  });

const waitForPort = async (port, retries = 30) => {
  for (let i = 0; i < retries; i++) {
    if (await isPortOpen(port)) return true;
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
};

const children = [];

const startProcess = (label, command, cwd = process.cwd()) => {
  const child = spawn(command, {
    cwd,
    shell: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (d) => process.stdout.write(`[${label}] ${d}`));
  child.stderr.on('data', (d) => process.stderr.write(`[${label}] ${d}`));
  children.push(child);
  return child;
};

async function main() {
  if (!(await isPortOpen(5432))) {
    console.log('Starting local PostgreSQL (5432)...');
    startProcess('postgres', 'npm run dev:postgres');
    const ready = await waitForPort(5432, 30);
    if (!ready) {
      console.error('PostgreSQL failed to listen on 5432.');
      process.exit(1);
    }
  } else {
    console.log('PostgreSQL already running on 5432.');
  }

  if (!(await isPortOpen(4500))) {
    console.log('Starting Centralized Backend API (4500)...');
    startProcess('backend', 'npm run dev:backend');
    await waitForPort(4500, 20);
  } else {
    console.log('Backend API already running on 4500.');
  }

  if (!(await isPortOpen(5173))) {
    console.log('Starting Doctor Portal (http://localhost:5173)...');
    startProcess('doctor-web', 'npm run dev:web-doctor');
  }
  if (!(await isPortOpen(5174))) {
    console.log('Starting Admin Portal (http://localhost:5174)...');
    startProcess('admin-web', 'npm run dev:web-admin');
  }
  if (!(await isPortOpen(8082))) {
    console.log('Starting Patient Portal (http://localhost:8082)...');
    startProcess('patient-app', 'npx expo start --web --port 8082', 'apps/mobile-patient');
  }

  console.log('\nAll 3 SmileCare Portals are launching:');
  console.log('  Patient Portal : http://localhost:8082');
  console.log('  Doctor Portal  : http://localhost:5173');
  console.log('  Admin Portal   : http://localhost:5174');
  console.log('  Backend API    : http://localhost:4500\n');
}

const shutdown = () => {
  for (const child of children) {
    child.kill('SIGTERM');
  }
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
