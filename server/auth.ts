import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

interface FirebaseAppletConfig {
  projectId: string;
}

let cachedConfig: FirebaseAppletConfig | null = null;
function getProjectId(): string {
  if (!cachedConfig) {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    cachedConfig = JSON.parse(fs.readFileSync(configPath, 'utf8')) as FirebaseAppletConfig;
  }
  return cachedConfig.projectId;
}

interface CertCache {
  certs: Record<string, string>;
  expiresAt: number;
}

let certCache: CertCache | null = null;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (certCache && now < certCache.expiresAt) {
    return certCache.certs;
  }

  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!res.ok) {
    throw new Error('Gagal mengambil sertifikat publik Google untuk verifikasi akun.');
  }

  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
  const certs = (await res.json()) as Record<string, string>;

  certCache = {
    certs,
    expiresAt: now + ttlMs,
  };
  return certs;
}

function decodeBase64Url(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

export interface VerifiedGoogleUser {
  email: string;
  name?: string;
  picture?: string;
  uid: string;
}

export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedGoogleUser> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Format token autentikasi tidak valid.');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(decodeBase64Url(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    name?: string;
    picture?: string;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Algoritma atau ID kunci token tidak valid.');
  }

  const projectId = getProjectId();
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  const nowSec = Math.floor(Date.now() / 1000);

  if (payload.aud !== projectId) {
    throw new Error('Token tidak cocok dengan proyek aplikasi ini.');
  }
  if (payload.iss !== expectedIssuer) {
    throw new Error('Penerbit token autentikasi tidak valid.');
  }
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Sesi login Google Anda telah kedaluwarsa. Silakan masuk ulang.');
  }
  if (!payload.sub || !payload.email) {
    throw new Error('Akun Google harus memiliki alamat email yang terverifikasi.');
  }

  const certs = await getFirebasePublicCerts();
  const pem = certs[header.kid];
  if (!pem) {
    throw new Error('Kunci verifikasi Google tidak ditemukan.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const signature = decodeBase64Url(signatureB64);
  const valid = verifier.verify(pem, signature);
  if (!valid) {
    throw new Error('Tanda tangan token Google tidak valid.');
  }

  return {
    email: payload.email.toLowerCase().trim(),
    name: payload.name,
    picture: payload.picture,
    uid: payload.sub,
  };
}
