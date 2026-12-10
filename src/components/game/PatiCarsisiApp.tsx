'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useHasHydrated } from '@/hooks/use-hydrated';
import {
  mountGameAudio,
  playGameSfx,
  syncGameMusicScene,
} from '@/lib/audio/game-audio-controller';
import { resolveMusicScene } from '@/lib/audio/music-scene';
import { useGameStore } from '@/stores/use-game-store';
import { useSettingsStore } from '@/stores/use-settings-store';
import { GameButton } from '../ui/GameButton';
import { GameModal } from '../ui/GameModal';
import { GameScreen } from './GameScreen';
import { HowToPlayModal } from './HowToPlayModal';
import { MainMenu } from './MainMenu';
import { SettingsModal } from './SettingsModal';
import { SetupWizard } from './SetupWizard';

export function PatiCarsisiApp() {
  const mounted = useHasHydrated();

  const screen = useGameStore((s) => s.screen);
  const gameState = useGameStore((s) => s.gameState);
  const hasResumableSave = useGameStore((s) => s.hasResumableSave);
  const saveError = useGameStore((s) => s.saveError);
  const storageNotice = useGameStore((s) => s.storageNotice);
  const multiTabConflict = useGameStore((s) => s.multiTabConflict);
  const hydrateFromStorage = useGameStore((s) => s.hydrateFromStorage);
  const openMenu = useGameStore((s) => s.openMenu);
  const openSetup = useGameStore((s) => s.openSetup);
  const startNewGame = useGameStore((s) => s.startNewGame);
  const resumeSavedGame = useGameStore((s) => s.resumeSavedGame);
  const clearSavedData = useGameStore((s) => s.clearSavedData);
  const syncFromExternalTab = useGameStore((s) => s.syncFromExternalTab);
  const dismissSaveError = useGameStore((s) => s.dismissSaveError);
  const dismissStorageNotice = useGameStore((s) => s.dismissStorageNotice);

  const hydrateSettings = useSettingsStore((s) => s.hydrateSettings);

  const [howToPlayOpen, setHowToPlayOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [overwriteConfirmOpen, setOverwriteConfirmOpen] = useState(false);

  const gamePhase = gameState?.phase ?? null;

  useEffect(() => {
    hydrateSettings();
    const cleanup = hydrateFromStorage();
    const cleanupAudio = mountGameAudio();
    const initialState = useGameStore.getState();
    syncGameMusicScene(resolveMusicScene(initialState.screen, initialState.gameState));
    return () => {
      cleanupAudio();
      cleanup();
    };
  }, [hydrateFromStorage, hydrateSettings]);

  useEffect(() => {
    if (!mounted) return;
    syncGameMusicScene(resolveMusicScene(screen, gamePhase ? { phase: gamePhase } : null));
  }, [mounted, screen, gamePhase]);

  const handleRequestNewGame = () => {
    playGameSfx('ui-click', { priority: 'low' });
    if (hasResumableSave) {
      setOverwriteConfirmOpen(true);
      return;
    }
    openSetup();
  };

  if (!mounted) {
    return (
      <main className="storybook-surface flex min-h-[100dvh] w-full items-center justify-center">
        <div className="card-parchment rounded-2xl px-6 py-4 text-sm font-semibold text-[#6E5B4B]">
          Pati Çarşısı hazırlanıyor...
        </div>
      </main>
    );
  }

  return (
    <div className="relative min-h-[100dvh] w-full">
      {/* Global non-blocking storage / multi-tab warnings */}
      {(saveError || storageNotice) && (
        <div
          role="status"
          className="fixed bottom-3 left-1/2 z-[60] flex w-[92%] max-w-lg -translate-x-1/2 items-center justify-between gap-2 rounded-2xl border border-[#C77D8A] bg-[#FFF6F7] px-3.5 py-2.5 text-xs font-medium text-[#7A3440] shadow-lg"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{saveError ?? storageNotice}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {multiTabConflict && (
              <GameButton
                variant="gold"
                size="sm"
                onClick={syncFromExternalTab}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Yükle
              </GameButton>
            )}
            <GameButton
              variant="cream"
              size="sm"
              onClick={() => {
                if (saveError) dismissSaveError();
                if (storageNotice) dismissStorageNotice();
              }}
            >
              Tamam
            </GameButton>
          </div>
        </div>
      )}

      {screen === 'menu' && (
        <MainMenu
          hasResumableSave={hasResumableSave}
          onNewGame={handleRequestNewGame}
          onResumeGame={() => {
            playGameSfx('ui-confirm', { priority: 'low', cooldownMs: 180 });
            resumeSavedGame();
          }}
          onOpenHowToPlay={() => {
            playGameSfx('ui-click', { priority: 'low' });
            setHowToPlayOpen(true);
          }}
          onOpenSettings={() => {
            playGameSfx('ui-click', { priority: 'low' });
            setSettingsOpen(true);
          }}
        />
      )}

      {screen === 'setup' && (
        <SetupWizard
          onCancel={() => {
            playGameSfx('ui-back', { priority: 'low', cooldownMs: 140 });
            openMenu();
          }}
          onStartGame={(config) => {
            playGameSfx('ui-confirm', { priority: 'low', cooldownMs: 180 });
            startNewGame(config);
          }}
        />
      )}

      {screen === 'playing' && (
        <GameScreen
          onOpenHowToPlay={() => {
            playGameSfx('ui-click', { priority: 'low' });
            setHowToPlayOpen(true);
          }}
          onOpenSettings={() => {
            playGameSfx('ui-click', { priority: 'low' });
            setSettingsOpen(true);
          }}
          onReturnMenu={() => {
            playGameSfx('ui-back', { priority: 'low', cooldownMs: 140 });
            openMenu();
          }}
          onStartNewGameFromOver={() => {
            playGameSfx('ui-click', { priority: 'low' });
            openSetup();
          }}
        />
      )}

      <HowToPlayModal
        open={howToPlayOpen}
        onClose={() => {
          playGameSfx('ui-back', { priority: 'low', cooldownMs: 140 });
          setHowToPlayOpen(false);
        }}
      />

      <SettingsModal
        open={settingsOpen}
        hasSavedGame={gameState !== null}
        onClearSavedGame={() => {
          playGameSfx('ui-confirm', { priority: 'low', cooldownMs: 180 });
          clearSavedData();
          openMenu();
        }}
        onClose={() => {
          playGameSfx('ui-back', { priority: 'low', cooldownMs: 140 });
          setSettingsOpen(false);
        }}
      />

      <GameModal
        open={overwriteConfirmOpen}
        onClose={() => {
          playGameSfx('ui-back', { priority: 'low', cooldownMs: 140 });
          setOverwriteConfirmOpen(false);
        }}
        title="Aktif Oyun Bulundu"
        subtitle="Yeni oyun başlatma onayı"
        maxWidthClass="max-w-md"
        footer={
          <div className="flex justify-end gap-2">
            <GameButton
              variant="cream"
              onClick={() => {
                playGameSfx('ui-back', { priority: 'low', cooldownMs: 140 });
                setOverwriteConfirmOpen(false);
              }}
            >
              Vazgeç
            </GameButton>
            <GameButton
              variant="danger"
              data-testid="confirm-overwrite-new-game"
              onClick={() => {
                playGameSfx('ui-confirm', { priority: 'low', cooldownMs: 180 });
                setOverwriteConfirmOpen(false);
                openSetup();
              }}
            >
              Evet, Yeni Oyun Kur
            </GameButton>
          </div>
        }
      >
        <p className="text-sm text-[#3E3025]">
          Devam eden kayıtlı bir oyununuz var. Yeni bir oyun başlatırsanız mevcut
          kayıt yeni oyun başladığında silinecektir. Devam etmek istiyor musunuz?
        </p>
      </GameModal>
    </div>
  );
}
