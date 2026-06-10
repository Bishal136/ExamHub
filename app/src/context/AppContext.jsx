import React, { createContext, useState, useEffect, useContext } from 'react';
import { io } from 'socket.io-client';

const AppContext = createContext();

const API_URL = 'https://examhub-z4hd.onrender.com/api';
const SOCKET_URL = 'https://examhub-z4hd.onrender.com';

export const AppProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [socket, setSocket] = useState(null);
  const [activeSession, setActiveSession] = useState(null);
  const [matchStatus, setMatchStatus] = useState(''); // '', 'searching', 'joined'
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentView, setCurrentView] = useState('dashboard');

  // Set auth header helper
  const getAuthHeaders = () => ({
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  });

  // Verify token and load profile on startup
  useEffect(() => {
    const loadUser = async () => {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const res = await fetch(`${API_URL}/auth/me`, {
          headers: getAuthHeaders()
        });
        const data = await res.json();
        if (data.success) {
          setUser(data.user);
        } else {
          // Token expired or invalid
          handleLogout();
        }
      } catch (err) {
        console.error('Failed to load user profile:', err);
      } finally {
        setLoading(false);
      }
    };
    loadUser();
  }, [token]);

  // Handle socket connection when user logged in
  useEffect(() => {
    if (!user || !token) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      return;
    }

    const socketInstance = io(SOCKET_URL, {
      transports: ['websocket'],
      upgrade: false
    });

    socketInstance.on('connect', () => {
      console.log('Connected to socket server');
    });

    socketInstance.on('session_update', (session) => {
      setActiveSession(session);
      if (session.status === 'active') {
        setMatchStatus('active');
        setCurrentView('room');
      } else if (session.status === 'waiting') {
        setMatchStatus('searching');
        setCurrentView('room');
      }
    });

    socketInstance.on('session_complete', (completedSession) => {
      setActiveSession(completedSession);
      setMatchStatus('completed');

      // Update user points and stats locally from completed session
      const myData = completedSession.students.find(s => s.studentId === user._id);
      if (myData && myData.pointsAwarded) {
        setUser(prev => {
          if (!prev) return prev;
          const isCorrect = myData.isCorrect;
          return {
            ...prev,
            points: prev.points + myData.pointsAwarded,
            totalSolved: isCorrect ? prev.totalSolved + 1 : prev.totalSolved,
            weekly: {
              points: (prev.weekly?.points || 0) + myData.pointsAwarded,
              solved: (prev.weekly?.solved || 0) + (isCorrect ? 1 : 0)
            },
            monthly: {
              points: (prev.monthly?.points || 0) + myData.pointsAwarded,
              solved: (prev.monthly?.solved || 0) + (isCorrect ? 1 : 0)
            }
          };
        });
      }
    });

    socketInstance.on('error', (err) => {
      setError(err.message || 'WebSocket Error');
    });

    setSocket(socketInstance);

    return () => {
      socketInstance.disconnect();
    };
  }, [user, token]);

  // Connect socket to session room if active session changes or joins
  useEffect(() => {
    if (socket && activeSession && user) {
      socket.emit('join_session', {
        sessionId: activeSession._id,
        userId: user._id
      });
    }
  }, [socket, activeSession?._id, user?._id]);

  // Actions
  const handleLogin = async (email, password) => {
    setError(null);
    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (data.success) {
        localStorage.setItem('token', data.token);
        setToken(data.token);
        setUser(data.user);
        return true;
      } else {
        setError(data.message || 'Login failed');
        return false;
      }
    } catch (err) {
      setError('Connection failed. Please check if backend is running.');
      return false;
    }
  };

  const handleRegister = async (name, email, password, userClass) => {
    setError(null);
    try {
      const res = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, class: userClass })
      });
      const data = await res.json();
      if (data.success) {
        localStorage.setItem('token', data.token);
        setToken(data.token);
        setUser(data.user);
        return true;
      } else {
        setError(data.message || 'Registration failed');
        return false;
      }
    } catch (err) {
      setError('Connection failed. Please check if backend is running.');
      return false;
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setToken('');
    setUser(null);
    setActiveSession(null);
    setMatchStatus('');
    if (socket) {
      socket.disconnect();
    }
  };

  const updateProfile = async (updates) => {
    try {
      const res = await fetch(`${API_URL}/users/profile`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(updates)
      });
      const data = await res.json();
      if (data.success) {
        setUser(data.user);
        return true;
      } else {
        setError(data.message || 'Failed to update profile');
        return false;
      }
    } catch (err) {
      setError('Network error updating profile');
      return false;
    }
  };

  // Find a competitive match (Matchmaking)
  const findMatch = async (subject = '') => {
    setError(null);
    setMatchStatus('searching');
    try {
      const res = await fetch(`${API_URL}/sessions/matchmake`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ subject })
      });
      const data = await res.json();
      if (data.success) {
        setActiveSession(data.session);
        if (data.session.status === 'active') {
          setMatchStatus('active');
        } else {
          setMatchStatus('searching');
        }
      } else {
        setError(data.message || 'Matchmaking failed');
        setMatchStatus('');
      }
    } catch (err) {
      setError('Matchmaking error: Could not reach the server');
      setMatchStatus('');
    }
  };

  // Leave active waiting session
  const leaveSession = async () => {
    if (!activeSession) return;
    try {
      // If completed, just clear local state
      if (activeSession.status === 'completed') {
        setActiveSession(null);
        setMatchStatus('');
        return;
      }

      // If waiting, notify backend
      const res = await fetch(`${API_URL}/sessions/leave/${activeSession._id}`, {
        method: 'POST',
        headers: getAuthHeaders()
      });
      const data = await res.json();
      if (data.success) {
        if (socket) {
          socket.emit('leave_session', { sessionId: activeSession._id });
        }
        setActiveSession(null);
        setMatchStatus('');
      }
    } catch (err) {
      console.error('Failed to leave session:', err);
      // Fallback: clear anyway
      setActiveSession(null);
      setMatchStatus('');
    }
  };

  // Submit Answer in room
  const submitAnswer = (answer) => {
    if (!socket || !activeSession || !user) return;
    socket.emit('submit_answer', {
      sessionId: activeSession._id,
      userId: user._id,
      answer
    });
  };

  return (
    <AppContext.Provider
      value={{
        user,
        token,
        activeSession,
        matchStatus,
        error,
        loading,
        currentView,
        setCurrentView,
        findMatch,
        leaveSession,
        submitAnswer,
        handleLogin,
        handleRegister,
        handleLogout,
        updateProfile,
        setError,
        getAuthHeaders,
        API_URL
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => useContext(AppContext);
export default AppContext;
