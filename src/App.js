import { useEffect, useState } from "react";
import { supabase } from "./supabaseclient";

export default function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [authMode, setAuthMode] = useState("login"); // "login" | "signup"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [authError, setAuthError] = useState("");

  const [tasks, setTasks] = useState([]);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [filter, setFilter] = useState("all"); // "all" | "active" | "completed"

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;
      if (error) setAuthError(error.message);
      setSession(data?.session ?? null);
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setEditingId(null);
      setEditingTitle("");
      setFilter("all");
      if (!nextSession) {
        setTasks([]);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  async function loadTasks() {
    setLoading(true);
    setErrorMsg("");
    const { data, error } = await supabase
      .from("tasks")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setErrorMsg(error.message);
    } else {
      setTasks(data ?? []);
    }
    setLoading(false);
  }

  useEffect(() => {
    if (session?.user) {
      loadTasks();
    }
  }, [session?.user?.id]);

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setAuthSubmitting(true);
    setAuthError("");
    setAuthMessage("");

    const cleanEmail = email.trim();

    if (authMode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
      });

      if (error) {
        setAuthError(error.message);
      } else if (data?.session) {
        setAuthMessage("Account created and signed in.");
      } else {
        setAuthMessage(
          "Check your email to confirm your account, then sign in."
        );
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error) {
        setAuthError(error.message);
      }
    }

    setAuthSubmitting(false);
  }

  async function handleSignOut() {
    setAuthError("");
    setErrorMsg("");
    await supabase.auth.signOut();
  }

  async function addTask(e) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || adding || !session?.user) return;

    setAdding(true);
    setErrorMsg("");
    const { data, error } = await supabase
      .from("tasks")
      .insert([
        {
          title: trimmed,
          is_complete: false,
          user_id: session.user.id,
        },
      ])
      .select()
      .single();

    if (error) {
      setErrorMsg(error.message);
    } else if (data) {
      setTasks((prev) => [data, ...prev]);
      setTitle("");
    }
    setAdding(false);
  }

  function startEditing(task) {
    setEditingId(task.id);
    setEditingTitle(task.title ?? "");
    setErrorMsg("");
  }

  function cancelEditing() {
    setEditingId(null);
    setEditingTitle("");
  }

  async function saveEdit(id) {
    const trimmed = editingTitle.trim();
    if (!trimmed) {
      cancelEditing();
      return;
    }

    setSavingEdit(true);
    setErrorMsg("");

    const { data, error } = await supabase
      .from("tasks")
      .update({ title: trimmed })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      setErrorMsg(error.message);
    } else {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, title: data?.title ?? trimmed } : t
        )
      );
      setEditingId(null);
      setEditingTitle("");
    }

    setSavingEdit(false);
  }

  async function toggleTask(task) {
    setErrorMsg("");
    const nextValue = !task.is_complete;
    const { error } = await supabase
      .from("tasks")
      .update({ is_complete: nextValue })
      .eq("id", task.id);

    if (error) {
      setErrorMsg(error.message);
    } else {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id ? { ...t, is_complete: nextValue } : t
        )
      );
    }
  }

  async function deleteTask(id) {
    setErrorMsg("");
    const { error } = await supabase.from("tasks").delete().eq("id", id);

    if (error) {
      setErrorMsg(error.message);
    } else {
      setTasks((prev) => prev.filter((t) => t.id !== id));
      if (editingId === id) cancelEditing();
    }
  }

  async function clearCompleted() {
    setErrorMsg("");
    const { error } = await supabase
      .from("tasks")
      .delete()
      .eq("is_complete", true);

    if (error) {
      setErrorMsg(error.message);
    } else {
      setTasks((prev) => prev.filter((t) => !t.is_complete));
    }
  }

  const activeCount = tasks.filter((t) => !t.is_complete).length;
  const completedCount = tasks.length - activeCount;

  const filteredTasks = tasks.filter((task) => {
    if (filter === "active") return !task.is_complete;
    if (filter === "completed") return task.is_complete;
    return true;
  });

  if (authLoading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#f5f6f8",
          fontFamily:
            'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          color: "#6b7280",
        }}
      >
        Checking session...
      </div>
    );
  }

  if (!session?.user) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "#f5f6f8",
          padding: "40px 16px",
          fontFamily:
            'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        }}
      >
        <div
          style={{
            maxWidth: 420,
            margin: "40px auto 0",
            background: "#ffffff",
            border: "1px solid #e5e7eb",
            borderRadius: 12,
            padding: 24,
            boxShadow: "0 6px 24px rgba(0, 0, 0, 0.05)",
          }}
        >
          <h1 style={{ margin: "0 0 6px", fontSize: 22, color: "#111827" }}>
            {authMode === "login" ? "Sign In" : "Create Account"}
          </h1>
          <p style={{ margin: "0 0 18px", fontSize: 13, color: "#6b7280" }}>
            Sign in to access your private task list.
          </p>

          <form
            onSubmit={handleAuthSubmit}
            style={{ display: "flex", flexDirection: "column", gap: 10 }}
          >
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              style={{
                padding: "10px 12px",
                borderRadius: 8,
                border: "1px solid #d1d5db",
                fontSize: 14,
              }}
            />
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 chars)"
              style={{
                padding: "10px 12px",
                borderRadius: 8,
                border: "1px solid #d1d5db",
                fontSize: 14,
              }}
            />
            <button
              type="submit"
              disabled={authSubmitting}
              style={{
                marginTop: 4,
                padding: "10px 14px",
                borderRadius: 8,
                border: "none",
                background: "#111827",
                color: "#ffffff",
                fontWeight: 600,
                fontSize: 14,
                cursor: authSubmitting ? "not-allowed" : "pointer",
              }}
            >
              {authSubmitting
                ? "Please wait..."
                : authMode === "login"
                ? "Sign In"
                : "Sign Up"}
            </button>
          </form>

          {authError && (
            <div
              style={{
                marginTop: 12,
                background: "#fef2f2",
                border: "1px solid #fecaca",
                color: "#b91c1c",
                borderRadius: 8,
                padding: "10px 12px",
                fontSize: 13,
              }}
            >
              {authError}
            </div>
          )}

          {authMessage && (
            <div
              style={{
                marginTop: 12,
                background: "#f0fdf4",
                border: "1px solid #bbf7d0",
                color: "#166534",
                borderRadius: 8,
                padding: "10px 12px",
                fontSize: 13,
              }}
            >
              {authMessage}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setAuthMode((m) => (m === "login" ? "signup" : "login"));
              setAuthError("");
              setAuthMessage("");
            }}
            style={{
              marginTop: 16,
              background: "none",
              border: "none",
              color: "#374151",
              fontSize: 13,
              textDecoration: "underline",
              cursor: "pointer",
              padding: 0,
            }}
          >
            {authMode === "login"
              ? "Need an account? Sign up"
              : "Already have an account? Sign in"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f5f6f8",
        padding: "40px 16px",
        fontFamily:
          'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      }}
    >
      <div
        style={{
          maxWidth: 540,
          margin: "0 auto",
          background: "#ffffff",
          border: "1px solid #e5e7eb",
          borderRadius: 12,
          padding: 24,
          boxShadow: "0 6px 24px rgba(0, 0, 0, 0.05)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
            marginBottom: 18,
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: 24, color: "#111827" }}>
              My Tasks
            </h1>
            <div style={{ fontSize: 12, color: "#6b7280", marginTop: 2 }}>
              {session.user.email}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 13, color: "#6b7280" }}>
              {activeCount} {activeCount === 1 ? "task" : "tasks"} left
            </span>
            <button
              onClick={handleSignOut}
              style={{
                padding: "6px 10px",
                borderRadius: 8,
                border: "1px solid #d1d5db",
                background: "#ffffff",
                color: "#374151",
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              Sign out
            </button>
          </div>
        </div>

        <form
          onSubmit={addTask}
          style={{ display: "flex", gap: 8, marginBottom: 16 }}
        >
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add a new task..."
            style={{
              flex: 1,
              padding: "10px 12px",
              borderRadius: 8,
              border: "1px solid #d1d5db",
              fontSize: 14,
              outline: "none",
            }}
          />
          <button
            type="submit"
            disabled={adding || !title.trim()}
            style={{
              padding: "10px 16px",
              borderRadius: 8,
              border: "none",
              background: adding || !title.trim() ? "#9ca3af" : "#111827",
              color: "#ffffff",
              fontWeight: 600,
              fontSize: 14,
              cursor: adding || !title.trim() ? "not-allowed" : "pointer",
            }}
          >
            {adding ? "Adding..." : "Add"}
          </button>
        </form>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
            flexWrap: "wrap",
            paddingBottom: 12,
            marginBottom: 12,
            borderBottom: "1px solid #f0f1f3",
          }}
        >
          <div style={{ display: "flex", gap: 6 }}>
            {["all", "active", "completed"].map((option) => {
              const active = filter === option;
              return (
                <button
                  key={option}
                  onClick={() => setFilter(option)}
                  style={{
                    padding: "6px 12px",
                    borderRadius: 999,
                    border: active ? "1px solid #111827" : "1px solid #e5e7eb",
                    background: active ? "#111827" : "#f9fafb",
                    color: active ? "#ffffff" : "#374151",
                    fontSize: 13,
                    fontWeight: 500,
                    cursor: "pointer",
                    textTransform: "capitalize",
                  }}
                >
                  {option}
                </button>
              );
            })}
          </div>

          {completedCount > 0 && (
            <button
              onClick={clearCompleted}
              style={{
                padding: "6px 10px",
                borderRadius: 8,
                border: "1px solid #fecaca",
                background: "#fef2f2",
                color: "#b91c1c",
                fontSize: 13,
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              Clear completed ({completedCount})
            </button>
          )}
        </div>

        {errorMsg && (
          <div
            style={{
              background: "#fef2f2",
              border: "1px solid #fecaca",
              color: "#b91c1c",
              borderRadius: 8,
              padding: "10px 12px",
              fontSize: 13,
              marginBottom: 12,
            }}
          >
            {errorMsg}
          </div>
        )}

        {loading ? (
          <p style={{ color: "#6b7280", fontSize: 14, margin: "16px 0" }}>
            Loading tasks...
          </p>
        ) : filteredTasks.length === 0 ? (
          <p style={{ color: "#6b7280", fontSize: 14, margin: "16px 0" }}>
            {tasks.length === 0
              ? "No tasks yet. Add one above!"
              : `No ${filter} tasks.`}
          </p>
        ) : (
          <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {filteredTasks.map((task) => {
              const isEditing = editingId === task.id;

              return (
                <li
                  key={task.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 10,
                    padding: "10px 8px",
                    borderBottom: "1px solid #f3f4f6",
                    borderRadius: 8,
                  }}
                >
                  {isEditing ? (
                    <>
                      <input
                        type="text"
                        value={editingTitle}
                        autoFocus
                        disabled={savingEdit}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveEdit(task.id);
                          if (e.key === "Escape") cancelEditing();
                        }}
                        style={{
                          flex: 1,
                          padding: "7px 10px",
                          borderRadius: 6,
                          border: "1px solid #9ca3af",
                          fontSize: 14,
                        }}
                      />
                      <button
                        onClick={() => saveEdit(task.id)}
                        disabled={savingEdit}
                        style={{
                          padding: "7px 12px",
                          borderRadius: 6,
                          border: "none",
                          background: "#111827",
                          color: "#fff",
                          fontSize: 13,
                          cursor: "pointer",
                        }}
                      >
                        {savingEdit ? "Saving..." : "Save"}
                      </button>
                      <button
                        onClick={cancelEditing}
                        disabled={savingEdit}
                        style={{
                          padding: "7px 10px",
                          borderRadius: 6,
                          border: "1px solid #d1d5db",
                          background: "#fff",
                          color: "#374151",
                          fontSize: 13,
                          cursor: "pointer",
                        }}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <label
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          flex: 1,
                          cursor: "pointer",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(task.is_complete)}
                          onChange={() => toggleTask(task)}
                          style={{ width: 16, height: 16, cursor: "pointer" }}
                        />
                        <span
                          style={{
                            fontSize: 14,
                            color: task.is_complete ? "#9ca3af" : "#111827",
                            textDecoration: task.is_complete
                              ? "line-through"
                              : "none",
                          }}
                        >
                          {task.title ?? JSON.stringify(task)}
                        </span>
                      </label>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          onClick={() => startEditing(task)}
                          style={{
                            padding: "5px 10px",
                            borderRadius: 6,
                            border: "1px solid #d1d5db",
                            background: "#ffffff",
                            color: "#374151",
                            fontSize: 12,
                            cursor: "pointer",
                          }}
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => deleteTask(task.id)}
                          style={{
                            padding: "5px 10px",
                            borderRadius: 6,
                            border: "1px solid #fecaca",
                            background: "#fff5f5",
                            color: "#b91c1c",
                            fontSize: 12,
                            cursor: "pointer",
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
