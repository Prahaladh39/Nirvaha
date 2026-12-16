import type {
  ResolvedYogaPracticeSet,
  YogaPracticeSession,
  YogaSessionPhase,
} from '../types/yoga';

export type PlayerLifecycleStatus = 'idle' | 'running' | 'paused' | 'completed';
export type PlayerPhase = YogaSessionPhase | 'completed';

export interface PlayerStepConfig {
  poseId: string;
  durationSeconds: number;
  restSecondsAfter: number;
}

export interface YogaPlayerConfig {
  preparationSeconds: number;
  steps: PlayerStepConfig[];
}

export interface YogaPlayerState {
  status: PlayerLifecycleStatus;
  phase: PlayerPhase;
  currentPoseIndex: number;
  phaseDurationMs: number;
  phaseStartedAtMs: number | null;
  phaseElapsedBeforePauseMs: number;
  completedStepIndices: number[];
  activeElapsedBeforeCurrentPhaseMs: number;
}

export interface YogaPlayerSnapshot {
  status: PlayerLifecycleStatus;
  phase: PlayerPhase;
  currentPoseIndex: number;
  totalPoses: number;
  completedPosesCount: number;
  remainingPosesCount: number;
  remainingPhaseMs: number;
  remainingPhaseSeconds: number;
  phaseProgress: number;
  overallProgress: number;
  totalActiveElapsedSeconds: number;
}

export function buildPlayerConfigFromResolvedSet(
  resolved: ResolvedYogaPracticeSet
): YogaPlayerConfig {
  return {
    preparationSeconds: Math.max(0, resolved.set.preparationCountdownSeconds || 0),
    steps: resolved.items.map((item, idx) => ({
      poseId: item.poseId,
      durationSeconds: Math.max(1, item.durationSeconds || 30),
      restSecondsAfter:
        idx < resolved.items.length - 1 ? Math.max(0, item.restSecondsAfter || 0) : 0,
    })),
  };
}

function getPhaseDurationMs(
  phase: PlayerPhase,
  poseIndex: number,
  config: YogaPlayerConfig
): number {
  if (phase === 'prep') {
    return Math.max(0, config.preparationSeconds) * 1000;
  }
  if (phase === 'pose') {
    const step = config.steps[poseIndex];
    return step ? Math.max(1, step.durationSeconds) * 1000 : 0;
  }
  if (phase === 'rest') {
    const step = config.steps[poseIndex];
    return step ? Math.max(0, step.restSecondsAfter) * 1000 : 0;
  }
  return 0;
}

function appendUniqueStep(indices: number[], stepIdx: number): number[] {
  if (indices.includes(stepIdx)) return indices;
  return [...indices, stepIdx].sort((a, b) => a - b);
}

export function createInitialPlayerState(config: YogaPlayerConfig): YogaPlayerState {
  if (config.steps.length === 0) {
    return {
      status: 'completed',
      phase: 'completed',
      currentPoseIndex: 0,
      phaseDurationMs: 0,
      phaseStartedAtMs: null,
      phaseElapsedBeforePauseMs: 0,
      completedStepIndices: [],
      activeElapsedBeforeCurrentPhaseMs: 0,
    };
  }

  const initialPhase: PlayerPhase = config.preparationSeconds > 0 ? 'prep' : 'pose';
  return {
    status: 'idle',
    phase: initialPhase,
    currentPoseIndex: 0,
    phaseDurationMs: getPhaseDurationMs(initialPhase, 0, config),
    phaseStartedAtMs: null,
    phaseElapsedBeforePauseMs: 0,
    completedStepIndices: [],
    activeElapsedBeforeCurrentPhaseMs: 0,
  };
}

export function restorePlayerStateFromSession(
  session: YogaPracticeSession,
  config: YogaPlayerConfig
): YogaPlayerState {
  if (config.steps.length === 0) {
    return createInitialPlayerState(config);
  }

  const safeIndex = Math.max(
    0,
    Math.min(config.steps.length - 1, Number(session.currentPoseIndex || 0))
  );
  const validCompleted = Array.isArray(session.completedStepIndices)
    ? session.completedStepIndices.filter((idx) => idx >= 0 && idx < config.steps.length)
    : [];

  if (session.status === 'completed') {
    return {
      status: 'completed',
      phase: 'completed',
      currentPoseIndex: config.steps.length - 1,
      phaseDurationMs: 0,
      phaseStartedAtMs: null,
      phaseElapsedBeforePauseMs: 0,
      completedStepIndices: config.steps.map((_, idx) => idx),
      activeElapsedBeforeCurrentPhaseMs: Number(session.elapsedActiveSeconds || 0) * 1000,
    };
  }

  const restoredPhase: PlayerPhase =
    session.currentPhase === 'prep' && config.preparationSeconds > 0
      ? 'prep'
      : session.currentPhase === 'rest' &&
          safeIndex < config.steps.length - 1 &&
          config.steps[safeIndex].restSecondsAfter > 0
        ? 'rest'
        : 'pose';

  const durationMs = getPhaseDurationMs(restoredPhase, safeIndex, config);
  const remainingMs = Math.max(
    0,
    Math.min(durationMs, Number(session.remainingPhaseSeconds || 0) * 1000 || durationMs)
  );

  return {
    status: 'paused',
    phase: restoredPhase,
    currentPoseIndex: safeIndex,
    phaseDurationMs: durationMs,
    phaseStartedAtMs: null,
    phaseElapsedBeforePauseMs: Math.max(0, durationMs - remainingMs),
    completedStepIndices: validCompleted,
    activeElapsedBeforeCurrentPhaseMs: Number(session.elapsedActiveSeconds || 0) * 1000,
  };
}

export function startPlayer(state: YogaPlayerState, nowMs: number): YogaPlayerState {
  if (state.status === 'completed' || state.status === 'running') {
    return state;
  }
  return {
    ...state,
    status: 'running',
    phaseStartedAtMs: nowMs,
  };
}

export function pausePlayer(
  state: YogaPlayerState,
  config: YogaPlayerConfig,
  nowMs: number
): YogaPlayerState {
  if (state.status !== 'running') {
    return state;
  }
  const synced = advancePlayerIfElapsed(state, config, nowMs);
  if (synced.status !== 'running') {
    return synced;
  }
  const elapsedThisRun =
    synced.phaseStartedAtMs !== null ? Math.max(0, nowMs - synced.phaseStartedAtMs) : 0;

  return {
    ...synced,
    status: 'paused',
    phaseStartedAtMs: null,
    phaseElapsedBeforePauseMs: Math.min(
      synced.phaseDurationMs,
      synced.phaseElapsedBeforePauseMs + elapsedThisRun
    ),
  };
}

export function resumePlayer(state: YogaPlayerState, nowMs: number): YogaPlayerState {
  if (state.status !== 'paused' && state.status !== 'idle') {
    return state;
  }
  return {
    ...state,
    status: 'running',
    phaseStartedAtMs: nowMs,
  };
}

/**
 * Timestamp-accurate state progression. Safe against app backgrounding, sleeps,
 * or UI throttling because all transitions compute strictly from elapsed wall time.
 */
export function advancePlayerIfElapsed(
  state: YogaPlayerState,
  config: YogaPlayerConfig,
  nowMs: number
): YogaPlayerState {
  if (state.status !== 'running' || state.phase === 'completed' || state.phaseStartedAtMs === null) {
    return state;
  }

  let current = state;
  let cursorStartMs = state.phaseStartedAtMs;
  let elapsedOffsetMs = state.phaseElapsedBeforePauseMs;

  // Iteratively transition completed phases up to nowMs (capped by steps.length * 3 + 2 for safety)
  const maxTransitions = Math.max(10, config.steps.length * 3 + 5);
  for (let iter = 0; iter < maxTransitions; iter += 1) {
    const totalElapsedInPhase = elapsedOffsetMs + Math.max(0, nowMs - cursorStartMs);
    if (totalElapsedInPhase < current.phaseDurationMs) {
      if (current === state) {
        return state;
      }
      return {
        ...current,
        phaseStartedAtMs: cursorStartMs,
        phaseElapsedBeforePauseMs: elapsedOffsetMs,
      };
    }

    const leftoverMs = totalElapsedInPhase - current.phaseDurationMs;
    const completedPhaseActiveMs =
      current.phase === 'pose' ? current.phaseDurationMs : 0;

    if (current.phase === 'prep') {
      const nextDuration = getPhaseDurationMs('pose', current.currentPoseIndex, config);
      current = {
        ...current,
        phase: 'pose',
        phaseDurationMs: nextDuration,
        phaseStartedAtMs: nowMs,
        phaseElapsedBeforePauseMs: 0,
        activeElapsedBeforeCurrentPhaseMs: current.activeElapsedBeforeCurrentPhaseMs,
      };
      cursorStartMs = nowMs;
      elapsedOffsetMs = leftoverMs;
      continue;
    }

    if (current.phase === 'pose') {
      const updatedCompleted = appendUniqueStep(
        current.completedStepIndices,
        current.currentPoseIndex
      );
      const step = config.steps[current.currentPoseIndex];
      const hasNextPose = current.currentPoseIndex < config.steps.length - 1;

      if (!hasNextPose) {
        return {
          status: 'completed',
          phase: 'completed',
          currentPoseIndex: current.currentPoseIndex,
          phaseDurationMs: 0,
          phaseStartedAtMs: null,
          phaseElapsedBeforePauseMs: 0,
          completedStepIndices: updatedCompleted,
          activeElapsedBeforeCurrentPhaseMs:
            current.activeElapsedBeforeCurrentPhaseMs + completedPhaseActiveMs,
        };
      }

      if (step && step.restSecondsAfter > 0) {
        const restDuration = getPhaseDurationMs('rest', current.currentPoseIndex, config);
        current = {
          ...current,
          phase: 'rest',
          phaseDurationMs: restDuration,
          phaseStartedAtMs: nowMs,
          phaseElapsedBeforePauseMs: 0,
          completedStepIndices: updatedCompleted,
          activeElapsedBeforeCurrentPhaseMs:
            current.activeElapsedBeforeCurrentPhaseMs + completedPhaseActiveMs,
        };
        cursorStartMs = nowMs;
        elapsedOffsetMs = leftoverMs;
        continue;
      }

      const nextIdx = current.currentPoseIndex + 1;
      const nextPoseDuration = getPhaseDurationMs('pose', nextIdx, config);
      current = {
        ...current,
        phase: 'pose',
        currentPoseIndex: nextIdx,
        phaseDurationMs: nextPoseDuration,
        phaseStartedAtMs: nowMs,
        phaseElapsedBeforePauseMs: 0,
        completedStepIndices: updatedCompleted,
        activeElapsedBeforeCurrentPhaseMs:
          current.activeElapsedBeforeCurrentPhaseMs + completedPhaseActiveMs,
      };
      cursorStartMs = nowMs;
      elapsedOffsetMs = leftoverMs;
      continue;
    }

    if (current.phase === 'rest') {
      const nextIdx = current.currentPoseIndex + 1;
      if (nextIdx >= config.steps.length) {
        return {
          status: 'completed',
          phase: 'completed',
          currentPoseIndex: config.steps.length - 1,
          phaseDurationMs: 0,
          phaseStartedAtMs: null,
          phaseElapsedBeforePauseMs: 0,
          completedStepIndices: current.completedStepIndices,
          activeElapsedBeforeCurrentPhaseMs: current.activeElapsedBeforeCurrentPhaseMs,
        };
      }

      const nextPoseDuration = getPhaseDurationMs('pose', nextIdx, config);
      current = {
        ...current,
        phase: 'pose',
        currentPoseIndex: nextIdx,
        phaseDurationMs: nextPoseDuration,
        phaseStartedAtMs: nowMs,
        phaseElapsedBeforePauseMs: 0,
      };
      cursorStartMs = nowMs;
      elapsedOffsetMs = leftoverMs;
      continue;
    }
  }

  return current;
}

export function restartCurrentPose(
  state: YogaPlayerState,
  config: YogaPlayerConfig,
  nowMs: number
): YogaPlayerState {
  if (state.status === 'completed' || config.steps.length === 0) {
    return state;
  }
  const durationMs = getPhaseDurationMs('pose', state.currentPoseIndex, config);
  const keepRunning = state.status === 'running';
  return {
    ...state,
    phase: 'pose',
    phaseDurationMs: durationMs,
    phaseStartedAtMs: keepRunning ? nowMs : null,
    phaseElapsedBeforePauseMs: 0,
  };
}

export function goToNextPose(
  state: YogaPlayerState,
  config: YogaPlayerConfig,
  nowMs: number,
  markCurrentCompleted: boolean
): YogaPlayerState {
  if (state.status === 'completed' || config.steps.length === 0) {
    return state;
  }

  const nextCompleted =
    markCurrentCompleted && state.phase === 'pose'
      ? appendUniqueStep(state.completedStepIndices, state.currentPoseIndex)
      : state.completedStepIndices;

  // If still in prep, advance to pose 0
  if (state.phase === 'prep') {
    const durationMs = getPhaseDurationMs('pose', 0, config);
    return {
      ...state,
      phase: 'pose',
      currentPoseIndex: 0,
      phaseDurationMs: durationMs,
      phaseStartedAtMs: state.status === 'running' ? nowMs : null,
      phaseElapsedBeforePauseMs: 0,
      completedStepIndices: nextCompleted,
    };
  }

  const nextIdx = state.currentPoseIndex + 1;
  if (nextIdx >= config.steps.length) {
    return {
      status: 'completed',
      phase: 'completed',
      currentPoseIndex: config.steps.length - 1,
      phaseDurationMs: 0,
      phaseStartedAtMs: null,
      phaseElapsedBeforePauseMs: 0,
      completedStepIndices: nextCompleted,
      activeElapsedBeforeCurrentPhaseMs: state.activeElapsedBeforeCurrentPhaseMs,
    };
  }

  const durationMs = getPhaseDurationMs('pose', nextIdx, config);
  return {
    ...state,
    phase: 'pose',
    currentPoseIndex: nextIdx,
    phaseDurationMs: durationMs,
    phaseStartedAtMs: state.status === 'running' ? nowMs : null,
    phaseElapsedBeforePauseMs: 0,
    completedStepIndices: nextCompleted,
  };
}

export function goToPreviousPose(
  state: YogaPlayerState,
  config: YogaPlayerConfig,
  nowMs: number
): YogaPlayerState {
  if (state.status === 'completed' || config.steps.length === 0) {
    return state;
  }
  const targetIdx =
    state.phase === 'rest'
      ? state.currentPoseIndex
      : Math.max(0, state.currentPoseIndex - 1);
  const durationMs = getPhaseDurationMs('pose', targetIdx, config);
  return {
    ...state,
    phase: 'pose',
    currentPoseIndex: targetIdx,
    phaseDurationMs: durationMs,
    phaseStartedAtMs: state.status === 'running' ? nowMs : null,
    phaseElapsedBeforePauseMs: 0,
  };
}

export function getPlayerSnapshot(
  state: YogaPlayerState,
  config: YogaPlayerConfig,
  nowMs: number
): YogaPlayerSnapshot {
  const totalPoses = config.steps.length;
  const elapsedInPhase =
    state.status === 'running' && state.phaseStartedAtMs !== null
      ? state.phaseElapsedBeforePauseMs + Math.max(0, nowMs - state.phaseStartedAtMs)
      : state.phaseElapsedBeforePauseMs;

  const boundedElapsed = Math.min(state.phaseDurationMs, Math.max(0, elapsedInPhase));
  const remainingPhaseMs =
    state.status === 'completed'
      ? 0
      : Math.max(0, state.phaseDurationMs - boundedElapsed);

  const phaseProgress =
    state.status === 'completed'
      ? 1
      : state.phaseDurationMs > 0
        ? Math.min(1, boundedElapsed / state.phaseDurationMs)
        : 0;

  const completedPosesCount = state.completedStepIndices.length;
  const remainingPosesCount = Math.max(0, totalPoses - completedPosesCount);
  const overallProgress =
    totalPoses === 0
      ? 1
      : state.status === 'completed'
        ? 1
        : Math.min(
            1,
            (completedPosesCount + (state.phase === 'pose' ? phaseProgress : 0)) / totalPoses
          );

  const currentActiveMs =
    state.phase === 'pose' && state.status !== 'completed' ? boundedElapsed : 0;

  return {
    status: state.status,
    phase: state.phase,
    currentPoseIndex: state.currentPoseIndex,
    totalPoses,
    completedPosesCount,
    remainingPosesCount,
    remainingPhaseMs,
    remainingPhaseSeconds: Math.max(0, Math.ceil(remainingPhaseMs / 1000)),
    phaseProgress,
    overallProgress,
    totalActiveElapsedSeconds: Math.round(
      (state.activeElapsedBeforeCurrentPhaseMs + currentActiveMs) / 1000
    ),
  };
}
