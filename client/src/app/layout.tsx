import type { Metadata } from 'next';
import './globals.css';
import { fontVariables } from '@/lib/fonts';
import { cn } from "@/lib/utils";
import { GoogleAnalytics } from '@next/third-parties/google';

export const metadata: Metadata = {
  title: 'CineQList — AI-Powered Movie Credits Generator',
  description: 'Generate stunning, perfectly formatted movie credits in minutes. AI-powered ingestion, real-time virtualized editor, and distributed video rendering.',
  keywords: ['movie credits', 'film credits', 'AI credits generator', 'Remotion', 'post-production'],
  openGraph: {
    title: 'CineQList — AI-Powered Movie Credits Generator',
    description: 'From crew list to cinema-ready credits in minutes.',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={cn("font-sans", fontVariables)}>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* Multi-script fonts used by HeroMultiscriptRow + templates opting into scriptFonts.
            Loaded here (not via globals.css @import) so Tailwind v4's PostCSS pipeline
            doesn't push the @import below other rules and break CSS spec order. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+Tamil:wght@400;500;700&family=Noto+Sans+Telugu:wght@400;500;700&family=Noto+Sans+Devanagari:wght@400;500;700&family=Noto+Sans+JP:wght@400;500;700&family=Noto+Sans+KR:wght@400;500;700&family=Noto+Sans+SC:wght@400;500;700&family=Noto+Sans+Arabic:wght@400;500;700&display=swap"
        />
      </head>
      <body>
        {children}
        {process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID && (
          <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID} />
        )}
      </body>
    </html>
  );
}
