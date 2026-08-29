// src/components/Chat/ChatSidebar.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { getConversations, getConnections } from '../../services/api';

function ChatSidebar({ onSelectConversation, selectedUserId }) {
  const [conversations, setConversations] = useState([]);
  const [connections, setConnections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    setLoading(true);
    // Fetch both conversations and connections
    Promise.all([
      getConversations(),
      getConnections()
    ])
    .then(([convResponse, connResponse]) => {
      setConversations(convResponse.data);
      setConnections(connResponse.data);
    })
    .catch(err => {
      console.error("Error fetching chat sidebar data:", err);
    })
    .finally(() => {
      setLoading(false);
    });
  }, []);

  // Filter connections to only show those *not* already in conversations
  const newConnections = useMemo(() => {
    const conversationUserIds = new Set(conversations.map(c => c.user_id));
    return connections.filter(conn => !conversationUserIds.has(conn.user_id));
  }, [conversations, connections]);

  // Filter lists based on search term
  const filteredConversations = conversations.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const filteredNewConnections = newConnections.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const renderUserList = (users) => (
    <div className="user-list">
      {users.map(user => (
        <div 
          key={user.user_id} 
          className={`user-list-item ${selectedUserId === user.user_id ? 'active' : ''}`}
          onClick={() => onSelectConversation(user.user_id)}
          style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '10px' }}
        >
          <div style={{ width: '40px', height: '40px', background: 'linear-gradient(135deg, #1E3A5F, #DCEBFA)', borderRadius: '50%', flexShrink: 0 }} />
          <div style={{ flexGrow: 1, minWidth: 0 }}>
            <div className="user-name" style={{ fontWeight: '600' }}>{user.name}</div>
            {user.last_message && (
              <div className="last-message" style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', fontSize: '0.8rem', color: 'rgba(255,255,255,0.6)' }}>
                {user.last_message}
              </div>
            )}
          </div>
          {user.unread_count > 0 && (
            <span style={{
              background: 'linear-gradient(135deg, #FF6B6B, #FF8E8E)',
              color: '#fff',
              borderRadius: '50%',
              padding: '2px 8px',
              fontSize: '0.75rem',
              fontWeight: 'bold',
              minWidth: '20px',
              textAlign: 'center',
              display: 'inline-block',
              boxShadow: '0 0 8px rgba(255, 107, 107, 0.4)'
            }}>
              {user.unread_count}
            </span>
          )}
        </div>
      ))}
    </div>
  );

  return (
    <aside className="chat-sidebar">
      <input 
        type="search"
        className="chat-search"
        placeholder="Search connections..."
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
      />

      {loading && <div>Loading...</div>}

      <h2>Conversations</h2>
      {filteredConversations.length > 0 ? 
        renderUserList(filteredConversations) : 
        !loading && <p style={{ padding: '0 10px' }}>No conversations yet.</p>}

      <h2>New Message</h2>
      {filteredNewConnections.length > 0 ? 
        renderUserList(filteredNewConnections) : 
        !loading && <p style={{ padding: '0 10px' }}>No new connections to message.</p>}
    </aside>
  );
}

export default ChatSidebar;