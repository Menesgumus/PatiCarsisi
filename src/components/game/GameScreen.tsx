'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Info, Sparkles, Tag } from 'lucide-react';
import { resolveBusinessShowcaseSpec } from '@/game-data/assets';
import { BUSINESSES_BY_ID } from '@/game-data/businesses';
import { UPGRADES_BY_ID } from '@/game-data/upgrades';
import {
  computeBusinessPassives,
  evaluateResourceAbilityUsability,
  getBusinessLevelInfo,
  getPlayerBusinessAbility,
  getScoreBreakdown,
  getVisibleHistory,
} from '@/game-engine';
import { useDiceAnimation } from '@/hooks/use-dice-animation';
import { usePawnMovement } from '@/hooks/use-pawn-movement';
import { usePreloadNextBusinessLevel } from '@/hooks/use-preload-business-level';
import {
  markLiveUserAction,
  playGameSfx,
} from '@/lib/audio/game-audio-controller';
import { cn } from '@/lib/cn';
import { formatCurrency } from '@/lib/format';
import { useGameStore } from '@/stores/use-game-store';
import type { InventoryItemInstance, TileDefinition } from '@/types';
import { GameBoard } from '../board/GameBoard';
import { TileDetailModal } from '../board/TileDetailModal';
import { CardDrawModal } from '../cards/CardDrawModal';
import { DiceModifierModal } from '../cards/DiceModifierModal';
import { DoubleDiceModal } from '../cards/DoubleDiceModal';
import { ExpenseDefenseModal } from '../cards/ExpenseDefenseModal';
import { GameHistoryDrawer } from '../cards/GameHistoryDrawer';
import { RestChoiceModal } from '../cards/RestChoiceModal';
import { RewardInventoryModal } from '../cards/RewardInventoryModal';
import { SpecialEventModal } from '../cards/SpecialEventModal';
import { TileOutcomeCard } from '../cards/TileOutcomeCard';
import { ItemDetailModal } from '../inventory/ItemDetailModal';
import { ActivePlayerPanel } from '../players/ActivePlayerPanel';
import { BusinessPanel } from '../players/BusinessPanel';
import { BusinessAbilityModal } from '../business/BusinessAbilityModal';
import { BusinessDetailsModal } from '../business/BusinessDetailsModal';
import {
  LevelUpCelebrationModal,
  type LevelUpCelebrationPayload,
} from '../business/LevelUpCelebrationModal';
import { ShopModal } from '../shop/ShopModal';
import { UpgradeShopModal } from '../shop/UpgradeShopModal';
import { CashDeltaToast } from '../ui/CashDeltaToast';
import { useAvailableAssets } from '../ui/AssetProvider';
import { GameAssetImage } from '../ui/GameAssetImage';
import { GameButton } from '../ui/GameButton';
import { GameModal } from '../ui/GameModal';
import { GameBottomBar } from './GameBottomBar';
import { GameOverScreen } from './GameOverScreen';
import { GameTopBar } from './GameTopBar';
import { StartingRollScreen } from './StartingRollScreen';
import { TurnHandoverOverlay } from './TurnHandoverOverlay';

export function GameScreen({
  onOpenHowToPlay,
  onOpenSettings,
  onReturnMenu,
  onStartNewGameFromOver,
}: {
  onOpenHowToPlay: () => void;
  onOpenSettings: () => void;
  onReturnMenu: () => void;
  onStartNewGameFromOver: () => void;
}) {
  const gameState = useGameStore((s) => s.gameState);
  const dispatchAction = useGameStore((s) => s.dispatchAction);
  const availableAssets = useAvailableAssets();

  const { displayFace, isRollingVisual } = useDiceAnimation();
  const pawnPositions = usePawnMovement();

  const preloadPlayer = gameState
    ? gameState.players[gameState.activePlayerId]
    : null;
  const preloadLevel = preloadPlayer
    ? getBusinessLevelInfo(preloadPlayer.business.purchasedUpgrades.length).level
    : 5;
  usePreloadNextBusinessLevel(
    preloadPlayer?.business.id ?? 'pati-kafe',
    preloadLevel,
  );

  const currentTurnNumber = gameState?.turnFlags.turnNumber ?? 0;
  const currentActivePlayerId = gameState?.activePlayerId ?? '';
  const activeTurnKey = `${currentActivePlayerId}:${currentTurnNumber}`;

  const [selectedTileState, setSelectedTileState] = useState<{
    key: string;
    tile: TileDefinition;
  } | null>(null);
  const [selectedItemState, setSelectedItemState] = useState<{
    key: string;
    item: InventoryItemInstance;
  } | null>(null);
  const [openModalState, setOpenModalState] = useState<{
    key: string;
    modal:
      | 'shop'
      | 'upgrades'
      | 'business-details'
      | 'ability'
      | 'player'
      | 'history'
      | 'endless'
      | null;
  }>({ key: '', modal: null });
  const [levelUpState, setLevelUpState] = useState<{
    key: string;
    payload: LevelUpCelebrationPayload;
  } | null>(null);
  const [toastState, setToastState] = useState<{
    key: string;
    message: string;
    tone: 'gold' | 'positive' | 'negative';
  } | null>(null);

  const selectedTile =
    selectedTileState?.key === activeTurnKey ? selectedTileState.tile : null;
  const selectedItem =
    selectedItemState?.key === activeTurnKey ? selectedItemState.item : null;
  const activeModal =
    openModalState.key === activeTurnKey ? openModalState.modal : null;

  const setSelectedTile = (tile: TileDefinition | null) =>
    setSelectedTileState(tile ? { key: activeTurnKey, tile } : null);
  const setSelectedItem = (item: InventoryItemInstance | null) =>
    setSelectedItemState(item ? { key: activeTurnKey, item } : null);
  const setShopOpen = (open: boolean) =>
    setOpenModalState({ key: activeTurnKey, modal: open ? 'shop' : null });
  const setUpgradesOpen = (open: boolean) =>
    setOpenModalState({ key: activeTurnKey, modal: open ? 'upgrades' : null });
  const setAbilityOpen = (open: boolean) =>
    setOpenModalState({ key: activeTurnKey, modal: open ? 'ability' : null });
  const setPlayerSheetOpen = (open: boolean) =>
    setOpenModalState({ key: activeTurnKey, modal: open ? 'player' : null });
  const setEndlessConfirmOpen = (open: boolean) =>
    setOpenModalState({ key: activeTurnKey, modal: open ? 'endless' : null });

  const openShopFromBoard = () => {
    if (activeModal !== 'shop' && activeModal !== 'upgrades') {
      playGameSfx('shop-open', { priority: 'normal', cooldownMs: 800 });
    } else {
      playGameSfx('ui-click', { priority: 'low' });
    }
    setShopOpen(true);
  };

  const openUpgradesFromBoard = () => {
    if (activeModal !== 'shop' && activeModal !== 'upgrades') {
      playGameSfx('shop-open', { priority: 'normal', cooldownMs: 800 });
    } else {
      playGameSfx('ui-click', { priority: 'low' });
    }
    setUpgradesOpen(true);
  };

  const openUiPanel = (
    modal: 'business-details' | 'ability' | 'player' | 'history' | 'endless',
  ) => {
    playGameSfx('ui-click', { priority: 'low' });
    setOpenModalState({ key: activeTurnKey, modal });
  };

  const closeUiPanel = () => {
    playGameSfx('ui-back', { priority: 'low', cooldownMs: 140 });
    setOpenModalState({ key: activeTurnKey, modal: null });
  };

  const shopOpen = activeModal === 'shop';
  const upgradesOpen = activeModal === 'upgrades';
  const businessDetailsOpen = activeModal === 'business-details';
  const abilityOpen = activeModal === 'ability';
  const playerSheetOpen = activeModal === 'player';
  const historyOpen = activeModal === 'history';
  const endlessConfirmOpen = activeModal === 'endless';
  const toast = toastState?.key === activeTurnKey ? toastState : null;
  const levelUpCelebration =
    levelUpState?.key === activeTurnKey ? levelUpState.payload : null;

  const prevSnapshotRef = useRef<{
    playerId: string;
    turnNumber: number;
    cash: number;
    reputation: number;
    level: number;
  } | null>(null);

  // Brief Cash/Reputation delta feedback toast and cosmetic level-up celebration within the active player's turn
  useEffect(() => {
    if (!gameState) {
      prevSnapshotRef.current = null;
      return;
    }
    const player = gameState.players[gameState.activePlayerId];
    const prev = prevSnapshotRef.current;
    prevSnapshotRef.current = {
      playerId: player.id,
      turnNumber: gameState.turnFlags.turnNumber,
      cash: player.cash,
      reputation: player.reputation,
      level: player.business.level,
    };

    if (
      !prev ||
      prev.playerId !== player.id ||
      prev.turnNumber !== gameState.turnFlags.turnNumber
    ) {
      return;
    }

    const cashDiff = player.cash - prev.cash;
    const repDiff = player.reputation - prev.reputation;
    const leveledUp = player.business.level > prev.level;
    const latestUpgrade = player.business.purchasedUpgrades.at(-1);
    const key = `${player.id}:${gameState.turnFlags.turnNumber}`;

    let showTimer: number | undefined;
    let hideTimer: number | undefined;
    let levelUpTimer: number | undefined;

    if (cashDiff !== 0 || repDiff !== 0) {
      const parts: string[] = [];
      if (cashDiff !== 0) {
        parts.push(`${cashDiff > 0 ? '+' : ''}${cashDiff} PP`);
      }
      if (repDiff !== 0) {
        parts.push(`${repDiff > 0 ? '+' : ''}${repDiff} İtibar`);
      }
      showTimer = window.setTimeout(() => {
        setToastState({
          key,
          message: parts.join(' · '),
          tone: cashDiff > 0 || repDiff > 0 ? 'positive' : 'negative',
        });
      }, 0);
      hideTimer = window.setTimeout(() => setToastState(null), 2200);
    }

    if (leveledUp && latestUpgrade) {
      const levelInfo = getBusinessLevelInfo(
        player.business.purchasedUpgrades.length,
      );
      const bizDef = BUSINESSES_BY_ID[player.business.id];
      const upgradeDef = UPGRADES_BY_ID[latestUpgrade.upgradeId];
      levelUpTimer = window.setTimeout(() => {
        setLevelUpState({
          key,
          payload: {
            businessId: player.business.id,
            businessName: bizDef.name,
            previousLevel: prev.level,
            newLevel: player.business.level,
            newLevelName: levelInfo.levelName,
            upgradeName: upgradeDef.name,
            upgradeId: upgradeDef.id,
            upgradeCategory: upgradeDef.category,
            totalUpgrades: player.business.purchasedUpgrades.length,
          },
        });
      }, 0);
    }

    return () => {
      if (showTimer !== undefined) window.clearTimeout(showTimer);
      if (hideTimer !== undefined) window.clearTimeout(hideTimer);
      if (levelUpTimer !== undefined) window.clearTimeout(levelUpTimer);
    };
  }, [gameState]);

  // Automatically apply +3 PP turn start income once upon entering TURN_START
  useEffect(() => {
    if (!gameState || gameState.phase !== 'TURN_START') return;
    dispatchAction({
      type: 'APPLY_TURN_START',
      actorId: gameState.activePlayerId,
      turnNumber: gameState.turnFlags.turnNumber,
    });
  }, [dispatchAction, gameState]);

  if (!gameState) return null;

  if (gameState.phase === 'STARTING_ROLL') {
    return (
      <StartingRollScreen
        gameState={gameState}
        diceFace={displayFace}
        isRollingVisual={isRollingVisual}
        onRollStartingDice={(actorId) =>
          dispatchAction({ type: 'ROLL_STARTING_DICE', actorId })
        }
        onRetryStartingRoll={(actorId) =>
          dispatchAction({ type: 'RETRY_STARTING_ROLL', actorId })
        }
        onConfirmWinner={() => dispatchAction({ type: 'CONFIRM_STARTING_WINNER' })}
      />
    );
  }

  if (gameState.phase === 'TURN_HANDOVER') {
    return (
      <TurnHandoverOverlay
        gameState={gameState}
        onReady={() =>
          dispatchAction({
            type: 'ACCEPT_HANDOVER',
            actorId: gameState.activePlayerId,
          })
        }
      />
    );
  }

  if (gameState.phase === 'GAME_OVER') {
    return (
      <GameOverScreen
        gameState={gameState}
        onNewGame={onStartNewGameFromOver}
        onMainMenu={onReturnMenu}
      />
    );
  }

  const activePlayer = gameState.players[gameState.activePlayerId];
  const activeBusiness = BUSINESSES_BY_ID[activePlayer.business.id];
  const activeBusinessLevel = getBusinessLevelInfo(
    activePlayer.business.purchasedUpgrades.length,
  );
  const activeBusinessPassives = computeBusinessPassives(
    activePlayer.business,
    activePlayer.turnsCompleted + 1,
  );
  const activeShowcase = resolveBusinessShowcaseSpec(
    activePlayer.business.id,
    activeBusinessLevel.level,
    availableAssets,
  );
  const activeScore = getScoreBreakdown(activePlayer);
  const otherPlayer =
    gameState.players[gameState.activePlayerId === 'mones' ? 'pril' : 'mones'];
  const isMones = activePlayer.id === 'mones';
  const activeBuffBadges: string[] = [];
  if (gameState.turnModifiers.incomeTileCashBonus > 0) {
    activeBuffBadges.push(`Gelir +${gameState.turnModifiers.incomeTileCashBonus} PP`);
  }
  if (gameState.turnModifiers.incomeTileReputationBonus > 0) {
    activeBuffBadges.push(
      `Gelir +${gameState.turnModifiers.incomeTileReputationBonus} İtibar`,
    );
  }
  if (gameState.turnModifiers.startPassBonus > 0) {
    activeBuffBadges.push(`Başlangıç +${gameState.turnModifiers.startPassBonus} PP`);
  }
  if (gameState.turnModifiers.marketItemDiscount > 0) {
    activeBuffBadges.push(`Pazar -${gameState.turnModifiers.marketItemDiscount} PP`);
  }
  if (gameState.turnModifiers.cardItemDiscount > 0) {
    activeBuffBadges.push(`Kart -${gameState.turnModifiers.cardItemDiscount} PP`);
  }
  if (gameState.turnModifiers.investmentUpgradeDiscount > 0) {
    activeBuffBadges.push(
      `Yatırım -${gameState.turnModifiers.investmentUpgradeDiscount} PP`,
    );
  }
  if (gameState.turnModifiers.upgradeDiscount > 0) {
    activeBuffBadges.push(`Geliştirme -${gameState.turnModifiers.upgradeDiscount} PP`);
  }

  const mobileTopPassive =
    activeBusinessPassives.effectiveIncomeTileBonus > 0
      ? `Gelir +${activeBusinessPassives.effectiveIncomeTileBonus} PP`
      : activeBusinessPassives.effectiveStartPassBonus > 0
        ? `Başlangıç +${activeBusinessPassives.effectiveStartPassBonus} PP`
        : activeBusinessPassives.expenseTileReduction > 0
          ? `Masraf -${activeBusinessPassives.expenseTileReduction} PP`
          : activeBusinessPassives.hasCashAutomation
            ? 'Kasa Otomasyonu'
            : activeBusinessPassives.hasLoyaltySystem
              ? `Sadakat (${activeBusinessPassives.loyaltyNextTriggerInTurns} tur)`
              : activeBusinessPassives.specialEventCashBonus > 0
                ? `Etkinlik +${activeBusinessPassives.specialEventCashBonus} PP`
                : activeBusinessPassives.shopItemDiscount > 0
                  ? `Eşya -${activeBusinessPassives.shopItemDiscount} PP`
                  : 'Kalıcı bonus yok';
  const latestVisibleEvent = getVisibleHistory(
    gameState.history,
    gameState.activePlayerId,
  ).at(-1);
  const activeAbility = getPlayerBusinessAbility(activePlayer);
  const abilityUsed = activePlayer.business.signatureAbility.abilityUsed;
  const remainingQuota = Math.max(
    0,
    gameState.shop.maxPurchasesPerTurn - gameState.shop.purchasesUsedThisTurn,
  );
  const abilityReady =
    !abilityUsed &&
    (activeAbility.effectType === 'GAIN_RESOURCES'
      ? evaluateResourceAbilityUsability(gameState, activePlayer.id).usable
      : gameState.phase === 'SHOPPING' && remainingQuota > 0);
  const abilityStatusLabel = abilityUsed
    ? 'Kullanıldı'
    : abilityReady
      ? 'Hazır'
      : 'Bekler';
  const showRoundSupportBanner =
    gameState.roundSupport.supportedPlayerId !== null &&
    gameState.roundSupport.lastSupportEvaluatedRound === gameState.round &&
    gameState.roundSupport.supportedPlayerId === gameState.activePlayerId;
  const supportedPlayerName =
    gameState.roundSupport.supportedPlayerId !== null
      ? gameState.players[gameState.roundSupport.supportedPlayerId].name
      : null;

  return (
    <div
      data-testid="game-screen"
      className={cn(
        'storybook-surface flex w-full flex-col',
        // Scroll-free on landscape tablet (lg+) and landscape phone; allows safe controlled vertical scroll on small portrait phones (e.g. 360x640)
        'min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden [@media(max-height:500px)_and_(orientation:landscape)]:h-[100dvh] [@media(max-height:500px)_and_(orientation:landscape)]:overflow-hidden',
        isMones
          ? 'bg-[radial-gradient(circle_at_top_left,rgba(81,114,93,0.10),transparent_48%)]'
          : 'bg-[radial-gradient(circle_at_top_left,rgba(180,110,124,0.12),transparent_48%)]',
      )}
    >
      {/* Top Bar (hidden on short-height landscape phone where side column holds compact header) */}
      <div className="[@media(max-height:500px)_and_(orientation:landscape)]:hidden">
        <GameTopBar
          gameState={gameState}
          onOpenHistory={() => openUiPanel('history')}
          onOpenHowToPlay={onOpenHowToPlay}
          onOpenSettings={onOpenSettings}
          onReturnMenu={onReturnMenu}
          onRequestEndlessFinish={() => openUiPanel('endless')}
        />
      </div>

      <CashDeltaToast message={toast?.message ?? null} tone={toast?.tone} />

      {showRoundSupportBanner && supportedPlayerName && (
        <div
          key={`round-support-${gameState.round}-${gameState.roundSupport.supportedPlayerId}`}
          data-testid="round-support-banner"
          className="mx-auto mt-1 max-w-2xl rounded-full border border-[#8AB898] bg-[#EAF7EE] px-4 py-1 text-center text-xs font-semibold text-[#245234] shadow-xs"
        >
          Çarşı Desteği — {supportedPlayerName} bu raunda +
          {gameState.roundSupport.supportAmount} PP destekle başladı.
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[248px_minmax(0,1fr)_248px] xl:grid-cols-[270px_minmax(0,1fr)_270px] lg:items-center lg:gap-3 lg:px-3 lg:py-2 [@media(max-height:500px)_and_(orientation:landscape)]:grid [@media(max-height:500px)_and_(orientation:landscape)]:grid-cols-[auto_minmax(0,1fr)] [@media(max-height:500px)_and_(orientation:landscape)]:gap-2 [@media(max-height:500px)_and_(orientation:landscape)]:p-1.5">
        {/* Landscape Tablet Left Panel */}
        <div className="hidden h-full flex-col justify-center gap-2 lg:flex [@media(max-height:500px)_and_(orientation:landscape)]:hidden">
          <ActivePlayerPanel player={activePlayer} className="w-full" />
          {activeBuffBadges.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 rounded-2xl border border-[#C6DEC9] bg-[#EAF5ED]/90 px-2.5 py-1.5">
              {activeBuffBadges.map((label) => (
                <span
                  key={label}
                  className="rounded-full bg-[#FFFBF2] px-2 py-0.5 text-[10px] font-bold text-[#285436]"
                >
                  {label}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Portrait Tablet & Mobile Compact Summary Strip */}
        <div className="flex shrink-0 flex-col gap-1 px-2 pt-1.5 lg:hidden [@media(max-height:500px)_and_(orientation:landscape)]:hidden">
          <div className="flex items-center justify-between gap-1.5">
            <div
              className={cn(
                'flex min-w-0 items-center gap-1.5 rounded-xl border bg-[#FFFBF2] px-2 py-1 shadow-sm sm:gap-2 sm:px-2.5',
                isMones ? 'border-[#51725D]/60' : 'border-[#B46E7C]/60',
              )}
            >
              <div className="aspect-[364/302] w-9 shrink-0 overflow-hidden rounded-lg border border-[#D4BEA0] bg-[#F7F0E3] sm:w-10">
                <GameAssetImage
                  target={{ kind: 'character-portrait', id: activePlayer.characterId }}
                  alt={activePlayer.name}
                  priority
                  className="object-cover"
                />
              </div>
              <div className="min-w-0 text-xs">
                <p
                  data-testid="active-player-cash"
                  className="truncate font-bold text-[#3E3025]"
                >
                  {activePlayer.name} · {formatCurrency(activePlayer.cash)}
                </p>
                <p className="truncate text-[11px] text-[#6E5B4B]">
                  İtibar {activePlayer.reputation} · Skor {activeScore.totalScore}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                data-testid="mobile-ability-trigger-btn"
                onClick={() => openUiPanel('ability')}
                aria-label={`${activeAbility.name} (${abilityStatusLabel})`}
                className={cn(
                  'flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl border px-2 py-1 text-[11px] font-bold shadow-xs cursor-pointer',
                  abilityUsed
                    ? 'border-[#D9CEBE] bg-[#F4EFE6] text-[#6E5B4B]'
                    : abilityReady
                      ? 'border-[#B88D49] bg-[#FDF5E4] text-[#7C5920]'
                      : 'border-[#DFCDAE] bg-[#FFFBF2] text-[#5B493A]',
                )}
              >
                {activeAbility.effectType === 'GAIN_RESOURCES' ? (
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#8A621C]" />
                ) : (
                  <Tag className="h-3.5 w-3.5 shrink-0 text-[#8A621C]" />
                )}
                <span className="hidden min-[420px]:inline">{activeAbility.name}</span>
                <span
                  data-testid="mobile-ability-status-pill"
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none',
                    abilityUsed
                      ? 'bg-[#E5DDD0] text-[#6E5B4B]'
                      : abilityReady
                        ? 'bg-[#D3EEDB] text-[#245234]'
                        : 'bg-[#EFE3CE] text-[#7C5920]',
                  )}
                >
                  {abilityStatusLabel}
                </span>
              </button>

              <button
                type="button"
                data-testid="mobile-player-sheet-btn"
                onClick={() => openUiPanel('player')}
                className="flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl border border-[#DEC9A8] bg-[#FFFBF2] px-2 py-1 text-xs font-bold text-[#3E3025] shadow-sm cursor-pointer sm:px-2.5"
              >
                <Info className="h-3.5 w-3.5 shrink-0 text-[#93683F]" />
                <span className="hidden min-[420px]:inline">{activeBusiness.name}</span>
                <span className="min-[420px]:hidden">Dükkân</span>
              </button>
            </div>
          </div>

          {activeBuffBadges.length > 0 && (
            <div
              data-testid="active-turn-buffs"
              className="flex flex-wrap items-center gap-1"
            >
              {activeBuffBadges.map((label) => (
                <span
                  key={label}
                  className="rounded-full border border-[#C6DEC9] bg-[#EAF5ED] px-2 py-0.5 text-[10px] font-bold text-[#285436]"
                >
                  {label}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Center Board (always 1:1 square, hugs mobile summary cleanly without dead vertical gaps) */}
        <div className="flex min-h-0 flex-1 flex-col items-center justify-start gap-1.5 px-1.5 py-1 sm:p-2 lg:h-full lg:justify-center lg:gap-0 lg:p-0 [@media(max-height:500px)_and_(orientation:landscape)]:h-full [@media(max-height:500px)_and_(orientation:landscape)]:justify-center [@media(max-height:500px)_and_(orientation:landscape)]:p-0">
          <div className="flex aspect-square w-full max-w-[440px] items-center justify-center sm:max-w-[580px] lg:h-full lg:w-auto lg:max-h-full lg:max-w-full [@media(max-height:500px)_and_(orientation:landscape)]:h-full [@media(max-height:500px)_and_(orientation:landscape)]:w-auto">
            <GameBoard
              gameState={gameState}
              pawnPositions={pawnPositions}
              diceFace={displayFace}
              isRollingVisual={isRollingVisual}
              onSelectTile={(tile) => {
                playGameSfx('ui-click', { priority: 'low' });
                setSelectedTile(tile);
              }}
            />
          </div>

          {/* Mobile compact last-event strip strictly separated from active buffs */}
          {latestVisibleEvent && (
            <div
              data-testid="last-event-banner"
              className="w-full max-w-[440px] rounded-xl border border-[#DFCDAE] bg-[#FFFBF2]/95 px-2.5 py-1 text-[11px] font-medium text-[#5B493A] shadow-2xs sm:max-w-[580px] lg:hidden [@media(max-height:500px)_and_(orientation:landscape)]:hidden"
            >
              <p className="truncate">
                <span className="mr-1 font-bold text-[#7C5920]">Son Olay:</span>
                {latestVisibleEvent.message}
              </p>
            </div>
          )}

          {/* Compact active business summary card shown cleanly on taller portrait phones (e.g. 390x844), hidden on short 360x640 or landscape */}
          <button
            type="button"
            data-testid="mobile-business-summary"
            onClick={() => openUiPanel('business-details')}
            className="hidden w-full max-w-[440px] items-center justify-between gap-2.5 rounded-2xl border border-[#DFCDAE] bg-[#FFFBF2]/95 px-3 py-2 text-left shadow-sm cursor-pointer sm:max-w-[580px] lg:hidden [@media(min-height:740px)_and_(orientation:portrait)]:flex"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="aspect-[364/302] w-11 shrink-0 overflow-hidden rounded-xl border border-[#D4BEA0] bg-[#F7F0E3] p-0.5">
                <GameAssetImage
                  target={{
                    kind: 'business-level',
                    id: activePlayer.business.id,
                    level: activeBusinessLevel.level,
                  }}
                  alt={`${activeBusiness.name} — Seviye ${activeBusinessLevel.level}`}
                  testId="mobile-business-summary-artwork"
                  blendMultiply={activeShowcase.isLevelSpecific}
                  className={
                    activeShowcase.isLevelSpecific ? 'object-contain' : 'rounded-lg object-cover'
                  }
                />
              </div>
              <div className="min-w-0 text-xs">
                <p className="truncate font-bold text-[#3E3025]">
                  {activeBusiness.name} · Seviye {activeBusinessLevel.level}
                </p>
                <p className="truncate text-[11px] text-[#6E5B4B]">
                  {activeBusinessLevel.currentUpgrades}/24 geliştirme
                  {!activeBusinessLevel.isMaxLevel
                    ? ` · Sonraki seviye için ${activeBusinessLevel.remainingForNextLevel} kaldı`
                    : activeBusinessLevel.isAllUpgradesCompleted
                      ? ' · Tamamlanmış İşletme'
                      : ' · En Yüksek Seviye'}
                </p>
                <p className="truncate text-[11px] font-semibold text-[#245234]">
                  {mobileTopPassive} · {activeAbility.name}: {abilityStatusLabel}
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#93683F]" />
          </button>
        </div>

        {/* Landscape Tablet Right Panel */}
        <div className="hidden h-full items-center lg:flex [@media(max-height:500px)_and_(orientation:landscape)]:hidden">
          <BusinessPanel
            player={activePlayer}
            gameState={gameState}
            onOpenUpgradeShop={openUpgradesFromBoard}
            onInspectBusiness={() => openUiPanel('business-details')}
            onOpenAbilityModal={() => openUiPanel('ability')}
            className="w-full"
          />
        </div>

        {/* Landscape Phone (844x390) Side Control Column */}
        <div className="hidden h-full min-w-0 flex-col justify-between gap-2 overflow-y-auto rounded-2xl border border-[#DEC9A8] bg-[#FFFBF2]/95 p-2 [@media(max-height:500px)_and_(orientation:landscape)]:flex">
          <GameTopBar
            gameState={gameState}
            onOpenHistory={() => openUiPanel('history')}
            onOpenHowToPlay={onOpenHowToPlay}
            onOpenSettings={onOpenSettings}
            onReturnMenu={onReturnMenu}
            onRequestEndlessFinish={() => openUiPanel('endless')}
            compact
          />

          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E5D4B7] bg-[#F7F0E3] px-2.5 py-1.5">
            <div className="flex min-w-0 items-center gap-2">
              <div className="aspect-[364/302] w-10 shrink-0 overflow-hidden rounded-lg border border-[#D4BEA0] bg-[#FFFBF2]">
                <GameAssetImage
                  target={{ kind: 'character-portrait', id: activePlayer.characterId }}
                  alt={activePlayer.name}
                  className="object-cover"
                />
              </div>
              <div className="min-w-0 text-xs">
                <p className="truncate font-bold text-[#3E3025]">
                  {activePlayer.name} · {formatCurrency(activePlayer.cash)}
                </p>
                <p className="truncate text-[11px] text-[#6E5B4B]">
                  İtibar {activePlayer.reputation} · {activeBusiness.name}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <GameButton
                variant={abilityReady ? 'gold' : 'cream'}
                size="sm"
                data-testid="landscape-ability-trigger-btn"
                onClick={() => openUiPanel('ability')}
              >
                {abilityStatusLabel}
              </GameButton>
              <GameButton
                variant="cream"
                size="sm"
                onClick={() => openUiPanel('player')}
              >
                Detay
              </GameButton>
            </div>
          </div>

          <GameBottomBar
            gameState={gameState}
            onRollDice={() =>
              dispatchAction({
                type: 'ROLL_DICE',
                actorId: gameState.activePlayerId,
                turnNumber: gameState.turnFlags.turnNumber,
              })
            }
            onOpenShop={openShopFromBoard}
            onOpenUpgrades={openUpgradesFromBoard}
            onEndTurn={() =>
              dispatchAction({
                type: 'END_TURN',
                actorId: gameState.activePlayerId,
                turnNumber: gameState.turnFlags.turnNumber,
              })
            }
            onSelectItem={(item) => {
              playGameSfx('ui-click', { priority: 'low' });
              setSelectedItem(item);
            }}
            compact
          />
        </div>
      </div>

      {/* Standard Sticky Bottom Bar (hidden on short-height landscape phone) */}
      <div className="sticky bottom-0 z-20 lg:static [@media(max-height:500px)_and_(orientation:landscape)]:hidden">
        <GameBottomBar
          gameState={gameState}
          onRollDice={() =>
            dispatchAction({
              type: 'ROLL_DICE',
              actorId: gameState.activePlayerId,
              turnNumber: gameState.turnFlags.turnNumber,
            })
          }
          onOpenShop={openShopFromBoard}
          onOpenUpgrades={openUpgradesFromBoard}
          onEndTurn={() =>
            dispatchAction({
              type: 'END_TURN',
              actorId: gameState.activePlayerId,
              turnNumber: gameState.turnFlags.turnNumber,
            })
          }
          onSelectItem={(item) => {
            playGameSfx('ui-click', { priority: 'low' });
            setSelectedItem(item);
          }}
        />
      </div>

      {/* Modals & Sheets */}
      <TileOutcomeCard
        outcome={
          gameState.phase === 'RESOLVING_TILE' ? gameState.lastTileOutcome : null
        }
        onConfirm={() =>
          dispatchAction({
            type: 'CONFIRM_TILE_OUTCOME',
            actorId: gameState.activePlayerId,
            turnNumber: gameState.turnFlags.turnNumber,
          })
        }
      />

      <RestChoiceModal
        choice={
          gameState.phase === 'AWAITING_CHOICE' ? gameState.pendingChoice : null
        }
        onSelectOption={(optionId) =>
          dispatchAction({
            type: 'SUBMIT_CHOICE',
            actorId: gameState.activePlayerId,
            turnNumber: gameState.turnFlags.turnNumber,
            optionId,
          })
        }
      />

      <SpecialEventModal
        gameState={gameState}
        onSelectOption={(optionId) =>
          dispatchAction({
            type: 'SUBMIT_CHOICE',
            actorId: gameState.activePlayerId,
            turnNumber: gameState.turnFlags.turnNumber,
            optionId,
          })
        }
      />

      <CardDrawModal
        gameState={gameState}
        onRevealCard={(resolutionId) =>
          dispatchAction({
            type: 'REVEAL_CARD',
            gameId: gameState.gameId,
            actorId: gameState.activePlayerId,
            turnNumber: gameState.turnFlags.turnNumber,
            resolutionId,
          })
        }
        onConfirmCard={(resolutionId) =>
          dispatchAction({
            type: 'CONFIRM_CARD',
            gameId: gameState.gameId,
            actorId: gameState.activePlayerId,
            turnNumber: gameState.turnFlags.turnNumber,
            resolutionId,
          })
        }
        onSelectChoice={(resolutionId, optionId) =>
          dispatchAction({
            type: 'SUBMIT_CARD_CHOICE',
            gameId: gameState.gameId,
            actorId: gameState.activePlayerId,
            turnNumber: gameState.turnFlags.turnNumber,
            resolutionId,
            optionId,
          })
        }
      />

      <RewardInventoryModal
        gameState={gameState}
        onResolveRewardInventory={(resolutionId, replaceInstanceId) =>
          dispatchAction({
            type: 'RESOLVE_REWARD_INVENTORY',
            gameId: gameState.gameId,
            actorId: gameState.activePlayerId,
            turnNumber: gameState.turnFlags.turnNumber,
            resolutionId,
            replaceInstanceId,
          })
        }
      />

      <TileDetailModal
        tile={selectedTile}
        onClose={() => {
          playGameSfx('ui-back', { priority: 'low', cooldownMs: 140 });
          setSelectedTile(null);
        }}
      />

      <ItemDetailModal
        item={selectedItem}
        gameState={gameState}
        onUseItem={(instanceId, choice) => {
          dispatchAction({
            type: 'USE_ITEM',
            actorId: gameState.activePlayerId,
            turnNumber: gameState.turnFlags.turnNumber,
            instanceId,
            choice,
          });
          setSelectedItem(null);
        }}
        onClose={() => {
          playGameSfx('ui-back', { priority: 'low', cooldownMs: 140 });
          setSelectedItem(null);
        }}
      />

      <DiceModifierModal
        gameState={gameState}
        onKeepRoll={() => {
          markLiveUserAction();
          dispatchAction({
            type: 'BEGIN_MOVEMENT',
            actorId: gameState.activePlayerId,
            turnNumber: gameState.turnFlags.turnNumber,
          });
        }}
        onUseDiceItem={(instanceId, choice) =>
          dispatchAction({
            type: 'USE_ITEM',
            actorId: gameState.activePlayerId,
            turnNumber: gameState.turnFlags.turnNumber,
            instanceId,
            choice,
          })
        }
      />

      <DoubleDiceModal
        gameState={gameState}
        onSelectDie={(chosenIndex) =>
          dispatchAction({
            type: 'CHOOSE_DOUBLE_DICE',
            actorId: gameState.activePlayerId,
            turnNumber: gameState.turnFlags.turnNumber,
            chosenIndex,
          })
        }
      />

      <ExpenseDefenseModal
        gameState={gameState}
        onResolveExpense={(defenseItemInstanceId) =>
          dispatchAction({
            type: 'RESOLVE_EXPENSE',
            actorId: gameState.activePlayerId,
            turnNumber: gameState.turnFlags.turnNumber,
            defenseItemInstanceId,
          })
        }
      />

      <ShopModal
        open={shopOpen}
        gameState={gameState}
        onBuyItem={({
          offerId,
          couponInstanceId,
          replaceInstanceId,
          useBusinessAbility,
        }) =>
          dispatchAction({
            type: 'BUY_SHOP_ITEM',
            gameId: gameState.gameId,
            actorId: gameState.activePlayerId,
            turnNumber: gameState.turnFlags.turnNumber,
            offerId,
            couponInstanceId,
            replaceInstanceId,
            useBusinessAbility,
          })
        }
        onSwitchToUpgradeShop={() => {
          playGameSfx('ui-click', { priority: 'low' });
          setUpgradesOpen(true);
        }}
        onClose={closeUiPanel}
      />

      <UpgradeShopModal
        open={upgradesOpen}
        gameState={gameState}
        onBuyUpgrade={({
          offerId,
          discountCouponInstanceId,
          polishItemInstanceId,
          useBusinessAbility,
        }) =>
          dispatchAction({
            type: 'BUY_UPGRADE',
            gameId: gameState.gameId,
            actorId: gameState.activePlayerId,
            turnNumber: gameState.turnFlags.turnNumber,
            offerId,
            discountCouponInstanceId,
            polishItemInstanceId,
            useBusinessAbility,
          })
        }
        onSwitchToItemShop={() => {
          playGameSfx('ui-click', { priority: 'low' });
          setShopOpen(true);
        }}
        onClose={closeUiPanel}
      />

      <GameHistoryDrawer
        open={historyOpen}
        gameState={gameState}
        onClose={closeUiPanel}
      />

      <BusinessDetailsModal
        open={businessDetailsOpen}
        player={activePlayer}
        gameState={gameState}
        isActivePlayer
        onOpenUpgradeShop={openUpgradesFromBoard}
        onOpenAbilityModal={() => openUiPanel('ability')}
        onClose={closeUiPanel}
      />

      <BusinessAbilityModal
        open={abilityOpen}
        gameState={gameState}
        player={activePlayer}
        onUseResourceAbility={() =>
          dispatchAction({
            type: 'USE_BUSINESS_ABILITY',
            gameId: gameState.gameId,
            actorId: gameState.activePlayerId,
            turnNumber: gameState.turnFlags.turnNumber,
          })
        }
        onOpenShop={openShopFromBoard}
        onOpenUpgradeShop={openUpgradesFromBoard}
        onClose={() => setAbilityOpen(false)}
      />

      <LevelUpCelebrationModal
        celebration={levelUpCelebration}
        onClose={() => {
          playGameSfx('ui-confirm', { priority: 'low', cooldownMs: 180 });
          setLevelUpState(null);
        }}
      />

      <GameModal
        open={playerSheetOpen}
        onClose={closeUiPanel}
        title={`${activePlayer.name} — Oyuncu ve İşletme`}
        subtitle="Yalnızca aktif oyuncuya ait bilgiler"
      >
        <div className="space-y-3">
          <ActivePlayerPanel player={activePlayer} />
          <BusinessPanel
            player={activePlayer}
            gameState={gameState}
            onOpenUpgradeShop={() => {
              setPlayerSheetOpen(false);
              openUpgradesFromBoard();
            }}
            onInspectBusiness={() => {
              setPlayerSheetOpen(false);
              openUiPanel('business-details');
            }}
            onOpenAbilityModal={() => {
              setPlayerSheetOpen(false);
              openUiPanel('ability');
            }}
          />
        </div>
      </GameModal>

      <GameModal
        open={endlessConfirmOpen}
        onClose={closeUiPanel}
        title="Sonsuz Çarşıyı Bitir"
        subtitle="Eşit tur sayısı kuralı"
        maxWidthClass="max-w-md"
        footer={
          <div className="flex justify-end gap-2">
            <GameButton
              variant="cream"
              onClick={closeUiPanel}
            >
              Vazgeç
            </GameButton>
            <GameButton
              variant="gold"
              data-testid="confirm-endless-finish-btn"
              onClick={() => {
                dispatchAction({
                  type: 'REQUEST_ENDLESS_FINISH',
                  actorId: gameState.activePlayerId,
                });
                setEndlessConfirmOpen(false);
              }}
            >
              Bitirme Talebi Gönder
            </GameButton>
          </div>
        }
      >
        <p className="text-sm text-[#3E3025]">
          {gameState.turnIndexInRound === 0
            ? `Oyunu bitirme talebi verdiğinizde, eşit tur sayısı için ${otherPlayer.name} son turunu oynayacak ve raund sonunda oyun tamamlanacaktır.`
            : 'Bu turu tamamladığınızda iki oyuncu eşit tur sayısına ulaşacak ve oyun sona erecektir.'}
        </p>
      </GameModal>
    </div>
  );
}
