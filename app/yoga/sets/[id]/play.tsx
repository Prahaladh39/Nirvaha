import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import {
  AlertTriangle,
  Award,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  SkipBack,
  SkipForward,
  Wind,
  X,
} from 'lucide-react-native';
import { useAuth } from '../../../../contexts/AuthContext';
import { useEngagement } from '../../../../contexts/EngagementContext';
import { fetchResolvedPracticeSet } from '../../../../services/yogaService';
import {
  advancePlayerIfElapsed,
  buildPlayerConfigFromResolvedSet,
  createInitialPlayerState,
  getPlayerSnapshot,
  goToNextPose,
  goToPreviousPose,
  pausePlayer,
  restartCurrentPose,
  restorePlayerStateFromSession,
  resumePlayer,
  startPlayer,
  type YogaPlayerConfig,
  type YogaPlayerState,
} from '../../../../services/yogaPlayerTimer';
import {
  checkpointPoseCompleted,
  checkpointSessionPaused,
  checkpointSessionResumed,
  completeYogaSession,
  fetchActiveResumableSession,
  startYogaSession,
} from '../../../../services/yogaSessionService';
import {
  DEFAULT_YOGA_SAFETY_NOTICE,
  formatCountdownClock,
  formatYogaDuration,
  type ResolvedYogaPracticeSet,
} from '../../../../types/yoga';
import { theme } from '../../../../constants/theme';

export default function GuidedYogaPlayerScreen() {
  const { id, sessionId: paramSessionId, fresh } = useLocalSearchParams<{
    id: string;
    sessionId?: string;
    fresh?: string;
  }>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { reportProgress } = useEngagement();

  const [resolved, setResolved] = useState<ResolvedYogaPracticeSet | null>(null);
  const [loading, setLoading] = useState(true);
  const [playerState, setPlayerState] = useState<YogaPlayerState | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [activeSessionId, setActiveSessionId] = useState<string | null>(
    paramSessionId || null
  );

  // Refs prevent duplicate simultaneous timers, duplicate completions, or stale pose checkpoints
  const tickerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const completionSyncedRef = useRef(false);
  const lastCompletedCountRef = useRef(0);

  const playerConfig: YogaPlayerConfig | null = useMemo(
    () => (resolved ? buildPlayerConfigFromResolvedSet(resolved) : null),
    [resolved]
  );

  const clearSingleTicker = useCallback(() => {
    if (tickerRef.current) {
      clearInterval(tickerRef.current);
      tickerRef.current = null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    const initPlayer = async () => {
      if (!id) {
        setLoading(false);
        return;
      }
      try {
        setLoading(true);
        const detail = await fetchResolvedPracticeSet(String(id), { forceRefresh: true });
        if (!active) return;
        setResolved(detail);

        if (!detail || !detail.isPlayable) {
          return;
        }

        const cfg = buildPlayerConfigFromResolvedSet(detail);
        let initialState = createInitialPlayerState(cfg);

        if (fresh !== '1' && user?.uid) {
          const existing = await fetchActiveResumableSession(user.uid, detail.set.id);
          if (existing && active) {
            setActiveSessionId(existing.id);
            initialState = restorePlayerStateFromSession(existing, cfg);
            lastCompletedCountRef.current = initialState.completedStepIndices.length;
          }
        }

        if (active) {
          setPlayerState(initialState);
          setNowMs(Date.now());
        }
      } catch {
        if (active) setResolved(null);
      } finally {
        if (active) setLoading(false);
      }
    };

    initPlayer();
    return () => {
      active = false;
      clearSingleTicker();
    };
  }, [id, fresh, user?.uid, clearSingleTicker]);

  const playerStatus = playerState?.status;
  const playerCurrentPoseIndex = playerState?.currentPoseIndex ?? 0;

  // Single timestamp-driven refresh ticker while running
  useEffect(() => {
    clearSingleTicker();
    if (playerStatus !== 'running' || !playerConfig) {
      return;
    }

    tickerRef.current = setInterval(() => {
      const tickNow = Date.now();
      setNowMs(tickNow);
      setPlayerState((prev) =>
        prev ? advancePlayerIfElapsed(prev, playerConfig, tickNow) : prev
      );
    }, 250);

    return () => clearSingleTicker();
  }, [playerStatus, playerConfig, clearSingleTicker]);

  // Sync elapsed timestamp when app returns from background (no drift!)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && playerConfig) {
        const resumeNow = Date.now();
        setNowMs(resumeNow);
        setPlayerState((prev) =>
          prev && prev.status === 'running'
            ? advancePlayerIfElapsed(prev, playerConfig, resumeNow)
            : prev
        );
      }
    });
    return () => sub.remove();
  }, [playerConfig]);

  // Checkpoint ONLY when a pose completes or when full session completes (once)
  useEffect(() => {
    if (!playerState || !playerConfig || !resolved || !user?.uid || !activeSessionId) {
      return;
    }

    const snap = getPlayerSnapshot(playerState, playerConfig, nowMs);
    const completedIds = playerState.completedStepIndices.map(
      (idx) => playerConfig.steps[idx]?.poseId || ''
    );

    if (playerState.status === 'completed' && !completionSyncedRef.current) {
      completionSyncedRef.current = true;
      completeYogaSession({
        userId: user.uid,
        sessionId: activeSessionId,
        totalPoses: resolved.items.length,
        completedStepIndices: playerState.completedStepIndices,
        completedPoses: completedIds,
        elapsedActiveSeconds: snap.totalActiveElapsedSeconds,
      }).catch(() => {});
      reportProgress({
        contentId: `yoga:${resolved.set.id}`,
        contentType: 'yoga',
        title: resolved.set.name || 'Guided Yoga Practice',
        category: 'yoga',
        routePathname: `/yoga/sets/${resolved.set.id}`,
        positionSeconds: snap.totalActiveElapsedSeconds,
        durationSeconds: Math.max(snap.totalActiveElapsedSeconds, 1),
        explicitComplete: true,
        forceSync: true,
      }).catch(() => {});
      return;
    }

    if (
      playerState.completedStepIndices.length > lastCompletedCountRef.current &&
      playerState.status !== 'completed'
    ) {
      lastCompletedCountRef.current = playerState.completedStepIndices.length;
      checkpointPoseCompleted({
        userId: user.uid,
        sessionId: activeSessionId,
        currentPoseIndex: playerState.currentPoseIndex,
        completedStepIndices: playerState.completedStepIndices,
        completedPoses: completedIds,
        elapsedActiveSeconds: snap.totalActiveElapsedSeconds,
        currentPhase: playerState.phase === 'completed' ? 'pose' : playerState.phase,
        remainingPhaseSeconds: snap.remainingPhaseSeconds,
      }).catch(() => {});
    }
  }, [playerState, playerConfig, resolved, user?.uid, activeSessionId, nowMs]);

  // Prefetch ONLY the immediate next pose's image/GIF
  useEffect(() => {
    if (!resolved) return;
    const nextItem = resolved.items[playerCurrentPoseIndex + 1];
    const nextUrl = nextItem?.pose?.media?.imageUrl;
    if (nextUrl) {
      Image.prefetch(nextUrl).catch(() => {});
    }
  }, [resolved, playerCurrentPoseIndex]);

  const handleStartOrResume = async () => {
    if (!playerState || !playerConfig || !resolved) return;
    const tNow = Date.now();
    setNowMs(tNow);

    if (playerState.status === 'idle') {
      const next = startPlayer(playerState, tNow);
      setPlayerState(next);

      if (user?.uid && !activeSessionId) {
        try {
          const created = await startYogaSession(user.uid, resolved.set);
          setActiveSessionId(created.id);
        } catch {
          // Graceful offline fallback: timer keeps running cleanly
        }
      }
      return;
    }

    if (playerState.status === 'paused') {
      setPlayerState(resumePlayer(playerState, tNow));
      if (user?.uid && activeSessionId) {
        checkpointSessionResumed(user.uid, activeSessionId).catch(() => {});
      }
    }
  };

  const handlePause = () => {
    if (!playerState || !playerConfig) return;
    const tNow = Date.now();
    setNowMs(tNow);
    const paused = pausePlayer(playerState, playerConfig, tNow);
    setPlayerState(paused);

    if (user?.uid && activeSessionId && paused.status === 'paused') {
      const snap = getPlayerSnapshot(paused, playerConfig, tNow);
      const completedIds = paused.completedStepIndices.map(
        (idx) => playerConfig.steps[idx]?.poseId || ''
      );
      checkpointSessionPaused({
        userId: user.uid,
        sessionId: activeSessionId,
        currentPoseIndex: paused.currentPoseIndex,
        completedStepIndices: paused.completedStepIndices,
        completedPoses: completedIds,
        elapsedActiveSeconds: snap.totalActiveElapsedSeconds,
        currentPhase: paused.phase === 'completed' ? 'pose' : paused.phase,
        remainingPhaseSeconds: snap.remainingPhaseSeconds,
      }).catch(() => {});
    }
  };

  const handleRestartPose = () => {
    if (!playerState || !playerConfig) return;
    const tNow = Date.now();
    setNowMs(tNow);
    setPlayerState(restartCurrentPose(playerState, playerConfig, tNow));
  };

  const handlePreviousPose = () => {
    if (!playerState || !playerConfig) return;
    const tNow = Date.now();
    setNowMs(tNow);
    setPlayerState(goToPreviousPose(playerState, playerConfig, tNow));
  };

  const handleNextOrSkip = (markCurrentDone: boolean) => {
    if (!playerState || !playerConfig) return;
    const tNow = Date.now();
    setNowMs(tNow);
    setPlayerState(goToNextPose(playerState, playerConfig, tNow, markCurrentDone));
  };

  const promptExit = useCallback(() => {
    if (!playerState || !playerConfig || playerState.status === 'completed' || playerState.status === 'idle') {
      router.back();
      return true;
    }

    Alert.alert(
      'Pause & Exit Practice?',
      'Your progress up to this moment will be saved so you can resume anytime.',
      [
        { text: 'Keep Practicing', style: 'cancel' },
        {
          text: 'Save & Exit',
          style: 'destructive',
          onPress: async () => {
            const tNow = Date.now();
            const paused =
              playerState.status === 'running'
                ? pausePlayer(playerState, playerConfig, tNow)
                : playerState;
            if (user?.uid && activeSessionId && paused.phase !== 'completed') {
              const snap = getPlayerSnapshot(paused, playerConfig, tNow);
              const completedIds = paused.completedStepIndices.map(
                (idx) => playerConfig.steps[idx]?.poseId || ''
              );
              await checkpointSessionPaused({
                userId: user.uid,
                sessionId: activeSessionId,
                currentPoseIndex: paused.currentPoseIndex,
                completedStepIndices: paused.completedStepIndices,
                completedPoses: completedIds,
                elapsedActiveSeconds: snap.totalActiveElapsedSeconds,
                currentPhase: paused.phase,
                remainingPhaseSeconds: snap.remainingPhaseSeconds,
              }).catch(() => {});
            }
            router.back();
          },
        },
      ]
    );
    return true;
  }, [playerState, playerConfig, user?.uid, activeSessionId]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => promptExit());
    return () => sub.remove();
  }, [promptExit]);

  if (loading) {
    return (
      <View style={[styles.container, styles.centerBox]}>
        <ActivityIndicator size="small" color={theme.colors.gold} />
      </View>
    );
  }

  if (!resolved || !resolved.isPlayable || !playerState || !playerConfig) {
    return (
      <View style={[styles.container, styles.centerBox, { padding: 28 }]}>
        <AlertTriangle size={34} color={theme.colors.gold} />
        <Text style={styles.unavailableTitle}>Cannot Start Practice</Text>
        <Text style={styles.unavailableSub}>
          This practice set is unpublished or contains unavailable poses.
        </Text>
        <Pressable style={styles.primaryBtn} onPress={() => router.back()}>
          <Text style={styles.primaryBtnText}>Return</Text>
        </Pressable>
      </View>
    );
  }

  const snapshot = getPlayerSnapshot(playerState, playerConfig, nowMs);
  const currentStep = resolved.items[playerState.currentPoseIndex];
  const currentPose = currentStep?.pose;
  const upcomingStep = resolved.items[playerState.currentPoseIndex + 1];

  if (playerState.status === 'completed') {
    return (
      <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <ScrollView contentContainerStyle={styles.completionContainer}>
          <View style={styles.awardCircle}>
            <Award size={44} color={theme.colors.gold} />
          </View>
          <Text style={styles.completeOverline}>PRACTICE COMPLETE</Text>
          <Text style={styles.completeTitle}>{resolved.set.name}</Text>
          <Text style={styles.completeStats}>
            {snapshot.completedPosesCount} of {snapshot.totalPoses} poses completed ·{' '}
            {formatYogaDuration(snapshot.totalActiveElapsedSeconds)} mindful movement
          </Text>

          {Boolean(resolved.set.closingInstructions) && (
            <View style={styles.closingBox}>
              <Text style={styles.closingHeading}>Closing Reflection</Text>
              <Text style={styles.closingText}>{resolved.set.closingInstructions}</Text>
            </View>
          )}

          <View style={styles.completionActions}>
            <Pressable
              style={styles.primaryBtnFull}
              onPress={() => router.replace('/yoga' as any)}
            >
              <Text style={styles.primaryBtnText}>Back to Yoga Studio</Text>
            </Pressable>
            <Pressable
              style={styles.secondaryBtnFull}
              onPress={() => router.replace('/yoga/history' as any)}
            >
              <Text style={styles.secondaryBtnText}>View Practice History</Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    );
  }

  const displayPose =
    playerState.phase === 'rest' && upcomingStep?.pose ? upcomingStep.pose : currentPose;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Top Player Bar */}
      <View style={styles.topBar}>
        <Pressable onPress={promptExit} style={styles.exitBtn}>
          <X size={20} color="#FFFFFF" />
        </Pressable>
        <View style={styles.topTitleCol}>
          <Text style={styles.topSetName} numberOfLines={1}>
            {resolved.set.name}
          </Text>
          <Text style={styles.topCounters}>
            Pose {snapshot.currentPoseIndex + 1} of {snapshot.totalPoses} ·{' '}
            {snapshot.completedPosesCount} done · {snapshot.remainingPosesCount} left
          </Text>
        </View>
        <Pressable onPress={handleRestartPose} style={styles.exitBtn}>
          <RotateCcw size={18} color={theme.colors.healingGreenLight} />
        </Pressable>
      </View>

      {/* Overall Progress Bar */}
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { width: `${Math.round(snapshot.overallProgress * 100)}%` },
          ]}
        />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: insets.bottom + 135 }}
      >
        {/* Phase Pill + Big Timestamp Clock */}
        <View style={styles.timerHero}>
          <View
            style={[
              styles.phaseBadge,
              playerState.phase === 'rest' && styles.phaseBadgeRest,
              playerState.phase === 'prep' && styles.phaseBadgePrep,
            ]}
          >
            <Text style={styles.phaseBadgeText}>
              {playerState.phase === 'prep'
                ? 'SETTLE IN · PREPARATION'
                : playerState.phase === 'rest'
                  ? 'REST & PREPARE FOR NEXT POSE'
                  : 'ACTIVE POSTURE'}
            </Text>
          </View>

          <Text style={styles.countdownClock}>
            {formatCountdownClock(snapshot.remainingPhaseSeconds)}
          </Text>

          {playerState.status === 'paused' && (
            <Text style={styles.pausedIndicator}>Paused · Tap Resume to continue</Text>
          )}
        </View>

        {/* Visual Media */}
        {displayPose?.media?.imageUrl && (
          <View style={styles.mediaStage}>
            <Image
              source={{ uri: displayPose.media.imageUrl }}
              style={styles.poseMedia}
              contentFit="contain"
              cachePolicy="memory-disk"
              recyclingKey={displayPose.id}
            />
          </View>
        )}

        {/* Active Guidance Card */}
        <View style={styles.guidanceWrap}>
          {playerState.phase === 'prep' ? (
            <>
              <Text style={styles.poseHeading}>Prepare Your Space</Text>
              <Text style={styles.poseSubtitle}>
                First pose: {currentPose?.englishName || 'Guided Pose'}
              </Text>
              <Text style={styles.instructionsText}>
                {resolved.set.preparationInstructions ||
                  'Find a quiet mat space, lengthen your spine, and settle into steady nasal breathing.'}
              </Text>
            </>
          ) : playerState.phase === 'rest' ? (
            <>
              <Text style={styles.poseHeading}>Pause & Transition Mindfully</Text>
              {upcomingStep?.pose && (
                <Text style={styles.poseSubtitle}>
                  Up next: {upcomingStep.pose.englishName} ({upcomingStep.durationSeconds}s)
                </Text>
              )}
              <Text style={styles.instructionsText}>
                Release muscular effort, notice your breath settle, and prepare gently for the next posture.
              </Text>
            </>
          ) : (
            currentPose && (
              <>
                <Text style={styles.poseHeading}>{currentPose.englishName}</Text>
                {Boolean(currentPose.sanskritName) && (
                  <Text style={styles.poseSubtitle}>{currentPose.sanskritName}</Text>
                )}
                <Text style={styles.instructionsText}>
                  {currentPose.detailedInstructions}
                </Text>

                {Boolean(currentPose.breathingInstructions) && (
                  <View style={styles.cueCard}>
                    <Wind size={15} color={theme.colors.healingGreenLight} />
                    <Text style={styles.cueText}>{currentPose.breathingInstructions}</Text>
                  </View>
                )}

                <View style={styles.safetyCard}>
                  <ShieldAlert size={15} color={theme.colors.gold} />
                  <Text style={styles.safetyText}>
                    {currentPose.safetyNotes || DEFAULT_YOGA_SAFETY_NOTICE}
                  </Text>
                </View>
              </>
            )
          )}
        </View>
      </ScrollView>

      {/* Player Controls Dock */}
      <View style={[styles.controlsDock, { paddingBottom: Math.max(16, insets.bottom + 8) }]}>
        <View style={styles.controlsRow}>
          <Pressable
            onPress={handlePreviousPose}
            style={({ pressed }) => [styles.controlCircle, pressed && styles.pressed]}
            accessibilityLabel="Previous pose"
          >
            <SkipBack size={20} color="#FFFFFF" />
          </Pressable>

          {playerState.status === 'running' ? (
            <Pressable
              onPress={handlePause}
              style={({ pressed }) => [styles.mainControlBtn, pressed && styles.pressed]}
              accessibilityLabel="Pause practice"
            >
              <Pause size={24} color="#FFFFFF" fill="#FFFFFF" />
              <Text style={styles.mainControlText}>Pause</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={handleStartOrResume}
              style={({ pressed }) => [styles.mainControlBtn, pressed && styles.pressed]}
              accessibilityLabel={playerState.status === 'idle' ? 'Start' : 'Resume'}
            >
              <Play size={24} color="#FFFFFF" fill="#FFFFFF" />
              <Text style={styles.mainControlText}>
                {playerState.status === 'idle' ? 'Start' : 'Resume'}
              </Text>
            </Pressable>
          )}

          <Pressable
            onPress={() => handleNextOrSkip(true)}
            style={({ pressed }) => [styles.controlCircle, pressed && styles.pressed]}
            accessibilityLabel="Next pose"
          >
            <SkipForward size={20} color="#FFFFFF" />
          </Pressable>
        </View>

        <View style={styles.secondaryControls}>
          <Pressable onPress={handleRestartPose} style={styles.textControlBtn}>
            <Text style={styles.textControlLabel}>Restart Pose</Text>
          </Pressable>
          <Pressable onPress={() => handleNextOrSkip(false)} style={styles.textControlBtn}>
            <Text style={styles.textControlLabel}>Skip Step</Text>
          </Pressable>
          <Pressable onPress={promptExit} style={styles.textControlBtn}>
            <Text style={[styles.textControlLabel, { color: '#FCA5A5' }]}>Exit</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  unavailableTitle: {
    fontFamily: theme.typography.display,
    fontSize: 19,
    color: '#FFFFFF',
  },
  unavailableSub: {
    fontFamily: theme.typography.body,
    fontSize: 13,
    color: 'rgba(255,255,255,0.65)',
    textAlign: 'center',
  },
  primaryBtn: {
    marginTop: 8,
    backgroundColor: theme.colors.healingGreen,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 12,
  },
  primaryBtnText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 14,
    color: '#FFFFFF',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  exitBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#121C16',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitleCol: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  topSetName: {
    fontFamily: theme.typography.display,
    fontSize: 16,
    color: '#FFFFFF',
  },
  topCounters: {
    fontFamily: theme.typography.body,
    fontSize: 11,
    color: theme.colors.healingGreenLight,
    marginTop: 2,
  },
  progressTrack: {
    height: 4,
    backgroundColor: '#1A241E',
    width: '100%',
  },
  progressFill: {
    height: 4,
    backgroundColor: theme.colors.gold,
  },
  scroll: {
    flex: 1,
  },
  timerHero: {
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 12,
  },
  phaseBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(45, 90, 76, 0.35)',
    borderWidth: 1,
    borderColor: 'rgba(163, 189, 177, 0.25)',
  },
  phaseBadgeRest: {
    backgroundColor: 'rgba(212, 175, 55, 0.16)',
    borderColor: 'rgba(212, 175, 55, 0.4)',
  },
  phaseBadgePrep: {
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    borderColor: 'rgba(56, 189, 248, 0.35)',
  },
  phaseBadgeText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 11,
    letterSpacing: 0.8,
    color: '#FFFFFF',
  },
  countdownClock: {
    fontFamily: theme.typography.display,
    fontSize: 52,
    color: '#FFFFFF',
    marginTop: 8,
  },
  pausedIndicator: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 12,
    color: theme.colors.gold,
    marginTop: 2,
  },
  mediaStage: {
    marginHorizontal: 18,
    height: 230,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#121C16',
    borderWidth: 1,
    borderColor: 'rgba(163, 189, 177, 0.18)',
  },
  poseMedia: {
    width: '100%',
    height: '100%',
  },
  guidanceWrap: {
    padding: 20,
    gap: 10,
  },
  poseHeading: {
    fontFamily: theme.typography.display,
    fontSize: 22,
    color: '#FFFFFF',
  },
  poseSubtitle: {
    fontFamily: theme.typography.body,
    fontSize: 14,
    fontStyle: 'italic',
    color: theme.colors.gold,
    marginTop: -4,
  },
  instructionsText: {
    fontFamily: theme.typography.body,
    fontSize: 14,
    lineHeight: 22,
    color: 'rgba(255,255,255,0.84)',
  },
  cueCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#121C16',
    borderWidth: 1,
    borderColor: 'rgba(163, 189, 177, 0.18)',
  },
  cueText: {
    flex: 1,
    fontFamily: theme.typography.body,
    fontSize: 13,
    lineHeight: 19,
    color: theme.colors.healingGreenLight,
  },
  safetyCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(212, 175, 55, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.24)',
  },
  safetyText: {
    flex: 1,
    fontFamily: theme.typography.body,
    fontSize: 12,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.78)',
  },
  controlsDock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(10, 10, 10, 0.96)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
    paddingTop: 12,
    paddingHorizontal: 20,
    gap: 10,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  controlCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#16281E',
    borderWidth: 1,
    borderColor: 'rgba(163, 189, 177, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainControlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 30,
    height: 52,
    borderRadius: 26,
    backgroundColor: theme.colors.healingGreen,
  },
  mainControlText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 16,
    color: '#FFFFFF',
  },
  secondaryControls: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  textControlBtn: {
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  textControlLabel: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 12,
    color: 'rgba(255,255,255,0.7)',
  },
  completionContainer: {
    flexGrow: 1,
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  awardCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: 'rgba(212, 175, 55, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  completeOverline: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 12,
    letterSpacing: 1.4,
    color: theme.colors.gold,
  },
  completeTitle: {
    fontFamily: theme.typography.display,
    fontSize: 26,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  completeStats: {
    fontFamily: theme.typography.body,
    fontSize: 14,
    color: theme.colors.healingGreenLight,
    textAlign: 'center',
  },
  closingBox: {
    width: '100%',
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#121C16',
    borderWidth: 1,
    borderColor: 'rgba(163, 189, 177, 0.2)',
    gap: 6,
  },
  closingHeading: {
    fontFamily: theme.typography.display,
    fontSize: 15,
    color: '#FFFFFF',
  },
  closingText: {
    fontFamily: theme.typography.body,
    fontSize: 13,
    lineHeight: 20,
    color: 'rgba(255,255,255,0.8)',
  },
  completionActions: {
    width: '100%',
    gap: 10,
    marginTop: 8,
  },
  primaryBtnFull: {
    height: 50,
    borderRadius: 14,
    backgroundColor: theme.colors.healingGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnFull: {
    height: 48,
    borderRadius: 14,
    backgroundColor: '#16281E',
    borderWidth: 1,
    borderColor: 'rgba(163, 189, 177, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 14,
    color: theme.colors.healingGreenLight,
  },
  pressed: {
    opacity: 0.82,
  },
});
