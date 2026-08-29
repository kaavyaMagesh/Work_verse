// src/components/common/Navbar.jsx
import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx'; 
import { getNotifications, markNotificationsAsRead } from '../../services/api';

// Placeholder Icon (NotificationIcon remains the same)
const NotificationIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
    <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
  </svg>
);

function Navbar() {
  // --- New State for Search ---
  const [searchTerm, setSearchTerm] = useState('');
  // State for the dropdown: default is 'users'
  const [searchCategory, setSearchCategory] = useState('users'); 
  // ----------------------------
  const { currentUser, logout } = useAuth();
  const navigate = useNavigate();
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);

  const fetchNotifications = () => {
    getNotifications()
      .then(res => setNotifications(res.data || []))
      .catch(err => console.error("Error fetching notifications:", err));
  };

  useEffect(() => {
    if (currentUser) {
      fetchNotifications();
      const interval = setInterval(fetchNotifications, 8000);
      return () => clearInterval(interval);
    }
  }, [currentUser]);

  const toggleNotifications = () => {
    const nextShow = !showNotifications;
    setShowNotifications(nextShow);
    if (nextShow && currentUser) {
      markNotificationsAsRead()
        .then(() => {
          setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })));
        })
        .catch(err => console.error(err));
    }
  };

  const unreadCount = notifications.filter(n => n.is_read === 0).length;

  const handleLogout = () => {
    logout();
    navigate('/login'); 
  };

  // --- Search Submission Handler (MODIFIED) ---
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmedQuery = searchTerm.trim();
    
    if (trimmedQuery) {
      // Navigate to the SearchPage, using the selected category and query
      navigate(`/search?cat=${searchCategory}&q=${trimmedQuery}`);
      setSearchTerm('');
    }
  };
  // ------------------------------------

  return (
    <nav className="navbar">
      <div className="navbar-logo">
        <Link to="/">WorkVerse</Link>
      </div>
      
      {/* --- Search Form (Functional, Only visible when logged in) --- */}
      {currentUser && (
        <form className="navbar-search" onSubmit={handleSearchSubmit}>
          
          {/* NEW DROPDOWN SELECT */}
          <select 
            value={searchCategory} 
            onChange={(e) => setSearchCategory(e.target.value)}
            className="search-category-select"
            style={{ padding: '8px', border: '1px solid #ccc', borderRadius: '4px 0 0 4px', background: '#f5f5f5', marginRight: '-1px' }}
          >
            <option value="users">Users</option>
            <option value="posts">Posts</option>
            <option value="hashtags">Hashtags</option>
          </select>
          {/* END NEW DROPDOWN */}

          <input 
            type="search" 
            placeholder={`Search ${searchCategory}...`}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ width: '200px', borderRadius: '0 4px 4px 0' }}
          />
          <button type="submit" className="search-button" style={{display: 'none'}}>
            Search
          </button>
        </form>
      )}
      {/* ----------------------------------------------------------------- */}
      
      <div className="navbar-links">
        {currentUser ? (
          // ... LOGGED IN LINKS (Profile, Logout, etc. - UNCHANGED) ...
          <>
            <button 
              className="navbar-icon-button" 
              onClick={toggleNotifications}
              title="Notifications"
              style={{ position: 'relative' }}
            >
              <NotificationIcon />
              {unreadCount > 0 && (
                <span style={{ position: 'absolute', top: '-5px', right: '-5px', background: '#ff5252', color: '#fff', borderRadius: '50%', padding: '2px 6px', fontSize: '0.75rem', fontWeight: 'bold' }}>
                  {unreadCount}
                </span>
              )}
              {showNotifications && (
                <div className="notification-dropdown" style={{ maxHeight: '350px', overflowY: 'auto', width: '320px', background: 'rgba(255, 255, 255, 0.95)', border: '1px solid rgba(0,0,0,0.1)', borderRadius: '12px', boxShadow: '0 8px 30px rgba(0,0,0,0.15)', color: '#333' }}>
                  <h4 style={{ margin: '0 0 10px 0', borderBottom: '1px solid #eee', paddingBottom: '8px', color: 'var(--primary-green)' }}>Notifications</h4>
                  {notifications.length === 0 ? (
                    <p style={{ margin: '10px 0', fontSize: '0.9rem', color: '#666', textAlign: 'center' }}>No notifications yet.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {notifications.map(n => (
                        <div key={n.notification_id} style={{ padding: '8px 10px', borderRadius: '6px', background: n.is_read === 0 ? 'rgba(0, 136, 145, 0.08)' : '#f9f9f9', borderBottom: '1px solid #f0f0f0', textAlign: 'left', fontSize: '0.85rem' }}>
                          <div style={{ fontWeight: n.is_read === 0 ? 'bold' : 'normal', color: '#222' }}>
                            {n.message}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#888', marginTop: '4px' }}>
                            {new Date(n.created_at).toLocaleString()}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </button>

            <Link 
              to={`/profile/${currentUser.userId}`}
              className="navbar-button"
            >
              Profile
            </Link>
            <button onClick={handleLogout} className="navbar-button-logout">
              Logout
            </button>
          </>
        ) : (
          // --- User is LOGGED OUT (UNCHANGED) ---
          <>
            <Link to="/login" className="navbar-button">Login</Link>
            <Link to="/register" className="navbar-button" style={{backgroundColor: 'var(--secondary-teal)'}}>Register</Link>
          </>
        )}
      </div>
    </nav>
  );
}

export default Navbar;