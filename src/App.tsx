import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Home, Search, Library, Play, Pause, SkipBack, SkipForward, 
  Mic2, Volume2, VolumeX, Upload, Loader2, Music, X, Plus, Minus, Heart, 
  MoreHorizontal, Shuffle, Repeat, MonitorSpeaker, ListMusic,
  ChevronLeft, ChevronRight, User, RefreshCw, ChevronDown, ChevronUp, Trash2, Clock, Maximize2, Minimize2, Pencil, CalendarDays, Edit3, Calendar, History, Languages,
  PanelLeftClose, PanelLeftOpen, Bell, Laptop, Tv, Speaker, Youtube, Volume1
} from 'lucide-react';
import * as mm from 'music-metadata';
import { addSong, getAllSongs, updateSong, deleteSong, addShow, getAllShows, updateShow, deleteShow, addShowHistory, getAllShowHistory, deleteShowHistory } from './lib/db';
import { generateLyricsFromAudio, findYouTubeVideoId } from './lib/gemini';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';

const SoundWave = ({ className = "" }: { className?: string }) => (
  <div className={`flex items-end gap-[2px] h-3 ${className}`}>
    <div className="w-[3px] bg-current rounded-full animate-[soundWave_1s_ease-in-out_infinite_alternate]" style={{ animationDelay: '0s' }}></div>
    <div className="w-[3px] bg-current rounded-full animate-[soundWave_1s_ease-in-out_infinite_alternate]" style={{ animationDelay: '0.2s' }}></div>
    <div className="w-[3px] bg-current rounded-full animate-[soundWave_1s_ease-in-out_infinite_alternate]" style={{ animationDelay: '0.4s' }}></div>
    <div className="w-[3px] bg-current rounded-full animate-[soundWave_1s_ease-in-out_infinite_alternate]" style={{ animationDelay: '0.6s' }}></div>
  </div>
);

const ProgressBar = ({ 
  value, 
  max, 
  onChange, 
  onInteraction 
}: { 
  value: number, 
  max: number, 
  onChange: (e: any) => void,
  onInteraction?: () => void
}) => {
  const percentage = max ? (value / max) * 100 : 0;
  const [isDragging, setIsDragging] = useState(false);
  
  const handleChange = (e: any) => {
    onInteraction?.();
    onChange(e);
  };

  return (
    <div className="group relative flex-1 h-6 flex items-center cursor-pointer">
      {/* Track Background */}
      <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
        {/* Progress Fill */}
        <div 
          className={`h-full rounded-full transition-colors duration-200 ${isDragging ? 'bg-[#29aae2]' : 'bg-white group-hover:bg-[#29aae2]'}`} 
          style={{ width: `${percentage}%` }}
        ></div>
      </div>
      
      {/* Thumb */}
      <div 
        className={`absolute w-3.5 h-3.5 bg-white rounded-full shadow-xl transition-[opacity,transform,background-color] duration-200 pointer-events-none ${isDragging ? 'opacity-100 scale-125 bg-[#29aae2]' : 'opacity-0 group-hover:opacity-100'}`} 
        style={{ 
          left: `${percentage}%`,
          transform: 'translateX(-50%)'
        }}
      ></div>
      
      {/* Hidden Input for interaction */}
      <input 
        type="range" 
        min="0" 
        max={max || 100} 
        step="any" 
        value={value} 
        onInput={handleChange}
        onChange={handleChange}
        onMouseDown={() => { setIsDragging(true); onInteraction?.(); }}
        onMouseUp={() => setIsDragging(false)}
        onMouseLeave={() => setIsDragging(false)}
        onTouchStart={() => { setIsDragging(true); onInteraction?.(); }}
        onTouchEnd={() => setIsDragging(false)}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" 
      />
    </div>
  );
};

// --- Interfaces ---
interface Song {
  id?: number;
  title: string;
  artist: string;
  audioBlob: Blob | ArrayBuffer;
  mimeType?: string;
  fileName: string;
  lyrics?: string;
  translation?: string;
  coverArt?: string; // base64
  youtubeVideoId?: string;
  duration?: number;
}

interface Playlist {
  id: string;
  title: string;
  description?: string;
  coverArt?: string; // custom cover
  songIds: number[];
  createdAt: number;
}

export interface Show {
  id?: number;
  title: string;
  songIds: number[];
  createdAt: number;
}

export interface ShowHistoryEntry {
  id?: number;
  showId: number;
  showTitle: string;
  startTime: number;
  endTime: number | null;
  durationMs: number;
  playedSongs: {
    songId: number;
    playCount: number;
  }[];
}

type LyricsMode = 'original' | 'both';

type View = 'home' | 'search' | 'library' | 'queue' | 'shows';

// --- Mock Data ---
const recentPlaylists = [
  { id: 1, title: 'Top Brasil', image: 'https://picsum.photos/seed/1/200' },
  { id: 2, title: 'Rock Classics', image: 'https://picsum.photos/seed/2/200' },
  { id: 3, title: 'Lofi Beats', image: 'https://picsum.photos/seed/3/200' },
  { id: 4, title: 'Podcast Tech', image: 'https://picsum.photos/seed/4/200' },
  { id: 5, title: 'Treino Pesado', image: 'https://picsum.photos/seed/5/200' },
  { id: 6, title: 'Sertanejo 2024', image: 'https://picsum.photos/seed/6/200' },
];

const madeForYou = [
  { id: 1, title: 'Daily Mix 1', desc: 'Matuê, Teto, WIU e mais', image: 'https://picsum.photos/seed/7/200' },
  { id: 2, title: 'Descobertas da Semana', desc: 'Novas músicas para você', image: 'https://picsum.photos/seed/8/200' },
  { id: 3, title: 'Radar de Novidades', desc: 'Os últimos lançamentos', image: 'https://picsum.photos/seed/9/200' },
  { id: 4, title: 'Mix Anos 2000', desc: 'Charlie Brown Jr, CPM 22', image: 'https://picsum.photos/seed/10/200' },
  { id: 5, title: 'Mix Relax', desc: 'Para acalmar a mente', image: 'https://picsum.photos/seed/11/200' },
];

const searchCategories = [
  { id: 1, title: 'Podcasts', color: 'bg-orange-500' },
  { id: 2, title: 'Eventos ao vivo', color: 'bg-purple-500' },
  { id: 3, title: 'Feito para você', color: 'bg-blue-800' },
  { id: 4, title: 'Lançamentos', color: 'bg-pink-600' },
  { id: 5, title: 'Pop', color: 'bg-green-500' },
  { id: 6, title: 'Hip Hop', color: 'bg-yellow-600' },
  { id: 7, title: 'Rock', color: 'bg-red-600' },
  { id: 8, title: 'Sertanejo', color: 'bg-teal-500' },
];

export default function App() {
  // --- State ---
  const [songs, setSongs] = useState<Song[]>([]);
  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>('off');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [playbackError, setPlaybackError] = useState(false);
  const [showNextNotification, setShowNextNotification] = useState(false);
  const [dismissedNotificationId, setDismissedNotificationId] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [previousVolume, setPreviousVolume] = useState(1);
  const [showLyrics, setShowLyrics] = useState(false);
  const [isFullscreenLyrics, setIsFullscreenLyrics] = useState(false);
  const [showFullscreenControls, setShowFullscreenControls] = useState(true);
  const fullscreenTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [showVideo, setShowVideo] = useState(false);
  const [lyricsMode, setLyricsMode] = useState<LyricsMode>('original');
  const [lyricsZoom, setLyricsZoom] = useState<number>(1);
  const [showDeviceMenu, setShowDeviceMenu] = useState(false);
  const [isExpandedPlayer, setIsExpandedPlayer] = useState(false);
  const [lastActiveTime, setLastActiveTime] = useState<number>(Date.now());
  const [isPlayerVisible, setIsPlayerVisible] = useState<boolean>(false);

  // --- Shows State ---
  const [shows, setShows] = useState<Show[]>([]);
  const [showHistory, setShowHistory] = useState<ShowHistoryEntry[]>([]);
  const [activeShowId, setActiveShowId] = useState<number | null>(null);
  const [showTimerRunning, setShowTimerRunning] = useState(false);
  const [showTimerAccumulated, setShowTimerAccumulated] = useState(0); // in ms
  const [showTimerLastStart, setShowTimerLastStart] = useState<number | null>(null);
  const [showTimerVisible, setShowTimerVisible] = useState(false);
  const [playedSongsInShow, setPlayedSongsInShow] = useState<Record<number, number>>({}); // songId -> count
  const [currentShowTime, setCurrentShowTime] = useState(0);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (showTimerRunning && showTimerLastStart) {
      interval = setInterval(() => {
        setCurrentShowTime(showTimerAccumulated + (Date.now() - showTimerLastStart));
      }, 1000);
    } else {
      setCurrentShowTime(showTimerAccumulated);
    }
    return () => clearInterval(interval);
  }, [showTimerRunning, showTimerLastStart, showTimerAccumulated]);

  const handleFullscreenMouseMove = () => {
    if (!isFullscreenLyrics) return;
    setShowFullscreenControls(true);
    if (fullscreenTimeoutRef.current) clearTimeout(fullscreenTimeoutRef.current);
    fullscreenTimeoutRef.current = setTimeout(() => {
      setShowFullscreenControls(false);
    }, 3000);
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Bom dia';
    if (hour < 18) return 'Boa tarde';
    return 'Boa noite';
  };

  const [showQueue, setShowQueue] = useState(false);
  const [queue, setQueue] = useState<Song[]>([]);
  const [currentSongIndex, setCurrentSongIndex] = useState<number>(-1);
  const [generatingLyricsIds, setGeneratingLyricsIds] = useState<Set<number>>(new Set());
  const [isFetchingVideo, setIsFetchingVideo] = useState(false);
  const [isYoutubePlayerReady, setIsYoutubePlayerReady] = useState(false);
  const [youtubePlayerState, setYoutubePlayerState] = useState<number>(-1);
  const [isUploading, setIsUploading] = useState(false);
  const [currentView, setCurrentView] = useState<View>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const playlistCoverInputRef = useRef<HTMLInputElement>(null);

  // --- Visibility Logic ---
  useEffect(() => {
    if (isPlaying) {
      setIsPlayerVisible(true);
      setLastActiveTime(Date.now());
    }
  }, [isPlaying]);

  useEffect(() => {
    if (currentSong) {
      if (isPlaying) {
        setIsPlayerVisible(true);
      } else {
        // Check for 5 min inactivity if paused
        const interval = setInterval(() => {
          const inactiveDuration = Date.now() - lastActiveTime;
          if (inactiveDuration > 5 * 60 * 1000) {
            setIsPlayerVisible(false);
          }
        }, 10000);
        return () => clearInterval(interval);
      }
    } else {
      setIsPlayerVisible(false);
    }
  }, [isPlaying, currentSong, lastActiveTime]);

  const handleCreatePlaylist = () => {
    const newPlaylist: Playlist = {
      id: Math.random().toString(36).substr(2, 9),
      title: `Minha Playlist nº ${playlists.length + 1}`,
      songIds: [],
      createdAt: Date.now(),
    };
    setPlaylists([...playlists, newPlaylist]);
    setActivePlaylistId(newPlaylist.id);
    setCurrentView('library');
  };

  const handlePlaylistCoverChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && activePlaylistId) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = event.target?.result as string;
        setPlaylists(prev => prev.map(p => 
          p.id === activePlaylistId ? { ...p, coverArt: base64 } : p
        ));
      };
      reader.readAsDataURL(file);
    }
  };
  
  // --- Components ---
  const PlaylistCover = ({ playlist, size = "w-12 h-12" }: { playlist: Playlist, size?: string }) => {
    const playlistSongs = songs.filter(s => playlist.songIds.includes(s.id!));
    
    if (playlist.coverArt) {
      return <img src={playlist.coverArt} alt={playlist.title} className={`${size} object-cover rounded shadow-lg`} />;
    }

    if (playlistSongs.length >= 4) {
      return (
        <div className={`${size} grid grid-cols-2 rounded overflow-hidden shadow-lg bg-zinc-800`}>
          {[0, 1, 2, 3].map((i) => {
            const song = playlistSongs[i];
            if (song?.coverArt) {
              return <img key={i} src={song.coverArt} className="w-full h-full object-cover" />;
            }
            return (
              <div key={i} className="w-full h-full bg-zinc-800 flex items-center justify-center border-[0.5px] border-white/5">
                <Music size={12} className="text-zinc-600" />
              </div>
            );
          })}
        </div>
      );
    }

    if (playlistSongs.length > 0 && playlistSongs[0].coverArt) {
      return <img src={playlistSongs[0].coverArt} alt={playlist.title} className={`${size} object-cover rounded shadow-lg`} />;
    }

    return (
      <div className={`${size} bg-zinc-800 rounded flex items-center justify-center shadow-lg`}>
        <Music size={24} className="text-zinc-600" />
      </div>
    );
  };
  const audioRef = useRef<HTMLAudioElement>(null);
  const youtubePlayerRef = useRef<any>(null);
  const lyricsContainerRef = useRef<HTMLDivElement>(null);
  const activeLyricRef = useRef<HTMLDivElement>(null);
  const expandedLyricsContainerRef = useRef<HTMLDivElement>(null);
  const expandedActiveLyricRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const processedBackgroundIdsRef = useRef<Set<number>>(new Set());
  const isProcessingBackgroundRef = useRef(false);
  const isPlayingRef = useRef(isPlaying);
  const playerContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
    if (!isPlaying && audioRef.current) {
      audioRef.current.pause();
    }
  }, [isPlaying]);

  // --- Effects ---
  useEffect(() => {
    loadSongs();
    loadShows();
    loadShowHistory();
    
    // Load YouTube IFrame Player API
    if (!(window as any).YT) {
      const tag = document.createElement('script');
      tag.src = "https://www.youtube.com/iframe_api";
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);
    }
  }, []);

  useEffect(() => {
    if (showVideo && currentSong && !currentSong.youtubeVideoId && !isFetchingVideo) {
      handleFetchVideoId(currentSong);
    }
  }, [showVideo, currentSong?.id]);

  useEffect(() => {
    if (showVideo && currentSong?.youtubeVideoId && !isFetchingVideo) {
      // Initialize or update YouTube player
      if (!(window as any).YT || !(window as any).YT.Player) return;

      const initPlayer = () => {
        if (!playerContainerRef.current) return;

        if (youtubePlayerRef.current) {
          try {
            youtubePlayerRef.current.destroy();
          } catch (e) {
            console.error("Error destroying YT player:", e);
          }
          youtubePlayerRef.current = null;
        }

        // Create a fresh element for the player to avoid React reconciliation issues
        const playerDiv = document.createElement('div');
        playerDiv.style.width = '100%';
        playerDiv.style.height = '100%';
        playerContainerRef.current.innerHTML = '';
        playerContainerRef.current.appendChild(playerDiv);

        youtubePlayerRef.current = new (window as any).YT.Player(playerDiv, {
          width: '100%',
          height: '100%',
          videoId: currentSong.youtubeVideoId,
        playerVars: {
          autoplay: isPlayingRef.current ? 1 : 0,
          mute: isPlayingRef.current ? 1 : 0, // Mute initially to help autoplay
          start: Math.floor(progress),
          origin: window.location.origin,
          enablejsapi: 1,
          modestbranding: 1,
          rel: 0,
          showinfo: 0,
          iv_load_policy: 3,
          controls: 0,
          disablekb: 1,
          fs: 0,
        },
        events: {
            onReady: (event: any) => {
              setIsYoutubePlayerReady(true);
              
              if (typeof event.target.getDuration === 'function') {
                const ytDuration = event.target.getDuration();
                if (ytDuration > 0) setDuration(ytDuration);
              }

              // Sync position immediately on ready
              if (typeof event.target.seekTo === 'function') {
                event.target.seekTo(progress, true);
              }

              const attemptPlay = () => {
                if (isPlayingRef.current && event.target) {
                  try {
                    // Force unMute and set volume before play
                    if (typeof event.target.unMute === 'function') event.target.unMute();
                    if (typeof event.target.setVolume === 'function') event.target.setVolume(volume * 100);
                    if (typeof event.target.playVideo === 'function') {
                      event.target.playVideo();
                      // Double check if it actually started
                      setTimeout(() => {
                        if (isPlayingRef.current && event.target.getPlayerState() !== 1) {
                          event.target.playVideo();
                        }
                      }, 200);
                    }
                  } catch (e) {
                    console.error("Autoplay attempt failed:", e);
                  }
                }
              };

              // Multiple attempts to overcome browser restrictions
              attemptPlay();
              setTimeout(attemptPlay, 100);
              setTimeout(attemptPlay, 500);
              setTimeout(attemptPlay, 1000);
              setTimeout(attemptPlay, 2000); // Extra attempt
            },
            onStateChange: (event: any) => {
              setYoutubePlayerState(event.data);
              // YT.PlayerState.PLAYING = 1, PAUSED = 2, BUFFERING = 3, CUED = 5, UNSTARTED = -1
              if (event.data === 1) {
                setIsPlaying(true);
                isPlayingRef.current = true;
                if (audioRef.current && !audioRef.current.paused) {
                  audioRef.current.pause();
                }
              } else if (event.data === 2) {
                // If it's paused but the app thinks it should be playing, try to play again
                if (isPlayingRef.current) {
                  setTimeout(() => {
                    if (isPlayingRef.current && event.target && event.target.getPlayerState() !== 1) {
                      event.target.playVideo();
                    }
                  }, 100);
                } else {
                  setIsPlaying(false);
                  isPlayingRef.current = false;
                }
              } else if (event.data === 5 || event.data === -1) {
                // CUED or UNSTARTED - try to play if we should be playing
                if (isPlayingRef.current) {
                  try {
                    if (typeof event.target.unMute === 'function') event.target.unMute();
                    event.target.playVideo();
                  } catch (e) {}
                }
              }
            },
            onError: (event: any) => {
              console.error("YouTube Player Error:", event.data);
              setIsPlaying(false);
            }
          }
        });
      };

      initPlayer();
    } else {
      if (youtubePlayerRef.current) {
        try {
          const player = youtubePlayerRef.current;
          youtubePlayerRef.current = null;
          setTimeout(() => {
            try {
              if (player && typeof player.destroy === 'function') {
                player.destroy();
              }
            } catch (e) {}
          }, 0);
        } catch (e) {
          console.error("Error destroying YT player:", e);
        }
      }
    }

    return () => {
      setIsYoutubePlayerReady(false);
      if (youtubePlayerRef.current) {
        try {
          // Use a small delay to allow React to finish its unmounting if needed
          // or just clear the ref and let the browser handle the iframe removal
          // if destroy() is causing removeChild errors.
          const player = youtubePlayerRef.current;
          youtubePlayerRef.current = null;
          setTimeout(() => {
            try {
              if (player && typeof player.destroy === 'function') {
                player.destroy();
              }
            } catch (e) {}
          }, 0);
        } catch (e) {
          console.error("Error destroying YT player:", e);
        }
      }
    };
  }, [showVideo, currentSong?.youtubeVideoId, isFetchingVideo]);

  // Sync lyrics with YouTube video
  useEffect(() => {
    let interval: any;
    if (showVideo && isPlaying && isYoutubePlayerReady && youtubePlayerRef.current && typeof youtubePlayerRef.current.getCurrentTime === 'function') {
      interval = setInterval(() => {
        try {
          if (youtubePlayerRef.current && typeof youtubePlayerRef.current.getCurrentTime === 'function' && youtubePlayerState === 1) {
            const currentTime = youtubePlayerRef.current.getCurrentTime();
            setProgress(currentTime);
          }
        } catch (e) {
          console.error("Error getting YT time:", e);
        }
      }, 100);
    }
    return () => clearInterval(interval);
  }, [showVideo, isPlaying, isYoutubePlayerReady, youtubePlayerState]);

  useEffect(() => {
    if (showVideo && isYoutubePlayerReady && youtubePlayerRef.current) {
      try {
        if (isPlaying && typeof youtubePlayerRef.current.playVideo === 'function') {
          youtubePlayerRef.current.playVideo();
        } else if (!isPlaying && typeof youtubePlayerRef.current.pauseVideo === 'function') {
          youtubePlayerRef.current.pauseVideo();
        }
      } catch (e) {
        console.error("Error playing/pausing YT video:", e);
      }
    }
  }, [isPlaying, showVideo, isYoutubePlayerReady]);

  useEffect(() => {
    if (showVideo && isYoutubePlayerReady && isPlaying) {
      const interval = setInterval(() => {
        if (youtubePlayerRef.current && typeof youtubePlayerRef.current.getPlayerState === 'function') {
          const state = youtubePlayerRef.current.getPlayerState();
          // 1 = PLAYING, 3 = BUFFERING
          if (state !== 1 && state !== 3) {
            try {
              youtubePlayerRef.current.playVideo();
            } catch (e) {}
          }
        }
      }, 2000);
      return () => clearInterval(interval);
    }
  }, [showVideo, isYoutubePlayerReady, isPlaying]);

  const handleFetchVideoId = async (song: Song) => {
    setIsFetchingVideo(true);
    // Clear existing ID to show loading state
    if (song.youtubeVideoId) {
      const clearedSong = { ...song, youtubeVideoId: undefined };
      await updateSong(clearedSong);
      if (currentSong?.id === song.id) {
        setCurrentSong(clearedSong);
      }
    }
    
    try {
      const videoId = await findYouTubeVideoId(song.title, song.artist);
      if (videoId) {
        const updatedSong = { ...song, youtubeVideoId: videoId };
        await updateSong(updatedSong);
        if (currentSong?.id === song.id) {
          setCurrentSong(updatedSong);
        }
        loadSongs();
      }
    } catch (error) {
      console.error("Erro ao buscar vídeo:", error);
    } finally {
      setIsFetchingVideo(false);
    }
  };

  // --- Handlers ---
  const loadSongs = async () => {
    try {
      const loadedSongs = await getAllSongs();
      setSongs(loadedSongs);
    } catch (error) {
      console.error("Erro ao carregar músicas:", error);
    }
  };

  const loadShows = async () => {
    try {
      const loadedShows = await getAllShows();
      setShows(loadedShows);
    } catch (error) {
      console.error("Erro ao carregar shows:", error);
    }
  };

  const loadShowHistory = async () => {
    try {
      const loadedHistory = await getAllShowHistory();
      setShowHistory(loadedHistory);
    } catch (error) {
      console.error("Erro ao carregar histórico de shows:", error);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    try {
      const files = e.target.files;
      if (!files || files.length === 0) return;
      
      setIsUploading(true);
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const isAudio = file.type.startsWith('audio/') || file.name.toLowerCase().match(/\.(mp3|wav|ogg|m4a|flac|aac)$/);
        if (isAudio) {
          // Convert File to ArrayBuffer to ensure safe storage in IndexedDB across all browsers
          const arrayBuffer = await file.arrayBuffer();
          
          // Extract metadata
          let title = file.name.replace(/\.[^/.]+$/, "");
          let artist = "Artista Desconhecido";
          let coverArt = undefined;
          let duration = 0;
          
          try {
            const metadata = await mm.parseBlob(file);
            if (metadata.common.title) title = metadata.common.title;
            if (metadata.common.artist) artist = metadata.common.artist;
            if (metadata.format.duration) duration = metadata.format.duration;
            if (metadata.common.picture && metadata.common.picture.length > 0) {
              const picture = metadata.common.picture[0];
              const base64String = btoa(
                new Uint8Array(picture.data).reduce(
                  (data, byte) => data + String.fromCharCode(byte),
                  ''
                )
              );
              coverArt = `data:${picture.format};base64,${base64String}`;
            }
          } catch (metaErr) {
            console.error("Erro ao ler metadata:", metaErr);
          }

          const newSong: Song = {
            title,
            artist,
            audioBlob: arrayBuffer,
            mimeType: file.type || 'audio/mp3',
            fileName: file.name,
            coverArt,
            duration,
          };
          await addSong(newSong);
        }
      }
      await loadSongs();
      setCurrentView('library');
    } catch (error) {
      console.error("Erro no upload:", error);
      alert("Erro ao importar músicas.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const playSong = (song: Song) => {
    console.log("playSong called with:", song);
    if (currentSong?.id === song.id) {
      console.log("Toggling play for current song");
      togglePlay();
      return;
    }
    
    if (queue.length > 0) {
      const indexInQueue = queue.findIndex(s => s.id === song.id);
      if (indexInQueue !== -1) {
        setCurrentSongIndex(indexInQueue);
      }
    }

    if (!song.audioBlob) {
      console.error("Áudio inválido", song);
      alert("Arquivo de áudio inválido ou corrompido.");
      return;
    }
    
    let objectUrl = '';
    try {
      console.log("audioBlob type:", typeof song.audioBlob, "isBlob:", song.audioBlob instanceof Blob, "isArrayBuffer:", song.audioBlob instanceof ArrayBuffer);
      
      let blobToPlay: Blob;
      
      if (song.audioBlob instanceof Blob) {
        blobToPlay = song.audioBlob;
      } else if (song.audioBlob instanceof ArrayBuffer) {
        blobToPlay = new Blob([song.audioBlob], { type: song.mimeType || 'audio/mp3' });
      } else if (song.audioBlob && typeof (song.audioBlob as any).byteLength === 'number') {
        // Handle cases where ArrayBuffer prototype might be lost
        blobToPlay = new Blob([new Uint8Array(song.audioBlob as any)], { type: song.mimeType || 'audio/mp3' });
      } else {
        console.error("audioBlob não é um formato válido", song.audioBlob);
        alert("Erro ao ler o arquivo de áudio. O arquivo pode estar corrompido. Tente importar novamente.");
        return;
      }

      if (blobToPlay.size === 0) {
        alert("O arquivo de áudio está vazio ou corrompido. Tente importar novamente.");
        return;
      }
      
      objectUrl = URL.createObjectURL(blobToPlay);
      console.log("Created object URL:", objectUrl);
    } catch (err) {
      console.error("Erro ao criar URL do áudio:", err);
      alert("Erro ao processar o arquivo de áudio.");
      return;
    }

    setCurrentSong(song);
    setIsPlaying(true);
    isPlayingRef.current = true;
    
    if (audioRef.current) {
      console.log("Setting audio src and playing", objectUrl);
      
      // Revoke previous URL to avoid memory leaks and potential conflicts
      if (audioRef.current.src) {
        URL.revokeObjectURL(audioRef.current.src);
      }
      
      audioRef.current.src = objectUrl;
      // Do not call .load() explicitly, setting .src is enough and avoids AbortError in some browsers
      
      if (showVideo) {
        // If in video mode, we don't want the audio to play
        audioRef.current.pause();
        setIsPlaying(true); // Still set isPlaying true so the video autoplays
      } else {
        console.log("Attempting to play audio...");
        
        const playPromise = audioRef.current.play();
        if (playPromise !== undefined) {
          playPromise.then(() => {
            console.log("Playback started successfully");
            setPlaybackError(false);
          }).catch(e => {
            console.error("Erro no play:", e);
            if (e.name === 'AbortError') {
              console.warn("Play aborted, likely due to another track loading.");
            } else {
              setIsPlaying(false);
              setPlaybackError(true);
              if (e.name === 'NotSupportedError' || (e.message && e.message.includes('supported source'))) {
                  alert("Formato de áudio não suportado pelo navegador ou arquivo corrompido.");
              } else {
                  console.warn("Playback failed, showing manual start button");
              }
            }
          });
        }
      }
    } else {
      console.error("audioRef is null");
    }
  };

  const playNext = () => {
    setLastActiveTime(Date.now());
    const currentList = queue.length > 0 ? queue : songs;
    if (currentList.length === 0 || !currentSong) return;
    
    if (isShuffle) {
      const randomIndex = Math.floor(Math.random() * currentList.length);
      playSong(currentList[randomIndex]);
      return;
    }

    const currentIndex = currentList.findIndex(s => s.id === currentSong.id);
    const nextIndex = currentIndex + 1;
    
    if (nextIndex < currentList.length) {
      playSong(currentList[nextIndex]);
    } else if (repeatMode === 'all') {
      playSong(currentList[0]);
    } else {
      // End of playlist and no repeat all
      setIsPlaying(false);
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
      }
    }
  };

  const playPrev = () => {
    setLastActiveTime(Date.now());
    const currentList = queue.length > 0 ? queue : songs;
    if (currentList.length === 0 || !currentSong) return;
    
    if (showVideo && youtubePlayerRef.current && typeof youtubePlayerRef.current.getCurrentTime === 'function') {
      try {
        const currentTime = youtubePlayerRef.current.getCurrentTime();
        if (currentTime > 3) {
          if (typeof youtubePlayerRef.current.seekTo === 'function') {
            youtubePlayerRef.current.seekTo(0, true);
          }
          setProgress(0);
          return;
        }
      } catch (e) {
        console.error("Error seeking in YT:", e);
      }
    } else if (audioRef.current && audioRef.current.currentTime > 3) {
      // If playing for more than 3 seconds, restart current song
      audioRef.current.currentTime = 0;
      setProgress(0);
      return;
    }

    if (isShuffle) {
      const randomIndex = Math.floor(Math.random() * currentList.length);
      playSong(currentList[randomIndex]);
      return;
    }

    const currentIndex = currentList.findIndex(s => s.id === currentSong.id);
    const prevIndex = currentIndex - 1;
    
    if (prevIndex >= 0) {
      playSong(currentList[prevIndex]);
    } else if (repeatMode === 'all') {
      playSong(currentList[currentList.length - 1]);
    } else {
      playSong(currentList[0]);
    }
  };

  const handleEnded = () => {
    if (activeShowId && currentSong) {
      setPlayedSongsInShow(prev => ({
        ...prev,
        [currentSong.id!]: (prev[currentSong.id!] || 0) + 1
      }));
    }

    if (repeatMode === 'one') {
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play();
      }
    } else {
      playNext();
    }
  };

  const togglePlay = () => {
    setLastActiveTime(Date.now());
    if (!currentSong) return;
    
    const pauseTimer = () => {
      if (activeShowId && showTimerRunning) {
        setShowTimerRunning(false);
        setShowTimerAccumulated(prev => prev + (Date.now() - (showTimerLastStart || Date.now())));
      }
    };

    const resumeTimer = () => {
      if (activeShowId && !showTimerRunning) {
        setShowTimerRunning(true);
        setShowTimerLastStart(Date.now());
      }
    };
    
    if (showVideo && youtubePlayerRef.current) {
      try {
        if (isPlaying && typeof youtubePlayerRef.current.pauseVideo === 'function') {
          youtubePlayerRef.current.pauseVideo();
          if (audioRef.current) audioRef.current.pause();
          setIsPlaying(false);
          isPlayingRef.current = false;
          pauseTimer();
        } else if (!isPlaying && typeof youtubePlayerRef.current.playVideo === 'function') {
          youtubePlayerRef.current.playVideo();
          setIsPlaying(true);
          isPlayingRef.current = true;
          resumeTimer();
        }
      } catch (err) {
        console.error("Error toggling YT play state:", err);
      }
      return;
    }

    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
      isPlayingRef.current = false;
      pauseTimer();
    } else {
      setIsPlaying(true);
      isPlayingRef.current = true;
      resumeTimer();
      audioRef.current.play().catch(e => {
        console.error("Erro no play:", e);
        setIsPlaying(false);
        isPlayingRef.current = false;
        pauseTimer();
        if (e.name === 'NotSupportedError' || (e.message && e.message.includes('supported source'))) {
          alert("Formato de áudio não suportado pelo navegador ou arquivo corrompido.");
        }
      });
    }
  };

  const toggleVideoMode = (mode: boolean) => {
    if (mode === showVideo) return;

    if (mode) {
      // Switching to video - Pause everything first
      if (audioRef.current) {
        audioRef.current.pause();
      }
      setShowVideo(true);
      setIsPlaying(false);
      isPlayingRef.current = false;
    } else {
      // Switching back to audio
      let currentTime = progress;
      try {
        if (youtubePlayerRef.current && typeof youtubePlayerRef.current.getCurrentTime === 'function') {
          const ytTime = youtubePlayerRef.current.getCurrentTime();
          if (typeof ytTime === 'number' && !isNaN(ytTime) && isFinite(ytTime)) {
            currentTime = ytTime;
            setProgress(currentTime);
          }
        }
      } catch (e) {
        console.error("Error getting YT time:", e);
      }

      if (audioRef.current) {
        if (typeof currentTime === 'number' && !isNaN(currentTime) && isFinite(currentTime)) {
          try {
            audioRef.current.currentTime = currentTime;
          } catch (err) {
            console.error("Error setting audio currentTime:", err);
          }
        }
        if (isPlaying) {
          audioRef.current.play().catch(e => {
            console.error("Error playing audio after switch:", e);
            setIsPlaying(false);
          });
        }
      }
      setShowVideo(false);
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      if (!showVideo || youtubePlayerState !== 1) {
        setProgress(audioRef.current.currentTime);
      }
      setDuration(audioRef.current.duration);
    }
  };

  const handleProgressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = Number(e.target.value);
    if (showVideo && youtubePlayerRef.current) {
      try {
        if (typeof youtubePlayerRef.current.seekTo === 'function') {
          youtubePlayerRef.current.seekTo(newTime, true);
        }
      } catch (err) {
        console.error("Error seeking YT:", err);
      }
    }
    if (audioRef.current) {
      try {
        audioRef.current.currentTime = newTime;
      } catch (err) {
        console.error("Error setting audio currentTime:", err);
      }
      setProgress(newTime);
    }
  };

  const toggleMute = () => {
    if (volume > 0) {
      setPreviousVolume(volume);
      setVolume(0);
      if (audioRef.current) audioRef.current.volume = 0;
      if (youtubePlayerRef.current) {
        try {
          if (typeof youtubePlayerRef.current.setVolume === 'function') {
            youtubePlayerRef.current.setVolume(0);
          }
        } catch (err) {
          console.error("Error setting YT volume:", err);
        }
      }
    } else {
      const newVolume = previousVolume > 0 ? previousVolume : 1;
      setVolume(newVolume);
      if (audioRef.current) audioRef.current.volume = newVolume;
      if (youtubePlayerRef.current) {
        try {
          if (typeof youtubePlayerRef.current.setVolume === 'function') {
            youtubePlayerRef.current.setVolume(newVolume * 100);
          }
        } catch (err) {
          console.error("Error setting YT volume:", err);
        }
      }
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVolume = Number(e.target.value);
    setVolume(newVolume);
    if (audioRef.current) audioRef.current.volume = newVolume;
    if (youtubePlayerRef.current) {
      try {
        if (typeof youtubePlayerRef.current.setVolume === 'function') {
          youtubePlayerRef.current.setVolume(newVolume * 100);
        }
      } catch (err) {
        console.error("Error setting YT volume:", err);
      }
    }
  };

  const handleDeleteSong = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    await deleteSong(id);
    if (currentSong?.id === id) {
      setCurrentSong(null);
      setIsPlaying(false);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
        audioRef.current.load();
      }
    }
    loadSongs();
  };

  const handleGenerateLyrics = async (songToGenerate?: Song, forceRegenerate = false) => {
    const song = songToGenerate || currentSong;
    if (!song || !song.id) return;
    if (song.lyrics && !forceRegenerate) return;
    
    setGeneratingLyricsIds(prev => new Set(prev).add(song.id!));
    try {
      const { original, translation } = await generateLyricsFromAudio(song.audioBlob, song.mimeType);
      
      // Also try to find video ID if not present
      let videoId = song.youtubeVideoId;
      if (!videoId) {
        videoId = await findYouTubeVideoId(song.title, song.artist) || undefined;
      }

      const updatedSong = { ...song, lyrics: original, translation, youtubeVideoId: videoId };
      await updateSong(updatedSong);
      
      setCurrentSong(prev => prev?.id === song.id ? updatedSong : prev);
      setSongs(prev => prev.map(s => s.id === song.id ? updatedSong : s));
    } catch (error) {
      console.error("Erro ao gerar letra:", error);
      if (forceRegenerate) alert("Erro ao gerar letra.");
    } finally {
      setGeneratingLyricsIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(song.id!);
        return newSet;
      });
    }
  };

  const processBackgroundTasks = async () => {
    if (isProcessingBackgroundRef.current) return;
    isProcessingBackgroundRef.current = true;

    try {
      let pendingSongs = true;
      while (pendingSongs) {
        const allSongs = await getAllSongs();
        const songToProcess = allSongs.find(s => !s.lyrics && s.id && !processedBackgroundIdsRef.current.has(s.id));

        if (songToProcess && songToProcess.id) {
          processedBackgroundIdsRef.current.add(songToProcess.id);
          await handleGenerateLyrics(songToProcess, false);
        } else {
          pendingSongs = false;
        }
      }
    } finally {
      isProcessingBackgroundRef.current = false;
    }
  };

  useEffect(() => {
    if (songs.length > 0) {
      processBackgroundTasks();
    }
  }, [songs]);

  useEffect(() => {
    if (currentSong && !currentSong.lyrics && !generatingLyricsIds.has(currentSong.id!)) {
      handleGenerateLyrics(currentSong);
    }
  }, [currentSong?.id]);

  // --- Helpers ---
  const handleNavigate = (view: View) => {
    setCurrentView(view);
    setShowLyrics(false);
    setIsFullscreenLyrics(false);
    toggleVideoMode(false);
    setIsExpandedPlayer(false);
  };

  const formatTime = (time: number) => {
    if (isNaN(time)) return "0:00";
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const parsedLyrics = useMemo(() => {
    if (!currentSong?.lyrics) return [];
    
    const parseLRC = (lrc?: string) => {
      if (!lrc) return [];
      
      const timeRegex = /\[(\d{2}):(\d{2})(?:\.(\d{2,3}))?\]/g;
      const parsed: { time: number; text: string }[] = [];
      
      // If the LRC is just a block of text without timestamps, split by lines
      if (!lrc.includes('[')) {
        return lrc.split('\n').filter(l => l.trim()).map(l => ({ time: -1, text: l.trim() }));
      }

      let match;
      let lastIndex = 0;
      let lastTime = 0;

      // Find all matches
      const matches = Array.from(lrc.matchAll(timeRegex));
      
      if (matches.length === 0) {
        return lrc.split('\n').filter(l => l.trim()).map(l => ({ time: -1, text: l.trim() }));
      }

      for (let i = 0; i < matches.length; i++) {
        const currentMatch = matches[i];
        const matchIndex = currentMatch.index!;
        
        // Text before this timestamp belongs to the PREVIOUS timestamp
        const textBefore = lrc.substring(lastIndex, matchIndex).trim();
        
        if (textBefore || i === 0) {
          // If it's the very first timestamp, textBefore is the intro/title
          // If it's not the first, it's the text for the lastTime
          if (i === 0) {
            if (textBefore) parsed.push({ time: 0, text: textBefore });
          } else {
            parsed.push({ time: lastTime, text: textBefore });
          }
        }

        // Calculate time for this match
        const mins = parseInt(currentMatch[1], 10);
        const secs = parseInt(currentMatch[2], 10);
        const ms = currentMatch[3] ? parseInt(currentMatch[3].padEnd(3, '0'), 10) / 1000 : 0;
        lastTime = mins * 60 + secs + ms;
        lastIndex = matchIndex + currentMatch[0].length;
      }

      // Add the final segment of text after the last timestamp
      const remainingText = lrc.substring(lastIndex).trim();
      if (remainingText) {
        parsed.push({ time: lastTime, text: remainingText });
      }

      return parsed.filter(p => p.text.length > 0);
    };

    const original = parseLRC(currentSong.lyrics);
    const translation = parseLRC(currentSong.translation);

    // Merge translation into original based on closest timestamp
    return original.map(orig => {
      if (orig.time === -1) return { ...orig, translation: '' };
      
      // Find matching translation line (exact or closest)
      const trans = translation.find(t => Math.abs(t.time - orig.time) < 0.5);
      return { ...orig, translation: trans ? trans.text : '' };
    }).sort((a, b) => a.time - b.time);
  }, [currentSong?.lyrics, currentSong?.translation]);

  const activeLyricIndex = useMemo(() => {
    if (!parsedLyrics.length) return -1;
    let active = -1;
    for (let i = 0; i < parsedLyrics.length; i++) {
      if (parsedLyrics[i].time <= progress && parsedLyrics[i].time !== -1) active = i;
      else if (parsedLyrics[i].time > progress) break;
    }
    return active;
  }, [parsedLyrics, progress]);

  useEffect(() => {
    // Handle full-screen lyrics scroll
    if (showLyrics && activeLyricRef.current && lyricsContainerRef.current) {
      const container = lyricsContainerRef.current;
      const activeLyric = activeLyricRef.current;
      
      const containerHeight = container.clientHeight;
      const lyricTop = activeLyric.offsetTop;
      const lyricHeight = activeLyric.clientHeight;
      
      const targetScrollTop = lyricTop - (containerHeight / 2) + (lyricHeight / 2);
      const maxScrollTop = container.scrollHeight - containerHeight;
      const clampedScrollTop = Math.max(0, Math.min(targetScrollTop, maxScrollTop));

      container.scrollTo({
        top: clampedScrollTop,
        behavior: 'smooth'
      });
    }

    // Handle expanded player lyrics scroll
    if (isExpandedPlayer && expandedActiveLyricRef.current && expandedLyricsContainerRef.current) {
      const container = expandedLyricsContainerRef.current;
      const activeLyric = expandedActiveLyricRef.current;
      
      const containerHeight = container.clientHeight;
      const lyricTop = activeLyric.offsetTop;
      const lyricHeight = activeLyric.clientHeight;
      
      const targetScrollTop = lyricTop - (containerHeight / 2) + (lyricHeight / 2);
      const maxScrollTop = container.scrollHeight - containerHeight;
      const clampedScrollTop = Math.max(0, Math.min(targetScrollTop, maxScrollTop));

      container.scrollTo({
        top: clampedScrollTop,
        behavior: 'smooth'
      });
    }
  }, [activeLyricIndex, showLyrics, isExpandedPlayer]);

  const nextSong = useMemo(() => {
    if (!currentSong || songs.length <= 1) return null;
    const currentIndex = songs.findIndex(s => s.id === currentSong.id);
    if (isShuffle) {
      // Simple random for now, could be improved with a shuffle queue
      const otherSongs = songs.filter(s => s.id !== currentSong.id);
      return otherSongs[Math.floor(Math.random() * otherSongs.length)];
    }
    const nextIndex = (currentIndex + 1) % songs.length;
    return songs[nextIndex];
  }, [currentSong, songs, isShuffle]);

  useEffect(() => {
    if (duration > 0 && duration - progress <= 10 && duration - progress > 0 && nextSong) {
      if (dismissedNotificationId !== nextSong.id) {
        setShowNextNotification(true);
      }
    } else {
      setShowNextNotification(false);
      // Reset dismissal when we are no longer in the notification window
      if (duration > 0 && duration - progress > 10) {
        setDismissedNotificationId(null);
      }
    }
  }, [progress, duration, nextSong, dismissedNotificationId]);

  const filteredSongs = songs.filter(song => 
    song.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
    song.artist.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // --- UI Components ---
  const renderQueuePanel = (isLyricsOverlay: boolean = false) => {
    if (!showQueue || !currentSong) return null;
    
    const bgClasses = isLyricsOverlay 
      ? 'bg-gradient-to-l from-black/95 via-black/80 to-black/20 border-transparent backdrop-blur-sm' 
      : 'bg-zinc-900/95 backdrop-blur-xl border-l border-white/10';

    const hideInFullscreen = isLyricsOverlay && isFullscreenLyrics && !showFullscreenControls;

    return (
      <div className={`w-full md:w-[350px] flex flex-col shadow-2xl shrink-0 animate-in slide-in-from-right duration-500 z-40 absolute md:relative right-0 top-0 bottom-0 ${bgClasses} ${hideInFullscreen ? 'translate-x-full opacity-0 pointer-events-none' : 'translate-x-0 opacity-100'}`}>
        <div className="p-6 flex items-center justify-between border-b border-white/5 shrink-0">
          <h3 className="font-bold text-xl">Fila</h3>
          <button onClick={() => setShowQueue(false)} className="text-zinc-400 hover:text-white"><X size={20} /></button>
        </div>
        <div className={`flex-1 overflow-y-auto p-4 space-y-4 transition-all duration-500 ${isPlayerVisible ? 'pb-32' : 'pb-4'}`}>
          <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Tocando agora</h4>
          <div className="flex items-center gap-3 p-2 bg-white/5 rounded-lg">
            <img src={currentSong.coverArt || 'https://picsum.photos/seed/music/100'} className="w-12 h-12 rounded object-cover" />
            <div className="flex-1 min-w-0">
              <p className="text-[#29aae2] font-bold truncate text-sm">{currentSong.title}</p>
              <p className="text-xs text-zinc-400 truncate">{currentSong.artist}</p>
            </div>
            {isPlaying && <SoundWave className="text-[#29aae2] shrink-0" />}
          </div>
          <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-widest pt-4">A seguir</h4>
          {songs.filter(s => s.id !== currentSong.id).map(song => (
            <div key={song.id} role="button" tabIndex={0} onClick={() => playSong(song)} className="flex items-center gap-3 p-2 hover:bg-white/10 rounded-lg cursor-pointer group transition-all">
              <img src={song.coverArt || 'https://picsum.photos/seed/music/100'} className="w-10 h-10 rounded object-cover group-hover:opacity-50" />
              <div className="flex-1 min-w-0">
                <p className="text-white font-semibold truncate text-sm">{song.title}</p>
                <p className="text-xs text-zinc-400 truncate">{song.artist}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {generatingLyricsIds.has(song.id!) ? (
                  <Loader2 size={12} className="animate-spin text-[#29aae2]" />
                ) : song.lyrics ? (
                  <Mic2 size={12} className="text-[#29aae2]" />
                ) : null}
                {song.youtubeVideoId && (
                  <Youtube size={12} className="text-[#29aae2]" />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-screen bg-black text-white font-sans overflow-hidden selection:bg-[#29aae2] selection:text-white">
      {/* Mobile Not Supported Overlay */}
      <div className="md:hidden fixed inset-0 z-[9999] bg-zinc-950 flex flex-col items-center justify-center p-8 text-center">
        <MonitorSpeaker size={80} className="text-[#29aae2] mb-8 animate-pulse" />
        <h1 className="text-3xl font-black mb-4 tracking-tight">Experiência Otimizada</h1>
        <p className="text-zinc-400 text-lg max-w-sm leading-relaxed">
          Este aplicativo foi projetado para oferecer a melhor experiência em tablets e computadores. Por favor, acesse em uma tela maior.
        </p>
      </div>

      {/* Main Layout (Sidebar + Content) */}
      <div className="flex-1 flex overflow-hidden gap-2 p-2 pb-2">
        
        {/* Desktop Sidebar */}
        <aside className={`${isSidebarCollapsed ? 'w-[72px]' : 'w-[280px]'} hidden md:flex flex-col gap-2 transition-all duration-300 ease-in-out`}>
          {/* Top Nav Box */}
          <div className="bg-zinc-900 rounded-lg p-3 flex flex-col gap-4">
            <div className="flex items-center justify-between px-2">
              {!isSidebarCollapsed && <span className="font-bold text-zinc-400 text-xs uppercase tracking-wider">Menu</span>}
              <button 
                onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                className="p-2 hover:bg-zinc-800 rounded-md text-zinc-400 hover:text-white transition-colors"
              >
                {isSidebarCollapsed ? <PanelLeftOpen size={22} className="-ml-[6px] p-0" /> : <PanelLeftClose size={22} className="-ml-[6px] p-0" />}
              </button>
            </div>
            <button onClick={() => handleNavigate('home')} className={`flex items-center gap-4 font-bold transition-colors p-2 rounded-md hover:bg-zinc-800 ${currentView === 'home' ? 'text-white' : 'text-zinc-400 hover:text-white'}`}>
              <Home size={24} /> {!isSidebarCollapsed && 'Início'}
            </button>
            <button onClick={() => handleNavigate('search')} className={`flex items-center gap-4 font-bold transition-colors p-2 rounded-md hover:bg-zinc-800 ${currentView === 'search' ? 'text-white' : 'text-zinc-400 hover:text-white'}`}>
              <Search size={24} /> {!isSidebarCollapsed && 'Buscar'}
            </button>
            <button onClick={() => handleNavigate('shows')} className={`flex items-center gap-4 font-bold transition-colors p-2 rounded-md hover:bg-zinc-800 ${currentView === 'shows' ? 'text-white' : 'text-zinc-400 hover:text-white'}`}>
              <CalendarDays size={24} /> {!isSidebarCollapsed && 'Shows'}
            </button>
          </div>

          {/* Library Box */}
          <div className="bg-zinc-900 rounded-lg flex-1 flex flex-col overflow-hidden">
            <div className={`p-4 flex items-center ${isSidebarCollapsed ? 'justify-center' : 'justify-between'} text-zinc-400 hover:text-white transition-colors`}>
              <button onClick={() => handleNavigate('library')} className="flex items-center gap-2 font-bold">
                <Library size={24} strokeWidth={currentView === 'library' ? 2.5 : 2} /> {!isSidebarCollapsed && 'Sua Biblioteca'}
              </button>
              {!isSidebarCollapsed && (
                <div className="flex items-center gap-2">
                  <button onClick={handleCreatePlaylist} className="p-1.5 hover:bg-zinc-800 rounded-full transition-colors" title="Criar Playlist">
                    <Plus size={20} />
                  </button>
                  <button onClick={() => fileInputRef.current?.click()} className="p-1.5 hover:bg-zinc-800 rounded-full transition-colors" title="Adicionar Músicas">
                    {isUploading ? <Loader2 size={20} className="animate-spin" /> : <Upload size={20} />}
                  </button>
                </div>
              )}
            </div>
            
            {/* Playlists / Songs List */}
            <div className={`flex-1 overflow-y-auto px-2 pb-2 transition-all duration-500 ${isPlayerVisible ? 'pb-32' : ''}`}>
              <div onClick={() => { handleNavigate('library'); setActivePlaylistId(null); }} className={`flex items-center gap-3 p-2 rounded-md cursor-pointer hover:bg-zinc-800 transition-colors group ${isSidebarCollapsed ? 'justify-center' : ''} ${currentView === 'library' && !activePlaylistId ? 'bg-white/10' : ''}`}>
                <div className="w-12 h-12 bg-gradient-to-br from-indigo-600 to-blue-300 rounded flex items-center justify-center flex-shrink-0 shadow-lg">
                  <Heart size={20} fill="white" />
                </div>
                {!isSidebarCollapsed && (
                  <div>
                    <p className="text-white font-semibold">Músicas Curtidas</p>
                    <p className="text-sm text-zinc-400">Playlist • {songs.length} músicas</p>
                  </div>
                )}
              </div>
              
              {playlists.map(playlist => (
                <div key={playlist.id} role="button" tabIndex={0} onClick={() => { handleNavigate('library'); setActivePlaylistId(playlist.id); }} className={`flex items-center gap-3 p-2 rounded-md cursor-pointer hover:bg-white/10 transition-colors group ${activePlaylistId === playlist.id ? 'bg-white/10' : ''} ${isSidebarCollapsed ? 'justify-center' : ''}`}>
                  <PlaylistCover playlist={playlist} />
                  {!isSidebarCollapsed && (
                    <div className="overflow-hidden flex-1">
                      <p className={`truncate font-semibold text-sm ${activePlaylistId === playlist.id ? 'text-[#29aae2]' : 'text-white'}`}>{playlist.title}</p>
                      <p className="text-xs text-zinc-400 truncate">Playlist • {playlist.songIds.length} músicas</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 bg-zinc-900 overflow-hidden relative flex flex-col md:rounded-lg">
          {/* Top Bar */}
          {currentView === 'home' && (
            <header className="h-16 px-6 flex items-center justify-between sticky top-0 bg-zinc-900/80 backdrop-blur-md z-20">
              <div className="hidden md:flex items-center gap-2">
                <button className="w-8 h-8 rounded-full bg-gray-100 dark:bg-black/60 flex items-center justify-center hover:bg-gray-200 dark:hover:bg-black/80 transition-colors"><ChevronLeft size={20} className="text-zinc-400"/></button>
                <button className="w-8 h-8 rounded-full bg-gray-100 dark:bg-black/60 flex items-center justify-center hover:bg-gray-200 dark:hover:bg-black/80 transition-colors"><ChevronRight size={20} className="text-zinc-400"/></button>
              </div>
              <div className="md:hidden font-bold text-xl">KMusic</div>
              <div className="flex items-center gap-3 relative">
                <button onClick={() => fileInputRef.current?.click()} className="flex bg-white text-black text-sm font-bold py-1.5 px-3 md:px-4 rounded-full hover:scale-105 transition-transform items-center gap-1 md:gap-2">
                  {isUploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />} <span className="hidden sm:inline">Importar</span>
                </button>
                <button className="w-8 h-8 rounded-full bg-black/60 flex items-center justify-center hover:bg-black/80 transition-colors">
                  <User size={18} className="text-white"/>
                </button>
              </div>
            </header>
          )}

          <div className="flex-1 flex overflow-hidden relative">
            <div className={`flex-1 flex flex-col overflow-y-auto relative transition-all duration-500 ${showLyrics ? 'hidden' : ''} ${isPlayerVisible ? 'pb-32' : 'pb-4'}`}>
              {/* Dynamic Gradient Header */}
            <div className="absolute top-0 left-0 right-0 h-80 bg-gradient-to-b from-indigo-900/80 to-zinc-900 pointer-events-none opacity-60"></div>
            
            <div className="relative z-10 flex-1 flex flex-col">

            <div className="p-6 flex-1">
              {/* --- HOME VIEW --- */}
              {currentView === 'home' && (
                <div className="animate-in fade-in duration-500">
                  <h1 className="text-3xl md:text-4xl font-black mb-6 tracking-tight text-white">{getGreeting()}</h1>
                  
                  {/* Recent Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4 mb-10">
                    {recentPlaylists.map(p => (
                      <div key={p.id} className="bg-white/5 hover:bg-white/20 transition-all duration-300 rounded-md flex items-center gap-4 overflow-hidden cursor-pointer group shadow-md hover:shadow-xl">
                        <div className="relative w-16 h-16 md:w-20 md:h-20 flex-shrink-0 shadow-[0_8px_24px_rgba(0,0,0,0.5)]">
                          <img src={p.image} alt={p.title} className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-colors"></div>
                        </div>
                        <p className="font-bold truncate flex-1 pr-4 text-sm md:text-base text-white group-hover:text-white transition-colors">{p.title}</p>
                        <div className="pr-4 opacity-0 group-hover:opacity-100 transition-all duration-300 translate-x-2 group-hover:translate-x-0 hidden md:block">
                          <button className="w-12 h-12 bg-[#29aae2] rounded-full flex items-center justify-center shadow-lg hover:scale-105 hover:bg-[#2088b8] transition-all">
                            <Play size={24} fill="black" className="text-black ml-1" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Made for You */}
                  <div className="flex items-end justify-between mb-6">
                    <h2 className="text-2xl font-bold hover:underline cursor-pointer text-white tracking-tight">Feito para você</h2>
                    <span className="text-sm font-bold text-zinc-400 hover:text-white cursor-pointer uppercase tracking-widest hidden md:block">Mostrar tudo</span>
                  </div>
                  <div className="flex overflow-x-auto gap-6 pb-8 scrollbar-hide -mx-6 px-6 md:mx-0 md:px-0">
                    {madeForYou.map(m => (
                      <div key={m.id} className="min-w-[150px] md:min-w-[180px] bg-zinc-900/40 hover:bg-zinc-800/80 p-4 rounded-xl transition-all duration-300 cursor-pointer group shadow-lg hover:shadow-2xl">
                        <div className="relative mb-4 shadow-[0_8px_24px_rgba(0,0,0,0.4)] rounded-lg overflow-hidden">
                          <img src={m.image} alt={m.title} className="w-full aspect-square object-cover transition-transform duration-500 group-hover:scale-105" />
                          <button className="absolute bottom-2 right-2 w-12 h-12 bg-[#29aae2] rounded-full flex items-center justify-center shadow-xl opacity-0 group-hover:opacity-100 hover:scale-105 hover:bg-[#2088b8] transition-all duration-300 translate-y-4 group-hover:translate-y-0">
                            <Play size={24} fill="black" className="text-black ml-1" />
                          </button>
                        </div>
                        <h3 className="font-bold truncate pb-1 text-base text-white">{m.title}</h3>
                        <p className="text-sm text-zinc-400 line-clamp-2 leading-snug font-medium">{m.desc}</p>
                      </div>
                    ))}
                  </div>
                  
                  {/* New Section: Top Mixes */}
                  <div className="flex items-end justify-between mb-6 mt-4">
                    <h2 className="text-2xl font-bold hover:underline cursor-pointer text-white tracking-tight">Seus mixes mais ouvidos</h2>
                  </div>
                  <div className="flex overflow-x-auto gap-6 pb-8 scrollbar-hide -mx-6 px-6 md:mx-0 md:px-0">
                    {[1, 2, 3, 4, 5].map(i => (
                      <div key={i} className="min-w-[150px] md:min-w-[180px] bg-zinc-900/40 hover:bg-zinc-800/80 p-4 rounded-xl transition-all duration-300 cursor-pointer group shadow-lg hover:shadow-2xl">
                        <div className="relative mb-4 shadow-[0_8px_24px_rgba(0,0,0,0.4)] rounded-lg overflow-hidden">
                          <img src={`https://picsum.photos/seed/mix${i}/300/300`} alt={`Mix ${i}`} className="w-full aspect-square object-cover transition-transform duration-500 group-hover:scale-105" />
                          <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-gradient-to-t from-black/80 to-transparent"></div>
                          <div className="absolute bottom-2 left-2 right-2 flex items-end gap-1">
                            <div className="w-1 h-3 bg-[#29aae2] rounded-full"></div>
                            <div className="w-1 h-5 bg-[#29aae2] rounded-full"></div>
                            <div className="w-1 h-2 bg-[#29aae2] rounded-full"></div>
                          </div>
                          <button className="absolute bottom-2 right-2 w-12 h-12 bg-[#29aae2] rounded-full flex items-center justify-center shadow-xl opacity-0 group-hover:opacity-100 hover:scale-105 hover:bg-[#2088b8] transition-all duration-300 translate-y-4 group-hover:translate-y-0">
                            <Play size={24} fill="black" className="text-black ml-1" />
                          </button>
                        </div>
                        <h3 className="font-bold truncate pb-1 text-base text-white">Mix {i}</h3>
                        <p className="text-sm text-zinc-400 line-clamp-2 leading-snug font-medium">As músicas que você mais curte agora.</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* --- SEARCH VIEW --- */}
              {currentView === 'search' && (
                <div className="animate-in fade-in duration-500">
                  <div className="mb-10 relative max-w-2xl">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" size={24} />
                    <input 
                      type="text" 
                      placeholder="O que você quer ouvir?" 
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-zinc-800 hover:bg-zinc-700 focus:bg-zinc-800 text-white rounded-full py-4 pl-14 pr-6 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-white transition-all shadow-lg placeholder:text-zinc-400"
                    />
                  </div>
                  
                  {searchQuery ? (
                    <div>
                      <h2 className="text-2xl font-bold mb-6 tracking-tight">Resultados para "{searchQuery}"</h2>
                      {filteredSongs.length > 0 ? (
                        <div className="flex flex-col lg:flex-row gap-8">
                          {/* Top Result */}
                          <div className="lg:w-2/5">
                            <h3 className="text-xl font-bold mb-4 text-white">Melhor resultado</h3>
                            <div 
                              role="button" 
                              tabIndex={0} 
                              onClick={() => playSong(filteredSongs[0])} 
                              className="bg-zinc-900/60 hover:bg-zinc-800 p-6 rounded-xl cursor-pointer group transition-all duration-300 shadow-lg relative overflow-hidden"
                            >
                              <div className="w-24 h-24 mb-6 bg-zinc-800 rounded-lg shadow-xl overflow-hidden">
                                {filteredSongs[0].coverArt ? (
                                  <img src={filteredSongs[0].coverArt} alt="Cover" className="w-full h-full object-cover" />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center"><Music size={40} className="text-zinc-500" /></div>
                                )}
                              </div>
                              <h4 className="text-3xl font-black text-white mb-2 truncate">{filteredSongs[0].title}</h4>
                              <p className="text-zinc-400 font-medium flex items-center gap-2">
                                {filteredSongs[0].artist}
                                <span className="px-2 py-0.5 bg-zinc-800 text-white text-xs rounded-full font-bold uppercase tracking-wider">Música</span>
                              </p>
                              <button className="absolute bottom-6 right-6 w-14 h-14 bg-[#29aae2] rounded-full flex items-center justify-center shadow-xl opacity-0 group-hover:opacity-100 hover:scale-105 hover:bg-[#2088b8] transition-all duration-300 translate-y-4 group-hover:translate-y-0">
                                <Play size={28} fill="black" className="text-black ml-1" />
                              </button>
                            </div>
                          </div>

                          {/* Other Results */}
                          <div className="lg:w-3/5">
                            <h3 className="text-xl font-bold mb-4 text-white">Músicas</h3>
                            <div className="space-y-1">
                              {filteredSongs.slice(0, 4).map(song => (
                                <div key={song.id} role="button" tabIndex={0} onClick={() => playSong(song)} className="flex items-center gap-4 p-3 hover:bg-white/10 rounded-md cursor-pointer group transition-all">
                                  <div className="w-12 h-12 bg-zinc-800 rounded flex items-center justify-center flex-shrink-0 shadow-md overflow-hidden relative">
                                    {song.coverArt ? (
                                      <img src={song.coverArt} alt="Cover" className="w-full h-full object-cover" />
                                    ) : (
                                      <Music size={20} className="text-zinc-400" />
                                    )}
                                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                      <Play size={20} fill="white" className="text-white ml-0.5" />
                                    </div>
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="font-bold text-white truncate text-base">{song.title}</p>
                                    <p className="text-sm text-zinc-400 truncate group-hover:text-zinc-300 transition-colors">{song.artist}</p>
                                  </div>
                                  <div className="flex items-center gap-4 flex-shrink-0 pr-2">
                                    <div className="flex items-center gap-2">
                                      {generatingLyricsIds.has(song.id!) ? (
                                        <Loader2 size={14} className="animate-spin text-[#29aae2]" />
                                      ) : song.lyrics ? (
                                        <Mic2 size={14} className="text-[#29aae2]" />
                                      ) : null}
                                      {song.youtubeVideoId && (
                                        <Youtube size={14} className="text-[#29aae2]" />
                                      )}
                                    </div>
                                    <span className="text-sm text-zinc-500 font-mono">{formatTime(song.duration || 0)}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="text-center py-20">
                          <h3 className="text-2xl font-bold text-white mb-2">Nenhum resultado encontrado</h3>
                          <p className="text-zinc-400">Verifique a ortografia ou tente usar palavras-chave diferentes.</p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div>
                      <h2 className="text-2xl font-bold mb-6 tracking-tight text-white">Navegar por todas as seções</h2>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 md:gap-6">
                        {searchCategories.map(c => (
                          <div key={c.id} className={`${c.color} aspect-square rounded-xl p-4 relative overflow-hidden cursor-pointer hover:scale-[1.02] transition-transform shadow-lg group`}>
                            <span className="font-bold text-xl md:text-2xl text-white z-10 relative drop-shadow-md">{c.title}</span>
                            <div className="absolute -bottom-4 -right-4 w-24 h-24 bg-black/20 rotate-[25deg] shadow-lg group-hover:scale-110 transition-transform duration-300"></div>
                            <div className="absolute top-0 left-0 right-0 bottom-0 bg-gradient-to-b from-black/0 to-black/20 pointer-events-none"></div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* --- LIBRARY VIEW --- */}
              {currentView === 'library' && (
                <div className="animate-in fade-in duration-500">
                  {(() => {
                    const activePlaylist = playlists.find(p => p.id === activePlaylistId);
                    const displaySongs = activePlaylist 
                      ? songs.filter(s => activePlaylist.songIds.includes(s.id!))
                      : songs;
                    
                    const totalSeconds = displaySongs.reduce((acc, song) => acc + (song.duration || 0), 0);
                    const h = Math.floor(totalSeconds / 3600);
                    const m = Math.floor((totalSeconds % 3600) / 60);
                    const s = Math.floor(totalSeconds % 60);
                    const durationStr = h > 0 ? `${h} h ${m} min` : `${m} min ${s} s`;
                    
                    return (
                      <>
                        <div className="flex flex-col md:flex-row items-start md:items-end gap-6 mb-8">
                          <div className="relative group/cover-edit">
                            {activePlaylist ? (
                              <PlaylistCover playlist={activePlaylist} size="w-32 h-32 md:w-48 md:h-48" />
                            ) : (
                              <div className="w-32 h-32 md:w-48 md:h-48 bg-gradient-to-br from-indigo-600 to-blue-400 shadow-[0_8px_24px_rgba(0,0,0,0.5)] flex items-center justify-center rounded-md">
                                <Heart size={64} className="text-white" />
                              </div>
                            )}
                            
                            {activePlaylist && (
                              <button 
                                onClick={() => playlistCoverInputRef.current?.click()}
                                className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover/cover-edit:opacity-100 transition-opacity rounded-md"
                              >
                                <div className="flex flex-col items-center gap-2">
                                  <div className="p-3 bg-white/10 rounded-full backdrop-blur-md">
                                    <Pencil size={24} className="text-white" />
                                  </div>
                                  <span className="text-white text-xs font-bold uppercase tracking-widest">Mudar Capa</span>
                                </div>
                              </button>
                            )}
                          </div>

                          <div className="flex-1">
                            <p className="text-sm font-bold mb-2 hidden md:block">Playlist</p>
                            <h1 className="text-4xl md:text-7xl font-black mb-4 tracking-tighter">
                              {activePlaylist ? activePlaylist.title : 'Músicas Locais'}
                            </h1>
                            <p className="text-sm text-zinc-400 font-semibold flex items-center gap-2">
                              <span className="text-white font-bold">Você</span> • {displaySongs.length} música{displaySongs.length !== 1 ? 's' : ''}, {durationStr}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-6 mb-8">
                          <button onClick={() => displaySongs.length > 0 && playSong(displaySongs[0])} className="w-14 h-14 bg-[#29aae2] rounded-full flex items-center justify-center shadow-lg hover:scale-105 transition-transform">
                            <Play size={28} fill="black" className="text-black ml-1" />
                          </button>
                          <button onClick={() => fileInputRef.current?.click()} className="text-zinc-400 hover:text-white transition-colors flex items-center gap-2 font-bold">
                            {isUploading ? <Loader2 size={24} className="animate-spin" /> : <Plus size={24} />}
                            <span className="md:hidden">Adicionar</span>
                          </button>
                        </div>

                        {displaySongs.length === 0 ? (
                          <div className="text-zinc-400 py-8">Sua biblioteca está vazia. Adicione músicas para começar.</div>
                        ) : (
                          <div className="space-y-1">
                            <div className="grid grid-cols-[32px_1fr_120px_64px] gap-4 px-4 py-2 text-zinc-400 border-b border-white/10 text-xs font-bold uppercase tracking-widest mb-4 items-center">
                              <div className="text-center">#</div>
                              <div>Título</div>
                              <div className="flex items-center justify-end gap-2">
                                <Clock size={16} />
                              </div>
                              <div></div>
                            </div>
                            {displaySongs.map((song, index) => {
                              const isCurrent = currentSong?.id === song.id;
                              return (
                                <div key={song.id} role="button" tabIndex={0} onClick={() => playSong(song)} className={`grid grid-cols-[32px_1fr_120px_64px] gap-4 px-4 py-2 rounded-md hover:bg-white/10 cursor-pointer group transition-all duration-200 items-center ${isCurrent ? 'bg-white/10' : ''}`}>
                                  {/* Index / Play Icon */}
                                  <div className="flex items-center justify-center">
                                    {isCurrent && isPlaying ? (
                                      <SoundWave className="text-[#29aae2]" />
                                    ) : (
                                      <>
                                        <span className={`text-sm text-zinc-400 group-hover:hidden ${isCurrent ? 'text-[#29aae2]' : ''}`}>{index + 1}</span>
                                        <Play size={14} className={`hidden group-hover:block ${isCurrent ? 'text-[#29aae2]' : 'text-white'}`} fill="currentColor" />
                                      </>
                                    )}
                                  </div>

                                  {/* Title & Artist & Cover */}
                                  <div className="flex items-center gap-4 min-w-0">
                                    <div className="w-10 h-10 bg-zinc-800 rounded flex items-center justify-center flex-shrink-0 shadow-md overflow-hidden relative">
                                      {song.coverArt ? (
                                        <img src={song.coverArt} alt="Cover" className="w-full h-full object-cover group-hover:scale-110 transition-transform" />
                                      ) : (
                                        <Music size={18} className="text-zinc-400" />
                                      )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <p className={`font-semibold truncate text-sm md:text-base ${isCurrent ? 'text-[#29aae2]' : 'text-white'}`}>{song.title}</p>
                                      <div className="flex items-center gap-1.5 mt-0.5">
                                        <p className="text-xs md:text-sm text-zinc-400 truncate group-hover:text-zinc-300 transition-colors">{song.artist}</p>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Time & Icons */}
                                  <div className="flex items-center justify-end gap-3 text-xs md:text-sm font-mono">
                                    <div className="flex items-center gap-2">
                                      {generatingLyricsIds.has(song.id!) ? (
                                        <Loader2 size={14} className="animate-spin text-[#29aae2]" />
                                      ) : song.lyrics ? (
                                        <div className="p-1 bg-[#29aae2]/10 rounded text-[#29aae2] shadow-[0_0_10px_rgba(41,170,226,0.2)]" title="Tem Letra">
                                          <Mic2 size={14} />
                                        </div>
                                      ) : null}
                                      {song.youtubeVideoId && (
                                        <div className="p-1 bg-[#29aae2]/10 rounded text-[#29aae2] shadow-[0_0_10px_rgba(41,170,226,0.2)]" title="Tem Vídeo">
                                          <Youtube size={14} />
                                        </div>
                                      )}
                                    </div>
                                    <span className="text-zinc-500 min-w-[40px] text-right">{formatTime(song.duration || 0)}</span>
                                  </div>

                                  {/* Actions */}
                                  <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                    {!activePlaylistId && (
                                      <button 
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          if (playlists.length > 0) {
                                            const lastPlaylist = playlists[playlists.length - 1];
                                            if (!lastPlaylist.songIds.includes(song.id!)) {
                                              setPlaylists(prev => prev.map(p => 
                                                p.id === lastPlaylist.id ? { ...p, songIds: [...p.songIds, song.id!] } : p
                                              ));
                                            }
                                          }
                                        }}
                                        className="p-1 hover:bg-white/10 rounded-full text-zinc-400 hover:text-white"
                                        title="Adicionar à Playlist"
                                      >
                                        <Plus size={16} />
                                      </button>
                                    )}
                                    <button 
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (activePlaylistId) {
                                          // Remove from playlist
                                          setPlaylists(prev => prev.map(p => 
                                            p.id === activePlaylistId ? { ...p, songIds: p.songIds.filter(id => id !== song.id) } : p
                                          ));
                                        } else {
                                          // Delete from library
                                          handleDeleteSong(song.id!, e);
                                        }
                                      }}
                                      className="p-1 hover:bg-white/10 rounded-full text-zinc-400 hover:text-red-400"
                                      title={activePlaylistId ? "Remover da Playlist" : "Excluir Música"}
                                    >
                                      <X size={16} />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}

              {/* --- SHOWS VIEW --- */}
              {currentView === 'shows' && (
                <div className="animate-in fade-in duration-500">
                  <div className="flex justify-between items-end mb-8">
                    <div>
                      <h1 className="text-4xl md:text-7xl font-black mb-4 tracking-tighter">Shows</h1>
                      <p className="text-sm text-zinc-400 font-semibold">Crie e gerencie seus eventos ao vivo</p>
                    </div>
                    <button 
                      onClick={() => {
                        const newShow: Show = {
                          title: `Novo Show ${shows.length + 1}`,
                          songIds: [],
                          createdAt: Date.now()
                        };
                        addShow(newShow).then(id => {
                          loadShows();
                          setActiveShowId(id as number);
                        });
                      }}
                      className="bg-white text-black px-6 py-3 rounded-full font-bold hover:scale-105 transition-transform"
                    >
                      Criar Show
                    </button>
                  </div>

                  {/* Active Show Editor */}
                  {activeShowId && (
                    <div className="bg-zinc-900/80 backdrop-blur-xl p-8 rounded-2xl border border-white/10 mb-12 shadow-2xl animate-in zoom-in-95 duration-300">
                      {(() => {
                        const show = shows.find(s => s.id === activeShowId);
                        if (!show) return null;
                        
                        const showSongs = show.songIds.map(id => songs.find(s => s.id === id)).filter(Boolean) as Song[];
                        const totalDuration = showSongs.reduce((acc, song) => acc + (song.duration || 0), 0);
                        
                        return (
                          <div className="space-y-8">
                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                              <div className="flex-1 w-full">
                                <div className="flex items-center gap-2 text-[#29aae2] mb-2">
                                  <Edit3 size={14} />
                                  <span className="text-[10px] font-black uppercase tracking-widest">Editando Show</span>
                                </div>
                                <input 
                                  type="text" 
                                  value={show.title}
                                  onChange={(e) => {
                                    const updated = { ...show, title: e.target.value };
                                    updateShow(updated).then(loadShows);
                                  }}
                                  className="bg-transparent text-4xl md:text-5xl font-black text-white outline-none border-b-2 border-transparent focus:border-[#29aae2] pb-2 w-full transition-all tracking-tighter"
                                  placeholder="Nome do Show"
                                />
                              </div>
                              <div className="flex items-center gap-4 bg-black/40 p-2 rounded-2xl border border-white/5">
                                <div className="px-4 py-2 text-center border-r border-white/10">
                                  <p className="text-[10px] font-black text-zinc-500 uppercase tracking-tighter">Duração Total</p>
                                  <p className="text-xl font-black text-white">{Math.floor(totalDuration / 60)}m {Math.floor(totalDuration % 60)}s</p>
                                </div>
                                <div className="flex items-center gap-2 pr-2">
                                  <button 
                                    onClick={() => {
                                      // Start Show
                                      if (showSongs.length > 0) {
                                        setQueue(showSongs);
                                        setCurrentSongIndex(0);
                                        playSong(showSongs[0]);
                                        setShowTimerAccumulated(0);
                                        setShowTimerLastStart(Date.now());
                                        setShowTimerRunning(true);
                                        setPlayedSongsInShow({});
                                        setShowTimerVisible(true);
                                      }
                                    }}
                                    className="bg-[#29aae2] text-black h-12 px-6 rounded-xl font-black hover:scale-105 active:scale-95 transition-all flex items-center gap-2 shadow-lg shadow-[#29aae2]/20"
                                  >
                                    <Play size={20} fill="currentColor" /> Iniciar Show
                                  </button>
                                  <button 
                                    onClick={() => setActiveShowId(null)}
                                    className="w-12 h-12 flex items-center justify-center bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white rounded-xl transition-all"
                                  >
                                    <X size={24} />
                                  </button>
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                              {/* Show Songs (Drag & Drop) */}
                              <div className="bg-black/20 p-6 rounded-2xl border border-white/5">
                                <div className="flex items-center justify-between mb-6">
                                  <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-[#29aae2]/10 rounded-xl flex items-center justify-center text-[#29aae2]">
                                      <ListMusic size={20} />
                                    </div>
                                    <h3 className="text-xl font-black tracking-tight">Setlist do Show</h3>
                                  </div>
                                  <span className="text-xs font-bold text-zinc-500 bg-white/5 px-3 py-1 rounded-full">{showSongs.length} músicas</span>
                                </div>
                                
                                <DragDropContext 
                                  onDragEnd={(result) => {
                                    if (!result.destination) return;
                                    const items = Array.from(show.songIds);
                                    const [reorderedItem] = items.splice(result.source.index, 1);
                                    items.splice(result.destination.index, 0, reorderedItem);
                                    updateShow({ ...show, songIds: items }).then(loadShows);
                                  }}
                                >
                                  <Droppable droppableId="show-songs">
                                    {(droppableProvided) => (
                                      <div {...droppableProvided.droppableProps} ref={droppableProvided.innerRef} className="space-y-3">
                                        {showSongs.map((song, index) => (
                                          /* @ts-ignore */
                                          <Draggable key={`show-song-${song.id}-${index}`} draggableId={`show-song-${song.id}-${index}`} index={index}>
                                            {(draggableProvided) => (
                                              <div 
                                                ref={draggableProvided.innerRef}
                                                {...draggableProvided.draggableProps}
                                                {...draggableProvided.dragHandleProps}
                                                className="flex items-center gap-4 p-4 bg-zinc-800/30 rounded-xl hover:bg-zinc-800/60 group border border-white/5 transition-all"
                                              >
                                                <div className="text-zinc-600 font-black text-sm w-4 italic">{index + 1}</div>
                                                <div className="w-12 h-12 bg-zinc-700 rounded-lg flex-shrink-0 overflow-hidden shadow-lg">
                                                  {song.coverArt ? <img src={song.coverArt} className="w-full h-full object-cover" /> : <Music className="w-full h-full p-3 text-zinc-500" />}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                  <p className="text-white font-bold truncate tracking-tight">{song.title}</p>
                                                  <p className="text-zinc-500 text-xs font-medium truncate">{song.artist}</p>
                                                </div>
                                                <div className="flex items-center gap-3">
                                                  <div className="flex items-center gap-1.5">
                                                    {generatingLyricsIds.has(song.id!) ? (
                                                      <Loader2 size={12} className="animate-spin text-[#29aae2]" />
                                                    ) : song.lyrics ? (
                                                      <Mic2 size={12} className="text-[#29aae2]" />
                                                    ) : null}
                                                    {song.youtubeVideoId && (
                                                      <Youtube size={12} className="text-[#29aae2]" />
                                                    )}
                                                  </div>
                                                  <span className="text-[10px] font-bold text-zinc-600 tabular-nums">{formatTime(song.duration || 0)}</span>
                                                  <button 
                                                    onClick={() => {
                                                      const newIds = [...show.songIds];
                                                      newIds.splice(index, 1);
                                                      updateShow({ ...show, songIds: newIds }).then(loadShows);
                                                    }}
                                                    className="opacity-0 group-hover:opacity-100 w-8 h-8 flex items-center justify-center text-zinc-500 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-all"
                                                  >
                                                    <X size={16} />
                                                  </button>
                                                </div>
                                              </div>
                                            )}
                                          </Draggable>
                                        ))}
                                        {droppableProvided.placeholder}
                                        {showSongs.length === 0 && (
                                          <div className="py-12 text-center text-zinc-500 border-2 border-dashed border-zinc-800 rounded-2xl flex flex-col items-center gap-4">
                                            <div className="w-16 h-16 bg-zinc-900 rounded-full flex items-center justify-center">
                                              <Plus size={32} className="opacity-20" />
                                            </div>
                                            <p className="font-bold">Adicione músicas da biblioteca ao lado</p>
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </Droppable>
                                </DragDropContext>
                              </div>

                              {/* Library to add songs */}
                              <div className="bg-black/20 p-6 rounded-2xl border border-white/5">
                                <div className="flex items-center justify-between mb-6">
                                  <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-white/5 rounded-xl flex items-center justify-center text-zinc-400">
                                      <Library size={20} />
                                    </div>
                                    <h3 className="text-xl font-black tracking-tight">Sua Biblioteca</h3>
                                  </div>
                                  <div className="relative">
                                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                                    <input 
                                      type="text" 
                                      placeholder="Filtrar..." 
                                      className="bg-white/5 border border-white/10 rounded-full py-1.5 pl-9 pr-4 text-xs font-bold outline-none focus:border-[#29aae2] transition-all w-32 md:w-48"
                                    />
                                  </div>
                                </div>
                                <div className="space-y-2 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                                  {songs.map(song => (
                                    <div key={`lib-${song.id}`} className="flex items-center gap-4 p-3 bg-zinc-800/20 rounded-xl hover:bg-zinc-800/40 group transition-all border border-transparent hover:border-white/5">
                                      <div className="w-12 h-12 bg-zinc-700 rounded-lg flex-shrink-0 overflow-hidden shadow-md">
                                        {song.coverArt ? <img src={song.coverArt} className="w-full h-full object-cover" /> : <Music className="w-full h-full p-3 text-zinc-500" />}
                                      </div>
                                      <div className="flex-1 min-w-0">
                                        <p className="text-white font-bold truncate tracking-tight">{song.title}</p>
                                        <p className="text-zinc-500 text-xs font-medium truncate">{song.artist}</p>
                                      </div>
                                      <div className="flex items-center gap-3">
                                        <div className="flex items-center gap-1.5">
                                          {generatingLyricsIds.has(song.id!) ? (
                                            <Loader2 size={12} className="animate-spin text-[#29aae2]" />
                                          ) : song.lyrics ? (
                                            <Mic2 size={12} className="text-[#29aae2]" />
                                          ) : null}
                                          {song.youtubeVideoId && (
                                            <Youtube size={12} className="text-[#29aae2]" />
                                          )}
                                        </div>
                                        <button 
                                          onClick={() => {
                                            updateShow({ ...show, songIds: [...show.songIds, song.id!] }).then(loadShows);
                                          }}
                                          className="w-10 h-10 flex items-center justify-center bg-[#29aae2]/10 text-[#29aae2] rounded-xl opacity-0 group-hover:opacity-100 hover:bg-[#29aae2] hover:text-black transition-all"
                                        >
                                          <Plus size={20} />
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* Shows List */}
                  {!activeShowId && shows.length > 0 && (
                    <div className="mb-16">
                      <div className="flex items-center gap-3 mb-8">
                        <div className="w-1 bg-[#29aae2] h-8 rounded-full"></div>
                        <h2 className="text-3xl font-black tracking-tight">Seus Shows</h2>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {shows.map(show => {
                          const showSongs = show.songIds.map(id => songs.find(s => s.id === id)).filter(Boolean) as Song[];
                          const totalDuration = showSongs.reduce((acc, song) => acc + (song.duration || 0), 0);
                          
                          return (
                            <div 
                              key={show.id} 
                              className="bg-zinc-900/60 backdrop-blur-sm p-6 rounded-2xl border border-white/5 hover:border-[#29aae2]/30 transition-all group cursor-pointer relative overflow-hidden shadow-xl" 
                              onClick={() => setActiveShowId(show.id!)}
                            >
                              {/* Background Decoration */}
                              <div className="absolute -right-4 -top-4 w-24 h-24 bg-[#29aae2]/5 blur-3xl rounded-full group-hover:bg-[#29aae2]/10 transition-all"></div>
                              
                              <div className="relative z-10">
                                <div className="flex justify-between items-start mb-6">
                                  <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center text-[#29aae2] group-hover:scale-110 transition-transform">
                                    <Mic2 size={24} />
                                  </div>
                                  <button 
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      deleteShow(show.id!).then(loadShows);
                                    }}
                                    className="opacity-0 group-hover:opacity-100 w-10 h-10 flex items-center justify-center bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white rounded-xl transition-all"
                                  >
                                    <Trash2 size={18} />
                                  </button>
                                </div>
                                
                                <h3 className="text-2xl font-black text-white mb-2 group-hover:text-[#29aae2] transition-colors tracking-tight">{show.title}</h3>
                                
                                <div className="flex items-center gap-4 text-zinc-500 text-xs font-bold">
                                  <div className="flex items-center gap-1.5">
                                    <Music size={14} />
                                    <span>{show.songIds.length} músicas</span>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <Clock size={14} />
                                    <span>{Math.floor(totalDuration / 60)}m {Math.floor(totalDuration % 60)}s</span>
                                  </div>
                                </div>

                                <div className="mt-6 pt-6 border-t border-white/5 flex items-center justify-between">
                                  <span className="text-[10px] font-black text-zinc-600 uppercase tracking-widest">
                                    Criado em {new Date(show.createdAt).toLocaleDateString()}
                                  </span>
                                  <div className="w-8 h-8 bg-white/5 rounded-full flex items-center justify-center text-white group-hover:bg-[#29aae2] group-hover:text-black transition-all">
                                    <ChevronRight size={18} />
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Show History */}
                  <div className="pb-20">
                    <div className="flex items-center gap-3 mb-8">
                      <div className="w-1 bg-[#29aae2] h-8 rounded-full opacity-50"></div>
                      <h2 className="text-3xl font-black tracking-tight">Histórico de Shows</h2>
                    </div>
                    {showHistory.length === 0 ? (
                      <div className="bg-zinc-900/30 border-2 border-dashed border-zinc-800 rounded-3xl p-12 text-center">
                        <History size={48} className="mx-auto mb-4 text-zinc-700" />
                        <p className="text-zinc-500 font-bold">Nenhum show finalizado ainda.</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-4">
                        {showHistory.map(history => (
                          <div key={history.id} className="bg-zinc-900/80 backdrop-blur-sm p-6 rounded-2xl border border-white/5 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 hover:bg-zinc-800/80 transition-all group shadow-lg">
                            <div className="flex items-center gap-6 flex-1">
                              <div className="w-16 h-16 bg-[#29aae2]/10 rounded-2xl flex flex-col items-center justify-center text-[#29aae2] shrink-0 border border-[#29aae2]/20">
                                <span className="text-[10px] font-black uppercase leading-none mb-1">{new Date(history.startTime).toLocaleDateString('pt-BR', { month: 'short' })}</span>
                                <span className="text-2xl font-black leading-none">{new Date(history.startTime).getDate()}</span>
                              </div>
                              <div className="min-w-0">
                                <h3 className="text-2xl font-black text-white mb-1 tracking-tight truncate">{history.showTitle}</h3>
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                                  <div className="flex items-center gap-1.5 text-zinc-400 text-xs font-bold">
                                    <Calendar size={12} />
                                    <span>{new Date(history.startTime).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                                  </div>
                                  <div className="flex items-center gap-1.5 text-zinc-400 text-xs font-bold">
                                    <Clock size={12} />
                                    <span>{Math.floor(history.durationMs / 60000)}m {Math.floor((history.durationMs % 60000) / 1000)}s</span>
                                  </div>
                                  <div className="flex items-center gap-1.5 text-[#29aae2] text-xs font-black uppercase tracking-widest">
                                    <Music size={12} />
                                    <span>{history.playedSongs.length} músicas</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                            
                            <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-end border-t md:border-t-0 border-white/5 pt-4 md:pt-0">
                              <div className="flex -space-x-3 overflow-hidden">
                                {history.playedSongs.slice(0, 4).map((ps, i) => {
                                  const song = songs.find(s => s.id === ps.songId);
                                  return (
                                    <div key={i} className="w-10 h-10 rounded-full border-2 border-zinc-900 bg-zinc-800 overflow-hidden shadow-xl">
                                      {song?.coverArt ? <img src={song.coverArt} className="w-full h-full object-cover" /> : <Music className="w-full h-full p-2 text-zinc-600" />}
                                    </div>
                                  );
                                })}
                                {history.playedSongs.length > 4 && (
                                  <div className="w-10 h-10 rounded-full border-2 border-zinc-900 bg-zinc-800 flex items-center justify-center text-[10px] font-black text-zinc-400 shadow-xl">
                                    +{history.playedSongs.length - 4}
                                  </div>
                                )}
                              </div>
                              <button 
                                onClick={() => deleteShowHistory(history.id!).then(loadShowHistory)}
                                className="w-12 h-12 flex items-center justify-center bg-white/5 hover:bg-red-500/10 text-zinc-500 hover:text-red-500 rounded-xl transition-all border border-transparent hover:border-red-500/20"
                                title="Excluir Histórico"
                              >
                                <Trash2 size={20} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* MAIN QUEUE VIEW REMOVED - NOW A GLOBAL SIDE PANEL */}
            </div>
          </div>
        </div>
        {!showLyrics && renderQueuePanel(false)}
      </div>

      {/* Lyrics Overlay */}
      {showLyrics && currentSong && (
        <div 
          className={`${isFullscreenLyrics ? 'fixed inset-0 z-[100]' : 'absolute inset-0 z-30'} ${isFullscreenLyrics && !showFullscreenControls ? 'cursor-none' : ''} bg-black flex flex-col animate-in slide-in-from-bottom-4 duration-300 overflow-hidden ${!isFullscreenLyrics && 'md:rounded-t-lg'}`}
          onMouseMove={handleFullscreenMouseMove}
          onMouseLeave={() => setShowFullscreenControls(true)}
        >
              {/* Blurred Background */}
              {currentSong.coverArt && (
                <div 
                  className="absolute inset-0 opacity-40 blur-[120px] scale-150 pointer-events-none"
                  style={{ 
                    backgroundImage: `url(${currentSong.coverArt})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center'
                  }}
                />
              )}
              
              <div className="relative z-10 flex flex-col flex-1 h-full overflow-hidden">
                {/* Floating Modern Header */}
                <div className={`absolute top-0 left-0 right-0 p-6 flex justify-between items-start z-20 pointer-events-none transition-all duration-500 ${isFullscreenLyrics && !showFullscreenControls ? '-translate-y-full opacity-0' : 'translate-y-0 opacity-100'}`}>
                  {/* Left Side: Close & Song Info */}
                  <div className="flex items-center gap-6 pointer-events-auto">
                    <button onClick={() => { setShowLyrics(false); setIsFullscreenLyrics(false); toggleVideoMode(false); }} className="w-12 h-12 flex items-center justify-center bg-black/40 hover:bg-black/60 backdrop-blur-xl border border-white/10 rounded-full transition-all text-white/70 hover:text-white hover:scale-105 shadow-2xl shrink-0">
                      <ChevronDown size={28} />
                    </button>
                    
                    <div className="hidden sm:flex items-center gap-4 bg-black/20 backdrop-blur-md p-2 pr-6 rounded-full border border-white/5 shadow-2xl">
                      <div className="w-12 h-12 rounded-full shadow-2xl overflow-hidden border border-white/10 shrink-0">
                        {currentSong.coverArt ? (
                          <img src={currentSong.coverArt} alt="Cover" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full bg-zinc-800 flex items-center justify-center">
                            <Music size={18} className="text-zinc-500" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-lg font-black tracking-tighter truncate max-w-[150px] md:max-w-[200px] text-white">{currentSong.title}</h2>
                        <p className="text-white/60 font-bold text-xs truncate">{currentSong.artist}</p>
                      </div>
                    </div>
                  </div>

                  {/* Center: Lyrics/Video Toggle & Show Timer */}
                  <div className="hidden lg:flex flex-col items-center pointer-events-auto absolute left-1/2 -translate-x-1/2 top-6 gap-2">
                    {activeShowId && showTimerVisible && (
                      <div className="flex items-center gap-4 bg-black/60 backdrop-blur-xl px-6 py-2 rounded-full border border-white/10 shadow-2xl">
                        <div className="flex items-center gap-2 text-[#29aae2]">
                          <Clock size={16} className={showTimerRunning ? "animate-pulse" : ""} />
                          <span className="font-mono font-bold text-lg tracking-wider">
                            {Math.floor(currentShowTime / 3600000).toString().padStart(2, '0')}:
                            {Math.floor((currentShowTime % 3600000) / 60000).toString().padStart(2, '0')}:
                            {Math.floor((currentShowTime % 60000) / 1000).toString().padStart(2, '0')}
                          </span>
                        </div>
                        <div className="w-px h-4 bg-white/20"></div>
                        <button 
                          onClick={() => {
                            if (showTimerRunning) {
                              setShowTimerRunning(false);
                              setShowTimerAccumulated(prev => prev + (Date.now() - (showTimerLastStart || Date.now())));
                            } else {
                              setShowTimerRunning(true);
                              setShowTimerLastStart(Date.now());
                            }
                          }}
                          className="text-white/70 hover:text-white transition-colors"
                        >
                          {showTimerRunning ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
                        </button>
                        <button 
                          onClick={() => {
                            // Finish show
                            const show = shows.find(s => s.id === activeShowId);
                            if (show) {
                              const historyEntry: ShowHistoryEntry = {
                                showId: show.id!,
                                showTitle: show.title,
                                startTime: showTimerLastStart || Date.now(),
                                endTime: Date.now(),
                                durationMs: currentShowTime,
                                playedSongs: Object.entries(playedSongsInShow).map(([songId, playCount]) => ({
                                  songId: Number(songId),
                                  playCount: playCount as number
                                }))
                              };
                              addShowHistory(historyEntry).then(loadShowHistory);
                            }
                            setActiveShowId(null);
                            setShowTimerVisible(false);
                            setShowTimerRunning(false);
                          }}
                          className="text-red-400 hover:text-red-300 transition-colors ml-2 font-bold text-sm"
                        >
                          Encerrar
                        </button>
                      </div>
                    )}
                    {currentSong.youtubeVideoId && (
                      <div className="flex bg-black/40 p-1.5 rounded-full border border-white/10 backdrop-blur-xl shadow-2xl">
                        <button 
                          onClick={() => toggleVideoMode(false)}
                          className={`px-6 py-2.5 rounded-full text-sm font-bold transition-all flex items-center gap-2 ${!showVideo ? 'bg-white text-black shadow-lg' : 'text-white/70 hover:text-white'}`}
                        >
                          <Mic2 size={16} /> Letra
                        </button>
                        <button 
                          onClick={() => toggleVideoMode(true)}
                          className={`px-6 py-2.5 rounded-full text-sm font-bold transition-all flex items-center gap-2 ${showVideo ? 'bg-white text-black shadow-lg' : 'text-white/70 hover:text-white'}`}
                        >
                          <Youtube size={16} /> Vídeo
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Right Side: Translation, Zoom & Refresh */}
                  <div className="flex items-center gap-4 pointer-events-auto">
                    {!showVideo && (
                      <div className="hidden md:flex bg-black/40 p-1.5 rounded-full border border-white/10 backdrop-blur-xl shadow-2xl">
                        <button 
                          onClick={() => setLyricsZoom(Math.max(0.5, lyricsZoom - 0.1))}
                          className="w-10 h-10 flex items-center justify-center text-white/70 hover:text-white transition-colors"
                          title="Diminuir Zoom"
                        >
                          <Minus size={18} />
                        </button>
                        <div className="w-px h-4 bg-white/20 self-center"></div>
                        <button 
                          onClick={() => setLyricsZoom(Math.min(2, lyricsZoom + 0.1))}
                          className="w-10 h-10 flex items-center justify-center text-white/70 hover:text-white transition-colors"
                          title="Aumentar Zoom"
                        >
                          <Plus size={18} />
                        </button>
                      </div>
                    )}
                    {!showVideo && currentSong.translation && (
                      <button 
                        onClick={() => setLyricsMode(lyricsMode === 'original' ? 'both' : 'original')}
                        className={`w-12 h-12 flex items-center justify-center rounded-full transition-all shadow-2xl ${lyricsMode === 'both' ? 'bg-white text-black' : 'bg-black/40 text-white/70 hover:text-white border border-white/10 backdrop-blur-xl'}`}
                        title={lyricsMode === 'both' ? "Ver apenas original" : "Ver tradução"}
                      >
                        <Languages size={20} />
                      </button>
                    )}
                    {!showVideo && (
                      <button onClick={() => handleGenerateLyrics(currentSong, true)} disabled={generatingLyricsIds.has(currentSong.id!)} className="w-12 h-12 flex items-center justify-center bg-black/40 hover:bg-black/60 backdrop-blur-xl border border-white/10 rounded-full transition-all text-white/70 hover:text-white hover:scale-105 disabled:opacity-50 shadow-2xl" title="Regerar Letra">
                        {generatingLyricsIds.has(currentSong.id!) ? <Loader2 className="animate-spin" size={20} /> : <RefreshCw size={20} />}
                      </button>
                    )}
                    <button 
                      onClick={() => setIsFullscreenLyrics(!isFullscreenLyrics)} 
                      className="w-12 h-12 flex items-center justify-center bg-black/40 hover:bg-black/60 backdrop-blur-xl border border-white/10 rounded-full transition-all text-white/70 hover:text-white hover:scale-105 shadow-2xl" 
                      title={isFullscreenLyrics ? "Sair da Tela Cheia" : "Tela Cheia"}
                    >
                      {isFullscreenLyrics ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
                    </button>
                  </div>
                </div>

                {/* Content Area */}
                <div className="flex-1 overflow-hidden flex relative">
                  <div className="flex-1 overflow-hidden flex flex-col relative">
                    {showVideo ? (
                    <div className="flex-1 flex flex-col bg-black">
                      {isFetchingVideo ? (
                        <div className="flex-1 flex flex-col items-center justify-center gap-4">
                          <Loader2 className="animate-spin text-[#29aae2]" size={48} />
                          <p className="text-zinc-400 font-bold animate-pulse">Buscando vídeo oficial...</p>
                        </div>
                      ) : currentSong.youtubeVideoId ? (
                        <div className="flex-1 w-full h-full relative bg-black group">
                          <div ref={playerContainerRef} className="absolute inset-0 w-full h-full"></div>
                          
                          {/* Video Overlay Controls (Optional, for better integration) */}
                          <div className="absolute bottom-0 left-0 right-0 p-8 bg-gradient-to-t from-black/80 to-transparent pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity">
                            <p className="text-white font-bold text-lg">{currentSong.title}</p>
                            <p className="text-zinc-300 text-sm">{currentSong.artist}</p>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-4 text-center max-w-md">
                          <div className="p-6 bg-white/5 rounded-full mb-4">
                            <Youtube size={48} className="text-zinc-600" />
                          </div>
                          <p className="text-xl font-bold text-white">Vídeo não encontrado</p>
                          <p className="text-zinc-400">Não conseguimos encontrar o vídeo oficial para esta música automaticamente.</p>
                          <button 
                            onClick={() => toggleVideoMode(false)}
                            className="mt-6 bg-white text-black px-8 py-3 rounded-full font-bold hover:scale-105 transition-transform"
                          >
                            Voltar para a letra
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div ref={lyricsContainerRef} className={`flex-1 overflow-y-auto overflow-x-hidden px-8 pt-[30vh] pb-[50vh] space-y-8 scroll-smooth custom-scrollbar ${isFullscreenLyrics && !showFullscreenControls ? 'no-scrollbar' : ''}`}>
                      {!currentSong.lyrics ? (
                        <div className="flex flex-col items-center justify-center h-full text-zinc-400">
                          <Mic2 size={64} className="mb-4 opacity-50" />
                          <p className="text-xl font-bold text-white mb-2">Você não tem a letra desta música</p>
                          <p>Clique em "Gerar Letra (IA)" para transcrever.</p>
                        </div>
                      ) : parsedLyrics.length > 0 ? (
                        <div className="max-w-4xl mx-auto space-y-10">
                          {parsedLyrics.map((lyric, index) => {
                            const isActive = index === activeLyricIndex;
                            return (
                              <div 
                                key={index} ref={isActive ? activeLyricRef : null}
                                onClick={() => { 
                              if (lyric.time >= 0) {
                                if (showVideo && youtubePlayerRef.current) {
                                  try {
                                    if (typeof youtubePlayerRef.current.seekTo === 'function') {
                                      youtubePlayerRef.current.seekTo(lyric.time, true);
                                    }
                                  } catch (err) {
                                    console.error("Error seeking YT:", err);
                                  }
                                }
                                if (audioRef.current) {
                                  try {
                                    audioRef.current.currentTime = lyric.time;
                                  } catch (err) {
                                    console.error("Error setting audio currentTime:", err);
                                  }
                                  setProgress(lyric.time);
                                }
                              }
                            }}
                                className={`font-black cursor-pointer transition-all duration-500 hover:text-white leading-tight break-words ${isActive ? 'text-white scale-[1.02] origin-left drop-shadow-2xl' : 'text-white/30 blur-[0.5px] hover:blur-none'} ${lyric.time === -1 ? 'text-white/20 cursor-default hover:text-white/20 hover:blur-[0.5px]' : ''}`}
                                style={{ 
                                  fontSize: `${(isFullscreenLyrics ? 4 : 2.5) * lyricsZoom}rem`,
                                  lineHeight: 1.1
                                }}
                              >
                                {lyricsMode === 'original' && (
                                  <div className="mb-4">{lyric.text || '♪'}</div>
                                )}
                                {lyricsMode === 'both' && (
                                  <>
                                    <div className="mb-2">{lyric.text || '♪'}</div>
                                    {lyric.translation && (
                                      <div 
                                        className={`font-bold ${isActive ? 'text-[#29aae2]' : 'text-white/20'}`}
                                        style={{ fontSize: `${(isFullscreenLyrics ? 2.5 : 1.5) * lyricsZoom}rem` }}
                                      >
                                        {lyric.translation}
                                      </div>
                                    )}
                                  </>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <pre className="whitespace-pre-wrap font-sans text-2xl leading-relaxed text-zinc-300 max-w-3xl mx-auto font-black break-words">{currentSong.lyrics}</pre>
                      )}
                    </div>
                  )}
                  </div>
                  {renderQueuePanel(true)}
                </div>
              </div>
        </div>
      )}

      {/* Global Side Queue (works in both main view and lyrics view) */}
    </main>
  </div>

      {/* Next Song Notification */}
      {showNextNotification && nextSong && !(isFullscreenLyrics && !showFullscreenControls) && (
        <div 
          className="fixed bottom-28 right-6 bg-zinc-900/95 backdrop-blur-xl border border-white/10 p-3 rounded-2xl shadow-2xl z-[100] flex items-center gap-4 animate-in slide-in-from-right-full duration-500 max-w-sm overflow-hidden group cursor-pointer hover:bg-zinc-800/95 transition-colors"
          onClick={() => playSong(nextSong)}
        >
          <div className="w-14 h-14 rounded-xl overflow-hidden flex-shrink-0 shadow-lg relative z-10">
            <img src={nextSong.coverArt || 'https://picsum.photos/seed/next/100'} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-colors"></div>
          </div>
          <div className="flex-1 min-w-0 relative z-10 py-1">
            <div className="flex items-center gap-2 text-[#29aae2] mb-0.5">
              <span className="text-[10px] font-black uppercase tracking-[0.2em]">A seguir</span>
            </div>
            <p className="text-white font-bold text-base truncate leading-tight">{nextSong.title}</p>
            <p className="text-zinc-400 text-sm truncate">{nextSong.artist}</p>
          </div>
          <button 
            onClick={(e) => {
              e.stopPropagation();
              setShowNextNotification(false);
              if (nextSong) setDismissedNotificationId(nextSong.id);
            }} 
            className="text-zinc-500 hover:text-white transition-colors p-2 relative z-10 rounded-full hover:bg-white/10 shrink-0 mr-1"
          >
            <X size={18} />
          </button>
          
          {/* Progress Bar */}
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/5">
            <div 
              className="h-full bg-[#29aae2] transition-all duration-1000 ease-linear"
              style={{ width: `${Math.max(0, Math.min(100, ((10 - (duration - progress)) / 10) * 100))}%` }}
            />
          </div>
        </div>
      )}

      {/* --- PLAYER BAR (Desktop & Mobile) --- */}
      <footer 
        className={`fixed left-0 right-0 flex items-center justify-between transition-all duration-500 ease-in-out
          ${showLyrics && isFullscreenLyrics ? 'bottom-0 z-[110] bg-gradient-to-t from-black/90 via-black/60 to-transparent border-transparent px-8 h-32' : 'bottom-0 bg-black/80 backdrop-blur-2xl border-t border-white/5 px-4 md:px-6 h-24 md:h-28 z-40'}
          ${isPlayerVisible && (!(showLyrics && isFullscreenLyrics) || showFullscreenControls) ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0 pointer-events-none'}
        `}
        onMouseEnter={() => { if (showLyrics && isFullscreenLyrics) setShowFullscreenControls(true); }}
      >
        {/* Left: Track Info */}
        <div 
          className="flex-1 md:w-[30%] flex items-center gap-3 md:gap-4 overflow-hidden pr-2 cursor-pointer"
          onClick={() => {
            if (currentSong) {
              setIsExpandedPlayer(true);
            }
          }}
        >
          {currentSong ? (
            <>
              <div className="w-12 h-12 md:w-16 md:h-16 bg-zinc-800 rounded-lg flex items-center justify-center flex-shrink-0 shadow-2xl group relative overflow-hidden">
                {currentSong.coverArt ? (
                  <img src={currentSong.coverArt} alt="Cover" className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                ) : (
                  <Music size={24} className="text-zinc-500" />
                )}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <ChevronUp size={20} className="text-white" />
                </div>
              </div>
              <div className="overflow-hidden flex-1">
                <p className="text-white text-sm md:text-base font-black truncate hover:underline leading-tight">{currentSong.title}</p>
                <p className="text-[10px] md:text-sm text-zinc-400 font-bold truncate hover:text-white transition-colors">{currentSong.artist}</p>
              </div>
              <button className="text-zinc-400 hover:text-[#29aae2] ml-2 hidden md:block transition-colors" onClick={(e) => e.stopPropagation()}><Heart size={18} /></button>
            </>
          ) : (
            <div className="text-zinc-500 text-sm font-bold">Nenhuma música</div>
          )}
        </div>

        {/* Center: Controls & Progress */}
        <div className="flex-shrink-0 md:flex-1 md:max-w-[722px] flex flex-row md:flex-col items-center justify-end md:justify-center gap-3 md:gap-2">
          {activeShowId && showTimerVisible && (
            <div className="hidden md:flex items-center gap-2 text-[#29aae2] bg-black/40 px-3 py-1 rounded-full border border-white/10 absolute top-2 right-4">
              <Clock size={12} className={showTimerRunning ? "animate-pulse" : ""} />
              <span className="font-mono font-bold text-xs tracking-wider">
                {Math.floor(currentShowTime / 3600000).toString().padStart(2, '0')}:
                {Math.floor((currentShowTime % 3600000) / 60000).toString().padStart(2, '0')}:
                {Math.floor((currentShowTime % 60000) / 1000).toString().padStart(2, '0')}
              </span>
            </div>
          )}
          {playbackError && (
            <button 
              onClick={() => {
                setPlaybackError(false);
                if (audioRef.current) {
                  audioRef.current.play().then(() => {
                    setPlaybackError(false);
                    setIsPlaying(true);
                  }).catch(e => {
                    console.error("Manual play failed", e);
                    setPlaybackError(true);
                  });
                }
              }}
              className="fixed bottom-32 left-1/2 -translate-x-1/2 bg-white text-black px-8 py-4 rounded-full font-black shadow-2xl animate-bounce z-50"
            >
              Toque para iniciar
            </button>
          )}
          <div className="flex items-center gap-4 md:gap-8">
            <button 
              onClick={() => setIsShuffle(!isShuffle)} 
              className={`transition-all hover:scale-110 hidden md:block ${isShuffle ? 'text-[#29aae2]' : 'text-zinc-400 hover:text-white'}`}
            >
              <Shuffle size={18} />
            </button>
            <button onClick={playPrev} disabled={!currentSong} className="text-zinc-400 hover:text-white transition-all hover:scale-110 disabled:opacity-30 hidden md:block"><SkipBack size={24} fill="currentColor" /></button>
            <button onClick={togglePlay} disabled={!currentSong} className="w-12 h-12 md:w-14 md:h-14 flex items-center justify-center bg-white text-black rounded-full hover:scale-110 active:scale-95 transition-all disabled:opacity-50 shadow-2xl">
              {isPlaying ? <Pause size={28} fill="currentColor" /> : <Play size={28} className="ml-1" fill="currentColor" />}
            </button>
            <button onClick={playNext} disabled={!currentSong} className="text-zinc-400 hover:text-white transition-all hover:scale-110 disabled:opacity-30"><SkipForward size={24} fill="currentColor" /></button>
            <button 
              onClick={() => setRepeatMode(repeatMode === 'off' ? 'all' : repeatMode === 'all' ? 'one' : 'off')} 
              className={`transition-all hover:scale-110 hidden md:block relative ${repeatMode !== 'off' ? 'text-[#29aae2]' : 'text-zinc-400 hover:text-white'}`}
            >
              <Repeat size={18} />
              {repeatMode === 'one' && <span className="absolute -top-1.5 -right-1.5 text-[8px] font-black bg-[#29aae2] text-white w-4 h-4 rounded-full flex items-center justify-center border-2 border-black">1</span>}
            </button>
          </div>
          
          {/* Progress Bar (Desktop Only) */}
          <div className="hidden md:flex w-full items-center gap-3">
            <span className="text-[10px] font-bold text-zinc-500 min-w-[40px] text-right tabular-nums">{formatTime(progress)}</span>
            <ProgressBar 
              value={progress} 
              max={duration} 
              onChange={handleProgressChange} 
              onInteraction={() => setLastActiveTime(Date.now())}
            />
            <span className="text-[10px] font-bold text-zinc-500 min-w-[40px] tabular-nums">{formatTime(duration)}</span>
          </div>
        </div>

        {/* Right: Secondary Controls (Desktop Only) */}
        <div className="hidden md:flex w-[30%] min-w-[220px] items-center justify-end gap-3">
          {currentSong?.youtubeVideoId && (
            <button 
              onClick={() => {
                if (!showLyrics) setShowLyrics(true);
                toggleVideoMode(!showVideo);
              }} 
              className={`transition-all p-2 rounded-full hover:bg-white/5 ${showVideo ? 'text-[#29aae2] bg-[#29aae2]/10 shadow-[0_0_15px_rgba(41,170,226,0.3)]' : 'text-zinc-400 hover:text-white'}`} 
              title={showVideo ? "Ver Letra" : "Ver Vídeo"}
            >
              <Youtube size={20} className={showVideo ? "animate-pulse" : ""} />
            </button>
          )}
          <button 
            onClick={() => {
              if (showVideo) toggleVideoMode(false);
              setShowLyrics(!showLyrics);
            }} 
            className={`transition-all p-2 rounded-full hover:bg-white/5 ${showLyrics && !showVideo ? 'text-[#29aae2] bg-[#29aae2]/10 shadow-[0_0_15px_rgba(41,170,226,0.3)]' : 'text-zinc-400 hover:text-white'}`} 
            title="Letra"
          >
            <Mic2 size={20} />
          </button>
          <button onClick={() => setShowQueue(!showQueue)} className={`transition-colors p-2 rounded-full hover:bg-white/5 ${showQueue ? 'text-[#29aae2]' : 'text-zinc-400 hover:text-white'}`} title="Fila"><ListMusic size={20} /></button>
          
          <div className="flex items-center gap-2 w-28 group ml-2">
            <button onClick={toggleMute} className="text-zinc-400 hover:text-white transition-colors">
              {volume === 0 ? <VolumeX size={18} /> : volume < 0.5 ? <Volume1 size={18} /> : <Volume2 size={18} />}
            </button>
            <ProgressBar 
              value={volume} 
              max={1} 
              onChange={handleVolumeChange} 
              onInteraction={() => setLastActiveTime(Date.now())}
            />
          </div>
        </div>
      </footer>

      {/* Expanded Player (Mobile & Desktop) */}
      {isExpandedPlayer && currentSong && (
        <div className="fixed inset-0 bg-zinc-900 z-[60] flex flex-col animate-in slide-in-from-bottom-full duration-500 overflow-hidden">
          {/* Dynamic Blurred Background */}
          {currentSong.coverArt && (
            <div 
              className="absolute inset-0 opacity-30 blur-[100px] scale-150 pointer-events-none z-0"
              style={{ 
                backgroundImage: `url(${currentSong.coverArt})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center'
              }}
            />
          )}
          
          {/* Header */}
          <div className="relative z-10 flex justify-between items-center p-4 md:p-6 shrink-0">
            <button onClick={() => setIsExpandedPlayer(false)} className="p-2 text-white/70 hover:text-white transition-colors">
              <ChevronDown size={32} />
            </button>
            <div className="flex flex-col items-center">
              {activeShowId && showTimerVisible ? (
                <div className="flex items-center gap-2 text-[#29aae2] bg-black/40 px-4 py-1 rounded-full border border-white/10">
                  <Clock size={14} className={showTimerRunning ? "animate-pulse" : ""} />
                  <span className="font-mono font-bold text-sm tracking-wider">
                    {Math.floor(currentShowTime / 3600000).toString().padStart(2, '0')}:
                    {Math.floor((currentShowTime % 3600000) / 60000).toString().padStart(2, '0')}:
                    {Math.floor((currentShowTime % 60000) / 1000).toString().padStart(2, '0')}
                  </span>
                </div>
              ) : (
                <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/50 mb-1">Tocando da Biblioteca</span>
              )}
              <span className="text-xs font-bold text-white truncate max-w-[200px] mt-1">{currentSong.title}</span>
            </div>
            <div className="w-12"></div>
          </div>

          {/* Main Content Area (Split on Desktop) */}
          <div className="relative z-10 flex-1 flex flex-col lg:flex-row px-6 md:px-12 lg:px-24 py-4 md:py-8 gap-8 lg:gap-16 overflow-y-auto">
            
            {/* Left Side: Cover & Basic Info & Controls (Mobile: Top, Desktop: Left) */}
            <div className="flex-1 flex flex-col justify-center max-w-2xl mx-auto lg:mx-0 w-full shrink-0 min-h-min pb-8 lg:pb-0">
              {/* Cover Art */}
              <div 
                className="w-full max-w-[300px] md:max-w-[400px] lg:max-w-[450px] aspect-square mx-auto bg-zinc-800 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] mb-6 lg:mb-8 flex items-center justify-center overflow-hidden group relative shrink-0"
              >
                {currentSong.coverArt ? (
                  <img src={currentSong.coverArt} alt="Cover" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                ) : (
                  <Music size={120} className="text-zinc-600" />
                )}
              </div>

              {/* Info & Like */}
              <div className="flex justify-between items-end mb-6">
                <div className="overflow-hidden">
                  <h2 className="text-3xl md:text-4xl lg:text-5xl font-black text-white truncate mb-2 tracking-tighter">{currentSong.title}</h2>
                  <p className="text-xl md:text-2xl text-white/60 font-medium truncate">{currentSong.artist}</p>
                </div>
                <button className="text-white/60 hover:text-[#29aae2] transition-colors p-2">
                  <Heart size={32} />
                </button>
              </div>

              {/* Progress */}
              <div className="mb-6">
                <ProgressBar 
                  value={progress} 
                  max={duration} 
                  onChange={handleProgressChange} 
                  onInteraction={() => setLastActiveTime(Date.now())}
                />
                <div className="flex justify-between text-xs font-bold text-white/40 mt-3 tracking-wider">
                  <span>{formatTime(progress)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>

              {/* Controls */}
              <div className="flex justify-between items-center px-2">
                <button 
                  onClick={() => setIsShuffle(!isShuffle)} 
                  className={`transition-colors ${isShuffle ? 'text-[#29aae2]' : 'text-white/40 hover:text-white'}`}
                >
                  <Shuffle size={24} />
                </button>
                <div className="flex items-center gap-6 md:gap-10">
                  <button onClick={playPrev} className="text-white/80 hover:text-white transition-colors active:scale-90"><SkipBack className="w-8 h-8 md:w-10 md:h-10" fill="currentColor" /></button>
                  <button onClick={togglePlay} className="w-16 h-16 md:w-20 md:h-20 bg-white text-black rounded-full flex items-center justify-center hover:scale-105 active:scale-95 transition-all shadow-2xl">
                    {isPlaying ? <Pause className="w-7 h-7 md:w-9 md:h-9" fill="currentColor" /> : <Play className="w-7 h-7 md:w-9 md:h-9 ml-1" fill="currentColor" />}
                  </button>
                  <button onClick={playNext} className="text-white/80 hover:text-white transition-colors active:scale-90"><SkipForward className="w-8 h-8 md:w-10 md:h-10" fill="currentColor" /></button>
                </div>
                <button 
                  onClick={() => setRepeatMode(repeatMode === 'off' ? 'all' : repeatMode === 'all' ? 'one' : 'off')} 
                  className={`relative transition-colors ${repeatMode !== 'off' ? 'text-[#29aae2]' : 'text-white/40 hover:text-white'}`}
                >
                  <Repeat size={24} />
                  {repeatMode === 'one' && <span className="absolute -top-1 -right-1 text-[10px] font-black bg-[#29aae2] text-black w-4 h-4 rounded-full flex items-center justify-center">1</span>}
                </button>
              </div>
            </div>

            {/* Right Side: Lyrics (Mobile: Bottom Card, Desktop: Right Panel) */}
            <div className="flex-1 flex flex-col h-full min-h-[400px] lg:min-h-0">
              <div className="bg-black/20 backdrop-blur-xl rounded-3xl p-6 lg:p-10 flex-1 flex flex-col relative overflow-hidden shadow-2xl border border-white/10">
                <div className="flex justify-between items-center mb-8 z-10">
                  <div className="flex items-center gap-4">
                    <h3 className="text-2xl font-black text-white tracking-tight">Letra</h3>
                    {currentSong.translation && (
                      <button 
                        onClick={() => setLyricsMode(lyricsMode === 'original' ? 'both' : 'original')}
                        className={`w-10 h-10 flex items-center justify-center rounded-full transition-all ${lyricsMode === 'both' ? 'bg-white text-black shadow-lg' : 'bg-black/40 text-zinc-400 hover:text-white border border-white/10'}`}
                        title={lyricsMode === 'both' ? "Ver apenas original" : "Ver tradução"}
                      >
                        <Languages size={18} />
                      </button>
                    )}
                  </div>
                  <div className="flex gap-3">
                    <button 
                      onClick={() => { setIsExpandedPlayer(false); setShowLyrics(true); }}
                      className="flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white py-2 px-5 rounded-full text-sm font-bold transition-all hover:scale-105 active:scale-95 border border-white/10"
                    >
                      <Maximize2 size={18} />
                      <span className="hidden sm:inline">Expandir</span>
                    </button>
                    <button onClick={() => handleGenerateLyrics(currentSong, true)} disabled={generatingLyricsIds.has(currentSong.id!)} className="p-2.5 bg-white/10 hover:bg-white/20 text-white rounded-full transition-all hover:rotate-180 duration-500 border border-white/10">
                      {generatingLyricsIds.has(currentSong.id!) ? <Loader2 className="animate-spin" size={20} /> : <RefreshCw size={20} />}
                    </button>
                  </div>
                </div>
                
                <div ref={expandedLyricsContainerRef} className="flex-1 overflow-y-auto overflow-x-hidden space-y-8 z-10 scroll-smooth pr-4 custom-scrollbar pb-10">
                  {!currentSong.lyrics ? (
                    <div className="flex flex-col items-center justify-center h-full text-white/40 py-10 text-center">
                      <Mic2 size={64} className="mb-6 opacity-20" />
                      <p className="text-xl font-bold mb-6 max-w-[200px]">A letra ainda não foi carregada.</p>
                      <button onClick={() => handleGenerateLyrics(currentSong)} className="bg-white text-black px-8 py-4 rounded-full font-black hover:scale-105 active:scale-95 transition-all shadow-xl">Carregar Letra</button>
                    </div>
                  ) : parsedLyrics.length > 0 ? (
                    parsedLyrics.map((lyric, index) => {
                      const isActive = index === activeLyricIndex;
                      return (
                        <div 
                          key={index} ref={isActive ? expandedActiveLyricRef : null}
                          onClick={() => { 
                            if (lyric.time >= 0) {
                              if (showVideo && youtubePlayerRef.current) {
                                try {
                                  if (typeof youtubePlayerRef.current.seekTo === 'function') {
                                    youtubePlayerRef.current.seekTo(lyric.time, true);
                                  }
                                } catch (err) {
                                  console.error("Error seeking YT:", err);
                                }
                              }
                              if (audioRef.current) {
                                try {
                                  audioRef.current.currentTime = lyric.time;
                                } catch (err) {
                                  console.error("Error setting audio currentTime:", err);
                                }
                                setProgress(lyric.time);
                              }
                            }
                          }}
                          className={`text-3xl md:text-4xl font-black cursor-pointer transition-all duration-500 leading-tight tracking-tighter break-words ${isActive ? 'text-white' : 'text-white/30 hover:text-white/60'} ${lyric.time === -1 ? 'text-lg text-white/20 cursor-default' : ''}`}
                        >
                          {lyricsMode === 'original' && (
                            <div className="mb-2">{lyric.text || '♪'}</div>
                          )}
                          {lyricsMode === 'both' && (
                            <>
                              <div className="mb-2">{lyric.text || '♪'}</div>
                              {lyric.translation && (
                                <div className={`text-xl md:text-2xl font-bold tracking-tight ${isActive ? 'text-[#29aae2]' : 'text-white/20'}`}>
                                  {lyric.translation}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <div className="flex items-center justify-center h-full text-white/20 font-bold text-xl animate-pulse">Processando letra...</div>
                  )}
                </div>
                
                {/* Background Glow */}
                <div className="absolute -bottom-20 -right-20 w-80 h-80 bg-[#29aae2]/20 blur-[120px] rounded-full pointer-events-none"></div>
              </div>
            </div>

          </div>
        </div>
      )}

      <audio ref={audioRef} onTimeUpdate={handleTimeUpdate} onEnded={handleEnded} className="hidden" />
      
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileUpload} 
        accept="audio/*" 
        multiple 
        className="hidden" 
      />
      <input 
        type="file" 
        ref={playlistCoverInputRef} 
        onChange={handlePlaylistCoverChange} 
        accept="image/*" 
        className="hidden" 
      />
    </div>
  );
}
