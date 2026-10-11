<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: Arial, sans-serif; background: #f5f6fa; margin: 0; padding: 20px; }
    .container { max-width: 560px; margin: 0 auto; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 12px rgba(0,0,0,0.08); }
    .header { background: linear-gradient(135deg, #1a1a2e, #0f3460); padding: 32px 36px; text-align: center; }
    .logo { font-size: 32px; }
    .logo-text { color: #fff; font-size: 24px; font-weight: 700; margin-top: 8px; }
    .badge { background: rgba(255,255,255,0.15); color: #fff; font-size: 12px; padding: 4px 12px; border-radius: 20px; display: inline-block; margin-top: 8px; }
    .body { padding: 36px; }
    .greeting { font-size: 18px; font-weight: 600; color: #1a1a2e; margin-bottom: 12px; }
    .text { font-size: 14px; color: #555; line-height: 1.7; margin-bottom: 16px; }
    .credentials-box { background: #f8f9fc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px; margin: 20px 0; }
    .cred-label { font-size: 12px; color: #888; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px; }
    .cred-value { font-size: 15px; font-weight: 600; color: #1a1a2e; margin-bottom: 14px; word-break: break-all; }
    .warning { background: #fff8e1; border-left: 3px solid #f59e0b; padding: 12px 16px; border-radius: 4px; font-size: 13px; color: #856404; margin: 16px 0; }
    .btn { display: inline-block; padding: 12px 28px; background: linear-gradient(135deg, #0f3460, #1a1a2e); color: #fff; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px; margin: 16px 0; }
    .footer { background: #f5f6fa; padding: 20px 36px; text-align: center; font-size: 12px; color: #aaa; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="logo">💳</div>
      <div class="logo-text">SoloPay</div>
      <div class="badge">🏦 Bank Officer Account</div>
    </div>
    <div class="body">
      <div class="greeting">Hello {{ $officerName }},</div>
      <p class="text">
        A SoloPay Bank Officer account has been created for you by the SoloPay administrator. You can use this account to review, approve, and reject company payroll submissions.
      </p>

      <div class="credentials-box">
        <div class="cred-label">Email Address</div>
        <div class="cred-value">{{ $email }}</div>
        <div class="cred-label">Temporary Password</div>
        <div class="cred-value">{{ $tempPassword }}</div>
      </div>

      <div class="warning">
        ⚠️ This is a temporary password. You will be required to change it when you first log in. Keep your credentials secure — do not share them with anyone.
      </div>

      <p class="text">Click the button below to log in to your account:</p>
      <a href="{{ $loginUrl }}" class="btn">Login to SoloPay →</a>

      <p class="text" style="margin-top:20px; font-size:13px; color:#888;">
        If you did not expect this email, please contact the SoloPay administrator immediately.
      </p>
    </div>
    <div class="footer">
      © {{ date('Y') }} SoloPay — Digital Payroll Platform
    </div>
  </div>
</body>
</html>
