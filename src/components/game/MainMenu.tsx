'use client';

import { BookOpen, Play, RotateCcw, Settings, Sparkles } from 'lucide-react';
import { GameAssetImage } from '../ui/GameAssetImage';
import { GameButton } from '../ui/GameButton';
import { ParchmentCard } from '../ui/ParchmentCard';

export function MainMenu({
  hasResumableSave,
  onNewGame,
  onResumeGame,
  onOpenHowToPlay,
  onOpenSettings,
}: {
  hasResumableSave: boolean;
  onNewGame: () => void;
  onResumeGame: () => void;
  onOpenHowToPlay: () => void;
  onOpenSettings: () => void;
}) {
  return (
    <main
      data-testid="main-menu"
      className="storybook-surface flex min-h-[100dvh] w-full flex-col items-center justify-center px-3 py-4 sm:px-6 sm:py-6"
    >
      <h1 className="sr-only">Pati Çarşısı — Mönes &amp; Pril Edition</h1>

      <ParchmentCard className="wood-frame grid w-full max-w-4xl items-center gap-5 bg-[#FFFBF2] p-4 sm:p-6 md:grid-cols-[1.08fr_0.92fr] md:gap-7 md:p-8">
        {/* Hero Board Center Artwork */}
        <div className="relative mx-auto w-full max-w-[260px] sm:max-w-[340px] md:max-w-none">
          <div className="aspect-[726/695] w-full overflow-hidden rounded-2xl border-2 border-[#B88D49] bg-[#F7F0E3] shadow-lg">
            <GameAssetImage
              target={{ kind: 'board-center' }}
              alt="Pati Çarşısı Oyun Tahtası Merkezi"
              priority
              className="object-cover"
            />
          </div>
        </div>

        {/* Title Crest & Primary Menu Actions */}
        <div className="flex flex-col items-center gap-4 text-center md:items-stretch">
          <div className="flex flex-col items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D8BE94] bg-[#F7F0E3] px-3.5 py-1 text-xs font-bold tracking-wide text-[#7C5920] shadow-xs">
              <Sparkles className="h-3.5 w-3.5 text-[#B88D49]" />
              Mönes &amp; Pril Edition
            </span>

            <p className="max-w-xs text-sm leading-relaxed text-[#5B493A]">
              İki kişilik masalsı dijital kutu oyunu. Zarını at, çarşıda ilerle ve
              dükkânını büyüt!
            </p>
          </div>

          <div className="flex w-full flex-col gap-2.5 sm:gap-3">
            <GameButton
              variant="gold"
              size="lg"
              onClick={onNewGame}
              data-testid="menu-new-game"
              className="w-full py-3.5 text-base shadow-md"
            >
              <Play className="h-5 w-5" />
              Yeni Oyun
            </GameButton>

            <GameButton
              variant="mones"
              size="lg"
              disabled={!hasResumableSave}
              onClick={onResumeGame}
              data-testid="menu-continue-game"
              className="w-full"
            >
              <RotateCcw className="h-5 w-5" />
              Devam Et
            </GameButton>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <GameButton
                variant="cream"
                size="md"
                onClick={onOpenHowToPlay}
                data-testid="menu-how-to-play"
                className="w-full"
              >
                <BookOpen className="h-4 w-4 text-[#93683F]" />
                Nasıl Oynanır?
              </GameButton>

              <GameButton
                variant="cream"
                size="md"
                onClick={onOpenSettings}
                data-testid="menu-settings"
                className="w-full"
              >
                <Settings className="h-4 w-4 text-[#93683F]" />
                Ayarlar
              </GameButton>
            </div>
          </div>

          <p className="text-xs font-medium text-[#8A7662]">
            Aynı cihazda sırayla oynanan iki kişilik kutu oyunu
          </p>
        </div>
      </ParchmentCard>
    </main>
  );
}
