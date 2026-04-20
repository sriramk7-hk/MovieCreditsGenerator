import type { Metadata } from 'next';
import './globals.css';
import { fontVariables } from '@/lib/fonts';
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

export const metadata: Metadata = {
  title: 'CineCredit — AI-Powered Movie Credits Generator',
  description: 'Generate stunning, perfectly formatted movie credits in minutes. AI-powered ingestion, real-time virtualized editor, and distributed video rendering.',
  keywords: ['movie credits', 'film credits', 'AI credits generator', 'Remotion', 'post-production'],
  openGraph: {
    title: 'CineCredit — AI-Powered Movie Credits Generator',
    description: 'From crew list to cinema-ready credits in minutes.',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={cn("font-sans", geist.variable)}>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body className={fontVariables}>{children}</body>
    </html>
  );
}
