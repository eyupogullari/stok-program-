import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

const DB_FILE = path.resolve(process.cwd(), 'data', 'eyupogullari-db.json');

if (!fs.existsSync(DB_FILE)) {
  console.error('Veritabani dosyasi bulunamadi:', DB_FILE);
  console.error('Once programi bir kez calistirip ilk kurulumu tamamlayin.');
  process.exit(1);
}

const raw = fs.readFileSync(DB_FILE, 'utf8');
const db = JSON.parse(raw);

const currentCode = db?.patronAuth?.code || 'PATRON01';
const currentName = db?.patronAuth?.name || 'Patron';

console.log('====================================================');
console.log('  EYUPOGULLARI MOTORSIKLET - PATRON SIFRE SIFIRLAMA');
console.log('====================================================');
console.log(`Mevcut Patron Kodu : ${currentCode}`);
console.log(`Mevcut Patron Adi  : ${currentName}`);
console.log('');
console.log('Not: Musterileriniz, stoklariniz ve teknisyenleriniz SILINMEZ.');
console.log('');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

rl.question('Yeni Patron Sifresi (en az 4 karakter): ', (newPassword) => {
  const pass = String(newPassword || '').trim();
  if (pass.length < 4) {
    console.error('Hata: Sifre en az 4 karakter olmalidir.');
    rl.close();
    process.exit(1);
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = crypto.scryptSync(pass, salt, 64).toString('hex');

  db.patronAuth = {
    code: currentCode,
    name: currentName,
    ...(db?.patronAuth?.phone ? { phone: db.patronAuth.phone } : {}),
    salt,
    passwordHash,
    claimedAt: db?.patronAuth?.claimedAt || new Date().toISOString(),
  };
  db.updatedAt = new Date().toISOString();

  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);

  console.log('');
  console.log('Basarili! Patron sifreniz guncellendi.');
  console.log(`Giris Kodu: ${currentCode}`);
  console.log('Artik yeni sifrenizle giris yapabilirsiniz.');
  rl.close();
});
