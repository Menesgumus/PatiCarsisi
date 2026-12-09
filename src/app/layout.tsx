import type { Metadata, Viewport } from 'next';
import { AssetProvider } from '@/components/ui/AssetProvider';
import { scanAvailableAssets } from '@/lib/asset-scanner';
import './globals.css';

export const metadata: Metadata = {
  title: 'Pati Çarşısı — Mönes & Pril Edition',
  description:
    'İki kişilik, zar mekanikli, masalsı ekonomik strateji ve dijital kutu oyunu.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const availableAssets = scanAvailableAssets();

  return (
    <html lang="tr">
      <body className="min-h-[100dvh] bg-[#F7F0E3] text-[#3E3025]">
        <AssetProvider availableAssets={availableAssets}>{children}</AssetProvider>
      </body>
    </html>
  );
}
