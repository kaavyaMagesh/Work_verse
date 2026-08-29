// src/components/Post/Post.jsx
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getHashtagsForPost, votePost, getPostVotes } from '../../services/api';
import CommentSection from './CommentSection.jsx';

function Post({ post }) {
  const [hashtags, setHashtags] = useState([]);
  const [showComments, setShowComments] = useState(false);
  const [upvotes, setUpvotes] = useState(0);
  const [hasVoted, setHasVoted] = useState(false);

  // Fetch hashtags (placeholder or logic if needed)
  useEffect(() => {
    getPostVotes(post.post_id)
      .then(res => {
        setUpvotes(res.data.upvotesCount);
        setHasVoted(res.data.hasVoted);
      })
      .catch(err => console.error("Error fetching votes:", err));
  }, [post.post_id]);

  const handleVote = () => {
    votePost(post.post_id)
      .then(() => {
        if (hasVoted) {
          setUpvotes(prev => Math.max(0, prev - 1));
          setHasVoted(false);
        } else {
          setUpvotes(prev => prev + 1);
          setHasVoted(true);
        }
      })
      .catch(err => console.error("Error voting post:", err));
  };

  return (
    <div className="post-container" style={{ border: '1px solid var(--border-color)', borderRadius: '8px', padding: '16px', marginBottom: '16px', background: '#fff', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
      <div className="post-header" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
        <Link to={`/profile/${post.user_id}`} className="post-author-link" style={{ fontWeight: 'bold', textDecoration: 'none', color: 'var(--primary-color, #0073b1)' }}>
          <span className="post-author">{post.name}</span>
        </Link>
        <span className="post-time" style={{ fontSize: '0.85rem', color: '#666' }}>
          {new Date(post.content_sent_at).toLocaleString()}
        </span>
      </div>
      <div className="post-content" style={{ marginBottom: '12px', fontSize: '1rem', lineHeight: '1.5' }}>
        <p>{post.content}</p>

        {/* 🌟 NEW: Display Image if image_url exists 🌟 */}
        {post.image_url && (
            <div className="post-image-wrapper">
                {/* The source must be the full path to the server's static folder */}
                <img 
                    src={`http://localhost:3001/${post.image_url}`} 
                    alt="Post media" 
                    style={{ maxWidth: '100%', height: 'auto', borderRadius: '8px', marginTop: '10px' }}
                />
            </div>
        )}
      </div>
      <div className="post-footer" style={{ display: 'flex', gap: '15px', borderTop: '1px solid #eee', paddingTop: '10px' }}>
        <button 
          className="vote-button"
          onClick={handleVote}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            fontWeight: hasVoted ? 'bold' : 'normal',
            color: hasVoted ? '#0073b1' : '#666',
            display: 'flex',
            alignItems: 'center',
            gap: '5px'
          }}
        >
          ▲ Upvote ({upvotes})
        </button>
        
        <button 
          className="comment-button"
          onClick={() => setShowComments(!showComments)}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: '#666'
          }}
        >
          {showComments ? 'Hide Comments' : 'Comment'}
        </button>
      </div>
      
      {/* Conditionally render the comment section */}
      {showComments && <CommentSection postId={post.post_id} />}
    </div>
  );
}

export default Post;