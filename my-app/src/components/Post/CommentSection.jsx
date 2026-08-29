import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getCommentsForPost, addCommentToPost, voteComment, getCommentVotes } from '../../services/api';
import { useAuth } from '../../context/AuthContext'; // Import useAuth for instant user data

function CommentItem({ comment }) {
  const [upvotes, setUpvotes] = useState(0);
  const [hasVoted, setHasVoted] = useState(false);

  useEffect(() => {
    getCommentVotes(comment.comment_id)
      .then(res => {
        setUpvotes(res.data.upvotesCount);
        setHasVoted(res.data.hasVoted);
      })
      .catch(err => console.error("Error fetching comment votes:", err));
  }, [comment.comment_id]);

  const handleVote = () => {
    voteComment(comment.comment_id)
      .then(() => {
        if (hasVoted) {
          setUpvotes(prev => Math.max(0, prev - 1));
          setHasVoted(false);
        } else {
          setUpvotes(prev => prev + 1);
          setHasVoted(true);
        }
      })
      .catch(err => console.error("Error voting comment:", err));
  };

  return (
    <div className="comment" style={{ padding: '10px', borderBottom: '1px solid #f3f3f3', margin: '5px 0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Link to={`/profile/${comment.commenter_id}`} className="comment-author-link" style={{ textDecoration: 'none', color: '#0073b1', fontWeight: 'bold' }}>
          <span className="comment-author">{comment.name || 'User'}</span>
        </Link>
        <span className="comment-time" style={{ fontSize: '0.75rem', color: '#888' }}>
          {new Date(comment.created_at).toLocaleString()}
        </span>
      </div>
      <p className="comment-content" style={{ margin: '6px 0', fontSize: '0.95rem', color: '#333' }}>{comment.comment_content}</p>
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <button 
          onClick={handleVote}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            fontSize: '0.8rem',
            color: hasVoted ? '#0073b1' : '#666',
            fontWeight: hasVoted ? 'bold' : 'normal',
            padding: 0
          }}
        >
          ▲ Upvote ({upvotes})
        </button>
      </div>
    </div>
  );
}

function CommentSection({ postId }) {
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { currentUser } = useAuth(); // Get current user (must contain userId and name)

  // Function to fetch all comments for the post
  const fetchComments = () => {
    setLoading(true);
    getCommentsForPost(postId)
      .then(response => {
        // Ensure response.data is an array before setting state
        if (Array.isArray(response.data)) {
          setComments(response.data);
        } else {
          setComments([]);
          console.warn("API returned non-array data for comments:", response.data);
        }
      })
      .catch(err => {
        console.error("Error fetching comments:", err);
        setError("Could not load comments. Check console for details.");
      })
      .finally(() => {
        setLoading(false);
      });
  };

  // Load comments when component mounts or postId changes
  useEffect(() => {
    fetchComments();
  }, [postId]);

  // Handle new comment submission (Optimistic Update)
  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedComment = newComment.trim();
    if (!trimmedComment || !currentUser) return; // Prevent empty comments or if user is missing

    const commentData = {
      comment_content: trimmedComment,
    };

    try {
      // 1. Post the comment to the server
      const response = await addCommentToPost(postId, commentData);
      
      // 2. Prepare the new comment object using data from Auth and Server Response
      const postedComment = {
          comment_id: response.data.insertId, // Get the new ID from the server response
          comment_content: trimmedComment,
          commenter_id: currentUser.userId,   // Get the ID from context
          name: currentUser.name,             // Get the Name from context
          created_at: new Date().toISOString()
      };
      
      // 3. OPTIMISTIC UPDATE: Update state immediately with the new comment
      setComments(prevComments => [...prevComments, postedComment]);

      // 4. Clear input and errors
      setNewComment(''); 
      setError(''); 

    } catch (err) {
      console.error("Error adding comment:", err.response ? err.response.data : err.message);
      setError("Failed to post comment. Please try again.");
      
      // If the post failed, re-fetch the comments to ensure data is correct
      fetchComments(); 
    }
  };

  return (
    <div className="comment-section" style={{ marginTop: '15px', background: '#fcfcfc', padding: '12px', borderRadius: '6px' }}>
      <h3 style={{ margin: '0 0 10px 0', fontSize: '1.1rem' }}>Comments</h3>
      <form className="comment-form" onSubmit={handleSubmit} style={{ display: 'flex', gap: '10px', marginBottom: '15px' }}>
        <input
          type="text"
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          placeholder="Add a comment..."
          disabled={!currentUser}
          style={{
            flex: 1,
            padding: '8px 12px',
            border: '1px solid #ddd',
            borderRadius: '4px',
            fontSize: '0.9rem'
          }}
        />
        <button 
          type="submit" 
          disabled={!newComment.trim() || !currentUser}
          style={{
            padding: '8px 15px',
            background: '#0073b1',
            color: '#fff',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '0.9rem'
          }}
        >
          Post
        </button>
      </form>

      {loading && <div className="loading-message">Loading comments...</div>}
      {error && <div className="error-message" style={{ color: 'red' }}>{error}</div>}

      {!loading && comments.length === 0 && (
          <div className="no-comments" style={{ color: '#666', fontStyle: 'italic' }}>Be the first to comment!</div>
      )}

      <div className="comment-list">
        {comments.map(comment => (
          <CommentItem key={comment.comment_id} comment={comment} />
        ))}
      </div>
    </div>
  );
}

export default CommentSection;