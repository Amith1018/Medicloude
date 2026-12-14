import html


def _wrap_html(title: str, body_html: str) -> str:
    safe_title = html.escape(title)
    return f"""<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>{safe_title}</title></head>
<body style="margin:0;padding:24px;background-color:#f1f5f9;font-family:Inter,Segoe UI,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
    <tr>
      <td style="background:linear-gradient(135deg,#2563eb,#0f2f87);padding:24px 28px;color:#ffffff;">
        <div style="font-size:18px;font-weight:700;letter-spacing:0.02em;">MediCloude</div>
        <div style="font-size:12px;color:#dbeafe;margin-top:2px;">Smarter Healthcare. Connected Care.</div>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;font-size:14px;line-height:1.6;color:#334155;">
        {body_html}
      </td>
    </tr>
    <tr>
      <td style="padding:16px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;">
        MediCloude – Intelligent Hospital Operations Platform. Do not share one-time codes or invitation links.
      </td>
    </tr>
  </table>
</body>
</html>"""


def render_medicloude_email(template: str, subject: str, variables: dict | None = None) -> tuple[str, str]:
    """Render plain-text and HTML email bodies for MediCloude transactional templates."""
    vars_dict = variables or {}

    if template == "appointment_confirmation":
        patient = str(vars_dict.get("patient_name", "Patient"))
        doctor = str(vars_dict.get("doctor_name", "your doctor"))
        appt_date = str(vars_dict.get("appointment_date", ""))
        start_time = str(vars_dict.get("start_time", ""))
        text = (
            f"Hello {patient},\n\n"
            f"Your appointment with {doctor} is confirmed for {appt_date} at {start_time}.\n\n"
            "— MediCloude Operations"
        )
        body_html = (
            f"<p>Hello <strong>{html.escape(patient)}</strong>,</p>"
            f"<p>Your appointment with <strong>{html.escape(doctor)}</strong> is confirmed for "
            f"<strong>{html.escape(appt_date)}</strong> at <strong>{html.escape(start_time)}</strong>.</p>"
        )
        return text, _wrap_html(subject, body_html)

    if template == "appointment_cancellation":
        patient = str(vars_dict.get("patient_name", "Patient"))
        appt_date = str(vars_dict.get("appointment_date", ""))
        reason = str(vars_dict.get("reason", "Clinic update"))
        text = (
            f"Hello {patient},\n\n"
            f"Your appointment on {appt_date} has been cancelled. Reason: {reason}.\n\n"
            "— MediCloude Operations"
        )
        body_html = (
            f"<p>Hello <strong>{html.escape(patient)}</strong>,</p>"
            f"<p>Your appointment on <strong>{html.escape(appt_date)}</strong> has been cancelled.</p>"
            f"<p><strong>Reason:</strong> {html.escape(reason)}</p>"
        )
        return text, _wrap_html(subject, body_html)

    if template == "staff_invitation":
        full_name = str(vars_dict.get("full_name", "Colleague"))
        hospital_name = str(vars_dict.get("hospital_name", "Hospital"))
        role = str(vars_dict.get("role", "Staff")).replace("_", " ")
        accept_url = str(vars_dict.get("accept_url", ""))
        text = (
            f"Hello {full_name},\n\n"
            f"You have been invited to join {hospital_name} on MediCloude as {role}.\n"
            f"Accept your single-use invitation here: {accept_url}\n\n"
            "— MediCloude Operations"
        )
        safe_url = html.escape(accept_url, quote=True)
        body_html = (
            f"<p>Hello <strong>{html.escape(full_name)}</strong>,</p>"
            f"<p>You have been invited to join <strong>{html.escape(hospital_name)}</strong> on MediCloude as "
            f"<strong>{html.escape(role)}</strong>.</p>"
            f'<p style="margin:24px 0;"><a href="{safe_url}" style="display:inline-block;padding:12px 22px;'
            f'background:#2563eb;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;">'
            f"Accept Staff Invitation</a></p>"
            f'<p style="font-size:12px;color:#64748b;word-break:break-all;">Direct link: {safe_url}</p>'
        )
        return text, _wrap_html(subject, body_html)

    otp_code = str(vars_dict.get("otp_code", "")).strip()
    expires_minutes = int(vars_dict.get("expires_minutes", 10))
    purpose = str(vars_dict.get("purpose", "EMAIL_VERIFY")).replace("_", " ").title()

    if template == "password_reset":
        code_line = f"\nYour password reset verification code is: {otp_code}\n" if otp_code else "\n"
        text = (
            "Hello,\n\n"
            "We received a request to reset your MediCloude password."
            f"{code_line}"
            f"This single-use code expires in {expires_minutes} minutes.\n\n"
            "— MediCloude Security"
        )
        otp_block = (
            f'<div style="margin:20px 0;padding:16px;border-radius:12px;background:#eff6ff;border:1px solid #bfdbfe;'
            f'text-align:center;font-size:28px;font-weight:700;letter-spacing:0.25em;color:#1d4ed8;">'
            f"{html.escape(otp_code)}</div>"
            if otp_code
            else ""
        )
        body_html = (
            "<p>Hello,</p>"
            "<p>We received a request to reset your MediCloude account password.</p>"
            f"{otp_block}"
            f"<p>This single-use verification code expires in <strong>{expires_minutes} minutes</strong>.</p>"
        )
        return text, _wrap_html(subject, body_html)

    code_line = f"\nYour verification code is: {otp_code}\n" if otp_code else "\n"
    text = (
        "Hello,\n\n"
        f"Use the following single-use code to complete your MediCloude {purpose}."
        f"{code_line}"
        f"This code expires in {expires_minutes} minutes.\n\n"
        "— MediCloude Security"
    )
    otp_block = (
        f'<div style="margin:20px 0;padding:16px;border-radius:12px;background:#eff6ff;border:1px solid #bfdbfe;'
        f'text-align:center;font-size:28px;font-weight:700;letter-spacing:0.25em;color:#1d4ed8;">'
        f"{html.escape(otp_code)}</div>"
        if otp_code
        else ""
    )
    body_html = (
        "<p>Hello,</p>"
        f"<p>Use the following single-use code to complete your MediCloude <strong>{html.escape(purpose)}</strong>.</p>"
        f"{otp_block}"
        f"<p>This code expires in <strong>{expires_minutes} minutes</strong>.</p>"
    )
    return text, _wrap_html(subject, body_html)
