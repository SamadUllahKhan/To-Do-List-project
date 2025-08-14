const { useEffect, useMemo, useReducer, useState } = React;

// Storage helpers
const STORAGE_KEY = "todo-react.tasks.v1";
const loadTasks = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const saveTasks = (tasks) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch {}
};

// Utilities
const uid = () => Math.random().toString(36).slice(2, 10);
const nowIso = () => new Date().toISOString();

const initialState = {
  tasks: loadTasks(),
};

function tasksReducer(state, action) {
  switch (action.type) {
    case "add": {
      const next = [{ ...action.task }, ...state.tasks];
      saveTasks(next);
      return { tasks: next };
    }
    case "update": {
      const next = state.tasks.map((t) => (t.id === action.id ? { ...t, ...action.updates, updatedAt: nowIso() } : t));
      saveTasks(next);
      return { tasks: next };
    }
    case "remove": {
      const next = state.tasks.filter((t) => t.id !== action.id);
      saveTasks(next);
      return { tasks: next };
    }
    case "toggle": {
      const next = state.tasks.map((t) => (t.id === action.id ? { ...t, completed: !t.completed, updatedAt: nowIso() } : t));
      saveTasks(next);
      return { tasks: next };
    }
    case "clearCompleted": {
      const next = state.tasks.filter((t) => !t.completed);
      saveTasks(next);
      return { tasks: next };
    }
    default:
      return state;
  }
}

function App() {
  const [state, dispatch] = useReducer(tasksReducer, initialState);

  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("createdDesc");

  const tasks = state.tasks;

  const filtered = useMemo(() => {
    let list = tasks;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter((t) => t.title.toLowerCase().includes(q) || t.notes.toLowerCase().includes(q));
    }
    if (categoryFilter !== "all") list = list.filter((t) => t.category === categoryFilter);
    if (statusFilter !== "all") list = list.filter((t) => (statusFilter === "active" ? !t.completed : t.completed));

    const by = {
      createdDesc: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
      createdAsc: (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
      priorityHigh: (a, b) => b.priority - a.priority,
      priorityLow: (a, b) => a.priority - b.priority,
      title: (a, b) => a.title.localeCompare(b.title),
    };
    return [...list].sort(by[sortBy]);
  }, [tasks, query, categoryFilter, statusFilter, sortBy]);

  const stats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.completed).length;
    const active = total - completed;
    return { total, completed, active };
  }, [tasks]);

  function handleAdd({ title, category, priority, notes, due }) {
    const task = {
      id: uid(),
      title: title.trim(),
      category,
      priority: Number(priority),
      notes: notes.trim(),
      due: due || "",
      completed: false,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    dispatch({ type: "add", task });
  }

  return (
    <div className="container">
      <div className="app-title">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M9 11l3 3L22 4" stroke="#22d3ee" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M21 12v7a2 2 0 01-2 2H5l-4 4V5a2 2 0 012-2h12" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
        <h1>To-Do List</h1>
      </div>

      <div className="panel" style={{ marginBottom: 12 }}>
        <TaskForm onSubmit={handleAdd} />
      </div>

      <div className="panel" style={{ marginBottom: 12 }}>
        <Toolbar
          query={query}
          setQuery={setQuery}
          categoryFilter={categoryFilter}
          setCategoryFilter={setCategoryFilter}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          sortBy={sortBy}
          setSortBy={setSortBy}
          onClearCompleted={() => dispatch({ type: "clearCompleted" })}
        />
      </div>

      <div className="panel">
        <TaskList
          tasks={filtered}
          onToggle={(id) => dispatch({ type: "toggle", id })}
          onDelete={(id) => dispatch({ type: "remove", id })}
          onUpdate={(id, updates) => dispatch({ type: "update", id, updates })}
        />
        <div className="footer">
          <span>{stats.active} active · {stats.completed} completed · {stats.total} total</span>
          <span>Local storage synced</span>
        </div>
      </div>
    </div>
  );
}

function Toolbar({ query, setQuery, categoryFilter, setCategoryFilter, statusFilter, setStatusFilter, sortBy, setSortBy, onClearCompleted }) {
  return (
    <div className="toolbar">
      <input
        type="text"
        placeholder="Search tasks..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        style={{ minWidth: 220 }}
      />
      <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
        <option value="all">All categories</option>
        <option value="work">Work</option>
        <option value="personal">Personal</option>
        <option value="other">Other</option>
      </select>
      <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
        <option value="all">All</option>
        <option value="active">Active</option>
        <option value="completed">Completed</option>
      </select>
      <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
        <option value="createdDesc">Newest first</option>
        <option value="createdAsc">Oldest first</option>
        <option value="priorityHigh">Priority: high to low</option>
        <option value="priorityLow">Priority: low to high</option>
        <option value="title">Title A→Z</option>
      </select>
      <button className="ghost" onClick={onClearCompleted}>Clear completed</button>
    </div>
  );
}

function TaskForm({ onSubmit }) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("work");
  const [priority, setPriority] = useState(2);
  const [notes, setNotes] = useState("");
  const [due, setDue] = useState("");

  function submit(e) {
    e.preventDefault();
    if (!title.trim()) return;
    onSubmit({ title, category, priority, notes, due });
    setTitle("");
    setNotes("");
    setPriority(2);
    setCategory("work");
    setDue("");
  }

  return (
    <form className="task-form" onSubmit={submit}>
      <input type="text" placeholder="Add a new task..." value={title} onChange={(e) => setTitle(e.target.value)} />
      <select value={category} onChange={(e) => setCategory(e.target.value)}>
        <option value="work">Work</option>
        <option value="personal">Personal</option>
        <option value="other">Other</option>
      </select>
      <select value={priority} onChange={(e) => setPriority(Number(e.target.value))}>
        <option value={3}>High</option>
        <option value={2}>Medium</option>
        <option value={1}>Low</option>
      </select>
      <input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
      <button type="submit">Add</button>
      <textarea className="grow" rows={2} placeholder="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
    </form>
  );
}

function TaskList({ tasks, onToggle, onDelete, onUpdate }) {
  if (tasks.length === 0) {
    return <div style={{ color: '#94a3b8' }}>No tasks yet. Add one above.</div>;
  }
  return (
    <div className="task-list">
      {tasks.map((t) => (
        <TaskItem key={t.id} task={t} onToggle={onToggle} onDelete={onDelete} onUpdate={onUpdate} />
      ))}
    </div>
  );
}

function TaskItem({ task, onToggle, onDelete, onUpdate }) {
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(task.title);
  const [editNotes, setEditNotes] = useState(task.notes);

  useEffect(() => {
    setEditTitle(task.title);
    setEditNotes(task.notes);
  }, [task.title, task.notes]);

  function saveEdits() {
    const updates = { title: editTitle.trim(), notes: editNotes.trim() };
    onUpdate(task.id, updates);
    setIsEditing(false);
  }

  return (
    <div className={"task" + (task.completed ? " completed" : "") }>
      <input type="checkbox" checked={task.completed} onChange={() => onToggle(task.id)} />
      <div>
        {isEditing ? (
          <input type="text" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
        ) : (
          <div className="title">{task.title}</div>
        )}
        <div style={{ color: '#94a3b8', fontSize: 12 }}>
          {task.notes && !isEditing ? task.notes : null}
        </div>
      </div>
      <div>
        <span className={`chip small ${task.category}`}>{task.category}</span>
      </div>
      <div>
        <span className={`chip small prio-${task.priority}`}>
          {task.priority === 3 ? 'High' : task.priority === 2 ? 'Medium' : 'Low'}
        </span>
      </div>
      <div style={{ color: '#94a3b8', fontSize: 12 }}>
        {task.due ? `Due: ${task.due}` : 'No due date'}
      </div>
      <div className="task-actions">
        {isEditing ? (
          <>
            <button className="success" onClick={saveEdits}>Save</button>
            <button className="ghost" onClick={() => setIsEditing(false)}>Cancel</button>
          </>
        ) : (
          <>
            <button className="ghost" onClick={() => setIsEditing(true)}>Edit</button>
            <button className="warn" onClick={() => onUpdate(task.id, { priority: Math.min(3, task.priority + 1) })}>Prio +</button>
            <button className="ghost" onClick={() => onUpdate(task.id, { priority: Math.max(1, task.priority - 1) })}>Prio -</button>
            <button className="danger" onClick={() => onDelete(task.id)}>Delete</button>
          </>
        )}
      </div>
      {isEditing && (
        <div style={{ gridColumn: '1 / -1' }}>
          <textarea rows={2} placeholder="Notes" value={editNotes} onChange={(e) => setEditNotes(e.target.value)} style={{ width: '100%' }} />
        </div>
      )}
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);


