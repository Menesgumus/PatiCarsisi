'use client';

import { useState } from 'react';
import { Music, Sparkles, Trash2, Volume2, type LucideIcon } from 'lucide-react';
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

        <GameButton variant="cream" size="sm" onClick={resetSettings}>
          Ayarları Varsayılana Döndür
        </GameButton>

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
