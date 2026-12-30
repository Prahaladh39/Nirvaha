import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import {
  ArrowLeft,
  ArrowUpRight,
  History,
  MessageSquarePlus,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react-native";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import ScreenContainer from "../components/ui/ScreenContainer";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import { CompanionManager } from "../services/companion/CompanionManager";
import {
  ConversationListItem,
  ConversationMessage,
  SuggestedDestination,
} from "../services/companion/types";
import { theme } from "../constants/theme";

const NIRVAHA_MENTOR_ID = "nirvaha";

const ALLOWED_NIRVAHA_ROUTES = new Set<string>([
  "/(tabs)/sound-healing",
  "/breathe",
  "/yoga",
  "/events",
  "/(tabs)/bookings",
  "/(tabs)/journal",
  "/collection",
  "/profile",
  "/(tabs)/wellness",
]);

const INTRO_MESSAGE: ConversationMessage = {
  id: "intro",
  role: "assistant",
  content:
    "Welcome to Nirvaha Chat. I'm here to help with yoga, meditation, breathing, wellbeing routines, and finding your way around Nirvaha.",
  timestamp: Date.now(),
};

function getChatErrorMessage(err: any): string {
  const name = err?.name || "";
  const status = typeof err?.status === "number" ? err.status : 0;
  const code = typeof err?.code === "string" ? err.code : "";
  const rawMessage = typeof err?.message === "string" ? err.message : "";

  if (name === "UnauthenticatedError" || status === 401 || code === "UNAUTHORIZED") {
    return "Your session expired. Please sign in again to continue chatting.";
  }
  if (name === "NetworkError") {
    return "No internet connection. Please check your network and tap Retry.";
  }
  if (name === "TimeoutError" || status === 504 || code === "AI_TIMEOUT") {
    return "Nirvaha Chat took too long to respond. Please tap Retry.";
  }
  if (status === 429 || code === "RATE_LIMITED") {
    return "Too many messages right now. Please take a breath and try again in a moment.";
  }
  if (status === 503 || code === "AI_NOT_CONFIGURED") {
    return "Nirvaha Chat is temporarily unavailable right now. Please try again later.";
  }
  if (name === "EmptyResponseError" || code === "AI_EMPTY_RESPONSE") {
    return "I received an empty reply. Please tap Retry.";
  }
  if (status === 404 && /model/i.test(rawMessage)) {
    return "Nirvaha Chat model configuration needs attention on the server. Please try again shortly.";
  }
  return "Unable to reach Nirvaha Chat right now. Please check your connection and tap Retry.";
}

export default function ChatScreen() {
  const listRef = useRef<FlatList<ConversationMessage>>(null);
  const inFlightRef = useRef(false);

  const [messages, setMessages] = useState<ConversationMessage[]>([INTRO_MESSAGE]);
  const [activeConversationId, setActiveConversationId] = useState<string | undefined>(undefined);
  const [historyList, setHistoryList] = useState<ConversationListItem[]>([]);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);

  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [lengthPreference, setLengthPreference] = useState<"short" | "normal">("short");

  const canSend = inputText.trim().length > 0 && !loading && !inFlightRef.current;

  const refreshHistoryList = useCallback(async () => {
    const items = await CompanionManager.getConversationHistory(NIRVAHA_MENTOR_ID);
    setHistoryList(items);
  }, []);

  // Load persisted device-only conversation on mount
  useEffect(() => {
    let mounted = true;
    const init = async () => {
      try {
        const session = await CompanionManager.getOrCreateSession(NIRVAHA_MENTOR_ID);
        if (!mounted) return;
        setActiveConversationId(session.id);
        setMessages(session.messages.length > 0 ? session.messages : [INTRO_MESSAGE]);
        await refreshHistoryList();
      } catch {
        if (mounted) setMessages([INTRO_MESSAGE]);
      } finally {
        if (mounted) setInitializing(false);
      }
    };
    init();
    return () => {
      mounted = false;
    };
  }, [refreshHistoryList]);

  const toggleLengthPreference = () => {
    setLengthPreference((prev) => (prev === "short" ? "normal" : "short"));
  };

  const chatMessages = useMemo(() => messages, [messages]);

  const scrollToEnd = useCallback(() => {
    requestAnimationFrame(() => {
      listRef.current?.scrollToEnd({ animated: true });
    });
  }, []);

  const submitPrompt = async (promptText: string, options?: { isRetry?: boolean }) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading || inFlightRef.current) return;

    inFlightRef.current = true;
    setLastFailedPrompt(null);

    if (!options?.isRetry) {
      const userMessage: ConversationMessage = {
        id: `user_${Date.now()}`,
        role: "user",
        content: trimmed,
        timestamp: Date.now(),
      };
      setMessages((current) => [...current, userMessage]);
    } else {
      // Remove previous trailing error bubble before retrying
      setMessages((current) =>
        current.length > 0 && current[current.length - 1].id.startsWith("error_")
          ? current.slice(0, -1)
          : current
      );
    }

    setInputText("");
    setLoading(true);
    scrollToEnd();

    try {
      const response = await CompanionManager.sendMessage(NIRVAHA_MENTOR_ID, trimmed, {
        lengthPreference,
        conversationId: activeConversationId,
      });

      setActiveConversationId(response.conversationId);
      const validSuggestions = (response.suggestions || []).filter((s) =>
        ALLOWED_NIRVAHA_ROUTES.has(s.pathname)
      );

      const modelMessage: ConversationMessage = {
        id: `assistant_${Date.now()}`,
        role: "assistant",
        content: response.message,
        timestamp: Date.now(),
        suggestions: validSuggestions,
      };

      setMessages((current) => [...current, modelMessage]);
      refreshHistoryList().catch(() => {});
    } catch (err: any) {
      setLastFailedPrompt(trimmed);
      setMessages((current) => [
        ...current,
        {
          id: `error_${Date.now()}`,
          role: "assistant",
          content: getChatErrorMessage(err),
          timestamp: Date.now(),
        },
      ]);
    } finally {
      inFlightRef.current = false;
      setLoading(false);
      scrollToEnd();
    }
  };

  const handleSend = () => submitPrompt(inputText);

  const handleStartNewConversation = async () => {
    const session = await CompanionManager.startConversation(NIRVAHA_MENTOR_ID);
    setActiveConversationId(session.id);
    setMessages(session.messages.length > 0 ? session.messages : [INTRO_MESSAGE]);
    setLastFailedPrompt(null);
    setHistoryModalOpen(false);
    await refreshHistoryList();
  };

  const handleSelectConversation = async (convId: string) => {
    const loaded = await CompanionManager.loadFullConversation(convId);
    if (loaded) {
      setActiveConversationId(loaded.id);
      setMessages(loaded.messages.length > 0 ? loaded.messages : [INTRO_MESSAGE]);
      setLastFailedPrompt(null);
    }
    setHistoryModalOpen(false);
  };

  const handleDeleteConversation = async (convId: string) => {
    await CompanionManager.deleteConversation(NIRVAHA_MENTOR_ID, convId);
    if (activeConversationId === convId) {
      const nextSession = await CompanionManager.startConversation(NIRVAHA_MENTOR_ID);
      setActiveConversationId(nextSession.id);
      setMessages(nextSession.messages);
    }
    await refreshHistoryList();
  };

  const handleClearAllHistory = () => {
    Alert.alert(
      "Clear Chat History",
      "This will permanently delete all Nirvaha Chat conversations stored on this device. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear All",
          style: "destructive",
          onPress: async () => {
            await CompanionManager.clearAllHistory(NIRVAHA_MENTOR_ID);
            const fresh = await CompanionManager.startConversation(NIRVAHA_MENTOR_ID);
            setActiveConversationId(fresh.id);
            setMessages(fresh.messages);
            setLastFailedPrompt(null);
            setHistoryModalOpen(false);
            await refreshHistoryList();
          },
        },
      ]
    );
  };

  const handleNavigateSuggestion = (dest: SuggestedDestination) => {
    if (!ALLOWED_NIRVAHA_ROUTES.has(dest.pathname)) return;
    router.push(dest.pathname as any);
  };

  const renderMessage = ({
    item,
    index,
  }: {
    item: ConversationMessage;
    index: number;
  }) => {
    const isUser = item.role === "user";
    const suggestions = (item.suggestions || []).filter((s) =>
      ALLOWED_NIRVAHA_ROUTES.has(s.pathname)
    );

    return (
      <Animated.View
        entering={FadeInDown.duration(260).delay(Math.min(index * 20, 120))}
        style={[styles.messageRow, isUser ? styles.userRow : styles.modelRow]}
      >
        {!isUser && (
          <View style={styles.avatar}>
            <Sparkles size={14} color={theme.colors.gold} />
          </View>
        )}
        <View style={styles.bubbleColumn}>
          <View
            style={[
              styles.bubble,
              isUser ? styles.userBubble : styles.modelBubble,
            ]}
          >
            <Text
              style={[
                styles.messageText,
                isUser ? styles.userText : styles.modelText,
              ]}
            >
              {item.content}
            </Text>
          </View>

          {!isUser && suggestions.length > 0 && (
            <View style={styles.suggestionsRow}>
              {suggestions.map((dest) => (
                <Pressable
                  key={dest.id}
                  style={({ pressed }) => [
                    styles.suggestionChip,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => handleNavigateSuggestion(dest)}
                  accessibilityRole="button"
                  accessibilityLabel={dest.label}
                >
                  <Text style={styles.suggestionChipText}>{dest.label}</Text>
                  <ArrowUpRight size={13} color={theme.colors.healingGreenLight} />
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </Animated.View>
    );
  };

  return (
    <ScreenContainer
      fullBleed
      avoidKeyboard
      keyboardOffset={Platform.OS === "ios" ? 8 : 20}
      statusBarStyle="light"
      background={
        <>
          <LinearGradient
            colors={["#111A17", "#0A0A0A"]}
            style={StyleSheet.absoluteFill}
          />
          <View style={[styles.ambientOrb, styles.ambientOne]} />
          <View style={[styles.ambientOrb, styles.ambientTwo]} />
        </>
      }
    >
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          style={styles.iconBtn}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <ArrowLeft size={18} color="#FFFFFF" />
        </Pressable>

        <View style={styles.headerCenter}>
          <Text style={styles.title}>Nirvaha Chat</Text>
          <Text style={styles.subtitle}>Wellbeing & Nirvaha guide</Text>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            style={styles.toggleButton}
            onPress={toggleLengthPreference}
            accessibilityRole="button"
            accessibilityLabel="Toggle response length"
          >
            <Text style={styles.toggleButtonText}>
              {lengthPreference === "short" ? "Short" : "Normal"}
            </Text>
          </Pressable>

          <Pressable
            style={styles.iconBtn}
            onPress={() => setHistoryModalOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Chat history and clear options"
          >
            <History size={17} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>

      {/* Local-Only Privacy Notice */}
      <View style={styles.privacyBanner}>
        <ShieldCheck size={13} color={theme.colors.healingGreenLight} />
        <Text style={styles.privacyText}>
          Chat history is stored locally on this device only.
        </Text>
      </View>

      {initializing ? (
        <View style={styles.loadingState}>
          <ActivityIndicator size="small" color={theme.colors.gold} />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={chatMessages}
          renderItem={renderMessage}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={scrollToEnd}
        />
      )}

      {lastFailedPrompt && !loading && (
        <View style={styles.retryRow}>
          <Pressable
            style={({ pressed }) => [styles.retryBtn, pressed && styles.pressed]}
            onPress={() => submitPrompt(lastFailedPrompt, { isRetry: true })}
          >
            <RotateCcw size={13} color="#FFFFFF" />
            <Text style={styles.retryBtnText}>Retry last message</Text>
          </Pressable>
        </View>
      )}

      {loading && (
        <Animated.View
          entering={FadeInUp.duration(220)}
          style={styles.typingRow}
        >
          <ActivityIndicator size="small" color={theme.colors.gold} />
          <Text style={styles.typingText}>Nirvaha is reflecting...</Text>
        </Animated.View>
      )}

      {/* Input Bar */}
      <View style={styles.inputShell}>
        <TextInput
          style={styles.input}
          value={inputText}
          onChangeText={setInputText}
          placeholder="Ask about yoga, meditation, breathing, or Nirvaha..."
          placeholderTextColor="rgba(255,255,255,0.35)"
          multiline
          maxLength={1200}
        />
        <Pressable
          style={[styles.sendButton, !canSend && styles.sendButtonDisabled]}
          onPress={handleSend}
          disabled={!canSend}
          accessibilityRole="button"
          accessibilityLabel="Send message"
        >
          {loading ? (
            <ActivityIndicator
              color={theme.colors.primaryForeground}
              size="small"
            />
          ) : (
            <Send size={18} color={theme.colors.primaryForeground} />
          )}
        </Pressable>
      </View>

      {/* Local Conversation History Modal */}
      <Modal
        visible={historyModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setHistoryModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Device Chat History</Text>
              <Pressable onPress={() => setHistoryModalOpen(false)}>
                <Text style={styles.modalClose}>Done</Text>
              </Pressable>
            </View>
            <Text style={styles.modalPrivacyNote}>
              Saved privately on this device. Never uploaded to cloud history.
            </Text>

            <View style={styles.modalActionsRow}>
              <Pressable
                style={styles.newChatBtn}
                onPress={handleStartNewConversation}
              >
                <MessageSquarePlus size={15} color="#FFFFFF" />
                <Text style={styles.newChatBtnText}>New Conversation</Text>
              </Pressable>

              {historyList.length > 0 && (
                <Pressable
                  style={styles.clearAllBtn}
                  onPress={handleClearAllHistory}
                >
                  <Trash2 size={15} color="#F87171" />
                  <Text style={styles.clearAllBtnText}>Clear All</Text>
                </Pressable>
              )}
            </View>

            <ScrollView style={styles.historyScroll}>
              {historyList.length === 0 ? (
                <Text style={styles.emptyHistory}>No saved conversations yet.</Text>
              ) : (
                historyList.map((item) => (
                  <View
                    key={item.id}
                    style={[
                      styles.historyItem,
                      item.id === activeConversationId && styles.historyItemActive,
                    ]}
                  >
                    <Pressable
                      style={styles.historyItemBody}
                      onPress={() => handleSelectConversation(item.id)}
                    >
                      <Text style={styles.historyPreview} numberOfLines={1}>
                        {item.preview}
                      </Text>
                      <Text style={styles.historyMeta}>
                        {item.messageCount} messages ·{" "}
                        {new Date(item.lastActiveAt).toLocaleDateString()}
                      </Text>
                    </Pressable>
                    <Pressable
                      style={styles.deleteItemBtn}
                      onPress={() => handleDeleteConversation(item.id)}
                      accessibilityLabel="Delete conversation"
                    >
                      <Trash2 size={15} color="rgba(255,255,255,0.55)" />
                    </Pressable>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  ambientOrb: {
    position: "absolute",
    borderRadius: 999,
    opacity: 0.14,
  },
  ambientOne: {
    width: 220,
    height: 220,
    top: 90,
    right: -80,
    backgroundColor: theme.colors.healingGreen,
  },
  ambientTwo: {
    width: 170,
    height: 170,
    bottom: 140,
    left: -70,
    backgroundColor: theme.colors.gold,
    opacity: 0.09,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.06)",
    gap: 8,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    fontFamily: theme.typography.display,
    fontSize: 19,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  subtitle: {
    fontFamily: theme.typography.body,
    fontSize: 11,
    color: "rgba(255,255,255,0.48)",
    marginTop: 1,
  },
  toggleButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: "rgba(212,175,55,0.15)",
    borderWidth: 1,
    borderColor: "rgba(212,175,55,0.3)",
  },
  toggleButtonText: {
    fontFamily: theme.typography.body,
    fontSize: 11,
    fontWeight: "600",
    color: theme.colors.gold,
  },
  privacyBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 16,
    backgroundColor: "rgba(45, 90, 76, 0.18)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.05)",
  },
  privacyText: {
    fontFamily: theme.typography.body,
    fontSize: 11,
    color: "rgba(255,255,255,0.68)",
  },
  loadingState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
    gap: 12,
  },
  messageRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
  },
  userRow: {
    justifyContent: "flex-end",
  },
  modelRow: {
    justifyContent: "flex-start",
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(212,175,55,0.1)",
    borderWidth: 1,
    borderColor: "rgba(212,175,55,0.18)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  bubbleColumn: {
    maxWidth: "80%",
    gap: 6,
  },
  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 18,
  },
  userBubble: {
    backgroundColor: theme.colors.primary,
    borderBottomRightRadius: 6,
  },
  modelBubble: {
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    borderBottomLeftRadius: 6,
  },
  messageText: {
    fontFamily: theme.typography.body,
    fontSize: 14,
    lineHeight: 21,
  },
  userText: {
    color: theme.colors.primaryForeground,
  },
  modelText: {
    color: "rgba(255,255,255,0.88)",
  },
  suggestionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  suggestionChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: "rgba(45, 90, 76, 0.38)",
    borderWidth: 1,
    borderColor: "rgba(111, 191, 138, 0.4)",
  },
  suggestionChipText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 12,
    color: theme.colors.healingGreenLight,
    fontWeight: "600",
  },
  retryRow: {
    paddingHorizontal: 20,
    paddingBottom: 6,
    alignItems: "flex-start",
  },
  retryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
  },
  retryBtnText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 12,
    color: "#FFFFFF",
  },
  typingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  typingText: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: "rgba(255,255,255,0.52)",
  },
  inputShell: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    marginHorizontal: 16,
    marginBottom: Platform.OS === "ios" ? 10 : 16,
    padding: 10,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  input: {
    flex: 1,
    maxHeight: 110,
    minHeight: 42,
    paddingHorizontal: 12,
    paddingTop: 11,
    paddingBottom: 10,
    fontFamily: theme.typography.body,
    fontSize: 14,
    lineHeight: 20,
    color: "#FFFFFF",
  },
  sendButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  sendButtonDisabled: {
    opacity: 0.45,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: "#0F1713",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    padding: 20,
    maxHeight: "75%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  modalTitle: {
    fontFamily: theme.typography.display,
    fontSize: 20,
    color: "#FFFFFF",
    fontWeight: "600",
  },
  modalClose: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 14,
    color: theme.colors.healingGreenLight,
  },
  modalPrivacyNote: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: "rgba(255,255,255,0.56)",
    marginBottom: 14,
  },
  modalActionsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 14,
  },
  newChatBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: theme.colors.healingGreen,
    paddingVertical: 10,
    borderRadius: 14,
  },
  newChatBtnText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 13,
    color: "#FFFFFF",
    fontWeight: "600",
  },
  clearAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: "rgba(239,68,68,0.12)",
    borderWidth: 1,
    borderColor: "rgba(239,68,68,0.3)",
  },
  clearAllBtnText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 13,
    color: "#F87171",
    fontWeight: "600",
  },
  historyScroll: {
    maxHeight: 320,
  },
  emptyHistory: {
    fontFamily: theme.typography.body,
    fontSize: 13,
    color: "rgba(255,255,255,0.5)",
    textAlign: "center",
    paddingVertical: 24,
  },
  historyItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.04)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    marginBottom: 8,
  },
  historyItemActive: {
    borderColor: "rgba(111, 191, 138, 0.45)",
    backgroundColor: "rgba(45, 90, 76, 0.22)",
  },
  historyItemBody: {
    flex: 1,
    minWidth: 0,
  },
  historyPreview: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 13.5,
    color: "#FFFFFF",
  },
  historyMeta: {
    fontFamily: theme.typography.body,
    fontSize: 11,
    color: "rgba(255,255,255,0.5)",
    marginTop: 2,
  },
  deleteItemBtn: {
    padding: 8,
  },
  pressed: {
    opacity: 0.8,
  },
});
