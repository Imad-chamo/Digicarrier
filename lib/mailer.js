import nodemailer from 'nodemailer';
import fs from 'fs';
import path from 'path';

function createTransport() {
  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.EMAIL_PORT || '587', 10),
    secure: process.env.EMAIL_SECURE === 'true',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
}

function buildHtmlBody(candidate, company, position, language) {
  const letter = candidate.coverLetter?.[language] || candidate.coverLetter?.en || '';
  const paragraphs = letter
    .split('\n\n')
    .map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`)
    .join('');

  return `<!DOCTYPE html>
<html lang="${language}">
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: Arial, sans-serif; color: #222; max-width: 680px; margin: 0 auto; padding: 24px; }
    .header { border-bottom: 3px solid #00D67A; padding-bottom: 16px; margin-bottom: 24px; }
    .header h1 { font-size: 22px; color: #00D67A; margin: 0; }
    .header p  { color: #555; margin: 4px 0 0; font-size: 14px; }
    .body p    { line-height: 1.7; margin-bottom: 14px; }
    .footer    { margin-top: 32px; padding-top: 16px; border-top: 1px solid #ddd; font-size: 13px; color: #777; }
  </style>
</head>
<body>
  <div class="header">
    <h1>${candidate.firstName} ${candidate.lastName}</h1>
    <p>${position ? `Candidature — ${position}` : 'Candidature spontanée'} · ${company || ''}</p>
  </div>
  <div class="body">${paragraphs}</div>
  <div class="footer">
    <strong>${candidate.firstName} ${candidate.lastName}</strong><br>
    ${candidate.email}${candidate.phone ? ` · ${candidate.phone}` : ''} · ${candidate.city}
    ${candidate.linkedinUrl ? ` · <a href="${candidate.linkedinUrl}">LinkedIn</a>` : ''}
  </div>
</body>
</html>`;
}

/**
 * Résout le chemin du bon CV selon la langue :
 *   fr → cv-imad-fr.pdf
 *   de / en → cv-imad-de.pdf
 */
function resolveCvPath(candidate, language) {
  const cvConfig = candidate.cvPath;

  // Format objet : { fr: "...", de: "..." }
  if (cvConfig && typeof cvConfig === 'object') {
    const key = language === 'fr' ? 'fr' : 'de';
    const rel = cvConfig[key] || cvConfig.de || cvConfig.fr;
    return rel ? path.join(process.cwd(), rel) : null;
  }

  // Format string legacy : "public/cv/cv-imad.pdf"
  if (typeof cvConfig === 'string') {
    return path.join(process.cwd(), cvConfig);
  }

  return null;
}

export async function sendCVEmail({ to, company, position, language = 'de', candidate }) {
  const cvAbsPath = resolveCvPath(candidate, language);
  const hasCv     = cvAbsPath && fs.existsSync(cvAbsPath);

  const cvLabel = language === 'fr' ? 'FR' : 'DE';
  const cvFilename = `CV_${candidate.firstName}_${candidate.lastName}_${cvLabel}.pdf`;

  const subjects = {
    fr: `Candidature spontanée – ${position || 'Développeur IT'} – ${candidate.firstName} ${candidate.lastName}`,
    en: `Job Application – ${position || 'IT Developer'} – ${candidate.firstName} ${candidate.lastName}`,
    de: `Bewerbung – ${position || 'IT-Entwickler'} – ${candidate.firstName} ${candidate.lastName}`,
  };

  const mailOptions = {
    from: process.env.EMAIL_FROM || `"${candidate.firstName} ${candidate.lastName}" <${process.env.EMAIL_USER}>`,
    to,
    subject: subjects[language] || subjects.de,
    html: buildHtmlBody(candidate, company, position, language),
    attachments: hasCv
      ? [{ filename: cvFilename, path: cvAbsPath }]
      : [],
  };

  if (!hasCv) {
    console.warn(`[Mailer] CV not found at ${cvAbsPath} — sending without attachment`);
  }

  const transport = createTransport();
  const info = await transport.sendMail(mailOptions);
  return { success: true, messageId: info.messageId, cvAttached: hasCv, cvFile: cvFilename };
}
