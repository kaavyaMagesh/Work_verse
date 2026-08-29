import axios from 'axios';

// The base URL for your back-end server
const API_URL = 'http://localhost:3001/api';

// Create an Axios instance
const apiClient = axios.create({
  baseURL: API_URL,
});

// --- THIS IS THE MOST IMPORTANT PART ---
// Create an "interceptor" that adds the auth token to every request.
apiClient.interceptors.request.use(
  (config) => {
    // Get the token from local storage
    const token = localStorage.getItem('token');
    
    if (token) {
      // If the token exists, add it to the Authorization header
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    // Handle request error
    return Promise.reject(error);
  }
);

// --- AUTH ---
export const loginUser = (credentials) => {
  return apiClient.post('/login', credentials);
};
export const registerUser = (userData) => {
  return apiClient.post('/register', userData);
};

// --- POSTS ---
export const getPosts = (sortOrder = 'latest') => {
  return apiClient.get(`/posts?sort=${sortOrder}`);
};
export const createPost = (postData) => {
  return apiClient.post('/posts', postData);
};
export const getHashtagsForPost = (postId) => {
  return apiClient.get(`/posts/${postId}/hashtags`);
};

// --- COMMENTS ---
export const getCommentsForPost = (postId) => {
  return apiClient.get(`/posts/${postId}/comments`);
};
export const addCommentToPost = (postId, commentData) => {
  return apiClient.post(`/posts/${postId}/comments`, commentData);
};

// --- PROFILE & CONNECTIONS ---
export const getUserProfile = (userId) => {
  return apiClient.get(`/users/${userId}`);
};

// 🌟 FIX: Adding the missing function 🌟
export const uploadProfilePicture = (formData) => {
    // formData contains the file and is sent to the backend's dedicated upload endpoint.
    // This is the function that ProfilePage.jsx was crashing due to its absence.
    return apiClient.post('/upload/profile', formData);
};
// ---------------------------------------------


export const getConnectionCount = (userId) => {
  return apiClient.get(`/users/${userId}/connections`);
};
export const getConnections = () => {
  return apiClient.get('/connections');
};
export const getAllUsersWithStatus = () => {
  return apiClient.get('/connections/all');
};
export const sendConnectionRequest = (receiverId) => {
  return apiClient.post('/connections/request', { receiverId });
};
export const acceptConnectionRequest = (requesterId) => {
  return apiClient.post('/connections/accept', { requesterId });
};

// --- MESSAGING ---
export const getConversations = () => {
  return apiClient.get('/messages/conversations');
};
export const getMessages = (otherUserId) => {
  return apiClient.get(`/messages/${otherUserId}`);
};
export const sendMessage = (messageData) => {
  return apiClient.post('/messages', messageData);
};

// =================================================================
// === SEARCH ENDPOINT (FIXED) ===
// =================================================================
/**
 * Fetches user profiles matching a search query.
 * The query is passed as a URL parameter (e.g., /search/users?q=name).
 * @param {string} query - The search term.
 */
export const searchUsers = (query) => {
  return apiClient.get('/search/users', { params: { q: query } });
};

// =================================================================
// === JOB ENDPOINTS (UPDATED) ===
// =================================================================
export const getJobs = () => {
  return apiClient.get('/jobs');
};

export const createJob = (jobData) => {
  return apiClient.post('/jobs', jobData);
};

// In src/services/api.js (Add these)
// ...
export const searchPosts = (query) => {
    return apiClient.get('/search/posts', { params: { q: query } });
};

export const searchHashtags = (query) => {
    return apiClient.get('/search/hashtags', { params: { q: query } });
};
// ...

export const getPostById = (postId) => {
    return apiClient.get(`/posts/${postId}`);
};

// --- NEW RESUME SERVICES ---
export const getResumes = () => {
  return apiClient.get('/resumes');
};

export const uploadResume = (formData) => {
  return apiClient.post('/resumes', formData, {
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });
};

export const setDefaultResume = (resumeId) => {
  return apiClient.put(`/resumes/${resumeId}/default`);
};

export const deleteResume = (resumeId) => {
  return apiClient.delete(`/resumes/${resumeId}`);
};

// --- NEW JOB APPLICATION SERVICES ---
export const applyToJob = (jobId, applicationData) => {
  return apiClient.post(`/jobs/${jobId}/apply`, applicationData);
};

export const getJobApplications = () => {
  return apiClient.get('/jobs/applications');
};

export const updateApplicationStatus = (applicationId, status) => {
  return apiClient.put(`/jobs/applications/${applicationId}/status`, { status });
};

// --- NEW UPVOTES SERVICES ---
export const votePost = (postId) => {
  return apiClient.post(`/posts/${postId}/vote`);
};

export const getPostVotes = (postId) => {
  return apiClient.get(`/posts/${postId}/votes`);
};

export const voteComment = (commentId) => {
  return apiClient.post(`/comments/${commentId}/vote`);
};

export const getCommentVotes = (commentId) => {
  return apiClient.get(`/comments/${commentId}/votes`);
};

// --- NEW REFERRAL & INTERVIEW SERVICES ---
export const getReferralsForJob = (jobId) => {
  return apiClient.get(`/jobs/${jobId}/referrals`);
};

export const getInterviews = (filters = {}) => {
  return apiClient.get('/interviews', { params: filters });
};

export const createInterview = (interviewData) => {
  return apiClient.post('/interviews', interviewData);
};

export const getJobMatchScore = (jobId) => {
  return apiClient.get(`/jobs/${jobId}/score`);
};

export const updateProfileDetails = (profileData) => {
  return apiClient.put('/users/profile', profileData);
};

export const getNotifications = () => {
  return apiClient.get('/notifications');
};

export const markNotificationsAsRead = () => {
  return apiClient.put('/notifications/read');
};

export const getUserPosts = (userId) => {
  return apiClient.get(`/users/${userId}/posts`);
};