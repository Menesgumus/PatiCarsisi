'use client';

import { useState } from 'react';
import { Music, Sparkles, Trash2, Volume2 } from 'lucide-react';
import { useSettingsStore } from '@/stores/use-settings-store';
import { GameButton } from '../ui/GameButton';
import { GameModal } from '../ui/GameModal';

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
  const settingsError = useSettingsStore((s) => s.settingsError);
  const setMusicEnabled = useSettingsStore((s) => s.setMusicEnabled);
  const setSfxEnabled = useSettingsStore((s) => s.setSfxEnabled);
  const setAnimationsEnabled = useSettingsStore((s) => s.setAnimationsEnabled);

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

        <label className="flex min-h-[52px] items-center justify-between gap-3 rounded-xl border border-[#E5D4B7] bg-[#F7F0E3] px-3.5 py-2.5 cursor-pointer">
          <div className="flex items-center gap-2.5">
            <Music className="h-5 w-5 text-[#93683F]" />
            <div>
              <p className="text-sm font-semibold text-[#3E3025]">Müzik</p>
              <p className="text-xs text-[#6E5B4B]">Çarşı içi hafif arka plan melodileri</p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={musicEnabled}
            onChange={(e) => setMusicEnabled(e.target.checked)}
            className="h-5 w-5 accent-[#51725D]"
          />
        </label>

        <label className="flex min-h-[52px] items-center justify-between gap-3 rounded-xl border border-[#E5D4B7] bg-[#F7F0E3] px-3.5 py-2.5 cursor-pointer">
          <div className="flex items-center gap-2.5">
            <Volume2 className="h-5 w-5 text-[#93683F]" />
            <div>
              <p className="text-sm font-semibold text-[#3E3025]">Ses Efektleri</p>
              <p className="text-xs text-[#6E5B4B]">Zar, taş hareketi ve işlem sesleri</p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={sfxEnabled}
            onChange={(e) => setSfxEnabled(e.target.checked)}
            className="h-5 w-5 accent-[#51725D]"
          />
        </label>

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
