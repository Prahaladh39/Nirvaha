import { BlurView } from "expo-blur";
import Constants from "expo-constants";
import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
} from "expo-audio";
import { LinearGradient } from "expo-linear-gradient";
import {
  Pause,
  Play,
  RefreshCw,
  Repeat,
  SkipBack,
  SkipForward,
  WifiOff,
  X,
} from "lucide-react-native";
import React, { useEffect, useMemo, useState, useRef } from "react";
import {
  ActivityIndicator,
  Dimensions,
  GestureResponderEvent,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  Easing,
  FadeIn,
  SlideInDown,
  SlideOutDown,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Path,
  Stop,
} from "react-native-svg";
import { SoundTrack } from "../../constants/soundHealingData";
import { theme } from "../../constants/theme";
import { useRecommendations } from "../../contexts/RecommendationContext";
import { useEngagement } from "../../contexts/EngagementContext";
import {
  checkAudioStreamReachable,
  OFFLINE_PLAYBACK_ERROR_MESSAGE,
} from "../../services/soundHealingService";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");
const ARTWORK_SIZE = SCREEN_WIDTH * 0.82

interface SoundPlayerProps {
  track: SoundTrack | null;
  onClose: () => void;
  playlist?: SoundTrack[];
  onTrackChange?: (track: SoundTrack) => void;
}

interface VisualTheme {
  primary: string;
  secondary: string;
  glow: string;
  accent: string;
  bgColors: string[];
  tagBg: string;
  tagText: string;
  insightBg: string;
  quote: string;
  intention: string;
  tags: string[];
}

const AnimatedPath = Animated.createAnimatedComponent(Path);

// Returns a calm, neutral visual theme mapped to each Sound Healing playlist
function getTrackTheme(track: SoundTrack | null): VisualTheme {
  const defaultTheme: VisualTheme = {
    primary: "#E6F4FE",
    secondary: "rgba(255, 255, 255, 0.65)",
    glow: "rgba(45, 90, 76, 0.35)",
    accent: "#D4AF37",
    bgColors: ["#0E2A1C", "#071710"],
    tagBg: "rgba(212, 175, 55, 0.12)",
    tagText: "#D4AF37",
    insightBg: "rgba(255, 255, 255, 0.03)",
    quote: "Take a slow breath and let the sound support a quiet moment.",
    intention: "Calm Listening",
    tags: ["Relaxation", "Stillness", "Mindfulness"],
  };

  if (!track) return defaultTheme;

  const category = (track.playlistId || track.category || "").toLowerCase();

  if (category === "chittodvega") {
    return {
      primary: "#E0F2EE",
      secondary: "rgba(200, 235, 226, 0.72)",
      glow: "rgba(77, 182, 155, 0.35)",
      accent: "#6BC5B0",
      bgColors: ["#0D2A23", "#05120F"],
      tagBg: "rgba(107, 197, 176, 0.12)",
      tagText: "#6BC5B0",
      insightBg: "rgba(107, 197, 176, 0.05)",
      quote: "Settle into steady sound and give your thoughts space to slow down.",
      intention: "Calm & Stillness",
      tags: ["Stillness", "Ambient", "Water"],
    };
  }

  if (category === "vishada") {
    return {
      primary: "#FFEAD1",
      secondary: "rgba(255, 222, 186, 0.72)",
      glow: "rgba(229, 169, 60, 0.35)",
      accent: "#E5A93C",
      bgColors: ["#2B1B0D", "#150D07"],
      tagBg: "rgba(229, 169, 60, 0.12)",
      tagText: "#E5A93C",
      insightBg: "rgba(229, 169, 60, 0.05)",
      quote: "Warm acoustic sounds crafted for gentle moments of renewal.",
      intention: "Warmth & Renewal",
      tags: ["Warmth", "Acoustic", "Renewal"],
    };
  }

  if (category === "anavasthitatva") {
    return {
      primary: "#E8F5E9",
      secondary: "rgba(200, 230, 201, 0.72)",
      glow: "rgba(129, 199, 132, 0.32)",
      accent: "#81C784",
      bgColors: ["#132418", "#070E09"],
      tagBg: "rgba(129, 199, 132, 0.12)",
      tagText: "#81C784",
      insightBg: "rgba(129, 199, 132, 0.05)",
      quote: "Notice the steady rhythm and reconnect with the present moment.",
      intention: "Grounding",
      tags: ["Grounding", "Rhythm", "Stability"],
    };
  }

  if (category === "ati_jagaran") {
    return {
      primary: "#E8EAF6",
      secondary: "rgba(197, 202, 233, 0.72)",
      glow: "rgba(121, 134, 203, 0.3)",
      accent: "#7986CB",
      bgColors: ["#0C0E24", "#050611"],
      tagBg: "rgba(121, 134, 203, 0.12)",
      tagText: "#7986CB",
      insightBg: "rgba(121, 134, 203, 0.05)",
      quote: "Unwind gradually with soft soundscapes curated for evening rest.",
      intention: "Deep Rest",
      tags: ["Evening", "Rest", "Wind-down"],
    };
  }

  if (category === "krodha_prakopa") {
    return {
      primary: "#E0F7FA",
      secondary: "rgba(178, 235, 242, 0.72)",
      glow: "rgba(77, 208, 225, 0.32)",
      accent: "#4DD0E1",
      bgColors: ["#0A252D", "#041114"],
      tagBg: "rgba(77, 208, 225, 0.12)",
      tagText: "#4DD0E1",
      insightBg: "rgba(77, 208, 225, 0.05)",
      quote: "Pause, soften your shoulders, and let cooling sounds create breathing room.",
      intention: "Cooling & Release",
      tags: ["Release", "Cooling", "Pause"],
    };
  }

  if (category === "samskara_udbodhana") {
    return {
      primary: "#F3E5F5",
      secondary: "rgba(225, 190, 231, 0.72)",
      glow: "rgba(186, 104, 200, 0.28)",
      accent: "#C58FD1",
      bgColors: ["#241226", "#100712"],
      tagBg: "rgba(197, 143, 209, 0.12)",
      tagText: "#C58FD1",
      insightBg: "rgba(197, 143, 209, 0.05)",
      quote: "Gentle instrumental textures intended to support quiet comfort.",
      intention: "Comfort",
      tags: ["Comfort", "Gentle", "Reflection"],
    };
  }

  if (category === "indriya_pratighata") {
    return {
      primary: "#E6F4FE",
      secondary: "rgba(200, 225, 240, 0.72)",
      glow: "rgba(120, 180, 210, 0.3)",
      accent: "#7FB9D6",
      bgColors: ["#10242B", "#071115"],
      tagBg: "rgba(127, 185, 214, 0.12)",
      tagText: "#7FB9D6",
      insightBg: "rgba(127, 185, 214, 0.05)",
      quote: "Spacious tones designed to support calm attention and uncluttered focus.",
      intention: "Clarity & Focus",
      tags: ["Clarity", "Focus", "Minimal"],
    };
  }

  return defaultTheme;
}

// Slowly drifting, organic background circles
function DriftingOrbs({ colors }: { colors: string[] }) {
  const orb1X = useSharedValue(0);
  const orb1Y = useSharedValue(0);
  const orb1Scale = useSharedValue(1);

  const orb2X = useSharedValue(0);
  const orb2Y = useSharedValue(0);
  const orb2Scale = useSharedValue(1);

  useEffect(() => {
    orb1X.value = withRepeat(
      withSequence(
        withTiming(45, { duration: 11000, easing: Easing.inOut(Easing.ease) }),
        withTiming(-35, { duration: 13000, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 10000, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
    orb1Y.value = withRepeat(
      withSequence(
        withTiming(-55, { duration: 12000, easing: Easing.inOut(Easing.ease) }),
        withTiming(45, { duration: 12000, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 10000, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
    orb1Scale.value = withRepeat(
      withSequence(
        withTiming(1.3, { duration: 8000, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.85, { duration: 8000, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );

    orb2X.value = withRepeat(
      withSequence(
        withTiming(-55, { duration: 13000, easing: Easing.inOut(Easing.ease) }),
        withTiming(35, { duration: 11000, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 12000, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
    orb2Y.value = withRepeat(
      withSequence(
        withTiming(45, { duration: 11000, easing: Easing.inOut(Easing.ease) }),
        withTiming(-35, { duration: 13000, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 11000, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
    orb2Scale.value = withRepeat(
      withSequence(
        withTiming(0.8, { duration: 9500, easing: Easing.inOut(Easing.ease) }),
        withTiming(1.25, { duration: 7500, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, []);

  const style1 = useAnimatedStyle(() => ({
    transform: [
      { translateX: orb1X.value },
      { translateY: orb1Y.value },
      { scale: orb1Scale.value }
    ],
  }));

  const style2 = useAnimatedStyle(() => ({
    transform: [
      { translateX: orb2X.value },
      { translateY: orb2Y.value },
      { scale: orb2Scale.value }
    ],
  }));

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[styles.ambientOrb, styles.orb1, style1, { backgroundColor: colors[0] }]} />
      <Animated.View style={[styles.ambientOrb, styles.orb2, style2, { backgroundColor: colors[1] || colors[0] }]} />
    </View>
  );
}

// Sparse, elegant upward drifting golden particles
function GoldenParticle({ delay, startX, accentColor }: { delay: number; startX: number; accentColor: string }) {
  const y = useSharedValue(SCREEN_HEIGHT);
  const x = useSharedValue(startX);
  const opacity = useSharedValue(0);

  useEffect(() => {
    y.value = withRepeat(
      withSequence(
        withTiming(SCREEN_HEIGHT, { duration: 0 }),
        withDelay(
          delay,
          withTiming(-40, {
            duration: 11000 + Math.random() * 4000,
            easing: Easing.linear,
          })
        )
      ),
      -1,
      false
    );

    x.value = withRepeat(
      withSequence(
        withTiming(startX + 20, { duration: 3000 + Math.random() * 1000, easing: Easing.inOut(Easing.ease) }),
        withTiming(startX - 20, { duration: 3000 + Math.random() * 1000, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );

    opacity.value = withRepeat(
      withSequence(
        withDelay(delay, withTiming(0.45, { duration: 1800 })),
        withTiming(0.45, { duration: 5500 }),
        withTiming(0, { duration: 1800 })
      ),
      -1,
      false
    );
  }, [delay, startX]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.particle,
        animatedStyle,
        { backgroundColor: accentColor }
      ]}
    />
  );
}

function FloatingParticles({ accentColor }: { accentColor: string }) {
  const particles = useMemo(() => {
    return Array.from({ length: 15 }).map((_, i) => ({
      id: i,
      delay: i * 700,
      startX: Math.random() * SCREEN_WIDTH,
    }));
  }, []);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {particles.map((p) => (
        <GoldenParticle key={p.id} delay={p.delay} startX={p.startX} accentColor={accentColor} />
      ))}
    </View>
  );
}

// Meditative wave representing a deep, conscious breathing pattern
function BreathingWaveform({ playing, accentColor }: { playing: boolean; accentColor: string }) {
  const time = useSharedValue(0);
  const breathePhase = useSharedValue(0.5);

  useEffect(() => {
    if (playing) {
      time.value = withRepeat(
        withTiming(100, { duration: 13000, easing: Easing.linear }),
        -1,
        false
      );
      breathePhase.value = withRepeat(
        withSequence(
          withTiming(1.0, { duration: 3800, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.25, { duration: 3800, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      );
    } else {
      time.value = withTiming(time.value, { duration: 400 });
      breathePhase.value = withTiming(0.35, { duration: 600 });
    }
  }, [playing]);

  const animatedProps1 = useAnimatedProps(() => {
    const width = 300;
    const height = 60;
    const steps = 30;
    const currentBreathe = breathePhase.value;
    const t = time.value;
    const points = [];

    for (let i = 0; i <= steps; i++) {
      const x = (i / steps) * width;
      // Deep wave representing inhale/exhale cycles
      const wave1 = Math.sin((i / steps) * Math.PI * 2 + t * 0.45) * 16 * currentBreathe;
      const wave2 = Math.cos((i / steps) * Math.PI * 4.5 - t * 0.6) * 5 * currentBreathe;
      const y = height / 2 + wave1 + wave2;
      points.push(`${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }

    return {
      d: points.join(" "),
    };
  });

  const animatedProps2 = useAnimatedProps(() => {
    const width = 300;
    const height = 60;
    const steps = 30;
    const currentBreathe = breathePhase.value;
    const t = time.value;
    const points = [];

    for (let i = 0; i <= steps; i++) {
      const x = (i / steps) * width;
      const wave1 = Math.sin((i / steps) * Math.PI * 2.2 - t * 0.35) * 12 * currentBreathe;
      const wave2 = Math.cos((i / steps) * Math.PI * 5 + t * 0.5) * 4 * currentBreathe;
      const y = height / 2 + wave1 + wave2;
      points.push(`${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }

    return {
      d: points.join(" "),
    };
  });

  return (
    <View style={styles.waveformContainer}>
      <Svg width={300} height={60} viewBox="0 0 300 60">
        <Defs>
          <SvgLinearGradient id="waveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor={accentColor} stopOpacity="0" />
            <Stop offset="25%" stopColor={accentColor} stopOpacity="0.4" />
            <Stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.9" />
            <Stop offset="75%" stopColor={accentColor} stopOpacity="0.4" />
            <Stop offset="100%" stopColor={accentColor} stopOpacity="0" />
          </SvgLinearGradient>
        </Defs>
        {/* Layered secondary ambient wave */}
        <AnimatedPath
          animatedProps={animatedProps2}
          stroke="url(#waveGrad)"
          strokeWidth={1.5}
          fill="none"
          opacity={0.4}
        />
        {/* Main glowing white-gold wave */}
        <AnimatedPath
          animatedProps={animatedProps1}
          stroke="url(#waveGrad)"
          strokeWidth={2.5}
          fill="none"
          opacity={0.8}
        />
      </Svg>
    </View>
  );
}

// Custom botanical illustration for Reflection Card
const LeafIllustration = ({ color }: { color: string }) => (
  <Svg width={32} height={32} viewBox="0 0 32 32" style={styles.leafIcon}>
    <Path
      d="M16 26C16 26 16 19 16 12C16 12 12 15 10 12C8.5 9.5 10.5 7 13 8C15.5 9 16 12 16 12C16 12 16.5 9 19 8C21.5 7 23.5 9.5 22 12C20 15 16 12 16 12C16 12 16 5 16 5"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      fill="none"
      opacity={0.7}
    />
  </Svg>
);

export default function SoundPlayer({
  track,
  onClose,
  playlist = [],
  onTrackChange,
}: SoundPlayerProps) {
  const { recordActivityCompletion } = useRecommendations();
  const { getSavedPosition, reportProgress } = useEngagement();
  const player = useAudioPlayer(null, { updateInterval: 200 });
  const status = useAudioPlayerStatus(player);
  const [progressWidth, setProgressWidth] = useState(0);
  const [isPlayState, setIsPlayState] = useState(false);
  const [isCheckingNetwork, setIsCheckingNetwork] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const loadedTrackIdRef = useRef<string | null>(null);
  const completedTrackIdsRef = useRef<Set<string>>(new Set());
  const latestTrackPosRef = useRef<{ id: string; title: string; category: string; pos: number; dur: number } | null>(null);
  const [isAutoPlayPending, setIsAutoPlayPending] = useState(false);
  const loadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: false,
      interruptionMode: "doNotMix",
      allowsRecording: false,
      shouldPlayInBackground: false,
      shouldRouteThroughEarpiece: false,
    }).catch((error) => {
      console.warn("Unable to configure audio mode", error);
    });
  }, []);

  useEffect(() => {
    let cancelled = false;

    if (!track) {
      loadedTrackIdRef.current = null;
      setPlaybackError(null);
      setIsCheckingNetwork(false);
      setIsAutoPlayPending(false);
      if (loadTimerRef.current) {
        clearTimeout(loadTimerRef.current);
        loadTimerRef.current = null;
      }
      return;
    }

    const isSameTrack = loadedTrackIdRef.current === track.id && retryToken === 0;
    if (isSameTrack) return;

    setPlaybackError(null);
    setIsCheckingNetwork(true);
    setIsAutoPlayPending(false);
    setIsPlayState(false);
    try {
      player.pause();
    } catch {
      // ignore pause errors before replacement
    }

    if (loadTimerRef.current) {
      clearTimeout(loadTimerRef.current);
      loadTimerRef.current = null;
    }

    checkAudioStreamReachable(track.audioUrl).then((check) => {
      if (cancelled) return;
      setIsCheckingNetwork(false);

      if (!check.reachable || !track.audioUrl) {
        loadedTrackIdRef.current = null;
        setPlaybackError(check.reason || OFFLINE_PLAYBACK_ERROR_MESSAGE);
        return;
      }

      try {
        player.replace({ uri: track.audioUrl });
        player.loop = true;
        const savedPos = getSavedPosition(`sound:${track.id}`);
        player.seekTo(savedPos > 3 ? savedPos : 0).catch(() => undefined);
        loadedTrackIdRef.current = track.id;
        setIsAutoPlayPending(true);

        // Guard against hanging stream loads
        loadTimerRef.current = setTimeout(() => {
          setIsAutoPlayPending((pending) => {
            if (pending) {
              setPlaybackError(OFFLINE_PLAYBACK_ERROR_MESSAGE);
            }
            return false;
          });
        }, 12000);
      } catch (error) {
        console.warn("Unable to replace remote audio source", error);
        loadedTrackIdRef.current = null;
        setPlaybackError("Unable to load this audio track. Please try again.");
      }
    });

    return () => {
      cancelled = true;
    };
  }, [player, track, retryToken, getSavedPosition]);

  useEffect(() => {
    if (track && status.isLoaded && isAutoPlayPending) {
      if (loadTimerRef.current) {
        clearTimeout(loadTimerRef.current);
        loadTimerRef.current = null;
      }
      setPlaybackError(null);
      player.play();
      setIsAutoPlayPending(false);
      setIsPlayState(true);
    }
  }, [status.isLoaded, track, isAutoPlayPending, player]);

  useEffect(() => {
    return () => {
      if (loadTimerRef.current) {
        clearTimeout(loadTimerRef.current);
        loadTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    player.loop = true; // Enable native loop
  }, [player, track]);

  useEffect(() => {
    if (status.isLoaded) {
      player.loop = true;
    }
  }, [status.isLoaded, player]);

  useEffect(() => {
    if (status.didJustFinish) {
      if (track && !completedTrackIdsRef.current.has(track.id)) {
        completedTrackIdsRef.current.add(track.id);
        const recCategory = track.category === "healing-vibes" ? "meditation" : "sound";
        recordActivityCompletion(`sound:${track.id}`, recCategory, track.title).catch(() => {});
      }
      player.seekTo(0)
        .then(() => {
          player.play();
          setIsPlayState(true);
        })
        .catch((error) => {
          console.warn("Unable to loop audio on finish", error);
        });
    }
  }, [status.didJustFinish, player, track, recordActivityCompletion]);

  useEffect(() => {
    if (!track) return;
    const durationSec = status.duration || 0;
    const currentSec = status.currentTime || 0;
    const engType = track.category === "healing-vibes" ? "meditation" : "audio";
    const cat = track.category || "sound-healing";

    latestTrackPosRef.current = {
      id: track.id,
      title: track.title,
      category: cat,
      pos: currentSec,
      dur: durationSec,
    };

    if (currentSec >= 3) {
      reportProgress({
        contentId: `sound:${track.id}`,
        contentType: engType,
        title: track.title,
        category: cat,
        routePathname: "/(tabs)/sound-healing",
        positionSeconds: currentSec,
        durationSeconds: durationSec,
        didJustFinish: status.didJustFinish,
      }).catch(() => {});
    }

    if (completedTrackIdsRef.current.has(track.id)) return;
    if (durationSec > 0 && currentSec >= Math.min(durationSec * 0.75, Math.max(20, durationSec - 5))) {
      completedTrackIdsRef.current.add(track.id);
      const recCategory = track.category === "healing-vibes" ? "meditation" : "sound";
      recordActivityCompletion(`sound:${track.id}`, recCategory, track.title).catch(() => {});
    }
  }, [track, status.currentTime, status.duration, status.didJustFinish, recordActivityCompletion, reportProgress]);

  useEffect(() => {
    if (!track && latestTrackPosRef.current && latestTrackPosRef.current.pos > 0) {
      const snap = latestTrackPosRef.current;
      const engType = snap.category === "healing-vibes" ? "meditation" : "audio";
      reportProgress({
        contentId: `sound:${snap.id}`,
        contentType: engType,
        title: snap.title,
        category: snap.category,
        routePathname: "/(tabs)/sound-healing",
        positionSeconds: snap.pos,
        durationSeconds: snap.dur,
        forceSync: true,
      }).catch(() => {});
      latestTrackPosRef.current = null;
    }
  }, [track, reportProgress]);

  useEffect(() => {
    setIsPlayState(status.playing);
  }, [status.playing]);

  // Clean up playback when component unmounts
  useEffect(() => {
    return () => {
      try {
        player.pause();
      } catch {
        // ignore
      }
    };
  }, [player]);

  const isPlaying = isPlayState;
  const duration = status.duration || 0;
  const currentTime = status.currentTime || 0;
  const progress =
    duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const activeIndex = track
    ? playlist.findIndex((item) => item.id === track.id)
    : -1;
  const canSkip = playlist.length > 1 && activeIndex >= 0;

  // Slowly pulsing breathing effect for artwork
  const pulseValue = useSharedValue(1);
  const energyRingScale = useSharedValue(1);
  const energyRingOpacity = useSharedValue(0.4);

  useEffect(() => {
    if (isPlaying) {
      pulseValue.value = withRepeat(
        withSequence(
          withTiming(1.05, { duration: 3800, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.97, { duration: 3800, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      );
      energyRingScale.value = withRepeat(
        withSequence(
          withTiming(1.12, { duration: 3800, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.96, { duration: 3800, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      );
      energyRingOpacity.value = withRepeat(
        withSequence(
          withTiming(0.7, { duration: 3800, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.35, { duration: 3800, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      );
    } else {
      pulseValue.value = withTiming(1, { duration: 600 });
      energyRingScale.value = withTiming(1, { duration: 600 });
      energyRingOpacity.value = withTiming(0.4, { duration: 600 });
    }
  }, [isPlaying]);

  const pulsingArtworkStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseValue.value }],
  }));

  const breathingRingStyle = useAnimatedStyle(() => ({
    transform: [{ scale: energyRingScale.value }],
    opacity: energyRingOpacity.value,
  }));

  const elapsed = useMemo(() => {
    const seconds = Math.floor(currentTime);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }, [currentTime]);

  const formattedDuration = useMemo(() => {
    const totalSec = Math.floor(duration);
    if (totalSec > 0) {
      return `${Math.floor(totalSec / 60)}:${String(totalSec % 60).padStart(2, "0")}`;
    }
    return track?.duration || "0:00";
  }, [duration, track?.duration]);

  const handlePlayPause = () => {
    if (!track) return;
    if (playbackError) {
      setRetryToken((prev) => prev + 1);
      return;
    }
    if (isCheckingNetwork || (!status.isLoaded && isAutoPlayPending)) return;
    if (!status.isLoaded) {
      setRetryToken((prev) => prev + 1);
      return;
    }
    if (isPlaying) {
      player.pause();
      setIsPlayState(false);
    } else {
      if (status.didJustFinish) {
        player.seekTo(0).catch(() => undefined);
      }
      player.play();
      setIsPlayState(true);
    }
  };

  const handleClose = () => {
    onClose();
  };

  const handleSkip = (direction: 1 | -1) => {
    if (!canSkip) return;
    const nextIndex = (activeIndex + direction + playlist.length) % playlist.length;
    const nextTrack = playlist[nextIndex];
    if (nextTrack) {
      player.pause();
      onTrackChange?.(nextTrack);
    }
  };

  const handleSeek = (event: GestureResponderEvent) => {
    if (!duration || progressWidth <= 0) return;
    const tapX = Math.max(0, Math.min(event.nativeEvent.locationX, progressWidth));
    const nextTime = (tapX / progressWidth) * duration;
    player.seekTo(nextTime).catch(() => undefined);
  };

  const themeColors = useMemo(() => getTrackTheme(track), [track]);

  const coverImageSource = useMemo(() => {
    if (typeof track?.coverImage === 'number') {
      return track.coverImage;
    }
    if (typeof track?.coverImage === 'string' && track.coverImage) {
      return { uri: track.coverImage };
    }
    return { uri: "https://images.unsplash.com/photo-1506126613408-eca07ce68773?q=80&w=600&auto=format&fit=crop" };
  }, [track]);

  return (
    <Modal
      visible={!!track}
      transparent
      animationType="none"
      onRequestClose={handleClose}
    >
      {track && (
        <Animated.View
          entering={SlideInDown.springify().damping(28).stiffness(260)}
          exiting={SlideOutDown}
          style={styles.modal}
        >
          {/* Layered Dynamic Background System */}
          <View style={StyleSheet.absoluteFill}>
            <DriftingOrbs colors={themeColors.bgColors} />
            <FloatingParticles accentColor={themeColors.accent} />
            <BlurView intensity={80} style={StyleSheet.absoluteFill} tint="dark" />
          </View>

          <View style={styles.modalContent}>
            {/* Floating Close Button in absolute header */}
            <View
              style={[
                styles.header,
                {
                  position: "absolute",
                  top: 10,
                  left: 0,
                  right: 0,
                  zIndex: 100,
                }
              ]}
            >
              <Pressable style={styles.floatingCloseButton} onPress={handleClose}>
                <X size={18} color="rgba(255,255,255,0.7)" />
              </Pressable>
            </View>

            {/* Scrollable contents to support smaller mobile displays */}
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
              {/* Artwork Hero Section */}
              <View style={styles.artworkWrapper}>
                {/* Breathing Energy Ring */}
                <Animated.View
                  style={[
                    styles.energyRing,
                    breathingRingStyle,
                    { borderColor: themeColors.accent, shadowColor: themeColors.accent }
                  ]}
                />
                {/* Soft Radial Glow behind artwork */}
                <View
                  style={[
                    styles.artworkRadialGlow,
                    { backgroundColor: themeColors.accent + "20" }
                  ]}
                />
                {/* Main Circular Artwork Container */}
                <Animated.View
                  style={[
                    styles.artworkContainer,
                    pulsingArtworkStyle,
                    { shadowColor: themeColors.accent }
                  ]}
                >
                  <Image
                    source={coverImageSource}
                    style={styles.artworkImage}
                    resizeMode="cover"
                  />
                  {/* Subtle glass reflection overlay */}
                  <View style={styles.glassReflection} />
                </Animated.View>
              </View>

              {/* Editorial Typography */}
              <Text style={styles.trackTitle}>{track.title}</Text>
              <Text style={styles.trackSubtitle} numberOfLines={2}>
                {track.description}
              </Text>

              {/* Translucent Wellness tags */}
              <View style={styles.tagsContainer}>
                {themeColors.tags.map((tag, idx) => (
                  <View
                    key={idx}
                    style={[
                      styles.tagPill,
                      {
                        backgroundColor: themeColors.tagBg,
                        borderColor: themeColors.accent + "25"
                      }
                    ]}
                  >
                    <Text style={[styles.tagText, { color: themeColors.accent }]}>
                      {tag}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Session Insights Card */}
              <View
                style={[
                  styles.insightCard,
                  {
                    backgroundColor: themeColors.insightBg,
                    borderColor: "rgba(255, 255, 255, 0.08)"
                  }
                ]}
              >
                <View style={styles.insightCol}>
                  <Text style={styles.insightLabel}>DURATION</Text>
                  <Text style={[styles.insightValue, { color: themeColors.primary }]}>
                    {track.duration}
                  </Text>
                </View>
                <View style={styles.insightDivider} />
                <View style={styles.insightCol}>
                  <Text style={styles.insightLabel}>INTENTION</Text>
                  <Text style={[styles.insightValue, { color: themeColors.primary }]}>
                    {themeColors.intention}
                  </Text>
                </View>
                <View style={styles.insightDivider} />
                <View style={styles.insightCol}>
                  <Text style={styles.insightLabel}>ARTIST</Text>
                  <Text style={[styles.insightValue, { color: themeColors.primary }]} numberOfLines={1}>
                    {track.artist || "Curated"}
                  </Text>
                </View>
              </View>

              {playbackError && (
                <View style={styles.errorBanner}>
                  <WifiOff size={16} color={theme.colors.gold} />
                  <Text style={styles.errorBannerText}>{playbackError}</Text>
                  <Pressable
                    style={styles.retryButton}
                    onPress={() => setRetryToken((prev) => prev + 1)}
                  >
                    <RefreshCw size={13} color="#0A0B0D" />
                    <Text style={styles.retryButtonText}>Retry</Text>
                  </Pressable>
                </View>
              )}

              {/* Breathing Waveform visualizer */}
              <BreathingWaveform playing={isPlaying} accentColor={themeColors.accent} />

              {/* Progress Bar Section */}
              <View style={styles.progressBlock}>
                <Pressable
                  style={styles.progressContainer}
                  onLayout={(event) => setProgressWidth(event.nativeEvent.layout.width)}
                  onPress={handleSeek}
                >
                  <View style={styles.progressTrack}>
                    <LinearGradient
                      colors={[themeColors.accent, "#FFFFFF"]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={[styles.progressFill, { width: `${progress}%` }]}
                    />
                    {progress > 0 && (
                      <View
                        style={[
                          styles.progressThumb,
                          {
                            left: `${progress}%`,
                            backgroundColor: themeColors.accent,
                            shadowColor: themeColors.accent
                          }
                        ]}
                      />
                    )}
                  </View>
                </Pressable>
                <View style={styles.timeRow}>
                  <Text style={styles.timeText}>{elapsed}</Text>
                  <Text style={styles.timeText}>{formattedDuration}</Text>
                </View>
              </View>

              {/* Playback Controls Row */}
              <View style={styles.controlsRow}>
                <Pressable
                  style={[
                    styles.controlButtonSecondary,
                    styles.controlButtonActive,
                  ]}
                  onPress={() => undefined}
                >
                  <Repeat
                    size={20}
                    color={themeColors.accent}
                  />
                </Pressable>

                <Pressable
                  style={[styles.controlButtonSecondary, !canSkip && { opacity: 0.3 }]}
                  onPress={() => handleSkip(-1)}
                  disabled={!canSkip}
                >
                  <SkipBack size={24} color="#FFFFFF" />
                </Pressable>

                {/* Ceremonial Play Button Control */}
                <Pressable
                  style={[
                    styles.playButtonWrapper,
                    {
                      shadowColor: themeColors.accent,
                    }
                  ]}
                  onPress={handlePlayPause}
                >
                  <View style={styles.playButtonOuterRing}>
                    <LinearGradient
                      colors={[themeColors.accent, "#FFFFFF"]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.playButtonGradient}
                    >
                      {playbackError ? (
                        <RefreshCw size={22} color="#0A0B0D" />
                      ) : isCheckingNetwork || (isAutoPlayPending && !status.isLoaded) ? (
                        <ActivityIndicator size="small" color="#0A0B0D" />
                      ) : isPlaying ? (
                        <Pause size={24} color="#0A0B0D" fill="#0A0B0D" />
                      ) : (
                        <Play
                          size={24}
                          color="#0A0B0D"
                          fill="#0A0B0D"
                          style={styles.playIconOffset}
                        />
                      )}
                    </LinearGradient>
                  </View>
                </Pressable>

                <Pressable
                  style={[styles.controlButtonSecondary, !canSkip && { opacity: 0.3 }]}
                  onPress={() => handleSkip(1)}
                  disabled={!canSkip}
                >
                  <SkipForward size={24} color="#FFFFFF" />
                </Pressable>

                <View style={styles.controlButtonSecondary} />
              </View>

              {/* Translucent Glass Quote Card */}
              <View
                style={[
                  styles.reflectionCard,
                  {
                    backgroundColor: "rgba(255, 255, 255, 0.02)",
                    borderColor: "rgba(255, 255, 255, 0.05)"
                  }
                ]}
              >
                {/* Top golden highlight bar */}
                <View style={[styles.goldHighlightBar, { backgroundColor: themeColors.accent + "50" }]} />

                <LeafIllustration color={themeColors.accent} />
                <Text style={[styles.reflectionQuote, { color: themeColors.secondary }]}>
                  &quot;{themeColors.quote}&quot;
                </Text>
              </View>

              {(track.licenseType || track.attribution) && (
                <Text style={styles.attributionText}>
                  {track.attribution || `License: ${track.licenseType}`}
                </Text>
              )}
            </ScrollView>
          </View>
        </Animated.View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  modal: {
    flex: 1,
    backgroundColor: "#0A0B0D", // Deep charcoal black base (Layer 1)
  },
  modalContent: {
    flex: 1,
  },
  ambientOrb: {
    position: "absolute",
    borderRadius: 999,
    opacity: 0.18,
  },
  orb1: {
    width: 320,
    height: 320,
    top: "8%",
    left: "-15%",
  },
  orb2: {
    width: 270,
    height: 270,
    bottom: "18%",
    right: "-12%",
  },
  particle: {
    position: "absolute",
    width: 3,
    height: 3,
    borderRadius: 1.5,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 3,
    elevation: 2,
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: Constants.statusBarHeight,
    flexDirection: "row",
    alignItems: "center",
  },
  floatingCloseButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(0, 0, 0, 0.3)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 40,
    paddingBottom: 48,
  },
  artworkWrapper: {
    width: ARTWORK_SIZE + 40,
    height: ARTWORK_SIZE + 40,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    marginTop: -20,
    marginBottom: 10,
  },
  energyRing: {
    position: "absolute",
    width: ARTWORK_SIZE + 32,
    height: ARTWORK_SIZE + 32,
    borderRadius: (ARTWORK_SIZE + 32) / 2,
    borderWidth: 1.5,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 4,
  },
  artworkRadialGlow: {
    position: "absolute",
    width: ARTWORK_SIZE,
    height: ARTWORK_SIZE,
    borderRadius: ARTWORK_SIZE / 2,
    opacity: 0.15,
  },
  artworkContainer: {
    width: ARTWORK_SIZE,
    height: ARTWORK_SIZE,
    borderRadius: ARTWORK_SIZE / 2,
    overflow: "hidden",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 8,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.15)",
  },
  artworkImage: {
    width: "100%",
    height: "100%",
  },
  glassReflection: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,255,255,0.06)",
    // Simulated diagonal glass reflection
    transform: [{ rotate: "45deg" }, { scaleX: 0.2 }, { translateY: -100 }],
  },
  trackTitle: {
    fontFamily: theme.typography.display,
    fontSize: 28,
    fontWeight: "400",
    color: "#FFFFFF",
    textAlign: "center",
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  trackSubtitle: {
    fontFamily: theme.typography.body,
    fontSize: 14,
    lineHeight: 21,
    color: "rgba(255, 255, 255, 0.5)",
    textAlign: "center",
    maxWidth: 280,
    marginBottom: 20,
  },
  tagsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    marginBottom: 28,
  },
  tagPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  tagText: {
    fontFamily: theme.typography.body,
    fontSize: 11,
    fontWeight: "500",
    letterSpacing: 0.5,
  },
  insightCard: {
    width: "100%",
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    paddingVertical: 18,
    paddingHorizontal: 12,
    marginBottom: 24,
  },
  insightCol: {
    flex: 1,
    alignItems: "center",
  },
  insightLabel: {
    fontFamily: theme.typography.body,
    fontSize: 9,
    fontWeight: "600",
    color: "rgba(255, 255, 255, 0.4)",
    letterSpacing: 1.5,
    marginBottom: 6,
  },
  insightValue: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 12,
    fontWeight: "600",
  },
  insightDivider: {
    width: 1,
    height: "100%",
    backgroundColor: "rgba(255, 255, 255, 0.08)",
  },
  waveformContainer: {
    height: 60,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 24,
  },
  progressBlock: {
    width: "100%",
    marginBottom: 24,
  },
  progressContainer: {
    width: "100%",
    paddingVertical: 12,
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    position: "relative",
  },
  progressFill: {
    height: "100%",
    borderRadius: 2,
  },
  progressThumb: {
    position: "absolute",
    width: 10,
    height: 10,
    borderRadius: 5,
    top: -3,
    marginLeft: -5,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 5,
    elevation: 3,
  },
  timeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 2,
  },
  timeText: {
    fontFamily: theme.typography.body,
    fontSize: 11,
    color: "rgba(255, 255, 255, 0.4)",
  },
  controlsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    paddingHorizontal: 12,
    marginBottom: 36,
  },
  controlButtonSecondary: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
  },
  controlButtonActive: {
    opacity: 1,
  },
  playButtonWrapper: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(255, 255, 255, 0.03)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    padding: 6,
    alignItems: "center",
    justifyContent: "center",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 15,
    elevation: 8,
  },
  playButtonOuterRing: {
    flex: 1,
    width: "100%",
    borderRadius: 34,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.15)",
    padding: 2,
  },
  playButtonGradient: {
    flex: 1,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  playIconOffset: {
    marginLeft: 3,
  },
  reflectionCard: {
    width: "100%",
    borderRadius: 18,
    borderWidth: 1,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    overflow: "hidden",
  },
  goldHighlightBar: {
    position: "absolute",
    top: 0,
    left: "25%",
    right: "25%",
    height: 2,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  leafIcon: {
    marginBottom: 10,
  },
  reflectionQuote: {
    fontFamily: theme.typography.display,
    fontSize: 15,
    fontStyle: "italic",
    textAlign: "center",
    lineHeight: 22,
    paddingHorizontal: 12,
  },
  errorBanner: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: "rgba(212, 175, 55, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(212, 175, 55, 0.35)",
    marginBottom: 16,
  },
  errorBannerText: {
    flex: 1,
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: "#FFFFFF",
    lineHeight: 16,
  },
  retryButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#D4AF37",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  retryButtonText: {
    fontFamily: theme.typography.body,
    fontSize: 11,
    fontWeight: "600",
    color: "#0A0B0D",
  },
  attributionText: {
    fontFamily: theme.typography.body,
    fontSize: 11,
    color: "rgba(255, 255, 255, 0.45)",
    textAlign: "center",
    marginTop: 14,
    lineHeight: 16,
  },
});
