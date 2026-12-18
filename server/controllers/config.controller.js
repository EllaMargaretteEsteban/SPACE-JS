export function show(req, res) {
  res.json({
    ok: true,
    data: {
      app_name: process.env.APP_NAME || 'SPACE',
      timezone: 'Asia/Manila',
      time_grid: { step_minutes: 15, from: '07:00', to: '22:00' },
      auth: { email_sign_in: true, google_ready: false },
    },
    meta: {},
  });
}
