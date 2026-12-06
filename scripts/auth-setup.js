// Membuat nilai SESSION_SECRET dan AUTH_USERS untuk login dashboard.
// Jalankan:  node scripts/auth-setup.js
// Tempel hasilnya ke .env (lokal) dan ke Environment Variables di Vercel.
// Password tidak ditampilkan saat diketik dan tidak disimpan; yang dicetak hanya hash-nya.
import crypto from 'node:crypto';
import readline from 'node:readline';
import { hashPassword } from '../api/_lib/auth.js';

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
let muted = false;
rl._writeToOutput = (text) => {
  if (!muted) process.stdout.write(text);
  else if (text.includes('\n')) process.stdout.write('\n');
};

const ask = (question, { secret = false } = {}) =>
  new Promise((resolve) => {
    process.stdout.write(question);
    muted = secret;
    rl.question('', (answer) => {
      muted = false;
      resolve(answer.trim());
    });
  });

const users = [];
console.log('Tambahkan pengguna. Kosongkan username untuk selesai.\n');
for (;;) {
  const username = (await ask('Username: ')).toLowerCase();
  if (!username) break;
  const role = (await ask('Peran (Administrator/Viewer) [Viewer]: ')) || 'Viewer';
  const password = await ask('Password (min. 10 karakter): ', { secret: true });
  if (password.length < 10) {
    console.log('Password terlalu pendek, pengguna ini dilewati.\n');
    continue;
  }
  users.push({ username, role, passwordHash: hashPassword(password) });
  console.log(`  + ${username} (${role}) ditambahkan\n`);
}
rl.close();

if (users.length === 0) {
  console.log('Tidak ada pengguna ditambahkan.');
  process.exit(1);
}

console.log('\n# Tempel dua baris berikut ke .env dan ke Environment Variables Vercel:\n');
console.log(`SESSION_SECRET=${crypto.randomBytes(48).toString('base64url')}`);
console.log(`AUTH_USERS=${JSON.stringify(users)}`);
