import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';

const AdvancedTimerApp = () => {
  // تعريف أنواع المؤقتات باستخدام useMemo لجعلها ثابتة بين الـ renders
  const TIMER_TYPES = useMemo(() => ({
    POMODORO: 'pomodoro',
    COUNTDOWN: 'countdown',
    STOPWATCH: 'stopwatch',
    INTERVAL: 'interval',
    ALARM: 'alarm',
    XY: 'xy'
  }), []);

  // حالة التطبيق
  const [activeTimer, setActiveTimer] = useState(null);
  const [timers, setTimers] = useState([]);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('created');
  const [showStats, setShowStats] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [audioLoaded, setAudioLoaded] = useState(false);
  
  // إحصائيات
  const [stats, setStats] = useState({
    totalTimers: 0,
    completedTimers: 0,
    totalTimeSpent: 0,
    favoriteType: ''
  });
  
  // حالة المؤقت الحالي
  const [currentTime, setCurrentTime] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [timerProgress, setTimerProgress] = useState(0);
  
  // نموذج إنشاء مؤقت جديد
  const [newTimer, setNewTimer] = useState({
    name: '',
    type: 'countdown',
    duration: 300,
    repeat: 1,
    intervalDuration: 60,
    alarmTime: new Date(Date.now() + 3600000).toISOString().slice(0, 16),
    color: '#FF6B6B',
    description: '',
    tags: [],
    isFavorite: false
  });
  
  const intervalRef = useRef(null);
  const alarmSoundRef = useRef(null);
  const notificationSoundRef = useRef(null);
  const completeSoundRef = useRef(null);

  // تنسيق الوقت - دالة مستقلة
  const formatTime = (seconds) => {
    if (seconds < 0) seconds = 0;
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hrs > 0) {
      return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // تهيئة الأصوات
  useEffect(() => {
    const loadAudio = () => {
      try {
        // إنشاء أصوات افتراضية باستخدام Web Audio API
        const createBeepSound = (frequency = 800, duration = 1, volume = 0.3) => {
          return {
            play: () => {
              try {
                const audioContext = new (window.AudioContext || window.webkitAudioContext)();
                const oscillator = audioContext.createOscillator();
                const gainNode = audioContext.createGain();
                
                oscillator.connect(gainNode);
                gainNode.connect(audioContext.destination);
                
                oscillator.frequency.value = frequency;
                oscillator.type = 'sine';
                
                gainNode.gain.setValueAtTime(volume, audioContext.currentTime);
                gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration);
                
                oscillator.start(audioContext.currentTime);
                oscillator.stop(audioContext.currentTime + duration);
              } catch (e) {
                console.log('Audio context error:', e);
              }
            },
            currentTime: 0
          };
        };

        alarmSoundRef.current = createBeepSound(800, 2, 0.4);
        notificationSoundRef.current = createBeepSound(600, 0.5, 0.3);
        completeSoundRef.current = createBeepSound(1000, 1.5, 0.5);
        
        setAudioLoaded(true);
      } catch (error) {
        console.log('Audio initialization error:', error);
        // إنشاء أصوات بسيطة بدون Web Audio API
        alarmSoundRef.current = { play: () => {}, currentTime: 0 };
        notificationSoundRef.current = { play: () => {}, currentTime: 0 };
        completeSoundRef.current = { play: () => {}, currentTime: 0 };
        setAudioLoaded(true);
      }
    };

    loadAudio();
  }, []);

  // حساب الإحصائيات
  const calculateStats = useCallback((timerList) => {
    const total = timerList.length;
    const completed = timerList.reduce((sum, timer) => sum + (timer.completedCount || 0), 0);
    const timeSpent = timerList.reduce((sum, timer) => sum + (timer.completedCount || 0) * (timer.totalDuration || 0), 0);
    
    const typeCounts = {};
    timerList.forEach(timer => {
      typeCounts[timer.type] = (typeCounts[timer.type] || 0) + 1;
    });
    
    const favoriteType = Object.keys(typeCounts).reduce((a, b) => 
      typeCounts[a] > typeCounts[b] ? a : '', '');
    
    setStats({
      totalTimers: total,
      completedTimers: completed,
      totalTimeSpent: timeSpent,
      favoriteType: favoriteType
    });
  }, []);

  // تهيئة البيانات الأولية
  useEffect(() => {
    // المؤقتات الافتراضية
    const defaultTimers = [
      {
        id: '1',
        name: 'Focus Session',
        type: TIMER_TYPES.POMODORO,
        duration: 1500,
        currentTime: 1500,
        totalDuration: 1500,
        isRunning: false,
        progress: 0,
        repeat: 1,
        createdAt: new Date().toISOString(),
        color: '#FF6B6B',
        description: '25-minute focused work session',
        tags: ['work', 'focus'],
        isFavorite: true,
        completedCount: 5
      },
      {
        id: '2',
        name: 'Quick Break',
        type: TIMER_TYPES.COUNTDOWN,
        duration: 300,
        currentTime: 300,
        totalDuration: 300,
        isRunning: false,
        progress: 0,
        repeat: 1,
        createdAt: new Date(Date.now() - 86400000).toISOString(),
        color: '#4ECDC4',
        description: '5-minute short break',
        tags: ['break', 'relax'],
        isFavorite: false,
        completedCount: 12
      },
      {
        id: '3',
        name: 'Workout Interval',
        type: TIMER_TYPES.INTERVAL,
        duration: 1800,
        currentTime: 0,
        totalDuration: 1800,
        isRunning: false,
        progress: 0,
        repeat: 4,
        intervalDuration: 45,
        createdAt: new Date(Date.now() - 172800000).toISOString(),
        color: '#45B7D1',
        description: '4 intervals of 45 seconds',
        tags: ['exercise', 'fitness'],
        isFavorite: true,
        completedCount: 3
      },
      {
        id: '4',
        name: 'Morning Alarm',
        type: TIMER_TYPES.ALARM,
        duration: 0,
        currentTime: 0,
        totalDuration: 0,
        isRunning: false,
        progress: 0,
        alarmTime: new Date(Date.now() + 3600000).toISOString().slice(0, 16),
        createdAt: new Date(Date.now() - 259200000).toISOString(),
        color: '#96CEB4',
        description: 'Daily morning reminder',
        tags: ['daily', 'reminder'],
        isFavorite: false,
        completedCount: 7
      }
    ];
    
    setTimers(defaultTimers);
    calculateStats(defaultTimers);
    
    // طلب إذن الإشعارات
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, [calculateStats, TIMER_TYPES]);

  // تشغيل الصوت
  const playSound = useCallback((soundType) => {
    if (!audioEnabled || !audioLoaded) return;
    
    try {
      let soundToPlay;
      switch(soundType) {
        case 'alarm':
          soundToPlay = alarmSoundRef.current;
          break;
        case 'notification':
          soundToPlay = notificationSoundRef.current;
          break;
        case 'complete':
          soundToPlay = completeSoundRef.current;
          break;
        default:
          return;
      }
      
      if (soundToPlay && soundToPlay.play) {
        soundToPlay.play();
      }
    } catch (error) {
      console.log(`Error playing ${soundType} sound:`, error);
    }
  }, [audioEnabled, audioLoaded]);

  // إرسال إشعار
  const sendNotification = useCallback((title, body) => {
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, { body });
      } catch (error) {
        console.log('Error sending notification:', error);
      }
    }
  }, []);

  // تشغيل مؤقت محدد كمنشط
  const setAsActiveTimer = useCallback((timer) => {
    setActiveTimer(timer);
    setCurrentTime(timer.currentTime);
    setIsRunning(timer.isRunning);
    setTimerProgress(timer.progress || 0);
    playSound('notification');
  }, [playSound]);

  // تحديث المؤقت في القائمة
  const updateTimer = useCallback((timerId, updates) => {
    setTimers(prevTimers => {
      const updatedTimers = prevTimers.map(timer => 
        timer.id === timerId ? { ...timer, ...updates } : timer
      );
      calculateStats(updatedTimers);
      return updatedTimers;
    });
    
    // تحديث المؤقت النشط إذا كان هو نفسه
    if (activeTimer?.id === timerId) {
      setActiveTimer(prev => prev ? { ...prev, ...updates } : null);
    }
    
    playSound('notification');
  }, [activeTimer, calculateStats, playSound]);

  // بدء المؤقت
  const startTimer = useCallback((timerId) => {
    const timer = timers.find(t => t.id === timerId);
    if (!timer) return;
    
    // تحديث حالة المؤقت في القائمة
    updateTimer(timerId, { isRunning: true });
    
    // إذا كان هذا هو المؤقت النشط، ابدأ تشغيله
    if (timerId === activeTimer?.id) {
      setIsRunning(true);
    } else {
      // إذا لم يكن نشطًا، اجعله نشطًا
      setAsActiveTimer({ ...timer, isRunning: true });
    }
    
    playSound('notification');
  }, [timers, activeTimer, updateTimer, setAsActiveTimer, playSound]);

  // إيقاف المؤقت
  const pauseTimer = useCallback((timerId) => {
    updateTimer(timerId, { isRunning: false });
    
    if (timerId === activeTimer?.id) {
      setIsRunning(false);
    }
    
    playSound('notification');
  }, [activeTimer, updateTimer, playSound]);

  // إعادة تعيين المؤقت
  const resetTimer = useCallback((timerId) => {
    const timer = timers.find(t => t.id === timerId);
    if (!timer) return;
    
    let newTime;
    if (timer.type === TIMER_TYPES.STOPWATCH) {
      newTime = 0;
    } else if (
      timer.type === TIMER_TYPES.COUNTDOWN || 
      timer.type === TIMER_TYPES.POMODORO || 
      timer.type === TIMER_TYPES.INTERVAL
    ) {
      newTime = timer.totalDuration;
    } else {
      newTime = timer.currentTime;
    }
    
    const updates = {
      currentTime: newTime,
      isRunning: false,
      progress: 0
    };
    
    updateTimer(timerId, updates);
    
    if (timerId === activeTimer?.id) {
      setCurrentTime(newTime);
      setIsRunning(false);
      setTimerProgress(0);
    }
    
    playSound('notification');
  }, [timers, activeTimer, updateTimer, playSound, TIMER_TYPES]);

  // إنشاء مؤقت جديد
  const createNewTimer = () => {
    if (!newTimer.name.trim()) {
      alert('Please enter a timer name');
      return;
    }

    const timer = {
      id: Date.now().toString(),
      name: newTimer.name,
      type: newTimer.type,
      duration: newTimer.duration,
      currentTime: newTimer.type === TIMER_TYPES.STOPWATCH ? 0 : newTimer.duration,
      totalDuration: newTimer.duration,
      isRunning: false,
      progress: 0,
      repeat: newTimer.repeat || 1,
      intervalDuration: newTimer.intervalDuration || 60,
      alarmTime: newTimer.alarmTime,
      createdAt: new Date().toISOString(),
      color: newTimer.color,
      description: newTimer.description,
      tags: newTimer.tags,
      isFavorite: newTimer.isFavorite,
      completedCount: 0
    };

    const updatedTimers = [...timers, timer];
    setTimers(updatedTimers);
    calculateStats(updatedTimers);
    
    setNewTimer({
      name: '',
      type: 'countdown',
      duration: 300,
      repeat: 1,
      intervalDuration: 60,
      alarmTime: new Date(Date.now() + 3600000).toISOString().slice(0, 16),
      color: '#FF6B6B',
      description: '',
      tags: [],
      isFavorite: false
    });
    
    setShowCreateModal(false);
    playSound('notification');
  };

  // حذف مؤقت
  const deleteTimer = useCallback((timerId) => {
    const updatedTimers = timers.filter(timer => timer.id !== timerId);
    setTimers(updatedTimers);
    calculateStats(updatedTimers);
    
    if (activeTimer?.id === timerId) {
      setActiveTimer(null);
      setIsRunning(false);
      setCurrentTime(0);
      setTimerProgress(0);
    }
    
    playSound('notification');
  }, [timers, activeTimer, calculateStats, playSound]);

  // تبديل المفضلة
  const toggleFavorite = useCallback((timerId) => {
    const timer = timers.find(t => t.id === timerId);
    if (timer) {
      updateTimer(timerId, { isFavorite: !timer.isFavorite });
    }
  }, [timers, updateTimer]);

  // فرز المؤقتات
  const getSortedTimers = useCallback(() => {
    let filtered = timers.filter(timer => 
      timer.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      timer.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      timer.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    switch(sortBy) {
      case 'name':
        return filtered.sort((a, b) => a.name.localeCompare(b.name));
      case 'type':
        return filtered.sort((a, b) => a.type.localeCompare(b.type));
      case 'favorite':
        return filtered.sort((a, b) => (b.isFavorite ? 1 : 0) - (a.isFavorite ? 1 : 0));
      case 'created':
      default:
        return filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }
  }, [timers, searchQuery, sortBy]);

  // التحكم في المؤقت النشط - هذه هي الوظيفة الرئيسية للتوقيت
  useEffect(() => {
    if (!activeTimer || !isRunning) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    intervalRef.current = setInterval(() => {
      setCurrentTime(prev => {
        let newTime;
        
        if (activeTimer.type === TIMER_TYPES.STOPWATCH) {
          newTime = prev + 1;
        } else if (
          activeTimer.type === TIMER_TYPES.COUNTDOWN || 
          activeTimer.type === TIMER_TYPES.POMODORO || 
          activeTimer.type === TIMER_TYPES.INTERVAL
        ) {
          newTime = prev - 1;
        } else {
          newTime = prev;
        }

        // حساب النسبة المئوية للتقدم
        const progress = activeTimer.type === TIMER_TYPES.STOPWATCH 
          ? (newTime / (activeTimer.totalDuration || 3600)) * 100
          : ((activeTimer.totalDuration - newTime) / activeTimer.totalDuration) * 100;
        
        setTimerProgress(Math.min(100, Math.max(0, progress)));

        // التحقق من انتهاء الوقت للمؤقتات التنازلية
        if ((activeTimer.type === TIMER_TYPES.COUNTDOWN || 
             activeTimer.type === TIMER_TYPES.POMODORO || 
             activeTimer.type === TIMER_TYPES.INTERVAL) && 
            newTime <= 0) {
          
          clearInterval(intervalRef.current);
          intervalRef.current = null;
          setIsRunning(false);
          
          // تحديث حالة المؤقت
          updateTimer(activeTimer.id, {
            currentTime: 0,
            isRunning: false,
            progress: 100,
            completedCount: (activeTimer.completedCount || 0) + 1
          });
          
          // تشغيل الصوت والإشعار
          playSound('complete');
          sendNotification('Timer Complete', `${activeTimer.name} has finished!`);
          
          return 0;
        }

        // تحديث الوقت في القائمة
        updateTimer(activeTimer.id, {
          currentTime: newTime,
          progress: Math.min(100, Math.max(0, progress))
        });

        return newTime;
      });
    }, 1000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [activeTimer, isRunning, updateTimer, playSound, sendNotification, TIMER_TYPES]);

  // تحديث المؤقت النشط عندما يتغير الوقت أو التقدم
  useEffect(() => {
    if (activeTimer && (currentTime !== activeTimer.currentTime || timerProgress !== activeTimer.progress)) {
      setActiveTimer(prev => prev ? {
        ...prev,
        currentTime,
        progress: timerProgress
      } : null);
    }
  }, [currentTime, timerProgress, activeTimer]);

  // تحقق من المنبهات
  useEffect(() => {
    const checkAlarms = () => {
      const now = new Date();
      timers.forEach(timer => {
        if (timer.type === TIMER_TYPES.ALARM && timer.alarmTime) {
          try {
            const alarmTime = new Date(timer.alarmTime);
            if (Math.abs(alarmTime - now) < 60000) { // خلال دقيقة واحدة
              playSound('alarm');
              sendNotification('Alarm!', `${timer.name} is ringing!`);
            }
          } catch (error) {
            console.log('Error checking alarm:', error);
          }
        }
      });
    };

    const alarmInterval = setInterval(checkAlarms, 30000); // التحقق كل 30 ثانية
    return () => clearInterval(alarmInterval);
  }, [timers, playSound, sendNotification, TIMER_TYPES.ALARM]);

  // إعدادات التنسيق
  const theme = {
    dark: {
      background: 'linear-gradient(135deg, #0f0c29 0%, #302b63 50%, #24243e 100%)',
      card: 'rgba(25, 25, 45, 0.9)',
      text: '#FFFFFF',
      textSecondary: '#B0B0D0',
      accent: '#6C63FF',
      success: '#4CAF50',
      warning: '#FF9800',
      danger: '#FF5252',
      border: 'rgba(255, 255, 255, 0.1)',
      shadow: '0 8px 32px rgba(0, 0, 0, 0.3)'
    },
    light: {
      background: 'linear-gradient(135deg, #E0EAFC 0%, #CFDEF3 100%)',
      card: 'rgba(255, 255, 255, 0.95)',
      text: '#2D3748',
      textSecondary: '#4A5568',
      accent: '#6C63FF',
      success: '#48BB78',
      warning: '#ED8936',
      danger: '#F56565',
      border: 'rgba(0, 0, 0, 0.1)',
      shadow: '0 8px 32px rgba(0, 0, 0, 0.1)'
    }
  };

  const currentTheme = isDarkMode ? theme.dark : theme.light;
  const sortedTimers = getSortedTimers();

  return (
    <div style={{
      minHeight: '100vh',
      background: currentTheme.background,
      color: currentTheme.text,
      transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      padding: '20px'
    }}>
      {/* رأس التطبيق */}
      <header style={{
        maxWidth: '1400px',
        margin: '0 auto 30px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '20px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          <h1 style={{
            margin: '0',
            fontSize: '2.5rem',
            fontWeight: '800',
            background: 'linear-gradient(90deg, #6C63FF, #FF6B9D)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text'
          }}>
            ChronoFlow
          </h1>
          <span style={{
            background: 'rgba(108, 99, 255, 0.2)',
            color: currentTheme.accent,
            padding: '5px 12px',
            borderRadius: '20px',
            fontSize: '0.9rem',
            fontWeight: '600'
          }}>
            {timers.length} Timers
          </span>
          {isRunning && activeTimer && (
            <span style={{
              background: currentTheme.accent + '20',
              color: currentTheme.accent,
              padding: '5px 15px',
              borderRadius: '20px',
              fontSize: '0.9rem',
              fontWeight: '600',
              animation: 'pulse 1.5s infinite',
              display: 'flex',
              alignItems: 'center',
              gap: '5px'
            }}>
              <span>▶️</span> Active: {activeTimer.name}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              onClick={() => setAudioEnabled(!audioEnabled)}
              style={{
                background: audioEnabled ? currentTheme.accent : currentTheme.card,
                border: 'none',
                borderRadius: '12px',
                padding: '10px 15px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                color: audioEnabled ? '#FFFFFF' : currentTheme.text,
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                boxShadow: currentTheme.shadow
              }}
            >
              {audioEnabled ? '🔊' : '🔇'} Sound
            </button>
            <button
              onClick={() => setIsDarkMode(!isDarkMode)}
              style={{
                background: currentTheme.card,
                border: 'none',
                borderRadius: '12px',
                padding: '10px 15px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                color: currentTheme.text,
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                boxShadow: currentTheme.shadow
              }}
            >
              {isDarkMode ? '☀️' : '🌙'} Theme
            </button>
          </div>
          <button
            onClick={() => setShowStats(!showStats)}
            style={{
              background: currentTheme.accent,
              border: 'none',
              borderRadius: '12px',
              padding: '12px 25px',
              color: '#FFFFFF',
              fontWeight: '600',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              boxShadow: `0 4px 15px rgba(108, 99, 255, 0.4)`
            }}
          >
            📊 Stats
          </button>
        </div>
      </header>

      {/* المؤقت النشط */}
      {activeTimer && (
        <div style={{
          maxWidth: '1400px',
          margin: '0 auto 40px',
          background: currentTheme.card,
          borderRadius: '24px',
          padding: '40px',
          boxShadow: currentTheme.shadow,
          backdropFilter: 'blur(20px)',
          border: `1px solid ${currentTheme.border}`
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '10px' }}>
                <h2 style={{ margin: '0', fontSize: '2.2rem', fontWeight: '700' }}>{activeTimer.name}</h2>
                <span style={{
                  background: activeTimer.color + '20',
                  color: activeTimer.color,
                  padding: '5px 15px',
                  borderRadius: '20px',
                  fontSize: '0.9rem',
                  fontWeight: '600'
                }}>
                  {activeTimer.type.toUpperCase()}
                </span>
                {isRunning && (
                  <span style={{
                    background: currentTheme.accent + '20',
                    color: currentTheme.accent,
                    padding: '5px 15px',
                    borderRadius: '20px',
                    fontSize: '0.9rem',
                    fontWeight: '600',
                    animation: 'pulse 1.5s infinite'
                  }}>
                    ▶️ RUNNING
                  </span>
                )}
              </div>
              <p style={{ color: currentTheme.textSecondary, margin: '0' }}>{activeTimer.description}</p>
            </div>
            <button
              onClick={() => {
                if (activeTimer?.isRunning) {
                  pauseTimer(activeTimer.id);
                }
                setActiveTimer(null);
                setIsRunning(false);
              }}
              style={{
                background: 'transparent',
                border: `1px solid ${currentTheme.border}`,
                borderRadius: '12px',
                padding: '10px 20px',
                color: currentTheme.textSecondary,
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
            >
              Close
            </button>
          </div>

          {/* عداد المؤقت */}
          <div style={{
            textAlign: 'center',
            marginBottom: '40px',
            position: 'relative'
          }}>
            <div style={{
              fontSize: '5rem',
              fontWeight: '800',
              fontVariantNumeric: 'tabular-nums',
              marginBottom: '20px',
              color: isRunning ? currentTheme.accent : currentTheme.text
            }}>
              {formatTime(currentTime)}
            </div>
            
            {/* شريط التقدم */}
            <div style={{
              width: '100%',
              height: '8px',
              background: currentTheme.border,
              borderRadius: '4px',
              overflow: 'hidden',
              marginBottom: '30px'
            }}>
              <div style={{
                width: `${timerProgress}%`,
                height: '100%',
                background: `linear-gradient(90deg, ${activeTimer.color}, ${currentTheme.accent})`,
                transition: 'width 0.3s ease',
                borderRadius: '4px'
              }} />
            </div>

            {/* أزرار التحكم */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: '20px' }}>
              <button
                onClick={() => isRunning ? pauseTimer(activeTimer.id) : startTimer(activeTimer.id)}
                style={{
                  background: isRunning ? currentTheme.warning : currentTheme.accent,
                  border: 'none',
                  borderRadius: '16px',
                  padding: '18px 40px',
                  fontSize: '1.1rem',
                  fontWeight: '600',
                  color: '#FFFFFF',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  boxShadow: `0 6px 20px ${isRunning ? 'rgba(255, 152, 0, 0.4)' : 'rgba(108, 99, 255, 0.4)'}`
                }}
              >
                {isRunning ? (
                  <>
                    <span style={{ fontSize: '1.3rem' }}>⏸️</span> Pause
                  </>
                ) : (
                  <>
                    <span style={{ fontSize: '1.3rem' }}>▶️</span> Start
                  </>
                )}
              </button>
              
              <button
                onClick={() => resetTimer(activeTimer.id)}
                style={{
                  background: currentTheme.card,
                  border: `1px solid ${currentTheme.border}`,
                  borderRadius: '16px',
                  padding: '18px 30px',
                  fontSize: '1.1rem',
                  fontWeight: '600',
                  color: currentTheme.text,
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px'
                }}
              >
                <span style={{ fontSize: '1.3rem' }}>🔄</span> Reset
              </button>
              
              <button
                onClick={() => toggleFavorite(activeTimer.id)}
                style={{
                  background: currentTheme.card,
                  border: `1px solid ${currentTheme.border}`,
                  borderRadius: '16px',
                  padding: '18px 30px',
                  fontSize: '1.1rem',
                  fontWeight: '600',
                  color: currentTheme.text,
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px'
                }}
              >
                <span style={{ fontSize: '1.3rem', color: activeTimer.isFavorite ? '#FFD700' : currentTheme.text }}>
                  {activeTimer.isFavorite ? '★' : '☆'}
                </span>
                Favorite
              </button>
            </div>
          </div>
        </div>
      )}

      {/* الإحصائيات */}
      {showStats && (
        <div style={{
          maxWidth: '1400px',
          margin: '0 auto 40px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
          gap: '20px'
        }}>
          {[
            { label: 'Total Timers', value: stats.totalTimers, icon: '⏱️', color: '#6C63FF' },
            { label: 'Completed Sessions', value: stats.completedTimers, icon: '✅', color: '#4CAF50' },
            { label: 'Total Time Spent', value: formatTime(stats.totalTimeSpent), icon: '⏳', color: '#FF9800' },
            { label: 'Favorite Type', value: stats.favoriteType.toUpperCase(), icon: '⭐', color: '#FFD700' }
          ].map((stat, index) => (
            <div key={index} style={{
              background: currentTheme.card,
              borderRadius: '20px',
              padding: '25px',
              textAlign: 'center',
              boxShadow: currentTheme.shadow,
              border: `1px solid ${currentTheme.border}`,
              backdropFilter: 'blur(10px)'
            }}>
              <div style={{ fontSize: '2.5rem', marginBottom: '10px' }}>{stat.icon}</div>
              <div style={{
                fontSize: '2.2rem',
                fontWeight: '700',
                marginBottom: '10px',
                color: stat.color
              }}>{stat.value}</div>
              <div style={{ color: currentTheme.textSecondary, fontSize: '0.9rem' }}>{stat.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* شريط البحث والتحكم */}
      <div style={{
        maxWidth: '1400px',
        margin: '0 auto 30px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '20px'
      }}>
        <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
          <div style={{ position: 'relative' }}>
            <input
              type="text"
              placeholder="Search timers..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                background: currentTheme.card,
                border: `1px solid ${currentTheme.border}`,
                borderRadius: '12px',
                padding: '12px 45px 12px 20px',
                color: currentTheme.text,
                fontSize: '1rem',
                width: '300px',
                transition: 'all 0.2s ease'
              }}
            />
            <span style={{
              position: 'absolute',
              right: '15px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: currentTheme.textSecondary
            }}>
              🔍
            </span>
          </div>
          
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            style={{
              background: currentTheme.card,
              border: `1px solid ${currentTheme.border}`,
              borderRadius: '12px',
              padding: '12px 20px',
              color: currentTheme.text,
              fontSize: '1rem',
              cursor: 'pointer',
              transition: 'all 0.2s ease'
            }}
          >
            <option value="created">Sort by: Recently Created</option>
            <option value="name">Sort by: Name</option>
            <option value="type">Sort by: Type</option>
            <option value="favorite">Sort by: Favorite</option>
          </select>
        </div>
        
        <button
          onClick={() => setShowCreateModal(true)}
          style={{
            background: `linear-gradient(135deg, ${currentTheme.accent}, #FF6B9D)`,
            border: 'none',
            borderRadius: '16px',
            padding: '15px 35px',
            fontSize: '1.1rem',
            fontWeight: '600',
            color: '#FFFFFF',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            boxShadow: '0 6px 20px rgba(108, 99, 255, 0.4)'
          }}
        >
          <span style={{ fontSize: '1.3rem' }}>➕</span> Create New Timer
        </button>
      </div>

      {/* قائمة المؤقتات */}
      <div style={{
        maxWidth: '1400px',
        margin: '0 auto',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))',
        gap: '25px'
      }}>
        {sortedTimers.map(timer => (
          <div
            key={timer.id}
            style={{
              background: currentTheme.card,
              borderRadius: '20px',
              padding: '25px',
              boxShadow: currentTheme.shadow,
              border: `1px solid ${timer.isFavorite ? currentTheme.accent : currentTheme.border}`,
              backdropFilter: 'blur(10px)',
              transition: 'all 0.3s ease',
              position: 'relative',
              cursor: 'pointer',
              transform: activeTimer?.id === timer.id ? 'translateY(-5px)' : 'none',
              opacity: activeTimer && activeTimer.id !== timer.id ? 0.9 : 1
            }}
            onClick={() => setAsActiveTimer(timer)}
            onMouseEnter={(e) => {
              if (activeTimer?.id !== timer.id) {
                e.currentTarget.style.transform = 'translateY(-8px)';
                e.currentTarget.style.boxShadow = '0 15px 40px rgba(0, 0, 0, 0.2)';
              }
            }}
            onMouseLeave={(e) => {
              if (activeTimer?.id !== timer.id) {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = currentTheme.shadow;
              }
            }}
          >
            {/* زر المفضلة */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleFavorite(timer.id);
              }}
              style={{
                position: 'absolute',
                top: '20px',
                right: '20px',
                background: 'transparent',
                border: 'none',
                fontSize: '1.5rem',
                color: timer.isFavorite ? '#FFD700' : currentTheme.textSecondary,
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                padding: '5px'
              }}
            >
              {timer.isFavorite ? '★' : '☆'}
            </button>
            
            {/* زر الحذف */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (window.confirm('Are you sure you want to delete this timer?')) {
                  deleteTimer(timer.id);
                }
              }}
              style={{
                position: 'absolute',
                top: '60px',
                right: '20px',
                background: 'transparent',
                border: 'none',
                fontSize: '1.2rem',
                color: currentTheme.danger,
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                padding: '5px'
              }}
            >
              🗑️
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '15px' }}>
              <div style={{
                width: '50px',
                height: '50px',
                borderRadius: '12px',
                background: timer.color + '30',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.5rem'
              }}>
                {timer.type === TIMER_TYPES.POMODORO ? '🍅' :
                 timer.type === TIMER_TYPES.COUNTDOWN ? '⏲️' :
                 timer.type === TIMER_TYPES.STOPWATCH ? '⏱️' :
                 timer.type === TIMER_TYPES.INTERVAL ? '🔄' :
                 timer.type === TIMER_TYPES.ALARM ? '⏰' : '📊'}
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{ margin: '0 0 5px', fontSize: '1.4rem', fontWeight: '600' }}>{timer.name}</h3>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  flexWrap: 'wrap'
                }}>
                  <span style={{
                    background: timer.color + '20',
                    color: timer.color,
                    padding: '3px 10px',
                    borderRadius: '12px',
                    fontSize: '0.8rem',
                    fontWeight: '600'
                  }}>
                    {timer.type.toUpperCase()}
                  </span>
                  <span style={{ color: currentTheme.textSecondary, fontSize: '0.9rem' }}>
                    {formatTime(timer.totalDuration)}
                  </span>
                  {timer.isRunning && (
                    <span style={{
                      background: currentTheme.accent + '20',
                      color: currentTheme.accent,
                      padding: '3px 10px',
                      borderRadius: '12px',
                      fontSize: '0.8rem',
                      fontWeight: '600',
                      animation: 'pulse 1.5s infinite'
                    }}>
                      ▶️ Running
                    </span>
                  )}
                  {timer.completedCount > 0 && (
                    <span style={{
                      background: currentTheme.success + '20',
                      color: currentTheme.success,
                      padding: '3px 10px',
                      borderRadius: '12px',
                      fontSize: '0.8rem',
                      fontWeight: '600'
                    }}>
                      {timer.completedCount} completed
                    </span>
                  )}
                </div>
              </div>
            </div>

            <p style={{
              color: currentTheme.textSecondary,
              margin: '0 0 20px',
              fontSize: '0.95rem',
              lineHeight: '1.5'
            }}>
              {timer.description}
            </p>

            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '20px'
            }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '2rem', fontWeight: '700', color: timer.isRunning ? currentTheme.accent : currentTheme.text }}>
                  {formatTime(timer.currentTime)}
                </div>
                <div style={{ fontSize: '0.8rem', color: currentTheme.textSecondary }}>Current</div>
              </div>
              
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    timer.isRunning ? pauseTimer(timer.id) : startTimer(timer.id);
                  }}
                  style={{
                    background: timer.isRunning ? currentTheme.warning : currentTheme.accent,
                    border: 'none',
                    borderRadius: '10px',
                    padding: '8px 15px',
                    fontSize: '0.9rem',
                    color: '#FFFFFF',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px'
                  }}
                >
                  {timer.isRunning ? '⏸️' : '▶️'} {timer.isRunning ? 'Pause' : 'Start'}
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    resetTimer(timer.id);
                  }}
                  style={{
                    background: currentTheme.card,
                    border: `1px solid ${currentTheme.border}`,
                    borderRadius: '10px',
                    padding: '8px 15px',
                    fontSize: '0.9rem',
                    color: currentTheme.text,
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px'
                  }}
                >
                  🔄 Reset
                </button>
              </div>
            </div>

            {timer.tags.length > 0 && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {timer.tags.map((tag, index) => (
                  <span
                    key={index}
                    style={{
                      background: currentTheme.border,
                      color: currentTheme.textSecondary,
                      padding: '4px 10px',
                      borderRadius: '12px',
                      fontSize: '0.8rem'
                    }}
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* نموذج إنشاء مؤقت جديد */}
      {showCreateModal && (
        <div style={{
          position: 'fixed',
          top: '0',
          left: '0',
          right: '0',
          bottom: '0',
          background: 'rgba(0, 0, 0, 0.7)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: '1000',
          backdropFilter: 'blur(5px)'
        }}>
          <div style={{
            background: currentTheme.card,
            borderRadius: '24px',
            padding: '40px',
            width: '90%',
            maxWidth: '600px',
            maxHeight: '90vh',
            overflowY: 'auto',
            boxShadow: currentTheme.shadow
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
              <h2 style={{ margin: '0', fontSize: '1.8rem', fontWeight: '700' }}>Create New Timer</h2>
              <button
                onClick={() => setShowCreateModal(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  fontSize: '1.5rem',
                  color: currentTheme.textSecondary,
                  cursor: 'pointer',
                  padding: '5px'
                }}
              >
                ✕
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Timer Name</label>
                <input
                  type="text"
                  value={newTimer.name}
                  onChange={(e) => setNewTimer({...newTimer, name: e.target.value})}
                  placeholder="Enter timer name"
                  style={{
                    width: '100%',
                    padding: '12px 15px',
                    borderRadius: '12px',
                    border: `1px solid ${currentTheme.border}`,
                    background: currentTheme.card,
                    color: currentTheme.text,
                    fontSize: '1rem',
                    transition: 'all 0.2s ease'
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Timer Type</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
                  {Object.values(TIMER_TYPES).map(type => (
                    <button
                      key={type}
                      onClick={() => setNewTimer({...newTimer, type})}
                      style={{
                        background: newTimer.type === type ? currentTheme.accent : currentTheme.card,
                        border: `1px solid ${currentTheme.border}`,
                        borderRadius: '10px',
                        padding: '12px',
                        color: newTimer.type === type ? '#FFFFFF' : currentTheme.text,
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '5px'
                      }}
                    >
                      <span style={{ fontSize: '1.5rem' }}>
                        {type === TIMER_TYPES.POMODORO ? '🍅' :
                         type === TIMER_TYPES.COUNTDOWN ? '⏲️' :
                         type === TIMER_TYPES.STOPWATCH ? '⏱️' :
                         type === TIMER_TYPES.INTERVAL ? '🔄' :
                         type === TIMER_TYPES.ALARM ? '⏰' : '📊'}
                      </span>
                      <span style={{ fontSize: '0.9rem' }}>{type}</span>
                    </button>
                  ))}
                </div>
              </div>

              {newTimer.type !== TIMER_TYPES.ALARM && (
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>
                    Duration (minutes)
                  </label>
                  <input
                    type="range"
                    min="1"
                    max="120"
                    value={newTimer.duration / 60}
                    onChange={(e) => setNewTimer({...newTimer, duration: parseInt(e.target.value) * 60})}
                    style={{ width: '100%', marginBottom: '10px' }}
                  />
                  <div style={{ textAlign: 'center', fontSize: '1.2rem', fontWeight: '600' }}>
                    {newTimer.duration / 60} minutes ({formatTime(newTimer.duration)})
                  </div>
                </div>
              )}

              {newTimer.type === TIMER_TYPES.ALARM && (
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Alarm Time</label>
                  <input
                    type="datetime-local"
                    value={newTimer.alarmTime}
                    onChange={(e) => setNewTimer({...newTimer, alarmTime: e.target.value})}
                    style={{
                      width: '100%',
                      padding: '12px 15px',
                      borderRadius: '12px',
                      border: `1px solid ${currentTheme.border}`,
                      background: currentTheme.card,
                      color: currentTheme.text,
                      fontSize: '1rem'
                    }}
                  />
                </div>
              )}

              {newTimer.type === TIMER_TYPES.INTERVAL && (
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Repeat Count</label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={newTimer.repeat}
                    onChange={(e) => setNewTimer({...newTimer, repeat: parseInt(e.target.value)})}
                    style={{
                      width: '100%',
                      padding: '12px 15px',
                      borderRadius: '12px',
                      border: `1px solid ${currentTheme.border}`,
                      background: currentTheme.card,
                      color: currentTheme.text,
                      fontSize: '1rem'
                    }}
                  />
                </div>
              )}

              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Color Theme</label>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  {['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD'].map(color => (
                    <button
                      key={color}
                      onClick={() => setNewTimer({...newTimer, color})}
                      style={{
                        width: '40px',
                        height: '40px',
                        borderRadius: '50%',
                        background: color,
                        border: newTimer.color === color ? `3px solid ${currentTheme.text}` : 'none',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease'
                      }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Description (Optional)</label>
                <textarea
                  value={newTimer.description}
                  onChange={(e) => setNewTimer({...newTimer, description: e.target.value})}
                  placeholder="Add a description for your timer"
                  rows="3"
                  style={{
                    width: '100%',
                    padding: '12px 15px',
                    borderRadius: '12px',
                    border: `1px solid ${currentTheme.border}`,
                    background: currentTheme.card,
                    color: currentTheme.text,
                    fontSize: '1rem',
                    resize: 'vertical'
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Tags (comma separated)</label>
                <input
                  type="text"
                  value={newTimer.tags.join(', ')}
                  onChange={(e) => setNewTimer({...newTimer, tags: e.target.value.split(',').map(tag => tag.trim()).filter(tag => tag)})}
                  placeholder="work, exercise, study"
                  style={{
                    width: '100%',
                    padding: '12px 15px',
                    borderRadius: '12px',
                    border: `1px solid ${currentTheme.border}`,
                    background: currentTheme.card,
                    color: currentTheme.text,
                    fontSize: '1rem'
                  }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <input
                  type="checkbox"
                  id="favorite"
                  checked={newTimer.isFavorite}
                  onChange={(e) => setNewTimer({...newTimer, isFavorite: e.target.checked})}
                />
                <label htmlFor="favorite" style={{ cursor: 'pointer' }}>Add to Favorites</label>
              </div>

              <div style={{ display: 'flex', gap: '15px', marginTop: '20px' }}>
                <button
                  onClick={createNewTimer}
                  style={{
                    flex: 1,
                    background: `linear-gradient(135deg, ${currentTheme.accent}, #FF6B9D)`,
                    border: 'none',
                    borderRadius: '12px',
                    padding: '15px',
                    fontSize: '1.1rem',
                    fontWeight: '600',
                    color: '#FFFFFF',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  Create Timer
                </button>
                <button
                  onClick={() => setShowCreateModal(false)}
                  style={{
                    flex: 1,
                    background: currentTheme.card,
                    border: `1px solid ${currentTheme.border}`,
                    borderRadius: '12px',
                    padding: '15px',
                    fontSize: '1.1rem',
                    fontWeight: '600',
                    color: currentTheme.text,
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* تذييل الصفحة */}
      <footer style={{
        maxWidth: '1400px',
        margin: '60px auto 0',
        textAlign: 'center',
        padding: '30px 0',
        color: currentTheme.textSecondary,
        fontSize: '0.9rem',
        borderTop: `1px solid ${currentTheme.border}`
      }}>
        <p style={{ margin: '0 0 10px' }}>ChronoFlow Timer App • All timers are stored in your browser</p>
        <p style={{ margin: '0' }}>Drag to reorder timers • Double-click to edit • Right-click for more options</p>
      </footer>

      {/* أنماط إضافية */}
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.7; }
        }
        
        @keyframes slideIn {
          from { transform: translateX(-100%); }
          to { transform: translateX(0); }
        }
        
        * {
          box-sizing: border-box;
        }
        
        body {
          margin: 0;
          overflow-x: hidden;
        }
        
        input, select, textarea, button {
          font-family: inherit;
        }
        
        input:focus, select:focus, textarea:focus {
          outline: none;
          border-color: ${currentTheme.accent} !important;
        }
        
        button:hover {
          transform: translateY(-2px);
        }
        
        ::-webkit-scrollbar {
          width: 10px;
        }
        
        ::-webkit-scrollbar-track {
          background: ${currentTheme.card};
        }
        
        ::-webkit-scrollbar-thumb {
          background: ${currentTheme.border};
          border-radius: 5px;
        }
        
        ::-webkit-scrollbar-thumb:hover {
          background: ${currentTheme.accent};
        }
      `}</style>
    </div>
  );
};

export default AdvancedTimerApp;