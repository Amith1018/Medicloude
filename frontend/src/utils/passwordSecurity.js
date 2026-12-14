const COMMON_PASSWORDS = new Set([
  'password',
  'password123',
  'password@123',
  'password1234',
  'password@1234',
  'password1234!',
  '123456',
  '12345678',
  '123456789012',
  '123456789012a!',
  'qwerty',
  'qwerty123456',
  'qwerty@12345',
  'qwerty123456!',
  'admin123',
  'admin@123456',
  'admin123456!',
  'letmein',
  'letmein@12345',
  'welcome123',
  'welcome@12345',
  'changeme@1234',
  'hospital@1234',
  'medicloud@2026!secure',
  'medicloude@2026!secure',
]);

const WEAK_SEQUENCES = ['012345', '123456', '234567', '345678', '456789', 'abcdef', 'qwerty', 'asdfgh', 'zxcvbn'];

export const STRENGTH_LEVELS = [
  {
    score: 0,
    label: 'Very Weak',
    barClass: 'bg-red-500',
    textClass: 'text-red-600',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
    percent: 18,
  },
  {
    score: 1,
    label: 'Weak',
    barClass: 'bg-orange-500',
    textClass: 'text-orange-600',
    badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
    percent: 36,
  },
  {
    score: 2,
    label: 'Medium',
    barClass: 'bg-yellow-500',
    textClass: 'text-yellow-700',
    badgeClass: 'bg-yellow-50 text-yellow-800 border-yellow-200',
    percent: 58,
  },
  {
    score: 3,
    label: 'Strong',
    barClass: 'bg-green-500',
    textClass: 'text-green-600',
    badgeClass: 'bg-green-50 text-green-700 border-green-200',
    percent: 80,
  },
  {
    score: 4,
    label: 'Very Strong',
    barClass: 'bg-green-700',
    textClass: 'text-green-800',
    badgeClass: 'bg-green-100 text-green-900 border-green-300',
    percent: 100,
  },
];

function extractPersonalTokens({ fullName = '', email = '', phone = '' } = {}) {
  const tokens = [];
  if (email && email.includes('@')) {
    const local = email.trim().toLowerCase().split('@')[0];
    if (local.length >= 3) tokens.push(local);
  }
  if (fullName) {
    fullName
      .trim()
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3)
      .forEach((t) => tokens.push(t));
  }
  if (phone) {
    const digits = phone.replace(/\D/g, '');
    if (digits.length >= 6) {
      tokens.push(digits.slice(-6));
      if (digits.length >= 8) tokens.push(digits);
    }
  }
  return Array.from(new Set(tokens));
}

export function evaluatePassword(password = '', personalInfo = {}) {
  const value = typeof password === 'string' ? password : '';
  const lowered = value.toLowerCase();

  const minLength = value.length >= 12;
  const uppercase = /[A-Z]/.test(value);
  const lowercase = /[a-z]/.test(value);
  const number = /\d/.test(value);
  const special = /[^A-Za-z0-9]/.test(value);

  const isExactCommon = COMMON_PASSWORDS.has(lowered);
  const hasWeakSequence = WEAK_SEQUENCES.some((seq) => lowered.includes(seq));
  const hasRepeatedRun = /(.)\1{3,}/.test(value);
  const notCommon = value.length > 0 && !isExactCommon && !hasWeakSequence && !hasRepeatedRun;

  const personalTokens = extractPersonalTokens(personalInfo);
  const matchedPersonal = personalTokens.find((tok) => lowered.includes(tok));
  const noPersonalInfo = !matchedPersonal;

  const checks = {
    minLength,
    uppercase,
    lowercase,
    number,
    special,
    notCommon,
    noPersonalInfo,
  };

  const allCoreMet = minLength && uppercase && lowercase && number && special;
  const isValid = allCoreMet && notCommon && noPersonalInfo;

  let tierIndex = 0;
  if (value.length > 0) {
    const basePoints = [minLength, uppercase, lowercase, number, special].filter(Boolean).length;
    if (!notCommon || !noPersonalInfo || value.length < 8) {
      tierIndex = 0; // Very Weak
    } else if (basePoints <= 2 || value.length < 10) {
      tierIndex = 1; // Weak
    } else if (!allCoreMet) {
      tierIndex = 2; // Medium
    } else {
      const uniqueChars = new Set(value).size;
      const bonusEntropy = value.length >= 16 && uniqueChars >= 10;
      tierIndex = bonusEntropy ? 4 : 3; // Very Strong vs Strong
    }
  }

  const level = STRENGTH_LEVELS[tierIndex];

  return {
    checks,
    isValid,
    isCommonCompromised: isExactCommon || hasWeakSequence || hasRepeatedRun,
    containsPersonalInfo: Boolean(matchedPersonal),
    ...level,
    percent: value ? level.percent : 0,
  };
}

function secureRandomInt(maxExclusive) {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj?.getRandomValues) {
    throw new Error('Web Crypto API is unavailable in this environment.');
  }
  const range = 256 - (256 % maxExclusive);
  const buf = new Uint8Array(1);
  let byte;
  do {
    cryptoObj.getRandomValues(buf);
    byte = buf[0];
  } while (byte >= range);
  return byte % maxExclusive;
}

function securePick(charset) {
  return charset[secureRandomInt(charset.length)];
}

export function generateSecurePassword(length = 16, personalInfo = {}) {
  const safeLength = Math.max(12, Math.min(32, length));
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%^&*-_=+?';
  const all = upper + lower + digits + symbols;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const chars = [
      securePick(upper),
      securePick(upper),
      securePick(lower),
      securePick(lower),
      securePick(digits),
      securePick(digits),
      securePick(symbols),
      securePick(symbols),
    ];

    while (chars.length < safeLength) {
      chars.push(securePick(all));
    }

    // Cryptographically unbiased Fisher-Yates shuffle
    for (let i = chars.length - 1; i > 0; i -= 1) {
      const j = secureRandomInt(i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }

    const candidate = chars.join('');
    if (evaluatePassword(candidate, personalInfo).isValid) {
      return candidate;
    }
  }

  return '';
}
