// Server-side password rules. This is the one that counts; the form only helps people get it right.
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
  if (/^(.{1,4})\1+$/.test(s)) return true;
  if (new Set(s).size < 5) return true;
  return SEQS.some((q) => q.includes(s) || rev(q).includes(s));
}

// returns '' when the password is fine, otherwise a message to show the person
export function weakPassword(pw, email = '', name = '') {
  if (pw.length < 8) return 'Password must be at least 8 characters.';
  if (pw.length > 200) return 'Password is too long.';
  if (!/[A-Z]/.test(pw)) return 'Password must include at least one uppercase letter (A–Z).';
  if (!/[a-z]/.test(pw)) return 'Password must include at least one lowercase letter (a–z).';
  const hasL = /\p{L}/u.test(pw), hasN = /\p{N}/u.test(pw);
  if (!((hasL && hasN) || (hasL && pw.length >= 14))) return 'Password must include at least one number, or be at least 14 characters.';
  if (guessable(pw)) return 'That password is too easy to guess. Choose something longer and less predictable.';
  const s = pw.toLowerCase();
  const bits = [String(email).split('@')[0], ...String(name).split(/\s+/)].map((x) => x.toLowerCase()).filter((x) => x.length >= 4);
  if (bits.some((b) => s.includes(b))) return 'Your password shouldn’t contain your email.';
  return '';
}
