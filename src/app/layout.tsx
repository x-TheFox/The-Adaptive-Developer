import type { Metadata, Viewport } from 'next';
import { Geist, JetBrains_Mono, Space_Grotesk } from 'next/font/google';
import './globals.css';

import { NextSSRPlugin } from '@uploadthing/react/next-ssr-plugin';
import { extractRouterConfig } from 'uploadthing/server';
import { ourFileRouter } from '@/app/api/uploadthing/core';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';

import { QueryProvider } from '@/components/providers/QueryProvider';
import { PersonaProvider } from '@/hooks/usePersona';
import { ExperienceShell } from '@/components/navigation/ExperienceShell';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
  display: 'swap',
});

const geist = Geist({
  subsets: ['latin'],
  variable: '--font-geist-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Sam Adrian | Adaptive Systems & Full-Stack Engineering',
  description:
    'Editorial-technical portfolio adapting layout, WebGL shaders, and scroll physics to each visitor perspective.',
  keywords: [
    'Sam Adrian',
    'full-stack engineer',
    'systems architecture',
    'AI engineering',
    'Next.js',
    'WebGL',
  ],
  authors: [{ name: 'Sam Adrian' }],
  openGraph: {
    title: 'Sam Adrian | Adaptive Portfolio',
    description:
      'Systems engineering, applied AI, and interactive WebGL architecture.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Sam Adrian | Adaptive Portfolio',
    description:
      'Systems engineering, applied AI, and interactive WebGL architecture.',
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: '/favicon.ico',
    shortcut: '/favicon.ico',
    apple: '/favicon.ico',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#07070a',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const chatEnabled = process.env.NEXT_PUBLIC_CHAT_ENABLED === 'true';
  const isVercelRuntime = process.env.VERCEL === '1';

  return (
    <html
      lang="en"
      data-persona="curious"
      className="dark"
      suppressHydrationWarning
    >
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css"
          crossOrigin="anonymous"
        />
      </head>
      <body
        className={`${spaceGrotesk.variable} ${geist.variable} ${jetbrainsMono.variable} min-h-screen bg-[#07070a] font-sans text-[#f4f4f6] antialiased`}
      >
        <NextSSRPlugin routerConfig={extractRouterConfig(ourFileRouter)} />
        <QueryProvider>
          <PersonaProvider>
            <ExperienceShell chatEnabled={chatEnabled}>{children}</ExperienceShell>
          </PersonaProvider>
        </QueryProvider>
        {isVercelRuntime && (
          <>
            <SpeedInsights />
            <Analytics />
          </>
        )}
      </body>
    </html>
  );
}
