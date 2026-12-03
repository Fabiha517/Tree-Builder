import STR from '../strings.js';

// Keep this in step with server/password.js. The server is the one that enforces it.
const COMMON = new Set(['password','password1','password12','password123','passw0rd','p@ssw0rd','12345678','123456789','1234567890','11111111','00000000',
  '12341234','qwertyui','qwerty12','qwerty123','qwertyuiop','1q2w3e4r','1q2w3e4r5t','abc12345','abcd1234','iloveyou','admin123','welcome1','welcome123',
  'letmein1','monkey123','dragon123','football1','baseball1','sunshine1','princess1','trustno1','familytree','family123','pakistan1','pakistan123',
  '123123123','111222333','987654321','asdfghjk','zxcvbnm1','changeme','default1','master123','login123']);
const WORDS = /^(pass(word|w0rd)?|qwerty|welcome|admin|letmein|iloveyou|family|pakistan|lahore|karachi|master|login|test)[\d!@#$%.*_-]*$/i;
const SEQS = ['abcdefghijklmnopqrstuvwxyz', '0123456789', 'qwertyuiopasdfghjklzxcvbnm', '1qaz2wsx3edc'];
const rev = (s) => [...s].reverse().join('');

function guessable(pw) {
  const s = pw.toLowerCase();
  if (COMMON.has(s) || WORDS.test(s)) return true;
  if (/^(.{1,4})\1+$/.test(s)) return true;               // 11111111, 12121212, abcabcabc
  if (new Set(s).size < 5) return true;                    // aaaa1111
  return SEQS.some((q) => q.includes(s) || rev(q).includes(s));   // 12345678, abcdefgh, qwertyui
}

function personal(pw, email = '', name = '') {
  const s = pw.toLowerCase();
  const bits = [String(email).split('@')[0], ...String(name).split(/\s+/)].map((x) => x.toLowerCase()).filter((x) => x.length >= 4);
  return bits.some((b) => s.includes(b));
}

export function checkPassword(pw, { email, name } = {}) {
  const hasUpper = /[A-Z]/.test(pw);
  const hasLower = /[a-z]/.test(pw);
  const hasL = /\p{L}/u.test(pw), hasN = /\p{N}/u.test(pw);
  const len = pw.length >= 8;
  const maxLen = pw.length <= 200;
  const mix = (hasL && hasN) || (hasL && pw.length >= 14);
  const easy = pw.length > 0 && guessable(pw);
  const own = pw.length > 0 && personal(pw, email, name);
  const ok = len && maxLen && hasUpper && hasLower && mix && !easy && !own;

  let error = '';
  if (!len) error = STR.pwLen;
  else if (!maxLen) error = STR.pwMax;
  else if (!hasUpper) error = STR.pwUpper;
  else if (!hasLower) error = STR.pwLower;
  else if (!mix) error = STR.pwMix;
  else if (easy) error = STR.pwEasy;
  else if (own) error = STR.pwOwn;

  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (pw.length >= 16) score++;
  if ([/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length >= 3) score++;
  score = Math.min(score, 4);
  if (!ok) score = Math.min(score, 1);
  if (!pw) score = 0;

  return {
    ok, score, own, error,
    label: ['', STR.pwWeak, STR.pwFair, STR.pwGood, STR.pwStrong][score],
    rules: [
      { ok: len, text: STR.pwR1 },
      { ok: hasUpper && hasLower, text: STR.pwR2 },
      { ok: mix, text: STR.pwR3 },
      { ok: pw.length > 0 && !easy && !own, text: STR.pwR4 },
    ],
  };
}
