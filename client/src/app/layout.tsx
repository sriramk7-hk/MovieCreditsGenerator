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
