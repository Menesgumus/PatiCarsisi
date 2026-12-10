'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Play } from 'lucide-react';
import { BUSINESSES } from '@/game-data/businesses';
import { BUSINESS_ABILITIES_BY_BUSINESS_ID } from '@/game-data/business-abilities';
import { CHARACTERS } from '@/game-data/characters';
import { DEFAULT_PLAYER_NAMES } from '@/game-data/economy';
import { GAME_MODES } from '@/game-data/game-modes';
import { playGameSfx } from '@/lib/audio/game-audio-controller';
import { cn } from '@/lib/cn';
import type {
  BusinessId,
  CharacterId,
  GameModeId,
  GameSetupConfig,
  PlayerId,
} from '@/types';
import { GameAssetImage } from '../ui/GameAssetImage';
import { GameButton } from '../ui/GameButton';
import { ParchmentCard } from '../ui/ParchmentCard';

type SetupStep = 'mode' | 'characters' | 'businesses';

export function SetupWizard({
  onCancel,
  onStartGame,
}: {
  onCancel: () => void;
  onStartGame: (config: GameSetupConfig) => void;
}) {
  const [step, setStep] = useState<SetupStep>('mode');
  const [activeEditor, setActiveEditor] = useState<PlayerId>('mones');
  const [mode, setMode] = useState<GameModeId>('classic');
  const [monesName, setMonesName] = useState<string>(DEFAULT_PLAYER_NAMES.mones);
  const [prilName, setPrilName] = useState<string>(DEFAULT_PLAYER_NAMES.pril);

  const [monesChar, setMonesChar] = useState<CharacterId | null>(null);
  const [prilChar, setPrilChar] = useState<CharacterId | null>(null);
  const [monesBiz, setMonesBiz] = useState<BusinessId | null>(null);
  const [prilBiz, setPrilBiz] = useState<BusinessId | null>(null);

  const isCharactersComplete = monesChar !== null && prilChar !== null;
  const isBusinessesComplete = monesBiz !== null && prilBiz !== null;
  const canStart = isCharactersComplete && isBusinessesComplete;

  const displayNames: Record<PlayerId, string> = {
    mones: monesName.trim() || DEFAULT_PLAYER_NAMES.mones,
    pril: prilName.trim() || DEFAULT_PLAYER_NAMES.pril,
  };

  const handleSelectCharacter = (id: CharacterId) => {
    const current = activeEditor === 'mones' ? monesChar : prilChar;
    if (current !== id) {
      playGameSfx('ui-select', { priority: 'low', cooldownMs: 120 });
    }
    if (activeEditor === 'mones') {
      setMonesChar(id);
      if (prilChar === null) setActiveEditor('pril');
    } else {
      setPrilChar(id);
    }
  };

  const handleSelectBusiness = (id: BusinessId) => {
    const current = activeEditor === 'mones' ? monesBiz : prilBiz;
    if (current !== id) {
      playGameSfx('ui-select', { priority: 'low', cooldownMs: 120 });
    }
    if (activeEditor === 'mones') {
      setMonesBiz(id);
      if (prilBiz === null) setActiveEditor('pril');
    } else {
      setPrilBiz(id);
    }
  };

  const handleStart = () => {
    if (!monesChar || !prilChar || !monesBiz || !prilBiz) return;
    onStartGame({
      mode,
      players: {
        mones: {
          name: displayNames.mones,
          characterId: monesChar,
          businessId: monesBiz,
        },
        pril: {
          name: displayNames.pril,
          characterId: prilChar,
          businessId: prilBiz,
        },
      },
    });
  };

  return (
    <main
      data-testid="setup-wizard"
      className="storybook-surface flex min-h-[100dvh] w-full flex-col items-center justify-center px-3 py-3 sm:px-5 sm:py-5"
    >
      <ParchmentCard className="wood-frame flex max-h-[95dvh] w-full max-w-6xl flex-col gap-3 overflow-hidden bg-[#FFFBF2] p-3.5 sm:gap-4 sm:p-5">
        {/* Header & Step Tabs */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-[#E5D4B7] pb-2.5">
          <div className="flex items-center gap-2.5">
            <GameButton variant="cream" size="sm" onClick={onCancel}>
              <ArrowLeft className="h-4 w-4" />
              Menü
            </GameButton>
            <div>
              <h1 className="font-display text-lg font-bold text-[#3E3025] sm:text-xl">
                Yeni Oyun Kurulumu
              </h1>
              <p className="text-xs text-[#6E5B4B]">
                Oyun uzunluğunu, kedini ve işletmeni seç.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-[#F3E9D6] p-1">
            {(
              [
                ['mode', '1. Oyun Modu'],
                ['characters', '2. Karakterler'],
                ['businesses', '3. İşletmeler'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                data-testid={`setup-tab-${id}`}
                disabled={id === 'businesses' && !isCharactersComplete}
                onClick={() => {
                  if (id === 'businesses' && !isCharactersComplete) return;
                  if (step !== id) {
                    playGameSfx('ui-select', { priority: 'low', cooldownMs: 120 });
                  }
                  setStep(id);
                }}
                className={cn(
                  'min-h-[38px] rounded-lg px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer sm:px-3 disabled:cursor-not-allowed disabled:opacity-50',
                  step === id
                    ? 'bg-[#FFFBF2] text-[#3E3025] shadow-sm'
                    : 'text-[#6E5B4B] hover:text-[#3E3025]',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Player Switcher for Steps 2 & 3 */}
        {(step === 'characters' || step === 'businesses') && (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5D4B7] bg-[#F7F0E3] px-3 py-2">
            <div className="flex items-center gap-2">
              {(['mones', 'pril'] as const).map((pid) => {
                const isEditing = activeEditor === pid;
                const chosen =
                  step === 'characters'
                    ? pid === 'mones'
                      ? monesChar
                      : prilChar
                    : pid === 'mones'
                      ? monesBiz
                      : prilBiz;

                return (
                  <button
                    key={pid}
                    type="button"
                    data-testid={`select-player-tab-${pid}`}
                    onClick={() => {
                      if (activeEditor !== pid) {
                        playGameSfx('ui-select', { priority: 'low', cooldownMs: 120 });
                      }
                      setActiveEditor(pid);
                    }}
                    className={cn(
                      'flex min-h-[42px] items-center gap-2 rounded-xl border-2 px-4 py-1.5 text-sm font-bold transition-all cursor-pointer',
                      isEditing
                        ? pid === 'mones'
                          ? 'border-[#395242] bg-[#51725D] text-[#FFFBF2] shadow-md'
                          : 'border-[#8D4F5C] bg-[#B46E7C] text-[#FFFBF2] shadow-md'
                        : 'border-[#D4BEA0] bg-[#FFFBF2] text-[#3E3025] hover:border-[#93683F]',
                    )}
                  >
                    <span>{displayNames[pid]}</span>
                    {chosen && <Check className="h-4 w-4" />}
                  </button>
                );
              })}
            </div>
            <p className="text-xs font-medium text-[#5B493A]">
              {step === 'characters'
                ? 'Tüm karakterler başlangıçta eşittir. Kartına dokunarak seçebilirsin.'
                : 'İşletme seçimi karakterden bağımsızdır.'}
            </p>
          </div>
        )}

        {/* Scrollable Step Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-0.5 py-1">
          {/* Step 1: Names & Game Mode */}
          {step === 'mode' && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 rounded-2xl border border-[#CFE0D5] bg-[#F3F8F5] p-3.5">
                  <span className="text-xs font-bold text-[#51725D]">
                    1. Oyuncu Adı (Yeşil)
                  </span>
                  <input
                    type="text"
                    maxLength={18}
                    value={monesName}
                    onChange={(e) => setMonesName(e.target.value)}
                    placeholder="Mönes"
                    className="min-h-[42px] rounded-xl border border-[#B9CEBF] bg-[#FFFBF2] px-3 text-sm font-semibold text-[#3E3025] focus:outline-2 focus:outline-[#51725D]"
                  />
                </label>

                <label className="flex flex-col gap-1.5 rounded-2xl border border-[#E7CDD3] bg-[#FAF2F4] p-3.5">
                  <span className="text-xs font-bold text-[#B46E7C]">
                    2. Oyuncu Adı (Pembe)
                  </span>
                  <input
                    type="text"
                    maxLength={18}
                    value={prilName}
                    onChange={(e) => setPrilName(e.target.value)}
                    placeholder="Pril"
                    className="min-h-[42px] rounded-xl border border-[#DCB4BD] bg-[#FFFBF2] px-3 text-sm font-semibold text-[#3E3025] focus:outline-2 focus:outline-[#B46E7C]"
                  />
                </label>
              </div>

              <div>
                <h2 className="font-display mb-2 text-base font-bold text-[#3E3025]">
                  Oyun Uzunluğu
                </h2>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {GAME_MODES.map((m) => {
                    const selected = mode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        data-testid={`mode-card-${m.id}`}
                        onClick={() => {
                          if (mode !== m.id) {
                            playGameSfx('ui-select', { priority: 'low', cooldownMs: 120 });
                          }
                          setMode(m.id);
                        }}
                        className={cn(
                          'flex flex-col items-start gap-1 rounded-2xl border-2 p-3.5 text-left transition-colors cursor-pointer',
                          selected
                            ? 'border-[#B88D49] bg-[#FDF5E4] shadow-sm'
                            : 'border-[#E2D0B3] bg-[#F7F0E3] hover:border-[#B88D49]/60',
                        )}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="font-display text-base font-bold text-[#3E3025]">
                            {m.title}
                          </span>
                          <span className="rounded-full bg-[#E8BC61]/30 px-2.5 py-0.5 text-xs font-bold text-[#7C5920]">
                            {m.subtitle}
                          </span>
                        </div>
                        <p className="text-xs text-[#6E5B4B]">{m.description}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Character Selection (Full Card Artwork, No Double Heavy Frame, No Repeated Name) */}
          {step === 'characters' && (
            <div
              data-testid="character-selection-grid"
              className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
            >
              {CHARACTERS.map((char) => {
                const pickedByMones = monesChar === char.id;
                const pickedByPril = prilChar === char.id;
                const isActivePick =
                  activeEditor === 'mones' ? pickedByMones : pickedByPril;
                const isOtherPick =
                  activeEditor === 'mones' ? pickedByPril : pickedByMones;

                return (
                  <button
                    key={char.id}
                    type="button"
                    data-testid={`character-card-${char.id}`}
                    aria-label={`${char.name} — ${char.visualIdentity}`}
                    aria-pressed={isActivePick}
                    onClick={() => handleSelectCharacter(char.id)}
                    className={cn(
                      'group relative flex flex-col items-center rounded-2xl p-1 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#B88D49]',
                      isActivePick &&
                        (activeEditor === 'mones'
                          ? '-translate-y-1 bg-[#51725D]/15 ring-3 ring-[#51725D] shadow-lg'
                          : '-translate-y-1 bg-[#B46E7C]/15 ring-3 ring-[#B46E7C] shadow-lg'),
                      !isActivePick &&
                        isOtherPick &&
                        (activeEditor === 'mones'
                          ? 'ring-2 ring-[#B46E7C]/70'
                          : 'ring-2 ring-[#51725D]/70'),
                      !isActivePick && !isOtherPick && 'hover:-translate-y-0.5',
                    )}
                  >
                    <div className="aspect-[401/541] w-full overflow-hidden rounded-xl">
                      <GameAssetImage
                        target={{ kind: 'character-card', id: char.id }}
                        alt={`${char.name} karakter kartı`}
                        priority
                      />
                    </div>

                    {/* Crisp player selection badges without duplicating the printed name */}
                    <div className="mt-1.5 flex min-h-[22px] flex-wrap items-center justify-center gap-1">
                      {pickedByMones && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#51725D] px-2 py-0.5 text-[11px] font-bold text-[#FFFBF2] shadow-xs">
                          <Check className="h-3 w-3" />
                          {displayNames.mones}
                        </span>
                      )}
                      {pickedByPril && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#B46E7C] px-2 py-0.5 text-[11px] font-bold text-[#FFFBF2] shadow-xs">
                          <Check className="h-3 w-3" />
                          {displayNames.pril}
                        </span>
                      )}
                      {!pickedByMones && !pickedByPril && (
                        <span className="text-[11px] font-medium text-[#7B6754]">
                          {char.visualIdentity}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Step 3: Business Selection (Full Card Artwork, Readable Info, No Active Ability Pretense) */}
          {step === 'businesses' && (
            <div
              data-testid="business-selection-grid"
              className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
            >
              {BUSINESSES.map((biz) => {
                const pickedByMones = monesBiz === biz.id;
                const pickedByPril = prilBiz === biz.id;
                const isActivePick =
                  activeEditor === 'mones' ? pickedByMones : pickedByPril;
                const isOtherPick =
                  activeEditor === 'mones' ? pickedByPril : pickedByMones;

                return (
                  <button
                    key={biz.id}
                    type="button"
                    data-testid={`business-card-${biz.id}`}
                    aria-label={`${biz.name} — ${biz.description}`}
                    aria-pressed={isActivePick}
                    onClick={() => handleSelectBusiness(biz.id)}
                    className={cn(
                      'flex flex-col items-center rounded-2xl p-1.5 text-center transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#B88D49]',
                      isActivePick &&
                        (activeEditor === 'mones'
                          ? '-translate-y-1 bg-[#51725D]/12 ring-3 ring-[#51725D] shadow-lg'
                          : '-translate-y-1 bg-[#B46E7C]/12 ring-3 ring-[#B46E7C] shadow-lg'),
                      !isActivePick &&
                        isOtherPick &&
                        (activeEditor === 'mones'
                          ? 'ring-2 ring-[#B46E7C]/70'
                          : 'ring-2 ring-[#51725D]/70'),
                      !isActivePick && !isOtherPick && 'hover:-translate-y-0.5',
                    )}
                  >
                    <div className="aspect-[401/541] w-full overflow-hidden rounded-xl">
                      <GameAssetImage
                        target={{ kind: 'business-card', id: biz.id }}
                        alt={`${biz.name} işletme kartı`}
                        priority
                      />
                    </div>

                    <div className="mt-1.5 flex w-full flex-col items-center gap-1 px-0.5">
                      <div className="flex min-h-[22px] flex-wrap items-center justify-center gap-1">
                        {pickedByMones && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#51725D] px-2 py-0.5 text-[11px] font-bold text-[#FFFBF2]">
                            <Check className="h-3 w-3" />
                            {displayNames.mones}
                          </span>
                        )}
                        {pickedByPril && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#B46E7C] px-2 py-0.5 text-[11px] font-bold text-[#FFFBF2]">
                            <Check className="h-3 w-3" />
                            {displayNames.pril}
                          </span>
                        )}
                      </div>

                      <p className="line-clamp-2 rounded-lg border border-[#E5D4B7]/70 bg-[#F7F0E3]/85 px-1.5 py-1 text-[11px] font-medium leading-snug text-[#4A3A2D]">
                        {biz.description}
                      </p>

                    {(() => {
                      const ability = BUSINESS_ABILITIES_BY_BUSINESS_ID[biz.id];
                      return (
                        <div className="flex flex-col items-center gap-1 pt-0.5">
                          <div className="flex flex-wrap items-center justify-center gap-1">
                            <span className="text-[11px] font-bold text-[#6D4B2B]">
                              {ability.name}
                            </span>
                            <span className="rounded-full bg-[#EFE3CE] px-2 py-0.5 text-[10px] font-bold text-[#7C5920]">
                              Maçta 1 kez
                            </span>
                          </div>
                          <span className="rounded-full bg-[#D3EEDB] px-2 py-0.5 text-[10px] font-bold text-[#245234]">
                            {ability.shortEffectLabel}
                          </span>
                        </div>
                      );
                    })()}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Always-accessible Sticky Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-t border-[#E5D4B7] pt-2.5 pb-safe">
          <p data-testid="setup-footer-guidance" className="text-xs font-medium text-[#5B493A]">
            {step === 'mode'
              ? 'Oyun uzunluğunu ve oyuncu adlarını belirleyin, ardından karakter seçimine geçin.'
              : step === 'characters'
                ? !isCharactersComplete
                  ? 'Devam etmek için iki oyuncu için de karakter seçin.'
                  : 'Karakter seçimi tamam! İşletme seçimine geçebilirsiniz.'
                : !isBusinessesComplete
                  ? 'Başlamak için iki oyuncu için de işletme seçin.'
                  : 'Tüm seçimler hazır! Başlangıç zarına geçebilirsiniz.'}
          </p>

          <div className="flex items-center gap-2">
            {step === 'mode' && (
              <GameButton
                variant="wood"
                onClick={() => {
                  playGameSfx('ui-confirm', { priority: 'low', cooldownMs: 180 });
                  setStep('characters');
                }}
                data-testid="setup-next-to-characters"
              >
                Karakter Seçimine Geç
                <ArrowRight className="h-4 w-4" />
              </GameButton>
            )}

            {step === 'characters' && (
              <>
                <GameButton
                  variant="cream"
                  onClick={() => {
                    playGameSfx('ui-back', { priority: 'low', cooldownMs: 140 });
                    setStep('mode');
                  }}
                >
                  Geri
                </GameButton>
                <GameButton
                  variant="wood"
                  disabled={!isCharactersComplete}
                  onClick={() => {
                    playGameSfx('ui-confirm', { priority: 'low', cooldownMs: 180 });
                    setActiveEditor('mones');
                    setStep('businesses');
                  }}
                  data-testid="setup-next-to-businesses"
                >
                  İşletme Seçimine Geç
                  <ArrowRight className="h-4 w-4" />
                </GameButton>
              </>
            )}

            {step === 'businesses' && (
              <>
                <GameButton
                  variant="cream"
                  onClick={() => {
                    playGameSfx('ui-back', { priority: 'low', cooldownMs: 140 });
                    setStep('characters');
                  }}
                >
                  Geri
                </GameButton>
                <GameButton
                  variant="gold"
                  disabled={!canStart}
                  onClick={handleStart}
                  data-testid="setup-start-game"
                >
                  <Play className="h-4 w-4" />
                  Başlangıç Zarına Geç
                </GameButton>
              </>
            )}
          </div>
        </div>
      </ParchmentCard>
    </main>
  );
}
