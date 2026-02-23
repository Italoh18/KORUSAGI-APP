/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Home, 
  Calendar, 
  Music, 
  Bell, 
  User, 
  Search, 
  MessageCircle, 
  Send, 
  Image as ImageIcon,
  LogOut,
  Play,
  Pause,
  SkipBack,
  SkipForward
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- Types ---
interface User {
  id: number;
  email: string;
  nickname: string;
  age: number;
  avatar?: string;
  is_admin?: boolean;
}

interface Post {
  id: number;
  user_id: number;
  nickname: string;
  avatar?: string;
  content: string;
  image_url?: string;
  created_at: string;
}

interface Song {
  id: number;
  title: string;
  artist: string;
  url: string;
  cover_url: string;
}

interface Live {
  id: number;
  title: string;
  description: string;
  scheduled_at: string;
}

// --- Components ---

const GlassCard = ({ children, className = "", ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={`backdrop-blur-md bg-white/5 border border-white/10 rounded-2xl overflow-hidden ${className}`} {...props}>
    {children}
  </div>
);

const NavItem = ({ icon: Icon, label, active, onClick }: { icon: any, label: string, active: boolean, onClick: () => void }) => (
  <button 
    onClick={onClick}
    className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300 ${
      active ? 'bg-emerald-500/20 text-emerald-400' : 'text-zinc-400 hover:bg-white/5 hover:text-white'
    }`}
  >
    <Icon size={20} />
    <span className="font-medium hidden md:block">{label}</span>
  </button>
);

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState('home');
  const [posts, setPosts] = useState<Post[]>([]);
  const [songs, setSongs] = useState<Song[]>([]);
  const [lives, setLives] = useState<Live[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  
  // Auth Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [age, setAge] = useState('');

  // Post State
  const [newPostContent, setNewPostContent] = useState('');
  const [newPostImage, setNewPostImage] = useState('');

  // Music Player State
  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    fetchPosts();
    fetchSongs();
    fetchLives();
    
    const savedUser = localStorage.getItem('user');
    if (savedUser) setUser(JSON.parse(savedUser));
  }, []);

  const fetchPosts = async () => {
    const res = await fetch('/api/posts');
    const data = await res.json();
    setPosts(data);
  };

  const fetchSongs = async () => {
    const res = await fetch('/api/songs');
    const data = await res.json();
    setSongs(data);
  };

  const fetchLives = async () => {
    const res = await fetch('/api/lives');
    const data = await res.json();
    setLives(data);
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Admin Shortcut
    if (authMode === 'login' && email === '123456') {
      const adminUser = {
        id: 1,
        email: 'admin@korusagi.com',
        nickname: 'Korusagi Admin',
        age: 25,
        is_admin: true
      };
      setUser(adminUser);
      localStorage.setItem('user', JSON.stringify(adminUser));
      setIsAuthModalOpen(false);
      return;
    }

    const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
    const body = authMode === 'login' ? { email, password } : { email, password, nickname, age: parseInt(age) };
    
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (res.ok) {
      const data = await res.json();
      setUser(data);
      localStorage.setItem('user', JSON.stringify(data));
      setIsAuthModalOpen(false);
    } else {
      alert('Authentication failed');
    }
  };

  const handleCreatePost = async () => {
    if (!user) return setIsAuthModalOpen(true);
    if (!newPostContent.trim()) return;

    const res = await fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: user.id,
        content: newPostContent,
        image_url: newPostImage
      })
    });

    if (res.ok) {
      setNewPostContent('');
      setNewPostImage('');
      fetchPosts();
    } else {
      const err = await res.json();
      alert(err.error || 'Failed to post');
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('user');
  };

  return (
    <div className="min-h-screen bg-black text-white font-sans selection:bg-emerald-500/30">
      {/* --- Global Header --- */}
      <header className="fixed top-0 left-0 right-0 h-16 bg-black/80 backdrop-blur-xl border-b border-white/10 z-[60] px-4">
        <div className="max-w-7xl mx-auto h-full flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-grunge tracking-widest text-emerald-500">KORUSAGI</h1>
          </div>

          <div className="flex items-center gap-4 ml-auto">
            {user ? (
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="text-sm font-bold leading-none">{user.nickname}</p>
                  <button onClick={logout} className="text-[10px] text-zinc-500 hover:text-emerald-400 uppercase tracking-wider">Sair</button>
                </div>
                <div className="w-10 h-10 rounded-full bg-emerald-500/20 border border-emerald-500/50 flex items-center justify-center font-bold text-emerald-400">
                  {user.nickname[0].toUpperCase()}
                </div>
              </div>
            ) : (
              <button 
                onClick={() => { setAuthMode('login'); setIsAuthModalOpen(true); }}
                className="hidden md:block bg-emerald-500 text-black text-sm font-bold px-6 py-2 rounded-full hover:bg-emerald-400 transition-all active:scale-95"
              >
                ENTRAR
              </button>
            )}
          </div>
        </div>
      </header>

      {/* --- Sidebar / Navigation --- */}
      <nav className="fixed bottom-0 left-0 right-0 md:top-16 md:bottom-0 md:w-64 bg-black/80 backdrop-blur-xl border-t md:border-t-0 md:border-r border-white/10 z-50 flex md:flex-col p-4">
        <div className="flex md:flex-col gap-2 flex-1 justify-around md:justify-start">
          <NavItem icon={Home} label="Home" active={activeTab === 'home'} onClick={() => setActiveTab('home')} />
          <NavItem icon={Calendar} label="Lives" active={activeTab === 'lives'} onClick={() => setActiveTab('lives')} />
          <NavItem icon={Music} label="Songs" active={activeTab === 'songs'} onClick={() => setActiveTab('songs')} />
          <NavItem icon={Bell} label="Notificações" active={activeTab === 'notifications'} onClick={() => setActiveTab('notifications')} />
          <NavItem 
            icon={User} 
            label="Perfil" 
            active={activeTab === 'profile'} 
            onClick={() => {
              if (!user) {
                setAuthMode('login');
                setIsAuthModalOpen(true);
              } else {
                setActiveTab('profile');
              }
            }} 
          />
        </div>
      </nav>

      {/* --- Main Content --- */}
      <main className="md:ml-64 pt-16 pb-24 md:pb-0">
        {/* Header / Search */}
        <header className="sticky top-16 bg-black/50 backdrop-blur-md border-b border-white/10 p-4 z-40">
          <div className="max-w-3xl mx-auto flex items-center gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" size={18} />
              <input 
                type="text" 
                placeholder="Pesquisar no Korusagi..." 
                className="w-full bg-white/5 border border-white/10 rounded-full py-2 pl-10 pr-4 focus:outline-none focus:border-emerald-500/50 transition-colors"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <button className="p-2 rounded-full bg-white/5 hover:bg-white/10 transition-colors">
              <MessageCircle size={20} />
            </button>
          </div>
        </header>

        <div className="max-w-3xl mx-auto p-4 space-y-6">
          <AnimatePresence mode="wait">
            {activeTab === 'home' && (
              <motion.div 
                key="home"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-6"
              >
                {/* Create Post */}
                <GlassCard className="p-4">
                  <div className="flex gap-4">
                    <div className="w-10 h-10 rounded-full bg-zinc-800 flex-shrink-0 flex items-center justify-center">
                      {user ? user.nickname[0].toUpperCase() : '?'}
                    </div>
                    <div className="flex-1 space-y-3">
                      <textarea 
                        placeholder="O que está acontecendo?"
                        className="w-full bg-transparent border-none focus:ring-0 resize-none text-lg"
                        rows={3}
                        value={newPostContent}
                        onChange={(e) => setNewPostContent(e.target.value)}
                      />
                      {newPostImage && (
                        <div className="relative rounded-xl overflow-hidden">
                          <img src={newPostImage} alt="Preview" className="w-full h-48 object-cover" />
                          <button onClick={() => setNewPostImage('')} className="absolute top-2 right-2 p-1 bg-black/50 rounded-full">✕</button>
                        </div>
                      )}
                      <div className="flex items-center justify-between pt-2 border-t border-white/10">
                        <div className="flex gap-2">
                          <button 
                            onClick={() => {
                              const url = prompt('Cole a URL da imagem:');
                              if (url) setNewPostImage(url);
                            }}
                            className="p-2 text-emerald-400 hover:bg-emerald-500/10 rounded-full transition-colors"
                          >
                            <ImageIcon size={20} />
                          </button>
                        </div>
                        <button 
                          onClick={handleCreatePost}
                          className="bg-emerald-500 text-black font-bold px-6 py-2 rounded-full hover:bg-emerald-400 transition-colors"
                        >
                          Postar
                        </button>
                      </div>
                    </div>
                  </div>
                </GlassCard>

                {/* Feed */}
                <div className="space-y-4">
                  {posts.map(post => (
                    <GlassCard key={post.id} className="p-4">
                      <div className="flex gap-4">
                        <div className="w-10 h-10 rounded-full bg-zinc-800 flex-shrink-0 flex items-center justify-center">
                          {post.nickname[0].toUpperCase()}
                        </div>
                        <div className="flex-1 space-y-2">
                          <div className="flex items-center gap-2">
                            <span className="font-bold">{post.nickname}</span>
                            <span className="text-zinc-500 text-sm">• {new Date(post.created_at).toLocaleDateString()}</span>
                          </div>
                          <p className="text-zinc-200 leading-relaxed">{post.content}</p>
                          {post.image_url && (
                            <img 
                              src={post.image_url} 
                              alt="Post" 
                              className="rounded-2xl w-full max-h-96 object-cover border border-white/10" 
                              referrerPolicy="no-referrer"
                            />
                          )}
                        </div>
                      </div>
                    </GlassCard>
                  ))}
                </div>
              </motion.div>
            )}

            {activeTab === 'lives' && (
              <motion.div 
                key="lives"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-4"
              >
                <h2 className="text-2xl font-bold mb-6">Calendário de Lives</h2>
                {lives.length === 0 ? (
                  <p className="text-zinc-500 text-center py-10">Nenhuma live agendada no momento.</p>
                ) : (
                  lives.map(live => (
                    <GlassCard key={live.id} className="p-6 flex items-center justify-between">
                      <div>
                        <h3 className="text-xl font-bold text-emerald-400">{live.title}</h3>
                        <p className="text-zinc-400">{live.description}</p>
                        <p className="text-sm text-zinc-500 mt-2">
                          {new Date(live.scheduled_at).toLocaleString('pt-BR', { dateStyle: 'full', timeStyle: 'short' })}
                        </p>
                      </div>
                      <div className="text-right">
                        <button className="bg-white/5 hover:bg-white/10 px-4 py-2 rounded-xl transition-colors">Lembrar-me</button>
                      </div>
                    </GlassCard>
                  ))
                )}
              </motion.div>
            )}

            {activeTab === 'songs' && (
              <motion.div 
                key="songs"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-6"
              >
                <h2 className="text-2xl font-bold">Músicas do Canal</h2>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {songs.map(song => (
                    <button 
                      key={song.id} 
                      onClick={() => { setCurrentSong(song); setIsPlaying(true); }}
                      className="group text-left space-y-3"
                    >
                      <div className="aspect-square rounded-2xl overflow-hidden relative">
                        <img src={song.cover_url} alt={song.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <Play className="fill-white text-white" size={40} />
                        </div>
                      </div>
                      <div>
                        <p className="font-bold truncate">{song.title}</p>
                        <p className="text-sm text-zinc-500 truncate">{song.artist}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}

            {activeTab === 'profile' && user && (
              <motion.div 
                key="profile"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-6"
              >
                <GlassCard className="p-8 text-center">
                  <div className="w-24 h-24 rounded-full bg-emerald-500/20 border-2 border-emerald-500 mx-auto mb-4 flex items-center justify-center text-4xl font-bold text-emerald-400">
                    {user.nickname[0].toUpperCase()}
                  </div>
                  <h2 className="text-3xl font-bold">{user.nickname}</h2>
                  <p className="text-zinc-500">{user.email}</p>
                  <div className="mt-6 flex justify-center gap-4">
                    <div className="bg-white/5 px-6 py-3 rounded-2xl">
                      <p className="text-xs text-zinc-500 uppercase font-bold">Idade</p>
                      <p className="text-xl font-bold">{user.age}</p>
                    </div>
                    <div className="bg-white/5 px-6 py-3 rounded-2xl">
                      <p className="text-xs text-zinc-500 uppercase font-bold">Status</p>
                      <p className="text-xl font-bold text-emerald-400">{user.is_admin ? 'Admin' : 'Membro'}</p>
                    </div>
                  </div>
                  <button 
                    onClick={logout}
                    className="mt-10 flex items-center gap-2 mx-auto text-red-400 hover:text-red-300 transition-colors"
                  >
                    <LogOut size={20} />
                    <span>Encerrar Sessão</span>
                  </button>
                </GlassCard>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* --- Music Player Bar --- */}
      {currentSong && (
        <div className="fixed bottom-20 md:bottom-0 left-0 right-0 md:left-64 bg-zinc-900/90 backdrop-blur-xl border-t border-white/10 p-4 flex items-center justify-between z-50">
          <div className="flex items-center gap-4 w-1/3">
            <img src={currentSong.cover_url} alt={currentSong.title} className="w-12 h-12 rounded-lg object-cover" />
            <div className="min-w-0">
              <p className="font-bold truncate">{currentSong.title}</p>
              <p className="text-xs text-zinc-500 truncate">{currentSong.artist}</p>
            </div>
          </div>
          
          <div className="flex flex-col items-center gap-2 w-1/3">
            <div className="flex items-center gap-6">
              <button className="text-zinc-400 hover:text-white"><SkipBack size={20} /></button>
              <button 
                onClick={() => setIsPlaying(!isPlaying)}
                className="w-10 h-10 bg-white text-black rounded-full flex items-center justify-center hover:scale-105 transition-transform"
              >
                {isPlaying ? <Pause size={20} /> : <Play size={20} className="ml-1" />}
              </button>
              <button className="text-zinc-400 hover:text-white"><SkipForward size={20} /></button>
            </div>
            <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-500 w-1/3"></div>
            </div>
          </div>

          <div className="w-1/3 flex justify-end">
            {/* Volume etc */}
          </div>
        </div>
      )}

      {/* --- Auth Modal --- */}
      <AnimatePresence>
        {isAuthModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAuthModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-md"
            >
              <GlassCard className="p-8">
                <h2 className="text-3xl font-bold mb-2">{authMode === 'login' ? 'Bem-vindo de volta' : 'Criar conta'}</h2>
                <p className="text-zinc-400 mb-8">Junte-se à comunidade Korusagi.</p>
                
                <form onSubmit={handleAuth} className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-zinc-400">Email ou Código</label>
                    <input 
                      type="text" 
                      required
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-zinc-400">Senha</label>
                    <input 
                      type="password" 
                      required
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                  {authMode === 'register' && (
                    <>
                      <div className="space-y-1">
                        <label className="text-sm font-medium text-zinc-400">Nickname</label>
                        <input 
                          type="text" 
                          required
                          className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500"
                          value={nickname}
                          onChange={(e) => setNickname(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-sm font-medium text-zinc-400">Idade</label>
                        <input 
                          type="number" 
                          required
                          className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500"
                          value={age}
                          onChange={(e) => setAge(e.target.value)}
                        />
                      </div>
                    </>
                  )}
                  <button className="w-full bg-emerald-500 text-black font-bold py-4 rounded-xl mt-4 hover:bg-emerald-400 transition-colors">
                    {authMode === 'login' ? 'Entrar' : 'Cadastrar'}
                  </button>
                </form>

                <div className="mt-6 text-center">
                  <button 
                    onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
                    className="text-emerald-400 hover:underline text-sm"
                  >
                    {authMode === 'login' ? 'Não tem uma conta? Cadastre-se' : 'Já tem uma conta? Entre'}
                  </button>
                </div>
              </GlassCard>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
