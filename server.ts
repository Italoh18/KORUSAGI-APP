import express from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from "@google/genai";
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database('korusagi.db');

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE,
    password TEXT,
    nickname TEXT,
    age INTEGER,
    avatar TEXT,
    is_admin INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    content TEXT,
    image_url TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS lives (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    description TEXT,
    scheduled_at DATETIME,
    notified INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS songs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    artist TEXT,
    url TEXT,
    cover_url TEXT
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender_id INTEGER,
    receiver_id INTEGER,
    content TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(sender_id) REFERENCES users(id),
    FOREIGN KEY(receiver_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    type TEXT,
    content TEXT,
    is_read INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  -- Seed Data
  INSERT OR IGNORE INTO users (id, email, password, nickname, age, is_admin) VALUES (1, 'admin@korusagi.com', 'admin123', 'Korusagi Admin', 25, 1);
  
  INSERT OR IGNORE INTO songs (id, title, artist, url, cover_url) VALUES 
  (1, 'Cyber Night', 'Korusagi', '#', 'https://picsum.photos/seed/cyber/400/400'),
  (2, 'Emerald Dreams', 'Korusagi', '#', 'https://picsum.photos/seed/emerald/400/400'),
  (3, 'Neon Pulse', 'Korusagi', '#', 'https://picsum.photos/seed/neon/400/400');

  INSERT OR IGNORE INTO lives (id, title, description, scheduled_at) VALUES 
  (1, 'Live de Gameplay: Elden Ring', 'Vamos explorar as novas áreas da DLC!', datetime('now', '+2 days', '19:00:00')),
  (2, 'Q&A com Inscritos', 'Tirando dúvidas e conversando sobre o canal.', datetime('now', '+5 days', '20:00:00'));
`);

async function startServer() {
  const app = express();
  const server = createServer(app);
  const wss = new WebSocketServer({ server });

  app.use(express.json());

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

  // Profanity Filter Helper
  async function checkProfanity(text: string) {
    if (!process.env.GEMINI_API_KEY) return false;
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Analyze the following text for profanity, hate speech, or offensive content in Portuguese or English. Respond ONLY with "SAFE" or "OFFENSIVE". Text: "${text}"`,
      });
      return response.text?.trim().toUpperCase() === "OFFENSIVE";
    } catch (e) {
      console.error("Gemini error:", e);
      return false;
    }
  }

  // Auth Routes
  app.post('/api/auth/register', (req, res) => {
    const { email, password, nickname, age } = req.body;
    try {
      const info = db.prepare('INSERT INTO users (email, password, nickname, age) VALUES (?, ?, ?, ?)').run(email, password, nickname, age);
      res.json({ id: info.lastInsertRowid, email, nickname });
    } catch (e) {
      res.status(400).json({ error: 'Email already exists' });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;
    const user = db.prepare('SELECT * FROM users WHERE email = ? AND password = ?').get(email, password);
    if (user) {
      res.json(user);
    } else {
      res.status(401).json({ error: 'Invalid credentials' });
    }
  });

  // Feed Routes
  app.get('/api/posts', (req, res) => {
    // Auto-delete posts older than 1 week
    db.prepare("DELETE FROM posts WHERE created_at < datetime('now', '-7 days')").run();
    
    const posts = db.prepare(`
      SELECT posts.*, users.nickname, users.avatar 
      FROM posts 
      JOIN users ON posts.user_id = users.id 
      ORDER BY created_at DESC
    `).all();
    res.json(posts);
  });

  app.post('/api/posts', async (req, res) => {
    const { user_id, content, image_url } = req.body;
    const isOffensive = await checkProfanity(content);
    
    if (isOffensive) {
      const user = db.prepare('SELECT nickname FROM users WHERE id = ?').get(user_id);
      db.prepare('INSERT INTO notifications (user_id, type, content) SELECT id, "ADMIN_ALERT", ? FROM users WHERE is_admin = 1')
        .run(`User ${user?.nickname} (ID: ${user_id}) tried to post offensive content: ${content}`);
      return res.status(403).json({ error: 'Content blocked due to offensive language.' });
    }

    const info = db.prepare('INSERT INTO posts (user_id, content, image_url) VALUES (?, ?, ?)').run(user_id, content, image_url);
    res.json({ id: info.lastInsertRowid });
  });

  // Calendar Routes
  app.get('/api/lives', (req, res) => {
    const lives = db.prepare('SELECT * FROM lives ORDER BY scheduled_at ASC').all();
    res.json(lives);
  });

  app.post('/api/lives', (req, res) => {
    const { title, description, scheduled_at } = req.body;
    const info = db.prepare('INSERT INTO lives (title, description, scheduled_at) VALUES (?, ?, ?)').run(title, description, scheduled_at);
    res.json({ id: info.lastInsertRowid });
  });

  // Songs Routes
  app.get('/api/songs', (req, res) => {
    const songs = db.prepare('SELECT * FROM songs').all();
    res.json(songs);
  });

  // Search Route
  app.get('/api/search', (req, res) => {
    const { q } = req.query;
    const results = {
      posts: db.prepare('SELECT * FROM posts WHERE content LIKE ?').all(`%${q}%`),
      songs: db.prepare('SELECT * FROM songs WHERE title LIKE ? OR artist LIKE ?').all(`%${q}%`, `%${q}%`),
      lives: db.prepare('SELECT * FROM lives WHERE title LIKE ?').all(`%${q}%`)
    };
    res.json(results);
  });

  // WebSocket Chat
  const clients = new Map<number, WebSocket>();

  wss.on('connection', (ws) => {
    let currentUserId: number | null = null;

    ws.on('message', async (data) => {
      const message = JSON.parse(data.toString());
      
      if (message.type === 'auth') {
        currentUserId = message.userId;
        clients.set(currentUserId!, ws);
      } else if (message.type === 'chat') {
        const { senderId, receiverId, content } = message;
        
        const isOffensive = await checkProfanity(content);
        if (isOffensive) {
          const user = db.prepare('SELECT nickname FROM users WHERE id = ?').get(senderId);
          db.prepare('INSERT INTO notifications (user_id, type, content) SELECT id, "ADMIN_ALERT", ? FROM users WHERE is_admin = 1')
            .run(`User ${user?.nickname} (ID: ${senderId}) sent offensive message: ${content}`);
          ws.send(JSON.stringify({ type: 'error', message: 'Message blocked.' }));
          return;
        }

        db.prepare('INSERT INTO messages (sender_id, receiver_id, content) VALUES (?, ?, ?)').run(senderId, receiverId, content);
        
        const receiverWs = clients.get(receiverId);
        if (receiverWs && receiverWs.readyState === WebSocket.OPEN) {
          receiverWs.send(JSON.stringify({ type: 'chat', senderId, content }));
        }
      }
    });

    ws.on('close', () => {
      if (currentUserId) clients.delete(currentUserId);
    });
  });

  // Background Task: Check for lives scheduled for tomorrow
  setInterval(() => {
    const tomorrowLives = db.prepare(`
      SELECT * FROM lives 
      WHERE scheduled_at BETWEEN datetime('now', '+1 day') AND datetime('now', '+1 day', '+1 hour')
      AND notified = 0
    `).all();

    for (const live of tomorrowLives as any[]) {
      db.prepare('INSERT INTO posts (user_id, content) VALUES (1, ?)').run(`🚨 LIVE AMANHÃ: ${live.title}! Não perca às ${live.scheduled_at}`);
      db.prepare('UPDATE lives SET notified = 1 WHERE id = ?').run(live.id);
    }
  }, 60000);

  // Vite middleware
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'dist/index.html')));
  }

  const PORT = process.env.PORT || 3000;
  server.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
