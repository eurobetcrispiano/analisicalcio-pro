// api/subscribe.js - Serverless Function Vercel (CommonJS)
// Iscrizione ai report statistici ed invio automatico del link privato d'accesso

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Metodo non consentito' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch (e) {
      return res.status(400).json({ ok: false, error: 'JSON malformato' });
    }
  }
  body = body || {};

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const privacyAccepted = body.privacyAccepted === true || body.privacyAccepted === 'true';

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!email || !emailRegex.test(email)) {
    return res.status(400).json({ ok: false, error: 'Indirizzo email non valido.' });
  }

  if (!privacyAccepted) {
    return res.status(400).json({ ok: false, error: 'Accetta l\'informativa sulla privacy per procedere.' });
  }

  const inviteUrl = process.env.TELEGRAM_INVITE_URL || 'https://t.me/Analisi_Live';
  const brevoApiKey = process.env.BREVO_API_KEY;
  const resendApiKey = process.env.RESEND_API_KEY;

  if (!brevoApiKey && !resendApiKey) {
    return res.status(503).json({ ok: false, error: 'Servizio email non configurato.' });
  }

  const fromEmail = process.env.MAIL_FROM_EMAIL || 'report@analisicalcio.it';
  const fromName = process.env.MAIL_FROM_NAME || 'Analisi Calcio';
  const subject = 'Accesso al Canale Privato Aggiornamenti Live — Analisi Calcio';

  const htmlContent = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>${subject}</title></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f8fafc;color:#0f172a;margin:0;padding:24px;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:14px;border:1px solid #e2e8f0;overflow:hidden;">
    <div style="background:#1e40af;color:#ffffff;padding:24px 28px;text-align:center;">
      <h1 style="margin:0;font-size:20px;font-weight:800;">AnalisiCalcio.it</h1>
    </div>
    <div style="padding:28px;font-size:15px;line-height:1.6;color:#334155;">
      <p>Ciao,</p>
      <p>Grazie per esserti iscritto ai <strong>Report Statistici Giornalieri</strong> di AnalisiCalcio.it.</p>
      <p>Per accedere al nostro canale privato con gli aggiornamenti live sulle metriche di campo, modelli xG e performance atletiche, clicca sul pulsante in basso:</p>
      <div style="text-align:center;margin:28px 0;">
        <a href="${inviteUrl}" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:14px 28px;border-radius:10px;" target="_blank" rel="noopener noreferrer">👉 Accedi al Canale Privato Live</a>
      </div>
      <p style="font-size:12px;color:#64748b;word-break:break-all;">Se il pulsante non funziona, apri questo link nel browser:<br><a href="${inviteUrl}" style="color:#1d4ed8;">${inviteUrl}</a></p>
    </div>
    <div style="font-size:12px;color:#64748b;border-top:1px solid #e2e8f0;padding:16px 28px;background:#f8fafc;text-align:center;">
      Ricevi questa comunicazione a seguito della tua richiesta su AnalisiCalcio.it.
    </div>
  </div>
</body>
</html>`;

  try {
    if (brevoApiKey) {
      const emailRes = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': brevoApiKey,
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          sender: { name: fromName, email: fromEmail },
          to: [{ email: email }],
          subject: subject,
          htmlContent: htmlContent
        })
      });

      if (!emailRes.ok) {
        const errText = await emailRes.text();
        console.error('Brevo error:', emailRes.status, errText);
        return res.status(502).json({ ok: false, error: 'Invio email non riuscito.' });
      }

      try {
        await fetch('https://api.brevo.com/v3/contacts', {
          method: 'POST',
          headers: {
            'api-key': brevoApiKey,
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({ email: email, updateEnabled: true })
        });
      } catch (cErr) {
        console.warn('Brevo contact warning:', cErr.message);
      }

      return res.status(200).json({ ok: true, message: 'Iscrizione completata con successo! Controlla la tua email.' });
    }

    if (resendApiKey) {
      const emailRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: `${fromName} <${fromEmail}>`,
          to: [email],
          subject: subject,
          html: htmlContent
        })
      });

      if (!emailRes.ok) {
        const errText = await emailRes.text();
        console.error('Resend error:', emailRes.status, errText);
        return res.status(502).json({ ok: false, error: 'Invio email non riuscito.' });
      }

      return res.status(200).json({ ok: true, message: 'Iscrizione completata con successo! Controlla la tua email.' });
    }
  } catch (err) {
    console.error('Subscribe handler error:', err);
    return res.status(500).json({ ok: false, error: 'Errore interno del server.' });
  }
};
