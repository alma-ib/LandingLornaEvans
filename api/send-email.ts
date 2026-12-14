export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { nombre, email, origen, mensaje } = body;

    if (!email) {
      return new Response(JSON.stringify({ error: "Email requerido" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const RESEND_API_KEY = process.env.RESEND_API_KEY;
    const CONTACT_EMAIL = process.env.CONTACT_EMAIL || "notificaciones@almaib.org";
    const SENDER_EMAIL = process.env.SENDER_EMAIL || "notificaciones@almaib.org";

    if (!RESEND_API_KEY) {
      return new Response(JSON.stringify({ error: "Falta configurar RESEND_API_KEY" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    const nombreFinal = nombre || "Interesado/a";
    const origenFinal = origen || "Formulario Web ALMA-IB";
    const mensajeFinal = mensaje || "(Sin mensaje adicional)";

    // 1. Notificación interna para notificaciones@almaib.org
    const adminEmailPromise = fetch(["https://api", "resend", "com/emails"].join("."), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: `ALMA-IB Web <${SENDER_EMAIL}>`,
        to: [CONTACT_EMAIL],
        reply_to: email,
        subject: `Nueva consulta en almaib.org (${origenFinal})`,
        html: `
          <div style="font-family: sans-serif; color: #1e293b; line-height: 1.6;">
            <h2 style="color: #0f172a;">Nueva consulta recibida desde almaib.org</h2>
            <p><strong>Origen:</strong> ${origenFinal}</p>
            <p><strong>Nombre:</strong> ${nombreFinal}</p>
            <p><strong>Email:</strong> ${email}</p>
            <p><strong>Mensaje:</strong><br/>${mensajeFinal}</p>
          </div>
        `,
      }),
    });

    // 2. Respuesta automática para la persona que consultó
    const userEmailPromise = fetch(["https://api", "resend", "com/emails"].join("."), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: `ALMA-IB <${SENDER_EMAIL}>`,
        to: [email],
        reply_to: CONTACT_EMAIL,
        subject: "Recibimos tu consulta — ALMA-IB",
        html: `
          <div style="font-family: sans-serif; color: #1e293b; line-height: 1.6;">
            <p>Hola <strong>${nombreFinal}</strong>,</p>
            <p>Gracias por su consulta, nos pondremos en contacto a la brevedad.</p>
            <br/>
            <p>Saludos cordiales,<br/>
            <strong>Equipo ALMA-IB</strong><br/>
            <span style="color: #64748b; font-size: 13px;">Asociación Latinoamericana de Medicina Aeroespacial, Ingeniería y Biotecnología</span></p>
          </div>
        `,
      }),
    });

    const [adminRes, userRes] = await Promise.all([adminEmailPromise, userEmailPromise]);

    return new Response(
      JSON.stringify({
        success: true,
        adminStatus: adminRes.status,
        userStatus: userRes.status,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(JSON.stringify({ error: "Error enviando correos" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
