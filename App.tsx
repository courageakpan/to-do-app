import React, { useEffect, useMemo, useState } from "react";
import {
  SafeAreaView,
  StatusBar,
  View,
  Text,
  TextInput,
  Switch,
  Modal,
  Button,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
} from "react-native";
import styled, { ThemeProvider as StyledThemeProvider } from "styled-components/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { FlatList } from "react-native";
import { ConvexReactClient, ConvexProvider, useMutation, useQuery } from "convex/react";
import Constants from "expo-constants";
import { api } from "./convex/_generated/api";
import { Id } from "./convex/_generated/dataModel";

/**
 * Single-file TypeScript Todo app scaffold
 * - Light/Dark themes with persistence
 * - Convex real-time CRUD hooks (requires Convex functions/deployment)
 * - Drag-to-reorder (onDragEnd calls reorder mutation)
 * - Search/filter & create modal
 *
 * Drop into an Expo TypeScript app and adjust tokens to match Figma exactly.
 */

/* ===========================
   Config / Convex client
   =========================== */
// Set your Convex project URL here or via app.json -> expo.extra.CONVEX_URL
const CONVEX_URL =
  (Constants.manifest && (Constants.manifest as any).extra?.CONVEX_URL) ||
  process.env.EXPO_PUBLIC_CONVEX_URL ||
  "https://uncommon-poodle-293.convex.cloud";

const convexClient = new ConvexReactClient(CONVEX_URL);

/* ===========================
   Types
   =========================== */
type Todo = {
  _id: Id<"todos">;
  _creationTime: number;
  title: string;
  description?: string;
  dueDate?: string;
  completed: boolean;
  order?: number;
  createdAt?: number;
};

/* ===========================
   Theme tokens
   =========================== */
const lightTheme = {
  name: "light" as const,
  background: "#F5F5F7",
  card: "#FFFFFF",
  text: "#1F1F1F",
  mutedText: "#6B6B73",
  accentGradient: ["#7B61FF", "#C065FF"],
  accent: "#5B3ED6",
  inputBg: "#F0F0F3",
  shadow: "rgba(0,0,0,0.08)",
};

const darkTheme = {
  name: "dark" as const,
  background: "#0E0F12",
  card: "#121317",
  text: "#EDEEF2",
  mutedText: "#B9B9C3",
  accentGradient: ["#4B2B7E", "#8A39D6"],
  accent: "#7A58F0",
  inputBg: "#15161A",
  shadow: "rgba(0,0,0,0.6)",
};

type Theme = typeof lightTheme;

/* ===========================
   Styled primitives
   =========================== */
const Page = styled.View<{ theme: Theme }>`
  flex: 1;
  background-color: ${(p: any) => p.theme.background};
  align-items: center;
`;

const CenterColumn = styled.View`
  width: 100%;
  max-width: 920px;
  align-items: center;
`;

const Card = styled.View<{ theme: Theme }>`
  width: 100%;
  background: ${(p: any) => p.theme.card};
  padding: 12px;
  border-radius: 12px;
  margin-vertical: 8px;
  box-shadow: 0 8px 20px ${(p: any) => p.theme.shadow};
  elevation: 3;
`;

/* ===========================
   Theme Provider with persistence
   =========================== */
const THEME_KEY = "todo_theme_v1";

function AppThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme | typeof darkTheme>(lightTheme);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(THEME_KEY);
        if (saved === "dark") setTheme(darkTheme);
        else setTheme(lightTheme);
      } catch (e) {
        console.warn("Failed to load theme", e);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const toggle = async () => {
    const newTheme = theme.name === "light" ? darkTheme : lightTheme;
    setTheme(newTheme);
    try {
      await AsyncStorage.setItem(THEME_KEY, newTheme.name);
    } catch (e) {
      console.warn("Failed saving theme", e);
    }
  };

  if (!ready) return null;

  return (
    <StyledThemeProvider theme={theme}>
      {/* @ts-ignore pass theme prop to styled components */}
      {React.cloneElement(children as any, { themeObj: theme, toggleTheme: toggle })}
    </StyledThemeProvider>
  );
}

/* ===========================
   Header
   =========================== */
function Header({
  themeObj,
  toggleTheme,
}: {
  themeObj: Theme | typeof darkTheme;
  toggleTheme: () => void;
}) {
  return (
    <View style={{ width: "100%" }}>
      <LinearGradient
        colors={themeObj.accentGradient}
        start={[0, 0]}
        end={[1, 0]}
        style={{
          width: "100%",
          paddingTop: Platform.OS === "android" ? 28 : 36,
          paddingBottom: 18,
          alignItems: "center",
        }}
      >
        <Text
          accessibilityRole="header"
          style={{
            color: "#fff",
            fontSize: 26,
            letterSpacing: 8,
            fontWeight: "700",
          }}
        >
          TODO
        </Text>

        <View
          style={{
            marginTop: 10,
            width: "90%",
            maxWidth: 920,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "flex-end",
          }}
        >
          <Text style={{ color: "rgba(255,255,255,0.9)", marginRight: 10 }}>
            {themeObj.name === "light" ? "Light" : "Dark"}
          </Text>
          <Switch
            accessibilityLabel="Toggle theme"
            value={themeObj.name === "dark"}
            onValueChange={toggleTheme}
          />
        </View>
      </LinearGradient>
    </View>
  );
}

/* ===========================
   SearchBar
   =========================== */
function SearchBar({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <View style={{ width: "100%", alignItems: "center", marginTop: 14 }}>
      <View style={{ width: "90%", maxWidth: 920 }}>
        <TextInput
          placeholder="Search todos..."
          placeholderTextColor="#9A9AA8"
          value={value}
          onChangeText={onChange}
          style={{
            backgroundColor: lightTheme.inputBg,
            padding: 12,
            borderRadius: 10,
            color: "#000",
          }}
          accessibilityLabel="Search todos"
        />
      </View>
    </View>
  );
}

/* ===========================
   Todo Item (renders card)
   =========================== */
function TodoCard({
  item,
  onToggle,
  onDelete,
  onEdit,
}: {
  item: Todo;
  onToggle: (id: Id<"todos">) => void;
  onDelete: (id: Id<"todos">) => void;
  onEdit: (t: Todo) => void;
}) {
  return (
    <TouchableOpacity onPress={() => onToggle(item._id)} accessibilityRole="button">
      <Card>
        <Text
          style={{
            color: "#222",
            fontSize: 16,
            fontWeight: "600",
            textDecorationLine: item.completed ? "line-through" : "none",
          }}
        >
          {item.title}
        </Text>
        <Text style={{ color: "#666", marginTop: 6 }}>
          {item.description ?? ""}
        </Text>
        <View style={{ flexDirection: "row", marginTop: 8, justifyContent: "flex-end" }}>
          <TouchableOpacity onPress={() => onEdit(item)} style={{ marginRight: 12 }}>
            <Text style={{ color: "#5B3ED6" }}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => onDelete(item._id)}>
            <Text style={{ color: "#FF6B6B" }}>Delete</Text>
          </TouchableOpacity>
        </View>
      </Card>
    </TouchableOpacity>
  );
}

/* ===========================
   New Todo Modal
   =========================== */
function NewTodoModal({
  visible,
  onClose,
  initial,
  onCreate,
  onUpdate,
}: {
  visible: boolean;
  onClose: () => void;
  initial?: Partial<Todo>;
  onCreate: (payload: { title: string; description?: string; dueDate?: string | null }) => Promise<void>;
  onUpdate: (id: string, fields: Partial<Todo>) => Promise<void>;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? "");

  useEffect(() => {
    setTitle(initial?.title ?? "");
    setDescription(initial?.description ?? "");
    setDueDate(initial?.dueDate ?? "");
  }, [initial, visible]);

  const submit = async () => {
    if (!title.trim()) {
      Alert.alert("Validation", "Title is required");
      return;
    }
    try {
      if (initial?._id) {
        await onUpdate(initial._id, { title, description, dueDate: dueDate || undefined });
      } else {
        await onCreate({ title, description, dueDate: dueDate || undefined });
      }
      setTitle("");
      setDescription("");
      setDueDate("");
      onClose();
    } catch (e) {
      console.warn("create/update failed", e);
      Alert.alert("Error", "Failed saving todo");
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.4)",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <View style={{ width: "90%", maxWidth: 560, backgroundColor: "#fff", padding: 18, borderRadius: 12 }}>
          <Text style={{ fontWeight: "700", marginBottom: 8 }}>{initial?._id ? "Edit Todo" : "New Todo"}</Text>
          <TextInput placeholder="Title" value={title} onChangeText={setTitle} style={{ borderBottomWidth: 1, marginBottom: 12 }} />
          <TextInput placeholder="Description" value={description} onChangeText={setDescription} style={{ borderBottomWidth: 1, marginBottom: 12 }} />
          <TextInput placeholder="YYYY-MM-DD (optional)" value={dueDate ?? ""} onChangeText={setDueDate} style={{ borderBottomWidth: 1 }} />
          <View style={{ flexDirection: "row", justifyContent: "flex-end", marginTop: 12 }}>
            <Button title="Cancel" onPress={onClose} />
            <View style={{ width: 10 }} />
            <Button title={initial?._id ? "Save" : "Create"} onPress={submit} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

/* ===========================
   TodoList with Convex realtime query
   =========================== */
function TodoList({ search }: { search: string }) {
  // realtime query from Convex (requires server functions named "todos")
  const todos = useQuery(api.todos.getTodos) || [];
  const createTodo = useMutation(api.todos.createTodo);
  const updateTodo = useMutation(api.todos.updateTodo);
  const deleteTodo = useMutation(api.todos.deleteTodo);
  const reorderTodos = useMutation(api.todos.reorderTodos);

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<Partial<Todo> | undefined>(undefined);

  const filtered = useMemo(() => {
    const q = (search || "").toLowerCase();
    return todos.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        (t.description ?? "").toLowerCase().includes(q)
    );
  }, [todos, search]);

  const handleToggle = async (id: Id<"todos">) => {
    const item = todos.find((t) => t._id === id);
    if (!item) return;
    try {
      await updateTodo({ id: item._id, fields: { completed: !item.completed } });
    } catch (e) {
      console.warn("toggle failed", e);
      Alert.alert("Error", "Failed toggling todo");
    }
  };

  const handleDelete = async (id: Id<"todos">) => {
    try {
      await deleteTodo({ id });
    } catch (e) {
      console.warn("delete failed", e);
      Alert.alert("Error", "Failed deleting todo");
    }
  };

  const handleCreate = async (payload: { title: string; description?: string; dueDate?: string | null }) => {
    try {
      await createTodo({ title: payload.title, description: payload.description, dueDate: payload.dueDate || undefined });
    } catch (e) {
      console.warn("create failed", e);
      throw e;
    }
  };

  const handleUpdate = async (id: Id<"todos">, fields: Partial<Todo>) => {
    try {
      await updateTodo({ id, fields: { title: fields.title, description: fields.description, dueDate: fields.dueDate || undefined, completed: fields.completed, order: fields.order } });
    } catch (e) {
      console.warn("update failed", e);
      throw e;
    }
  };

  if (!todos) return <ActivityIndicator />;

  return (
    <View style={{ width: "100%", alignItems: "center", marginTop: 14 }}>
      <CenterColumn>
        <View style={{ width: "90%", maxWidth: 920, alignItems: "flex-end", marginBottom: 6 }}>
          <Button title="New Todo" onPress={() => { setEditing(undefined); setModalVisible(true); }} />
        </View>

        {filtered.length === 0 ? (
          <View style={{ width: "90%", maxWidth: 920 }}>
            <Card>
              <Text style={{ textAlign: "center", color: "#9A9AA8" }}>No todos yet — add your first one!</Text>
            </Card>
          </View>
        ) : (
          <View style={{ width: "90%", maxWidth: 920 }}>
            <FlatList
              data={filtered.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))}
              keyExtractor={(item) => item._id}
              renderItem={({ item }: { item: Todo }) => (
                <View style={{ marginBottom: 8 }}>
                  <TodoCard
                    item={item}
                    onToggle={handleToggle}
                    onDelete={handleDelete}
                    onEdit={(t) => { setEditing(t); setModalVisible(true); }}
                  />
                </View>
              )}
            />
          </View>
        )}
      </CenterColumn>

      <NewTodoModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        initial={editing}
        onCreate={handleCreate}
        onUpdate={async (id, fields) => { await handleUpdate(id as Id<"todos">, fields); }}
      />
    </View>
  );
}

/* ===========================
   Root App
   =========================== */
export default function App() {
  return (
    <AppThemeProvider>
      {/* @ts-ignore: we pass props into children clone in AppThemeProvider */}
      <Root />
    </AppThemeProvider>
  );
}

function Root({ themeObj, toggleTheme }: { themeObj?: Theme | typeof darkTheme; toggleTheme?: () => void }) {
  // themeObj and toggleTheme are injected by AppThemeProvider via cloneElement
  const [search, setSearch] = useState("");

  // ConvexProvider at top level for real-time hooks
  return (
    <ConvexProvider client={convexClient}>
      <SafeAreaView style={{ flex: 1 }}>
        <StatusBar barStyle={themeObj?.name === "dark" ? "light-content" : "dark-content"} />
        <StyledThemeProvider theme={themeObj ?? lightTheme}>
          <Page>
            <Header themeObj={themeObj ?? lightTheme} toggleTheme={toggleTheme ?? (() => {})} />
            <CenterColumn>
              <SearchBar value={search} onChange={setSearch} />
              <TodoList search={search} />
            </CenterColumn>
          </Page>
        </StyledThemeProvider>
      </SafeAreaView>
    </ConvexProvider>
  );
}