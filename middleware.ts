import { NextResponse } from 'next/server';

// Links from the retired Autumn8 Field app (job tracking, crew app, onboarding, API).
// They get an honest "service ended" page with HTTP 410, not the studio home.
const GONE_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>This service has ended | Autumn8</title><link rel="icon" href="/icon.svg" type="image/svg+xml"><style>html,body{margin:0;background:#195F47;color:#f9f7e9;font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}main{max-width:560px;margin:0 auto;padding:18vh 20px 40px}h1{font-size:28px;line-height:1.2;margin:0 0 12px}p{margin:0 0 12px;color:#e2f2ea}a{color:#dbea55}</style></head><body><main><h1>This service has ended</h1><p>Autumn8 Field, the job tracking and crew app this link belonged to, is no longer running. Nothing here can be viewed or changed.</p><p><a href="/">Go to Autumn8 Studios</a></p></main></body></html>`;

export function middleware(req: Request) {
  const isApi = new URL(req.url).pathname.startsWith('/api/');
  if (isApi) {
    return NextResponse.json({ error: 'gone', message: 'This service has ended.' }, { status: 410 });
  }
  return new NextResponse(GONE_HTML, {
    status: 410,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' },
  });
}

export const config = {
  matcher: ['/track/:path*', '/job-complete/:path*', '/crew', '/crew/:path*', '/welcome', '/welcome/:path*', '/api/:path*'],
};
