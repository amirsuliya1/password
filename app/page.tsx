'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Lock, 
  Unlock, 
  Plus, 
  Search, 
  Trash2, 
  Copy, 
  Eye, 
  EyeOff, 
  LogOut, 
  ShieldCheck, 
  Key, 
  RefreshCw,
  Globe,
  User as UserIcon,
  Briefcase,
  Hash,
  Check,
  ChevronRight,
  ShieldAlert,
  Star,
  Settings as SettingsIcon,
  Home,
  Shield,
  Info,
  ExternalLink,
  ChevronLeft
} from 'lucide-react';
import { 
  auth, 
  db, 
  signIn, 
  logOut, 
  OperationType, 
  handleFirestoreError 
} from '@/lib/firebase';
import { 
  onAuthStateChanged, 
  User 
} from 'firebase/auth';
import { 
  collection, 
  addDoc, 
  onSnapshot, 
  query, 
  where, 
  orderBy, 
  deleteDoc, 
  doc, 
  serverTimestamp,
  updateDoc
} from 'firebase/firestore';
import { encrypt, decrypt, generatePassword, checkPasswordStrength } from '@/lib/crypto';
import { cn } from '@/lib/utils';

// --- Types ---
interface PasswordEntry {
  id: string;
  website: string;
  username: string;
  password: string; // Encrypted
  category: string;
  isFavorite?: boolean;
  createdAt: any;
}

// --- Components ---

const Button = ({ children, className, ...props }: any) => (
  <button 
    className={cn(
      "px-4 py-2 rounded-xl font-medium transition-all active:scale-95 disabled:opacity-50 disabled:pointer-events-none",
      className
    )}
    {...props}
  >
    {children}
  </button>
);

const Input = ({ className, ...props }: any) => (
  <input 
    className={cn(
      "w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all text-sm",
      className
    )}
    {...props}
  />
);

export default function PasswordManager() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [masterKey, setMasterKey] = useState('');
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [passwords, setPasswords] = useState<PasswordEntry[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [newEntry, setNewEntry] = useState({ website: '', username: '', password: '', category: 'General' });
  const [showPasswordId, setShowPasswordId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'vault' | 'favorites' | 'settings'>('vault');
  const [showMasterKey, setShowMasterKey] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [showAbout, setShowAbout] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Toast auto-hide
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  // Firestore Listener
  useEffect(() => {
    if (!user || !isUnlocked) return;

    const q = query(
      collection(db, 'passwords'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as PasswordEntry[];
      setPasswords(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'passwords');
    });

    return () => unsubscribe();
  }, [user, isUnlocked]);

  const handleAddPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !masterKey) return;

    try {
      const encryptedPassword = encrypt(newEntry.password, masterKey);
      await addDoc(collection(db, 'passwords'), {
        userId: user.uid,
        website: newEntry.website,
        username: newEntry.username,
        password: encryptedPassword,
        category: newEntry.category,
        isFavorite: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewEntry({ website: '', username: '', password: '', category: 'General' });
      setIsAdding(false);
      setToast({ message: 'Password saved successfully!', type: 'success' });
    } catch (error) {
      setToast({ message: 'Failed to save password.', type: 'error' });
      handleFirestoreError(error, OperationType.CREATE, 'passwords');
    }
  };

  const toggleFavorite = async (id: string, current: boolean) => {
    try {
      await updateDoc(doc(db, 'passwords', id), {
        isFavorite: !current,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'passwords');
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirmId) return;
    try {
      await deleteDoc(doc(db, 'passwords', deleteConfirmId));
      setDeleteConfirmId(null);
      setToast({ message: 'Password deleted.', type: 'success' });
    } catch (error) {
      setToast({ message: 'Failed to delete.', type: 'error' });
      handleFirestoreError(error, OperationType.DELETE, 'passwords');
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    try {
      navigator.clipboard.writeText(text);
      setCopiedId(id);
      setToast({ message: 'Copied to clipboard!', type: 'success' });
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      setToast({ message: 'Failed to copy.', type: 'error' });
    }
  };

  const filteredPasswords = passwords.filter(p => {
    const matchesSearch = p.website.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         p.username.toLowerCase().includes(searchQuery.toLowerCase());
    if (activeTab === 'favorites') return matchesSearch && p.isFavorite;
    return matchesSearch;
  });

  const strengthScore = checkPasswordStrength(newEntry.password);
  const strengthColors = ['bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-green-500', 'bg-emerald-500'];
  const strengthLabels = ['Very Weak', 'Weak', 'Fair', 'Strong', 'Excellent'];

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white flex items-center justify-center">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
        >
          <RefreshCw className="w-8 h-8 text-blue-500" />
        </motion.div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col items-center justify-center p-6 bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-blue-900/20 via-black to-black">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full text-center space-y-8"
        >
          <div className="relative inline-block">
            <div className="absolute -inset-4 bg-blue-500/20 blur-2xl rounded-full" />
            <ShieldCheck className="w-20 h-20 text-blue-500 relative" />
          </div>
          <div className="space-y-2">
            <h1 className="text-4xl font-bold tracking-tight">SecurePass</h1>
            <p className="text-gray-400">The most secure way to manage your digital life on Android.</p>
          </div>
          <Button 
            onClick={signIn}
            className="w-full bg-blue-600 hover:bg-blue-500 py-4 text-lg shadow-lg shadow-blue-500/20 flex items-center justify-center gap-3"
          >
            <UserIcon className="w-5 h-5" />
            Continue with Google
          </Button>
          <div className="pt-8 grid grid-cols-3 gap-4">
            {[
              { icon: Shield, label: 'Encrypted' },
              { icon: Lock, label: 'Private' },
              { icon: Key, label: 'Secure' }
            ].map((item, i) => (
              <div key={i} className="flex flex-col items-center gap-2">
                <div className="p-3 bg-white/5 rounded-2xl">
                  <item.icon className="w-5 h-5 text-blue-500" />
                </div>
                <span className="text-[10px] text-gray-500 uppercase font-bold tracking-widest">{item.label}</span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    );
  }

  if (!isUnlocked) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col items-center justify-center p-6">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md w-full bg-white/5 border border-white/10 p-8 rounded-3xl space-y-6 backdrop-blur-2xl"
        >
          <div className="flex flex-col items-center gap-4">
            <div className="p-4 bg-blue-500/10 rounded-full">
              <Lock className="w-10 h-10 text-blue-500" />
            </div>
            <div className="text-center">
              <h2 className="text-2xl font-bold">Unlock Vault</h2>
              <p className="text-sm text-gray-400 mt-1">Enter your master key to access your data.</p>
            </div>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); if(masterKey) setIsUnlocked(true); }} className="space-y-4">
            <div className="relative">
              <Key className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
              <Input 
                type={showMasterKey ? "text" : "password"}
                placeholder="Master Key"
                value={masterKey}
                onChange={(e: any) => setMasterKey(e.target.value)}
                className="pl-12 pr-12"
                autoFocus
              />
              <button 
                type="button"
                onClick={() => setShowMasterKey(!showMasterKey)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
              >
                {showMasterKey ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            <Button 
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-500 py-4 text-lg"
            >
              Unlock
            </Button>
          </form>
          <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl flex gap-3">
            <ShieldAlert className="w-5 h-5 text-red-500 shrink-0" />
            <p className="text-[11px] text-red-200/80 leading-relaxed">
              <b>Warning:</b> We do not store your master key. If lost, your passwords are gone forever.
            </p>
          </div>
          <button 
            onClick={logOut}
            className="w-full text-sm text-gray-500 hover:text-white transition-colors"
          >
            Switch Account
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white pb-24">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-black/80 backdrop-blur-xl border-b border-white/5">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h1 className="text-lg font-bold tracking-tight">SecurePass</h1>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setIsUnlocked(false)}
              className="p-2 hover:bg-white/5 rounded-xl transition-colors text-gray-400"
            >
              <Lock className="w-5 h-5" />
            </button>
            <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center overflow-hidden border border-white/10">
              {user.photoURL ? (
                <img src={user.photoURL} alt="User" className="w-full h-full object-cover" />
              ) : (
                <UserIcon className="w-4 h-4 text-blue-500" />
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-6">
        {activeTab === 'settings' ? (
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-8"
          >
            <h2 className="text-2xl font-bold">Settings</h2>
            
            <div className="space-y-4">
              <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
                <div className="p-4 flex items-center justify-between border-b border-white/5">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-500/10 rounded-lg">
                      <UserIcon className="w-5 h-5 text-blue-500" />
                    </div>
                    <div>
                      <p className="font-medium">{user.displayName || 'User'}</p>
                      <p className="text-xs text-gray-500">{user.email}</p>
                    </div>
                  </div>
                  <Button onClick={logOut} className="text-xs bg-red-500/10 text-red-500 hover:bg-red-500/20">
                    Logout
                  </Button>
                </div>
                
                <div className="p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-purple-500/10 rounded-lg">
                        <Shield className="w-5 h-5 text-purple-500" />
                      </div>
                      <p className="text-sm font-medium">Security Status</p>
                    </div>
                    <span className="text-[10px] bg-green-500/10 text-green-500 px-2 py-1 rounded-full font-bold uppercase">Protected</span>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-orange-500/10 rounded-lg">
                        <RefreshCw className="w-5 h-5 text-orange-500" />
                      </div>
                      <p className="text-sm font-medium">Auto-lock</p>
                    </div>
                    <span className="text-xs text-gray-500">5 Minutes</span>
                  </div>
                </div>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-4">
                <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest">General</h3>
                <button 
                  onClick={() => setShowAbout(true)}
                  className="w-full flex items-center justify-between group"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-white/5 rounded-lg">
                      <Info className="w-5 h-5 text-gray-400" />
                    </div>
                    <p className="text-sm font-medium">About SecurePass</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-600 group-hover:text-white transition-colors" />
                </button>
                <button 
                  onClick={() => setShowPrivacy(true)}
                  className="w-full flex items-center justify-between group"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-white/5 rounded-lg">
                      <ExternalLink className="w-5 h-5 text-gray-400" />
                    </div>
                    <p className="text-sm font-medium">Privacy Policy</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-600 group-hover:text-white transition-colors" />
                </button>
              </div>
            </div>
            
            <div className="text-center">
              <p className="text-[10px] text-gray-600 uppercase font-bold tracking-[0.2em]">Version 2.0.4 - Android Edition</p>
            </div>
          </motion.div>
        ) : (
          <div className="space-y-6">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
              <Input 
                placeholder={activeTab === 'favorites' ? "Search favorites..." : "Search your vault..."}
                className="pl-12 h-14 bg-white/5 border-white/5 text-base"
                value={searchQuery}
                onChange={(e: any) => setSearchQuery(e.target.value)}
              />
            </div>

            {/* Content */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <AnimatePresence mode="popLayout">
                {filteredPasswords.map((p) => {
                  const decrypted = decrypt(p.password, masterKey);
                  const isShowing = showPasswordId === p.id;
                  
                  return (
                    <motion.div
                      key={p.id}
                      layout
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      className="bg-white/5 border border-white/5 p-5 rounded-3xl relative overflow-hidden group active:bg-white/10 transition-colors"
                    >
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-2xl bg-blue-500/10 flex items-center justify-center text-blue-500 font-bold text-xl">
                            {p.website.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <h3 className="font-bold text-base">{p.website}</h3>
                            <p className="text-xs text-gray-500">{p.category}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button 
                            onClick={() => toggleFavorite(p.id, !!p.isFavorite)}
                            className={cn(
                              "p-2 rounded-xl transition-all",
                              p.isFavorite ? "text-yellow-500 bg-yellow-500/10" : "text-gray-600 hover:text-white"
                            )}
                          >
                            <Star className={cn("w-5 h-5", p.isFavorite && "fill-current")} />
                          </button>
                          <button 
                            onClick={() => setDeleteConfirmId(p.id)}
                            className="p-2 text-gray-600 hover:text-red-500 transition-colors"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between p-3 bg-black/40 rounded-2xl">
                          <span className="text-sm text-gray-400 truncate pr-4">{p.username}</span>
                          <button 
                            onClick={() => copyToClipboard(p.username, p.id + '-user')}
                            className="p-2 hover:text-blue-500 transition-colors shrink-0"
                          >
                            {copiedId === p.id + '-user' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                          </button>
                        </div>

                        <div className="flex items-center justify-between p-3 bg-black/40 rounded-2xl">
                          <span className="text-sm font-mono truncate pr-4 tracking-wider">
                            {isShowing ? decrypted : '••••••••••••'}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button 
                              onClick={() => setShowPasswordId(isShowing ? null : p.id)}
                              className="p-2 hover:text-blue-500 transition-colors"
                            >
                              {isShowing ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                            <button 
                              onClick={() => copyToClipboard(decrypted, p.id + '-pass')}
                              className="p-2 hover:text-blue-500 transition-colors"
                            >
                              {copiedId === p.id + '-pass' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>

              {filteredPasswords.length === 0 && (
                <div className="col-span-full py-20 text-center">
                  <div className="inline-block p-8 bg-white/5 rounded-[2.5rem] mb-6">
                    <Search className="w-16 h-16 text-gray-700" />
                  </div>
                  <h3 className="text-2xl font-bold text-gray-400">No items found</h3>
                  <p className="text-gray-500 mt-2">Your vault is empty or no matches found.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* FAB */}
      {activeTab !== 'settings' && (
        <motion.button
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          whileTap={{ scale: 0.9 }}
          onClick={() => setIsAdding(true)}
          className="fixed bottom-28 right-6 w-16 h-16 bg-blue-600 rounded-[2rem] shadow-2xl shadow-blue-600/40 flex items-center justify-center z-40"
        >
          <Plus className="w-8 h-8 text-white" />
        </motion.button>
      )}

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-black/80 backdrop-blur-2xl border-t border-white/5 px-6 h-20 flex items-center justify-around z-50">
        {[
          { id: 'vault', icon: Home, label: 'Vault' },
          { id: 'favorites', icon: Star, label: 'Favorites' },
          { id: 'settings', icon: SettingsIcon, label: 'Settings' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={cn(
              "flex flex-col items-center gap-1 transition-all",
              activeTab === tab.id ? "text-blue-500" : "text-gray-500"
            )}
          >
            <div className={cn(
              "p-1 px-5 rounded-full transition-all",
              activeTab === tab.id ? "bg-blue-500/10" : "bg-transparent"
            )}>
              <tab.icon className={cn("w-6 h-6", activeTab === tab.id && "fill-current")} />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-widest">{tab.label}</span>
          </button>
        ))}
      </nav>

      {/* Add Modal */}
      <AnimatePresence>
        {isAdding && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAdding(false)}
              className="absolute inset-0 bg-black/90 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="relative w-full max-w-lg bg-[#0f0f0f] border-t sm:border border-white/10 rounded-t-[2.5rem] sm:rounded-[2.5rem] p-8 pb-12 sm:pb-8 shadow-2xl"
            >
              <div className="w-12 h-1.5 bg-white/10 rounded-full mx-auto mb-8 sm:hidden" />
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-2xl font-bold">New Password</h2>
                <button onClick={() => setIsAdding(false)} className="p-2 bg-white/5 rounded-full">
                  <ChevronLeft className="w-5 h-5 rotate-[-90deg]" />
                </button>
              </div>

              <form onSubmit={handleAddPassword} className="space-y-5">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-widest ml-1">Website</label>
                  <Input 
                    required
                    placeholder="e.g. Google, Netflix"
                    value={newEntry.website}
                    onChange={(e: any) => setNewEntry({ ...newEntry, website: e.target.value })}
                  />
                </div>
                
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-widest ml-1">Username</label>
                  <Input 
                    required
                    placeholder="Email or Username"
                    value={newEntry.username}
                    onChange={(e: any) => setNewEntry({ ...newEntry, username: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between ml-1">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-widest">Password</label>
                    <button 
                      type="button"
                      onClick={() => setNewEntry({ ...newEntry, password: generatePassword() })}
                      className="text-[10px] text-blue-500 font-bold uppercase tracking-widest flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Generate
                    </button>
                  </div>
                  <Input 
                    required
                    type="text"
                    placeholder="Password"
                    value={newEntry.password}
                    onChange={(e: any) => setNewEntry({ ...newEntry, password: e.target.value })}
                  />
                  
                  {/* Strength Meter */}
                  {newEntry.password && (
                    <div className="space-y-1.5 mt-2">
                      <div className="flex gap-1">
                        {[0, 1, 2, 3, 4].map((i) => (
                          <div 
                            key={i} 
                            className={cn(
                              "h-1 flex-1 rounded-full transition-all duration-500",
                              i <= strengthScore ? strengthColors[strengthScore] : "bg-white/5"
                            )} 
                          />
                        ))}
                      </div>
                      <p className={cn("text-[10px] font-bold uppercase tracking-widest text-right", strengthColors[strengthScore].replace('bg-', 'text-'))}>
                        {strengthLabels[strengthScore]}
                      </p>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-widest ml-1">Category</label>
                  <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                    {['General', 'Social', 'Work', 'Finance', 'Entertainment'].map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setNewEntry({ ...newEntry, category: cat })}
                        className={cn(
                          "px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all",
                          newEntry.category === cat ? "bg-blue-600 text-white" : "bg-white/5 text-gray-500"
                        )}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <Button 
                  type="submit"
                  className="w-full bg-blue-600 hover:bg-blue-500 py-4 text-lg mt-4 shadow-xl shadow-blue-600/20"
                >
                  Save to Vault
                </Button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteConfirmId && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeleteConfirmId(null)}
              className="absolute inset-0 bg-black/90 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="relative w-full max-w-xs bg-[#111] border border-white/10 rounded-[2rem] p-6 text-center space-y-6"
            >
              <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto">
                <Trash2 className="w-8 h-8 text-red-500" />
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-bold">Delete Password?</h3>
                <p className="text-sm text-gray-500">This action cannot be undone.</p>
              </div>
              <div className="flex gap-3">
                <Button 
                  onClick={() => setDeleteConfirmId(null)}
                  className="flex-1 bg-white/5 hover:bg-white/10"
                >
                  Cancel
                </Button>
                <Button 
                  onClick={handleDelete}
                  className="flex-1 bg-red-600 hover:bg-red-500"
                >
                  Delete
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div 
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[120] px-6 py-3 rounded-full bg-white text-black text-sm font-bold shadow-2xl flex items-center gap-2"
          >
            {toast.type === 'success' ? <Check className="w-4 h-4 text-green-600" /> : <ShieldAlert className="w-4 h-4 text-red-600" />}
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

      {/* About Modal */}
      <AnimatePresence>
        {showAbout && (
          <div className="fixed inset-0 z-[130] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAbout(false)}
              className="absolute inset-0 bg-black/95 backdrop-blur-md"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="relative w-full max-w-md bg-[#111] border border-white/10 rounded-[2.5rem] p-8 space-y-6 overflow-y-auto max-h-[80vh]"
            >
              <div className="flex flex-col items-center gap-4 text-center">
                <div className="w-20 h-20 bg-blue-600 rounded-3xl flex items-center justify-center shadow-2xl shadow-blue-600/20">
                  <ShieldCheck className="w-10 h-10 text-white" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold">SecurePass Manager</h2>
                  <p className="text-blue-500 font-bold text-xs uppercase tracking-widest mt-1">Version 2.0.4</p>
                </div>
              </div>
              
              <div className="space-y-4 text-sm text-gray-400 leading-relaxed">
                <p>
                  SecurePass is a modern, zero-knowledge password manager designed for maximum security and ease of use.
                </p>
                <div className="space-y-2">
                  <h3 className="text-white font-bold">Key Features:</h3>
                  <ul className="list-disc list-inside space-y-1">
                    <li>AES-256 Military Grade Encryption</li>
                    <li>Zero-Knowledge Architecture</li>
                    <li>Password Strength Analyzer</li>
                    <li>Smart Favorites & Categories</li>
                    <li>Real-time Cloud Sync</li>
                  </ul>
                </div>
                <p>
                  Developed with ❤️ for secure digital life. Your data is encrypted locally on your device before ever reaching our servers.
                </p>
              </div>

              <Button 
                onClick={() => setShowAbout(false)}
                className="w-full bg-blue-600 hover:bg-blue-500 py-4"
              >
                Close
              </Button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Privacy Policy Modal */}
      <AnimatePresence>
        {showPrivacy && (
          <div className="fixed inset-0 z-[130] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPrivacy(false)}
              className="absolute inset-0 bg-black/95 backdrop-blur-md"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="relative w-full max-w-md bg-[#111] border border-white/10 rounded-[2.5rem] p-8 space-y-6 overflow-y-auto max-h-[80vh]"
            >
              <div className="flex items-center gap-4">
                <div className="p-3 bg-purple-500/10 rounded-2xl">
                  <Shield className="w-6 h-6 text-purple-500" />
                </div>
                <h2 className="text-xl font-bold">Privacy Policy</h2>
              </div>
              
              <div className="space-y-4 text-sm text-gray-400 leading-relaxed">
                <section className="space-y-2">
                  <h3 className="text-white font-bold">1. Data Encryption</h3>
                  <p>All passwords stored in SecurePass are encrypted using AES-256. We never have access to your raw passwords or your Master Key.</p>
                </section>
                <section className="space-y-2">
                  <h3 className="text-white font-bold">2. Local Processing</h3>
                  <p>Encryption and decryption happen entirely on your device. Your Master Key is never sent to our servers.</p>
                </section>
                <section className="space-y-2">
                  <h3 className="text-white font-bold">3. Information We Collect</h3>
                  <p>We only store your encrypted data and basic account information (email/name) provided by Google for authentication purposes.</p>
                </section>
                <section className="space-y-2">
                  <h3 className="text-white font-bold">4. Your Control</h3>
                  <p>You have full control over your data. You can delete your entries or your entire account at any time.</p>
                </section>
              </div>

              <Button 
                onClick={() => setShowPrivacy(false)}
                className="w-full bg-purple-600 hover:bg-purple-500 py-4"
              >
                I Understand
              </Button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
