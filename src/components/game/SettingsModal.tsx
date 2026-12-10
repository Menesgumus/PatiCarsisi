'use client';

import { useState } from 'react';
import { ChevronDown, Music, Sparkles, Trash2, Volume2, type LucideIcon } from 'lucide-react';
import { playGameSfx } from '@/lib/audio/game-audio-controller';
import { useSettingsStore } from '@/stores/use-settings-store';
import { GameButton } from '../ui/GameButton';
import { GameModal } from '../ui/GameModal';

function AudioSetting({
  title, description, volumeLabel, Icon, enabled, volume, onEnabled, onVolume,
}: {
  title: string;
  description: string;
  volumeLabel: string;
  Icon: LucideIcon;
  enabled: boolean;
  volume: number;
  onEnabled: (enabled: boolean) => void;
  onVolume: (volume: number) => void;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-[#E5D4B7] bg-[#F7F0E3] px-3.5 py-2">
      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Icon className="h-5 w-5 shrink-0 text-[#93683F]" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#3E3025]">{title}</p>
            <p className="text-xs text-[#6E5B4B]">{description}</p>
          </div>
        </div>
        <input
          type="checkbox"
          aria-label={title}
          checked={enabled}
          onChange={(event) => onEnabled(event.currentTarget.checked)}
          className="h-5 w-5 shrink-0 accent-[#51725D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#51725D]"
        />
      </label>
      <label className="flex min-h-11 items-center gap-3 has-disabled:opacity-55">
        <span className="sr-only">{volumeLabel}</span>
        <input
          type="range"
          min="0"
          max="100"
          value={volume}
          disabled={!enabled}
          onChange={(event) => onVolume(event.currentTarget.valueAsNumber)}
          className="h-11 min-w-0 flex-1 cursor-pointer rounded-lg accent-[#51725D] focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#51725D] disabled:cursor-default"
        />
        <span aria-hidden="true" className="w-10 shrink-0 text-right text-xs font-semibold tabular-nums text-[#5C503D]">
          {volume}%
        </span>
      </label>
    </div>
  );
}

export function SettingsModal({
  open,
  hasSavedGame,
  onClearSavedGame,
  onClose,
}: {
  open: boolean;
  hasSavedGame: boolean;
  onClearSavedGame: () => void;
  onClose: () => void;
}) {
  const musicEnabled = useSettingsStore((s) => s.musicEnabled);
  const sfxEnabled = useSettingsStore((s) => s.sfxEnabled);
  const animationsEnabled = useSettingsStore((s) => s.animationsEnabled);
  const musicVolume = useSettingsStore((s) => s.musicVolume);
  const sfxVolume = useSettingsStore((s) => s.sfxVolume);
  const settingsError = useSettingsStore((s) => s.settingsError);
  const setMusicEnabled = useSettingsStore((s) => s.setMusicEnabled);
  const setSfxEnabled = useSettingsStore((s) => s.setSfxEnabled);
  const setAnimationsEnabled = useSettingsStore((s) => s.setAnimationsEnabled);
  const setMusicVolume = useSettingsStore((s) => s.setMusicVolume);
  const setSfxVolume = useSettingsStore((s) => s.setSfxVolume);
  const resetSettings = useSettingsStore((s) => s.resetSettings);

  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <GameModal
      open={open}
      onClose={() => {
        setConfirmClear(false);
        onClose();
      }}
      title="Ayarlar"
      subtitle="Ses, animasyon ve kayıt tercihleri"
      maxWidthClass="max-w-md"
      containScroll
      footer={
        <div className="flex justify-end">
          <GameButton
            variant="wood"
            onClick={() => {
              setConfirmClear(false);
              onClose();
            }}
          >
            Tamam
          </GameButton>
        </div>
      }
    >
      <div className="space-y-3">
        {settingsError && (
          <p className="rounded-xl border border-[#E2B5BD] bg-[#FDF2F4] px-3 py-2 text-xs font-medium text-[#8C4956]">
            {settingsError}
          </p>
        )}

        <AudioSetting
          title="Müzik"
          description="Arka plan melodileri"
          volumeLabel="Müzik ses seviyesi"
          Icon={Music}
          enabled={musicEnabled}
          volume={musicVolume}
          onEnabled={setMusicEnabled}
          onVolume={setMusicVolume}
        />
        <AudioSetting
          title="Ses Efektleri"
          description="Zar, taş hareketi ve işlem sesleri"
          volumeLabel="Efekt ses seviyesi"
          Icon={Volume2}
          enabled={sfxEnabled}
          volume={sfxVolume}
          onEnabled={setSfxEnabled}
          onVolume={setSfxVolume}
        />

        <label className="flex min-h-[52px] items-center justify-between gap-3 rounded-xl border border-[#E5D4B7] bg-[#F7F0E3] px-3.5 py-2.5 cursor-pointer">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-[#B88D49]" />
            <div>
              <p className="text-sm font-semibold text-[#3E3025]">Animasyonlar</p>
              <p className="text-xs text-[#6E5B4B]">
                Kapatıldığında zar ve piyonlar anında ilerler
              </p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={animationsEnabled}
            onChange={(e) => setAnimationsEnabled(e.target.checked)}
            className="h-5 w-5 accent-[#51725D]"
          />
        </label>

        <GameButton
          variant="cream"
          size="sm"
          onClick={() => {
            resetSettings();
            playGameSfx('ui-select', { priority: 'low', cooldownMs: 120 });
          }}
        >
          Ayarları Varsayılana Döndür
        </GameButton>

        <details
          data-testid="audio-credits-details"
          className="group min-w-0 rounded-xl border border-[#E5D4B7] bg-[#F7F0E3] px-3.5 py-2 text-xs text-[#5B493A]"
        >
          <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-2 font-semibold text-[#3E3025] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#51725D] [&::-webkit-details-marker]:hidden">
            <span>Ses Kaynakları ve Atıflar</span>
            <ChevronDown
              className="h-4 w-4 shrink-0 text-[#7A6552] transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <div className="mt-2 space-y-2 border-t border-[#E5D4B7] pt-2 leading-relaxed break-words">
            <p>
              <strong className="text-[#3E3025]">Oculus Audio Pack 01 (CC BY 4.0):</strong>{' '}
              “Oculus Audio Pack 01” by Oculus VR, LLC, licensed under{' '}
              <a
                href="https://creativecommons.org/licenses/by/4.0/"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-[#245234] underline underline-offset-2"
              >
                CC BY 4.0
              </a>
              .{' '}
              <a
                href="https://developers.meta.com/vr/downloads/package/oculus-audio-pack-1/"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-[#7C5920] underline underline-offset-2"
              >
                Kaynak
              </a>
              . Seçilen 7 efekt yeniden adlandırıldı, 44,1 kHz mono PCM WAV biçimine
              dönüştürüldü, kırpıldı ve kısa fade ile seviye düzenlemesi uygulandı.
            </p>
            <p>
              <strong className="text-[#3E3025]">Kenney (CC0 1.0):</strong> 23 ses efekti
              (Interface Sounds, Casino Audio, Impact Sounds, Music Jingles — atıf zorunlu değil).
            </p>
            <p>
              <strong className="text-[#3E3025]">OpenGameArt (CC0 1.0):</strong> 6 arka plan
              müziği (her parçanın yükleme sayfasında CC0 1.0 doğrulandı).
            </p>
          </div>
        </details>

        {hasSavedGame && (
          <div className="rounded-xl border border-[#E2B5BD] bg-[#FDF6F7] p-3">
            {!confirmClear ? (
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-[#6E5B4B]">
                  Kayıtlı oyunu tarayıcıdan temizleyebilirsiniz.
                </p>
                <GameButton
                  variant="danger"
                  size="sm"
                  onClick={() => setConfirmClear(true)}
                >
                  <Trash2 className="h-4 w-4" />
                  Kaydı Sil
                </GameButton>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#8C4956]">
                  Aktif oyun kaydı kalıcı olarak silinsin mi?
                </p>
                <div className="flex justify-end gap-2">
                  <GameButton
                    variant="cream"
                    size="sm"
                    onClick={() => setConfirmClear(false)}
                  >
                    Vazgeç
                  </GameButton>
                  <GameButton
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      onClearSavedGame();
                      setConfirmClear(false);
                    }}
                  >
                    Evet, Sil
                  </GameButton>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </GameModal>
  );
}
