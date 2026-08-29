// src/pages/FeedPage.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { getPosts } from '../services/api';

// Import all the components
import Navbar from '../components/common/Navbar.jsx';
import LeftSidebar from '../components/common/LeftSidebar.jsx';
import Modal from '../components/common/Modal.jsx';
import CreatePostForm from '../components/Post/CreatePostForm.jsx';
import Post from '../components/Post/Post.jsx';

function FeedPage() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sortOrder, setSortOrder] = useState('latest');
  const [isModalOpen, setIsModalOpen] = useState(false); // State for modal

  // Function to fetch posts
  const fetchPosts = useCallback(() => {
    setLoading(true);
    getPosts(sortOrder)
      .then(response => {
        setPosts(response.data);
      })
      .catch(err => {
        console.error("Error fetching posts:", err);
        setError("Failed to load posts. Are you logged in?");
      })
      .finally(() => {
        setLoading(false);
      });
  }, [sortOrder]); // Re-run if sortOrder changes

  // Fetch posts on mount (and when fetchPosts function changes)
  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  // Function to be called after a post is created
  const handlePostCreated = () => {
    setIsModalOpen(false); // Close the modal
    fetchPosts(); // Refresh the feed
  };

  return (
    <div>
      <Navbar />
      
      {/* Modal for creating a post */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)}>
        <CreatePostForm onPostCreated={handlePostCreated} />
      </Modal>

      <div className="page-layout">
        {/* --- Left Sidebar --- */}
        <LeftSidebar onOpenCreatePostModal={() => setIsModalOpen(true)} />
        
        {/* --- Main Feed Content --- */}
        <main className="feed-container">
          <h1>Post Feed</h1>

          <div className="filter-bar">
            <label htmlFor="sort-select">Sort by: </label>
            <select 
              id="sort-select"
              value={sortOrder}
              onChange={e => setSortOrder(e.target.value)}
            >
              <option value="latest">Latest</option>
              <option value="oldest">Oldest</option>
            </select>
          </div>
          
          <div className="post-list">
            {loading && <div>Loading posts...</div>}
            {error && <div style={{color: 'red'}}>{error}</div>}
            
            {!loading && !error && posts.map(post => (
              <Post key={post.post_id} post={post} />
            ))}
          </div>
        </main>
        
        {/* --- Right Sidebar (Career Events & Conferences) --- */}
        <aside className="right-sidebar" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="glass-card" style={{ padding: '20px', borderRadius: '24px', border: '1px solid rgba(255, 255, 255, 0.35)', background: 'rgba(255, 255, 255, 0.18)', backdropFilter: 'blur(18px)', color: '#fff', maxHeight: '80vh', overflowY: 'auto' }}>
            <h3 style={{ margin: '0 0 15px 0', fontSize: '1.2rem', textShadow: '0 0 8px rgba(0, 210, 255, 0.3)', color: '#fff', borderBottom: '1px solid rgba(255, 255, 255, 0.2)', paddingBottom: '8px' }}>
              Upcoming Career Events
            </h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Event 1 */}
              <div style={{ borderRadius: '16px', overflow: 'hidden', background: 'rgba(255, 255, 255, 0.1)', border: '1px solid rgba(255, 255, 255, 0.15)' }}>
                <img 
                  src="/google_cloud_next.jpg" 
                  alt="Google Cloud Next" 
                  style={{ width: '100%', height: '120px', objectFit: 'cover' }}
                />
                <div style={{ padding: '12px' }}>
                  <h4 style={{ margin: '0 0 6px 0', fontSize: '0.95rem', color: '#00d2ff' }}>Google Cloud Next '26</h4>
                  <p style={{ margin: '0 0 10px 0', fontSize: '0.8rem', color: 'rgba(255, 255, 255, 0.8)', lineHeight: '1.3' }}>
                    Discover how the latest AI and cloud technology is shaping developer pipelines.
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 'bold', color: '#ffb300', background: 'rgba(255, 179, 0, 0.1)', padding: '2px 8px', borderRadius: '12px' }}>
                      Oct 12-14, 2026
                    </span>
                    <a href="https://cloud.withgoogle.com/next" target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.8rem', color: '#00d2ff', fontWeight: 'bold', textDecoration: 'none' }}>
                      Visit Page →
                    </a>
                  </div>
                </div>
              </div>

              {/* Event 2 */}
              <div style={{ borderRadius: '16px', overflow: 'hidden', background: 'rgba(255, 255, 255, 0.1)', border: '1px solid rgba(255, 255, 255, 0.15)' }}>
                <img 
                  src="/deloitte.jpg" 
                  alt="Deloitte Summit" 
                  style={{ width: '100%', height: '120px', objectFit: 'cover' }}
                />
                <div style={{ padding: '12px' }}>
                  <h4 style={{ margin: '0 0 6px 0', fontSize: '0.95rem', color: '#00d2ff' }}>Deloitte Career Summit</h4>
                  <p style={{ margin: '0 0 10px 0', fontSize: '0.8rem', color: 'rgba(255, 255, 255, 0.8)', lineHeight: '1.3' }}>
                    Network with Deloitte representatives to explore career trajectories and tracks.
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 'bold', color: '#ffb300', background: 'rgba(255, 179, 0, 0.1)', padding: '2px 8px', borderRadius: '12px' }}>
                      Nov 5, 2026
                    </span>
                    <a href="https://www2.deloitte.com" target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.8rem', color: '#00d2ff', fontWeight: 'bold', textDecoration: 'none' }}>
                      Visit Page →
                    </a>
                  </div>
                </div>
              </div>

              {/* Event 3 */}
              <div style={{ borderRadius: '16px', overflow: 'hidden', background: 'rgba(255, 255, 255, 0.1)', border: '1px solid rgba(255, 255, 255, 0.15)' }}>
                <img 
                  src="/amazon_reinvent.jpg" 
                  alt="AWS re:Invent" 
                  style={{ width: '100%', height: '120px', objectFit: 'cover' }}
                />
                <div style={{ padding: '12px' }}>
                  <h4 style={{ margin: '0 0 6px 0', fontSize: '0.95rem', color: '#00d2ff' }}>AWS re:Invent '26</h4>
                  <p style={{ margin: '0 0 10px 0', fontSize: '0.8rem', color: 'rgba(255, 255, 255, 0.8)', lineHeight: '1.3' }}>
                    Join the global cloud community to learn about key product announcements.
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 'bold', color: '#ffb300', background: 'rgba(255, 179, 0, 0.1)', padding: '2px 8px', borderRadius: '12px' }}>
                      Nov 29 - Dec 4
                    </span>
                    <a href="https://reinvent.awsevents.com/" target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.8rem', color: '#00d2ff', fontWeight: 'bold', textDecoration: 'none' }}>
                      Visit Page →
                    </a>
                  </div>
                </div>
              </div>

              {/* Event 4 */}
              <div style={{ borderRadius: '16px', overflow: 'hidden', background: 'rgba(255, 255, 255, 0.1)', border: '1px solid rgba(255, 255, 255, 0.15)' }}>
                <img 
                  src="/qualcomm.jpg" 
                  alt="Qualcomm Ireland Meetup" 
                  style={{ width: '100%', height: '120px', objectFit: 'cover' }}
                />
                <div style={{ padding: '12px' }}>
                  <h4 style={{ margin: '0 0 6px 0', fontSize: '0.95rem', color: '#00d2ff' }}>Qualcomm Ireland Meetup</h4>
                  <p style={{ margin: '0 0 10px 0', fontSize: '0.8rem', color: 'rgba(255, 255, 255, 0.8)', lineHeight: '1.3' }}>
                    Explore hardware workflows and local engineering design optimizations.
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 'bold', color: '#ffb300', background: 'rgba(255, 179, 0, 0.1)', padding: '2px 8px', borderRadius: '12px' }}>
                      Dec 15, 2026
                    </span>
                    <a href="https://www.qualcomm.com/" target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.8rem', color: '#00d2ff', fontWeight: 'bold', textDecoration: 'none' }}>
                      Visit Page →
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default FeedPage;