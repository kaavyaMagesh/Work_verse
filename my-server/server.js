// This is your server.js file
const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const jwt = require('jsonwebtoken');
// --- NEW IMPORTS FOR FILE UPLOAD ---
const multer = require('multer');
const path = require('path'); 
// Removed: const bcrypt = require('bcrypt'); 

const app = express();
const port = 3001;

// --- 1. Middleware ---
app.use(cors());
app.use(express.json());

// --- SERVE STATIC FILES (IMAGES) ---
app.use('/uploads', express.static('uploads'));
// ------------------------------------

// --- 2. Database Connection ---
const dbConnection = mysql.createConnection({
  host: 'localhost',
  user: 'root', // Your user
  password: 'Aloha@1125', // Your password
  database: 'duplinkedin' // Your database
});

dbConnection.connect(err => {
  if (err) {
    console.error('Error connecting to database:', err.stack);
    return;
  }
  console.log('Successfully connected to database with ID', dbConnection.threadId);
});

// --- 3. JWT Secret ---
const JWT_SECRET = 'your-super-secret-key-123'; // Change this to a random string

// --- 4. Auth Middleware ---
const protectRoute = (req, res, next) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  const token = authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access denied. Token missing.' });
  }

  try {
    // We need the full decoded token for the job check
    const decoded = jwt.verify(token, JWT_SECRET);
    req.userId = decoded.userId; 
    req.user = decoded; // Attach the full user payload
    next(); 
  } catch (ex) {
    console.error("Invalid token:", ex.message);
    res.status(400).json({ error: 'Invalid token.' });
  }
};

// --- MULTER CONFIGURATION ---
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        // Must match the folder you created
        cb(null, 'uploads/'); 
    },
    filename: (req, file, cb) => {
        // Create a unique filename: user_ID + current_timestamp + original_extension
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, req.userId + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });
// ----------------------------

// --- 5. API Endpoints ---

// --- AUTH ENDPOINTS ---

// POST /api/register - Register a new user
app.post('/api/register', (req, res) => {
  const { name, email, password, description, headline, summary, age } = req.body;
  
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }
  
  const plainPassword = password;
  
  const query = 'INSERT INTO users (name, email, password, description, headline, summary, age) VALUES (?, ?, ?, ?, ?, ?, ?)';
  
  dbConnection.query(query, [name, email, plainPassword, description, headline, summary, age], (err, results) => {
    if (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        return res.status(400).json({ error: 'Email already exists.' });
      }
      console.error('Database error on register:', err);
      return res.status(500).json({ error: err.message });
    }
    res.status(201).json({ message: 'User registered successfully!' });
  });
});

app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const query = 'SELECT * FROM users WHERE email = ?'; 
  dbConnection.query(query, [email], (err, results) => {
    if (err) {
      console.error('Database error on login:', err);
      return res.status(500).json({ error: err.message });
    }
    if (results.length === 0) {
      return res.status(400).json({ error: 'Invalid email or password.' });
    }

    const user = results[0];

    const isMatch = (password === user.password); 

    if (!isMatch) {
      return res.status(400).json({ error: 'Invalid email or password.' });
    }

    // --- Login Successful: Create a JWT ---
    const tokenPayload = {
      userId: user.user_id,
      email: user.email,
      name: user.name,
      description: user.description
    };
    
    const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: '24h' });

    res.json({
      message: 'Login successful!',
      token: token,
      user: tokenPayload
    });
  });
});

// --- POST ENDPOINTS ---

// GET /api/posts - Fetch all posts (UPDATED TO INCLUDE image_url)
app.get('/api/posts', protectRoute, (req, res) => {
  const sortOrder = req.query.sort === 'oldest' ? 'ASC' : 'DESC';

  // CRITICAL FIX: Include image_url in SELECT
  const query = "SELECT posts.post_id, posts.content, posts.content_sent_at, posts.user_id, posts.image_url, users.name FROM posts JOIN users ON posts.user_id = users.user_id ORDER BY posts.content_sent_at " + sortOrder;
  
  dbConnection.query(query, (err, results) => {
    if (err) {
      console.error('Database error fetching posts:', err);
      return res.status(500).json({ error: "Failed to fetch posts due to database error." });
    }
    res.json(results);
  });
});

// POST /api/posts - Handle post creation with text, hashtags, and image (UPDATED)
app.post('/api/posts', protectRoute, upload.single('postImage'), (req, res) => {
  // req.body contains text fields (content, hashtags)
  const { content, hashtags } = req.body; 
  const userId = req.userId;
  
  // Get file path if a file was uploaded
  const imagePath = req.file ? req.file.path.replace(/\\/g, '/') : null; 

  if (!content && !imagePath) {
    return res.status(400).json({ error: 'Post content or an image is required.' });
  }
  
  // 1. Process hashtags
  const hashtagList = hashtags
    ? hashtags.split(',').map(tag => tag.trim().replace(/^#/, ''))
    .filter(tag => tag.length > 0)
    : [];
  
  // 2. Insert the main post to get the POST_ID (UPDATED TO INCLUDE image_url)
  const postQuery = 'INSERT INTO posts (content, content_sent_at, user_id, image_url) VALUES (?, NOW(), ?, ?)';
  
  dbConnection.query(postQuery, [content, userId, imagePath], (err, results) => {
    if (err) {
      console.error("Database error on post creation:", err);
      return res.status(500).json({ error: err.message });
    }
    
    const postId = results.insertId;
    
    if (hashtagList.length > 0) {
      // 3. Prepare values for bulk insertion into 'hashtags' table
      const hashtagValues = hashtagList.map(tag => [tag, postId]);
      const hashtagQuery = 'INSERT INTO hashtags (hashtag, post_id) VALUES ?';

      dbConnection.query(hashtagQuery, [hashtagValues], (err_h, results_h) => {
        if (err_h) {
          console.error("Database error on hashtag insertion:", err_h);
        }
        res.status(201).json({ message: 'Post created successfully!', postId: postId });
      });
    } else {
      res.status(201).json({ message: 'Post created successfully!', postId: postId });
    }
  });
});

// GET /api/posts/:postId - Get a single post by ID (UPDATED TO INCLUDE image_url)
app.get('/api/posts/:postId', protectRoute, (req, res) => {
    const postId = req.params.postId;
    
    // CRITICAL FIX: Include p.image_url in SELECT
    const query = "SELECT p.post_id, p.content, p.content_sent_at, p.user_id, p.image_url, u.name FROM posts p JOIN users u ON p.user_id = u.user_id WHERE p.post_id = ?";
    
    dbConnection.query(query, [postId], (err, results) => {
        if (err) {
            console.error('Database error fetching single post:', err);
            return res.status(500).json({ error: 'Failed to fetch post.' });
        }
        if (results.length === 0) {
            return res.status(404).json({ error: 'Post not found.' });
        }
        res.json(results[0]);
    });
});

app.get('/api/posts/:postId/hashtags', protectRoute, (req, res) => {
  const postId = req.params.postId;
  const query = 'SELECT hashtag FROM hashtags WHERE post_id = ?';
  
  dbConnection.query(query, [postId], (err, results) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(results);
  });
});

app.get('/api/posts/:postId/comments', protectRoute, (req, res) => {
  const postId = req.params.postId;
  const query = "SELECT c.comment_id, c.comment_content, c.created_at, c.commenter_id, u.name FROM comments c JOIN users u ON c.commenter_id = u.user_id WHERE c.post_id = ? ORDER BY c.created_at ASC";
  
  dbConnection.query(query, [postId], (err, results) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(results);
  });
});

app.post('/api/posts/:postId/comments', protectRoute, (req, res) => {
  const postId = req.params.postId;
  const { comment_content } = req.body;
  const commenterId = req.userId;

  if (!comment_content) {
    return res.status(400).json({ error: 'Comment content is required.' });
  }
  
  const query = 'INSERT INTO comments (comment_content, created_at, post_id, commenter_id) VALUES (?, NOW(), ?, ?)';
  
  dbConnection.query(query, [comment_content, postId, commenterId], (err, results) => {
    if (err) {
      console.error("Database error on comment creation:", err);
      return res.status(500).json({ error: err.message });
    }

    // Trigger Notification
    dbConnection.query('SELECT name FROM users WHERE user_id = ?', [commenterId], (errUser, userResults) => {
      if (!errUser && userResults.length > 0) {
        const commenterName = userResults[0].name;
        dbConnection.query('SELECT user_id FROM posts WHERE post_id = ?', [postId], (errPost, postResults) => {
          if (!errPost && postResults.length > 0) {
            const postAuthorId = postResults[0].user_id;
            if (postAuthorId !== commenterId) {
              const notificationMsg = `${commenterName} commented on your post: "${comment_content.substring(0, 30)}${comment_content.length > 30 ? '...' : ''}"`;
              dbConnection.query('INSERT INTO notifications (user_id, type, message) VALUES (?, "comment", ?)', [postAuthorId, notificationMsg]);
            }
          }
        });
      }
    });

    res.status(201).json({ message: 'Comment added!', insertId: results.insertId });
  });
});

// --- USER & PROFILE ENDPOINTS ---

// GET /api/search/users - Search for users by name
app.get('/api/search/users', protectRoute, (req, res) => {
    const searchQuery = req.query.q; 
    
    if (!searchQuery || searchQuery.trim() === '') {
        return res.status(200).json([]); // Return empty array if no query is provided
    }

    // CRITICAL FIX: The query is now a single, clean string
    const query = "SELECT user_id, name, headline, summary, description FROM users WHERE name LIKE ? LIMIT 20";
    
    const searchParam = `%${searchQuery}%`;

    dbConnection.query(query, [searchParam], (err, results) => {
        if (err) {
            console.error('Database error on user search:', err);
            return res.status(500).json({ error: 'Failed to execute search query.' });
        }
        res.json(results);
    });
});

// GET /api/search/posts - Search post content
app.get('/api/search/posts', protectRoute, (req, res) => {
    const searchQuery = req.query.q; 
    
    if (!searchQuery || searchQuery.trim() === '') {
        return res.status(200).json([]);
    }

    // CRITICAL FIX: Clean single-line query
    const query = "SELECT p.post_id, p.content, p.content_sent_at, u.name FROM posts p JOIN users u ON p.user_id = u.user_id WHERE p.content LIKE ? ORDER BY p.content_sent_at DESC LIMIT 20";
    
    const searchParam = `%${searchQuery}%`;

    dbConnection.query(query, [searchParam], (err, results) => {
        if (err) {
            console.error('Database error on post search:', err);
            return res.status(500).json({ error: 'Failed to execute post search query.' });
        }
        res.json(results);
    });
});


// GET /api/search/hashtags - Search posts by hashtag name
app.get('/api/search/hashtags', protectRoute, (req, res) => {
    const searchQuery = req.query.q; 
    
    if (!searchQuery || searchQuery.trim() === '') {
        return res.status(200).json([]);
    }

    // Clean the search query (remove # if present)
    const cleanTag = searchQuery.trim().replace(/^#/, '');

    // CRITICAL FIX: Clean single-line query
    const query = "SELECT DISTINCT p.post_id, p.content, p.content_sent_at, u.name FROM posts p JOIN users u ON p.user_id = u.user_id JOIN hashtags h ON h.post_id = p.post_id WHERE h.hashtag = ? ORDER BY p.content_sent_at DESC LIMIT 20";
    
    dbConnection.query(query, [cleanTag], (err, results) => {
        if (err) {
            console.error('Database error on hashtag search:', err);
            return res.status(500).json({ error: 'Failed to execute hashtag search query.' });
        }
        res.json(results);
    });
});

// POST /api/upload/profile - Uploads a profile picture and saves path to DB
app.post('/api/upload/profile', protectRoute, upload.single('profileImage'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded.' });
    }

    const filePath = req.file.path.replace(/\\/g, '/'); // Normalize path for database
    const userId = req.userId;

    const query = 'UPDATE users SET profile_image_url = ? WHERE user_id = ?';

    dbConnection.query(query, [filePath, userId], (err, results) => {
        if (err) {
            console.error('Database error updating profile image:', err);
            return res.status(500).json({ error: err.message });
        }
        res.json({ 
            message: 'Profile picture uploaded successfully!', 
            url: filePath 
        });
    });
});

// GET /api/users/:userId/posts - Fetch all posts made by a specific user
app.get('/api/users/:userId/posts', protectRoute, (req, res) => {
  const userId = req.params.userId;
  const query = "SELECT p.post_id, p.content, p.content_sent_at, p.user_id, p.image_url, u.name FROM posts p JOIN users u ON p.user_id = u.user_id WHERE p.user_id = ? ORDER BY p.content_sent_at DESC";
  dbConnection.query(query, [userId], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// PUT /api/users/profile - Update user profile information
app.put('/api/users/profile', protectRoute, (req, res) => {
  const userId = req.userId;
  const { headline, summary, open_to_referrals } = req.body;

  const query = 'UPDATE users SET headline = ?, summary = ?, open_to_referrals = ? WHERE user_id = ?';
  dbConnection.query(query, [headline || '', summary || '', open_to_referrals !== undefined ? open_to_referrals : 1, userId], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Profile details updated successfully.' });
  });
});

app.get('/api/users/:userId', protectRoute, (req, res) => {
    const userId = req.params.userId;
    const profileUserId = parseInt(userId);
    const currentUserId = req.userId;

    const userQuery = "SELECT user_id, name, headline, summary, description, profile_image_url, open_to_referrals FROM users WHERE user_id = ?";
    
    dbConnection.query(userQuery, [profileUserId], (err, userResults) => {
        if (err) {
            console.error('Database error fetching user profile:', err);
            return res.status(500).json({ error: 'Database error fetching user data.' });
        }
        if (userResults.length === 0) return res.status(404).json({ error: 'User not found.' });

        const userProfile = userResults[0];

        if (profileUserId === currentUserId) {
            userProfile.connectionStatus = 'self';
            return res.json(userProfile);
        }
        
        const id1 = Math.min(currentUserId, profileUserId);
        const id2 = Math.max(currentUserId, profileUserId);

        const connectionQuery = "SELECT status, requester_id FROM connections WHERE connection1_id = ? AND connection2_id = ?";
        
        dbConnection.query(connectionQuery, [id1, id2], (errConn, connectionResults) => {
            if (errConn) {
                console.error('Database error fetching connection status:', errConn);
                return res.status(500).json({ error: 'Database error fetching connection status.' });
            }

            if (connectionResults.length === 0) {
                userProfile.connectionStatus = 'not_connected';
                return res.json(userProfile);
            } 
            
            const connection = connectionResults[0];
            
            if (connection.status === 1) { 
                userProfile.connectionStatus = 'connected';
            } else if (connection.status === 0) { 
                const isSender = connection.requester_id === currentUserId;
                if (isSender) {
                    userProfile.connectionStatus = 'pending_sent';
                } else {
                    userProfile.connectionStatus = 'pending_received';
                }
            } else {
                userProfile.connectionStatus = 'not_connected';
            }
            return res.json(userProfile);
        });
    });
});


app.get('/api/users/:userId/connections', protectRoute, (req, res) => {
  const userId = req.params.userId;
    const profileIdInt = parseInt(userId); // Convert URL parameter to integer

    // CRITICAL FIX: Clean single-line query
    const query = "SELECT COUNT(*) as count FROM connections WHERE (connection1_id = ? OR connection2_id = ?) AND status = 1"; // Check for status = 1 (accepted)
    
    dbConnection.query(query, [profileIdInt, profileIdInt], (err, results) => {
        if (err) {
            console.error('Database error fetching connection count:', err);
            return res.status(500).json({ error: 'Database error fetching connection count.' });
        }
        res.json(results[0]); // Send back { count: X }
    });
});
// ...
// --- CONNECTION ENDPOINTS ---

app.get('/api/connections', protectRoute, (req, res) => {
  const userId = req.userId;
  // CRITICAL FIX: Clean single-line query
  const query = "SELECT u.user_id, u.name, u.headline FROM users u JOIN connections c ON (u.user_id = c.connection2_id OR u.user_id = c.connection1_id) WHERE (c.connection1_id = ? OR c.connection2_id = ?) AND c.status = 1 AND u.user_id != ?"; // Check for status = 1
  
  dbConnection.query(query, [userId, userId, userId], (err, results) => {
    if (err) {
        console.error('Database error fetching connections list:', err);
        return res.status(500).json({ error: err.message });
    }
    res.json(results);
  });
});

// GET /api/connections/all - FIX 3: Check for integer status and map to string
app.get('/api/connections/all', protectRoute, (req, res) => {
  const userId = req.userId;
  // CRITICAL FIX: The entire query is simplified to use MAX(status)
  const query = "SELECT u.user_id, u.name, u.headline, MAX(c.status) as status, MAX(CASE WHEN c.requester_id = ? THEN 1 ELSE 0 END) as is_sender FROM users u LEFT JOIN connections c ON (c.connection1_id = u.user_id AND c.connection2_id = ?) OR (c.connection1_id = ? AND c.connection2_id = u.user_id) WHERE u.user_id != ? GROUP BY u.user_id, u.name, u.headline";
  
  dbConnection.query(query, [userId, userId, userId, userId], (err, results) => {
    if (err) {
        console.error('Database error fetching all connections status:', err);
        return res.status(500).json({ error: err.message });
    }
    
    const processedResults = results.map(user => {
      let connectionStatus = 'not_connected';
      // user.status will be 1 (accepted), 0 (pending), or null (not connected)
      
      if (user.status === 1) { // Check for accepted (1)
        connectionStatus = 'connected';
      } else if (user.status === 0) { // Check for pending (0)
        // is_sender is 1 if the current user initiated the request (pending_sent)
        connectionStatus = user.is_sender === 1 ? 'pending_sent' : 'pending_received';
      }
      // If status is NULL (no entry), it remains 'not_connected'

      return {
        user_id: user.user_id,
        name: user.name,
        headline: user.headline,
        status: connectionStatus
      };
    });
    res.json(processedResults);
  });
});


// POST /api/connections/request - FIX: Enforce ID order to satisfy check constraint
app.post('/api/connections/request', protectRoute, (req, res) => {
  const requesterId = req.userId;
  const receiverId = parseInt(req.body.receiverId);

  if (requesterId === receiverId) {
    return res.status(400).json({ error: 'Cannot connect with yourself.' });
  }
    
  const id1 = Math.min(requesterId, receiverId);
  const id2 = Math.max(requesterId, receiverId);
    
  const query = 'INSERT INTO connections (connection1_id, connection2_id, status, requester_id, created_at) VALUES (?, ?, 0, ?, NOW())';
  
  dbConnection.query(query, [id1, id2, requesterId], (err, results) => {
    if (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        return res.status(201).json({ message: 'Connection request already exists or sent.' });
      }
      console.error("Database error on /api/connections/request:", err);
      return res.status(500).json({ error: err.message });
    }

    // Trigger Notification for the receiver
    dbConnection.query('SELECT name FROM users WHERE user_id = ?', [requesterId], (errUser, userResults) => {
      if (!errUser && userResults.length > 0) {
        const requesterName = userResults[0].name;
        const notificationMsg = `${requesterName} sent you a connection request.`;
        dbConnection.query('INSERT INTO notifications (user_id, type, message) VALUES (?, "post", ?)', [receiverId, notificationMsg]);
      }
    });

    res.status(201).json({ message: 'Connection request sent.' });
  });
});

// POST /api/connections/accept - FIX 2: Check for status = 0
app.post('/api/connections/accept', protectRoute, (req, res) => {
  const receiverId = req.userId; // You are the receiver
  const requesterId = parseInt(req.body.requesterId); // The person who sent it
  
    // CRITICAL FIX: Ensure ID order matches the database structure
    const id1 = Math.min(requesterId, receiverId);
    const id2 = Math.max(requesterId, receiverId);
    
  // FIX: Update status = 1 where current status = 0
  const query = 'UPDATE connections SET status = 1 WHERE connection1_id = ? AND connection2_id = ? AND status = 0';
  
  dbConnection.query(query, [id1, id2], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (results.affectedRows === 0) {
      return res.status(404).json({ error: 'No pending request found.' });
    }
    res.json({ message: 'Connection accepted.' });
  });
});

// GET /api/messages/conversations - Get all conversations with unread counts
app.get('/api/messages/conversations', protectRoute, (req, res) => {
  const userId = req.userId;
  const query = "WITH UserConversations AS (SELECT CASE WHEN sender_id = ? THEN receiver_id ELSE sender_id END AS other_user_id FROM messages WHERE sender_id = ? OR receiver_id = ? GROUP BY other_user_id) SELECT uc.other_user_id AS user_id, u.name, (SELECT content FROM messages WHERE (sender_id = ? AND receiver_id = uc.other_user_id) OR (sender_id = uc.other_user_id AND receiver_id = ?) ORDER BY content_sent_at DESC LIMIT 1) AS last_message, (SELECT COUNT(*) FROM messages WHERE sender_id = uc.other_user_id AND receiver_id = ? AND is_read = 0) AS unread_count FROM UserConversations uc JOIN users u ON uc.other_user_id = u.user_id";

  dbConnection.query(query, [userId, userId, userId, userId, userId, userId], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// GET /api/messages/:otherUserId - Get messages in a conversation and mark as read
app.get('/api/messages/:otherUserId', protectRoute, (req, res) => {
  const userId = req.userId;
  const otherUserId = parseInt(req.params.otherUserId);

  if (isNaN(otherUserId)) {
    return res.status(400).json({ error: 'Invalid user ID.' });
  }

  // Mark incoming messages as read
  dbConnection.query('UPDATE messages SET is_read = 1 WHERE sender_id = ? AND receiver_id = ? AND is_read = 0', [otherUserId, userId], (errUpdate) => {
    if (errUpdate) console.error("Error marking messages as read:", errUpdate);
  });

  const query = "SELECT message_id, content, content_sent_at, sender_id, receiver_id FROM messages WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?) ORDER BY content_sent_at ASC";
  
  dbConnection.query(query, [userId, otherUserId, otherUserId, userId], (err, results) => {
    if (err) {
      console.error('Error fetching messages:', err);
      return res.status(500).json({ error: 'Database error fetching messages.' });
    }
    res.json(results);
  });
});

app.post('/api/messages', protectRoute, (req, res) => {
  const senderId = req.userId;
  const { receiverId, content } = req.body;

  if (!receiverId || !content) {
    return res.status(400).json({ error: 'Receiver ID and content are required.' });
  }

  const query = 'INSERT INTO messages (content, content_sent_at, sender_id, receiver_id) VALUES (?, NOW(), ?, ?)';
  
  dbConnection.query(query, [content, senderId, receiverId], (err, results) => {
    if (err) {
      console.error('Error sending message:', err);
      return res.status(500).json({ error: err.message });
    }

    // Trigger Notification
    dbConnection.query('SELECT name FROM users WHERE user_id = ?', [senderId], (errUser, userResults) => {
      if (!errUser) {
        const senderName = userResults.length > 0 ? userResults[0].name : 'Someone';
        const notificationMsg = `${senderName} sent you a message: "${content.substring(0, 30)}${content.length > 30 ? '...' : ''}"`;
        dbConnection.query('INSERT INTO notifications (user_id, type, message) VALUES (?, "message", ?)', [receiverId, notificationMsg]);
      }
    });

    res.status(201).json({
      message_id: results.insertId,
      content: content,
      content_sent_at: new Date().toISOString(),
      sender_id: senderId,
      receiver_id: parseInt(receiverId)
    });
  });
});

// --- JOB ENDPOINTS ---

// GET /api/jobs - Get job listings with search & filtering
app.get('/api/jobs', protectRoute, (req, res) => {
  const { q, location, experience_level, employment_type, is_remote, min_salary } = req.query;
  
  let query = "SELECT j.job_id, j.title, j.company, j.location, j.description, j.created_at, j.contact_email, j.contact_phone, j.application_link, j.experience_level, j.employment_type, j.is_remote, j.salary, j.deadline, u.name as posted_by_name FROM jobs j JOIN users u ON j.posted_by = u.user_id WHERE 1=1";
  const params = [];

  if (q) {
    query += " AND (j.title LIKE ? OR j.description LIKE ? OR j.company LIKE ?)";
    const likeVal = `%${q}%`;
    params.push(likeVal, likeVal, likeVal);
  }
  if (location) {
    query += " AND j.location LIKE ?";
    params.push(`%${location}%`);
  }
  if (experience_level) {
    query += " AND j.experience_level = ?";
    params.push(experience_level);
  }
  if (employment_type) {
    query += " AND j.employment_type = ?";
    params.push(employment_type);
  }
  if (is_remote !== undefined && is_remote !== '') {
    query += " AND j.is_remote = ?";
    params.push(is_remote === 'true' || is_remote === '1' ? 1 : 0);
  }
  if (min_salary) {
    query += " AND j.salary >= ?";
    params.push(parseFloat(min_salary));
  }

  query += " ORDER BY j.created_at DESC";

  dbConnection.query(query, params, (err, results) => {
    if (err) {
      console.error('Error fetching jobs:', err);
      return res.status(500).json({ error: err.message });
    }
    res.json(results);
  });
});

// POST /api/jobs - Post a new job
app.post('/api/jobs', protectRoute, (req, res) => {
  const { title, company, location, description, contact_email, contact_phone, application_link, deadline } = req.body;
  const postedBy = req.userId;

  if (!title || !company || !location || !description) {
    return res.status(400).json({ error: 'Title, company, location, and description are required.' });
  }

  const query = "INSERT INTO jobs (title, company, location, description, posted_by, created_at, contact_email, contact_phone, application_link, deadline) VALUES (?, ?, ?, ?, ?, NOW(), ?, ?, ?, ?)";
  
  // Include contact fields in the parameters list
  dbConnection.query(query, 
    [title, company, location, description, postedBy, contact_email || null, contact_phone || null, application_link || null, deadline || null], 
    (err, results) => {
    if (err) {
      console.error('Error posting job:', err);
      return res.status(500).json({ error: err.message });
    }
    res.status(201).json({ message: 'Job posted successfully!', jobId: results.insertId });
  });
});

// --- NEW RESUME ENDPOINTS ---

// GET /api/resumes - Get all resumes for user
app.get('/api/resumes', protectRoute, (req, res) => {
  const query = 'SELECT * FROM resumes WHERE user_id = ? ORDER BY created_at DESC';
  dbConnection.query(query, [req.userId], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// POST /api/resumes - Upload resume
app.post('/api/resumes', protectRoute, upload.single('resumeFile'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded.' });
  }
  const filePath = req.file.path.replace(/\\/g, '/');
  const filename = req.file.originalname;
  const userId = req.userId;

  // Check if user already has a default resume
  const checkQuery = 'SELECT COUNT(*) as count FROM resumes WHERE user_id = ? AND is_default = 1';
  dbConnection.query(checkQuery, [userId], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    
    const isDefault = results[0].count === 0 ? 1 : 0;
    const insertQuery = 'INSERT INTO resumes (user_id, resume_url, filename, is_default, created_at) VALUES (?, ?, ?, ?, NOW())';
    
    dbConnection.query(insertQuery, [userId, filePath, filename, isDefault], (errInsert, insertResults) => {
      if (errInsert) return res.status(500).json({ error: errInsert.message });
      res.status(201).json({
        message: 'Resume uploaded successfully!',
        resume: {
          resume_id: insertResults.insertId,
          resume_url: filePath,
          filename: filename,
          is_default: isDefault
        }
      });
    });
  });
});

// PUT /api/resumes/:resumeId/default - Set resume as default
app.put('/api/resumes/:resumeId/default', protectRoute, (req, res) => {
  const resumeId = req.params.resumeId;
  const userId = req.userId;

  dbConnection.beginTransaction(err => {
    if (err) return res.status(500).json({ error: err.message });

    dbConnection.query('UPDATE resumes SET is_default = 0 WHERE user_id = ?', [userId], (err1) => {
      if (err1) {
        return dbConnection.rollback(() => {
          res.status(500).json({ error: err1.message });
        });
      }

      dbConnection.query('UPDATE resumes SET is_default = 1 WHERE resume_id = ? AND user_id = ?', [resumeId, userId], (err2) => {
        if (err2) {
          return dbConnection.rollback(() => {
            res.status(500).json({ error: err2.message });
          });
        }

        dbConnection.commit(err3 => {
          if (err3) {
            return dbConnection.rollback(() => {
              res.status(500).json({ error: err3.message });
            });
          }
          res.json({ message: 'Default resume updated successfully.' });
        });
      });
    });
  });
});

// DELETE /api/resumes/:resumeId
app.delete('/api/resumes/:resumeId', protectRoute, (req, res) => {
  const resumeId = req.params.resumeId;
  const userId = req.userId;

  const deleteQuery = 'DELETE FROM resumes WHERE resume_id = ? AND user_id = ?';
  dbConnection.query(deleteQuery, [resumeId, userId], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Resume deleted successfully.' });
  });
});

// --- NEW JOB APPLICATION ENDPOINTS ---

// POST /api/jobs/:jobId/apply - Apply for job
app.post('/api/jobs/:jobId/apply', protectRoute, (req, res) => {
  const jobId = req.params.jobId;
  const userId = req.userId;
  const { resumeUrl, notes } = req.body;

  if (!resumeUrl) {
    return res.status(400).json({ error: 'Resume is required.' });
  }

  const query = 'INSERT INTO job_applications (job_id, user_id, status, resume_url, notes, created_at) VALUES (?, ?, "Applied", ?, ?, NOW())';
  dbConnection.query(query, [jobId, userId, resumeUrl, notes || ''], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.status(201).json({ message: 'Application submitted successfully!', applicationId: results.insertId });
  });
});

// GET /api/jobs/applications - Retrieve employee applications & employer received applications
app.get('/api/jobs/applications', protectRoute, (req, res) => {
  const userId = req.userId;

  // 1. Fetch applied
  const appliedQuery = 'SELECT ja.*, j.title, j.company, j.location FROM job_applications ja JOIN jobs j ON ja.job_id = j.job_id WHERE ja.user_id = ? ORDER BY ja.created_at DESC';
  
  dbConnection.query(appliedQuery, [userId], (err, appliedResults) => {
    if (err) return res.status(500).json({ error: err.message });

    // 2. Fetch received
    const receivedQuery = 'SELECT ja.*, j.title, j.company, u.name as applicant_name, u.email as applicant_email FROM job_applications ja JOIN jobs j ON ja.job_id = j.job_id JOIN users u ON ja.user_id = u.user_id WHERE j.posted_by = ? ORDER BY ja.created_at DESC';
    
    dbConnection.query(receivedQuery, [userId], (err2, receivedResults) => {
      if (err2) return res.status(500).json({ error: err2.message });

      res.json({
        applied: appliedResults,
        received: receivedResults
      });
    });
  });
});

// PUT /api/jobs/applications/:applicationId/status - Update application status
app.put('/api/jobs/applications/:applicationId/status', protectRoute, (req, res) => {
  const applicationId = req.params.applicationId;
  const { status } = req.body;
  const userId = req.userId;

  if (!status) {
    return res.status(400).json({ error: 'Status is required.' });
  }

  const verifyQuery = 'SELECT j.posted_by FROM job_applications ja JOIN jobs j ON ja.job_id = j.job_id WHERE ja.application_id = ?';
  dbConnection.query(verifyQuery, [applicationId], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (results.length === 0) return res.status(404).json({ error: 'Application not found.' });

    if (results[0].posted_by !== userId) {
      return res.status(403).json({ error: 'Access denied. You did not post this job.' });
    }

    const updateQuery = 'UPDATE job_applications SET status = ? WHERE application_id = ?';
    dbConnection.query(updateQuery, [status, applicationId], (err2) => {
      if (err2) return res.status(500).json({ error: err2.message });

      // Notify candidate
      dbConnection.query('SELECT ja.user_id, j.title, j.company FROM job_applications ja JOIN jobs j ON ja.job_id = j.job_id WHERE ja.application_id = ?', [applicationId], (errInfo, infoResults) => {
        if (!errInfo && infoResults.length > 0) {
          const candidateId = infoResults[0].user_id;
          const jobTitle = infoResults[0].title;
          const companyName = infoResults[0].company;
          const notificationMsg = `Your application status for "${jobTitle}" at ${companyName} has been updated to: ${status}`;
          dbConnection.query('INSERT INTO notifications (user_id, type, message) VALUES (?, "resume", ?)', [candidateId, notificationMsg]);
        }
      });

      res.json({ message: 'Application status updated successfully.' });
    });
  });
});

// --- NEW UPVOTES ENDPOINTS ---

// POST /api/posts/:postId/vote - Vote on a post
app.post('/api/posts/:postId/vote', protectRoute, (req, res) => {
  const postId = req.params.postId;
  const userId = req.userId;

  const query = 'INSERT INTO post_votes (post_id, user_id, vote) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE vote = 1 - vote';
  dbConnection.query(query, [postId, userId], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });

    // Notify author of upvote
    dbConnection.query('SELECT vote FROM post_votes WHERE post_id = ? AND user_id = ?', [postId, userId], (errVote, voteRes) => {
      if (!errVote && voteRes.length > 0 && voteRes[0].vote === 1) {
        dbConnection.query('SELECT name FROM users WHERE user_id = ?', [userId], (errUser, userResults) => {
          if (!errUser && userResults.length > 0) {
            const voterName = userResults[0].name;
            dbConnection.query('SELECT user_id, content FROM posts WHERE post_id = ?', [postId], (errPost, postResults) => {
              if (!errPost && postResults.length > 0) {
                const postAuthorId = postResults[0].user_id;
                const postContent = postResults[0].content;
                if (postAuthorId !== userId) {
                  const notificationMsg = `${voterName} upvoted your post: "${postContent.substring(0, 30)}${postContent.length > 30 ? '...' : ''}"`;
                  dbConnection.query('INSERT INTO notifications (user_id, type, message) VALUES (?, "upvote", ?)', [postAuthorId, notificationMsg]);
                }
              }
            });
          }
        });
      }
    });

    res.json({ message: 'Post vote toggled successfully.' });
  });
});

// GET /api/posts/:postId/votes - Get votes info
app.get('/api/posts/:postId/votes', protectRoute, (req, res) => {
  const postId = req.params.postId;
  const userId = req.userId;

  const countQuery = 'SELECT COUNT(*) as count FROM post_votes WHERE post_id = ? AND vote = 1';
  dbConnection.query(countQuery, [postId], (err, countResults) => {
    if (err) return res.status(500).json({ error: err.message });

    const userQuery = 'SELECT vote FROM post_votes WHERE post_id = ? AND user_id = ?';
    dbConnection.query(userQuery, [postId, userId], (err2, userResults) => {
      if (err2) return res.status(500).json({ error: err2.message });

      const hasVoted = userResults.length > 0 && userResults[0].vote === 1;
      res.json({
        upvotesCount: countResults[0].count,
        hasVoted: hasVoted
      });
    });
  });
});

// POST /api/comments/:commentId/vote - Vote on a comment
app.post('/api/comments/:commentId/vote', protectRoute, (req, res) => {
  const commentId = req.params.commentId;
  const userId = req.userId;

  const query = 'INSERT INTO comment_votes (comment_id, user_id, vote) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE vote = 1 - vote';
  dbConnection.query(query, [commentId, userId], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Comment vote toggled successfully.' });
  });
});

// GET /api/comments/:commentId/votes - Get comment votes info
app.get('/api/comments/:commentId/votes', protectRoute, (req, res) => {
  const commentId = req.params.commentId;
  const userId = req.userId;

  const countQuery = 'SELECT COUNT(*) as count FROM comment_votes WHERE comment_id = ? AND vote = 1';
  dbConnection.query(countQuery, [commentId], (err, countResults) => {
    if (err) return res.status(500).json({ error: err.message });

    const userQuery = 'SELECT vote FROM comment_votes WHERE comment_id = ? AND user_id = ?';
    dbConnection.query(userQuery, [commentId, userId], (err2, userResults) => {
      if (err2) return res.status(500).json({ error: err2.message });

      const hasVoted = userResults.length > 0 && userResults[0].vote === 1;
      res.json({
        upvotesCount: countResults[0].count,
        hasVoted: hasVoted
      });
    });
  });
});


// --- NEW REFERRAL & INTERVIEW INNOVATIONS ---

// GET /api/jobs/:jobId/referrals - Get network connections who work at the job's company
app.get('/api/jobs/:jobId/referrals', protectRoute, (req, res) => {
  const jobId = req.params.jobId;
  const userId = req.userId;

  // 1. Get job's company name
  dbConnection.query('SELECT company FROM jobs WHERE job_id = ?', [jobId], (err, jobResults) => {
    if (err) return res.status(500).json({ error: err.message });
    if (jobResults.length === 0) return res.status(404).json({ error: 'Job not found.' });

    const companyName = jobResults[0].company;

    // 2. Find connections who work there
    const referralQuery = `
      SELECT u.user_id, u.name, u.email, u.headline, u.profile_image_url, u.open_to_referrals, ue.title as job_title, ue.company
      FROM users u
      JOIN user_experience ue ON u.user_id = ue.user_id
      WHERE ue.company LIKE ? 
        AND u.user_id IN (
          SELECT CASE WHEN connection1_id = ? THEN connection2_id ELSE connection1_id END 
          FROM connections 
          WHERE (connection1_id = ? OR connection2_id = ?) AND status = 1
        )
    `;

    dbConnection.query(referralQuery, [`%${companyName}%`, userId, userId, userId], (err2, results) => {
      if (err2) return res.status(500).json({ error: err2.message });
      res.json({
        company: companyName,
        referrers: results
      });
    });
  });
});

// Gemini API Helper
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || 'YOUR_API_KEY_HERE';

async function callGemini(prompt, isJson = false) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: isJson ? { responseMimeType: 'application/json' } : {}
    })
  });
  
  if (!response.ok) {
    throw new Error(`Gemini API error: ${response.statusText}`);
  }
  
  const result = await response.json();
  const text = result.candidates[0].content.parts[0].text;
  return isJson ? JSON.parse(text) : text;
}

function analyzeResumeDeterministic(resumeText, jobTitle, jobDesc) {
  const text = resumeText.toLowerCase();
  const title = jobTitle.toLowerCase();
  const desc = jobDesc.toLowerCase();

  const skillsList = [
    { name: 'React', keywords: ['react', 'react.js', 'reactjs'] },
    { name: 'Node.js', keywords: ['node', 'node.js', 'nodejs'] },
    { name: 'FastAPI', keywords: ['fastapi'] },
    { name: 'Flask', keywords: ['flask'] },
    { name: 'Python', keywords: ['python', 'py'] },
    { name: 'Java', keywords: ['java'] },
    { name: 'C/C++', keywords: ['c/c++', 'c++', 'c programming'] },
    { name: 'SQL/Postgres', keywords: ['sql', 'postgres', 'postgresql', 'mysql'] },
    { name: 'Docker', keywords: ['docker'] },
    { name: 'Git', keywords: ['git', 'github'] },
    { name: 'Celery/Redis', keywords: ['celery', 'redis'] },
    { name: 'Google Cloud Platform', keywords: ['gcp', 'google cloud', 'google cloud platform'] },
  ];

  const presentSkills = skillsList.filter(s => s.keywords.some(kw => text.includes(kw))).map(s => s.name);
  const requiredSkills = skillsList.filter(s => s.keywords.some(kw => desc.includes(kw))).map(s => s.name);
  const matchingSkills = presentSkills.filter(s => requiredSkills.includes(s));
  
  const positives = [];
  if (matchingSkills.length > 0) {
    positives.push(`Matching skills identified: ${matchingSkills.join(', ')}.`);
  }
  if (text.includes('fastapi') || text.includes('flask')) {
    positives.push('Demonstrated hands-on experience building backend REST APIs.');
  }
  if (text.includes('research assistant') || text.includes('undergraduate research')) {
    positives.push('Solid background in AI research and software engineering projects.');
  }
  if (positives.length === 0) {
    positives.push('Resume uploaded successfully.');
  }

  const missingSkills = requiredSkills.filter(s => !presentSkills.includes(s));
  const gaps = [];
  if (missingSkills.length > 0) {
    gaps.push(`Missing experience with required technologies: ${missingSkills.join(', ')}.`);
  }
  
  const advancedTech = ['Kubernetes', 'AWS', 'System Design', 'Microservices', 'GraphQL'];
  advancedTech.forEach(tech => {
    if (desc.includes(tech.toLowerCase()) && !text.includes(tech.toLowerCase())) {
      gaps.push(`Resume does not explicitly list advanced skill: ${tech}.`);
    }
  });

  if (gaps.length === 0) {
    gaps.push('No missing core requirements detected.');
  }

  const actionable_recommendations = [];
  missingSkills.forEach(skill => {
    actionable_recommendations.push(`Build or document projects using ${skill} to address this gap.`);
  });
  actionable_recommendations.push('Include metrics/KPIs for your projects (e.g. latency reduced by X%, users served).');
  actionable_recommendations.push(`Tailor your profile/resume to highlight alignment with ${jobTitle}.`);

  const skillsScore = Math.round(50 + (matchingSkills.length / Math.max(1, requiredSkills.length)) * 50);
  const expScore = text.includes('research assistant') ? 85 : 70;
  const projectScore = text.includes('gitlytics') ? 90 : 75;
  const score = Math.round((skillsScore + expScore + projectScore) / 3);

  return {
    score,
    positives,
    gaps,
    actionable_recommendations
  };
}

// GET /api/jobs/:jobId/score - Parse user's default resume PDF and calculate dynamic match score
app.get('/api/jobs/:jobId/score', protectRoute, (req, res) => {
  const jobId = req.params.jobId;
  const userId = req.userId;
  const fs = require('fs');
  const path = require('path');
  const pdfParse = require('pdf-parse');

  // 1. Get job description
  dbConnection.query('SELECT title, description FROM jobs WHERE job_id = ?', [jobId], (err, jobResults) => {
    if (err) return res.status(500).json({ error: err.message });
    if (jobResults.length === 0) return res.status(404).json({ error: 'Job not found.' });

    const job = jobResults[0];

    // 2. Fetch default resume (or latest)
    dbConnection.query('SELECT * FROM resumes WHERE user_id = ? ORDER BY is_default DESC, created_at DESC LIMIT 1', [userId], (err2, resumeResults) => {
      if (err2) return res.status(500).json({ error: err2.message });

      if (resumeResults.length === 0) {
        return res.json({
          score: 30,
          strengths: [],
          weaknesses: ["No resume found. Please upload a resume first to see a detailed match score."],
          resumeFilename: null
        });
      }

      const resume = resumeResults[0];
      const fullPath = path.join(__dirname, resume.resume_url);

      if (!fs.existsSync(fullPath)) {
        return res.json({
          score: 40,
          strengths: [],
          weaknesses: [`Resume file not found on server disk: ${resume.filename}. Please re-upload.`],
          resumeFilename: resume.filename
        });
      }

      try {
        const dataBuffer = fs.readFileSync(fullPath);
        const { PDFParse } = require('pdf-parse');
        const uint8 = new Uint8Array(dataBuffer);
        const parser = new PDFParse(uint8);
        
        parser.load().then(async () => {
          const textObj = await parser.getText();
          const resumeText = textObj.text || '';
          
          // --- Deterministic Pre-Filter (30% weight) ---
          let deterministicScore = 10; // base score for uploading a resume
          
          // Check education database records
          const eduCountPromise = new Promise((resolve) => {
            dbConnection.query('SELECT COUNT(*) as count FROM user_education WHERE user_id = ?', [userId], (errEdu, eduRes) => {
              resolve(!errEdu && eduRes.length > 0 ? eduRes[0].count : 0);
            });
          });

          // Check experience database records
          const expCountPromise = new Promise((resolve) => {
            dbConnection.query('SELECT COUNT(*) as count FROM user_experience WHERE user_id = ?', [userId], (errExp, expRes) => {
              resolve(!errExp && expRes.length > 0 ? expRes[0].count : 0);
            });
          });

          const [eduCount, expCount] = await Promise.all([eduCountPromise, expCountPromise]);
          if (eduCount > 0) deterministicScore += 10;
          if (expCount > 0) deterministicScore += 10;

          // --- Semantic Vector Overlap (30% weight) ---
          const jobWords = new Set(job.description.toLowerCase().split(/\W+/).filter(w => w.length > 3));
          const resumeWords = new Set(resumeText.toLowerCase().split(/\W+/).filter(w => w.length > 3));
          let intersectCount = 0;
          jobWords.forEach(w => { if (resumeWords.has(w)) intersectCount++; });
          const textSimilarityRatio = jobWords.size > 0 ? (intersectCount / jobWords.size) : 0;
          const similarityScore = Math.round(textSimilarityRatio * 30);

          // --- LLM Structured Evaluation (40% weight) ---
          let llmScoreContribution = 20; // default/fallback contribution
          let positives = ["Resume uploaded successfully"];
          let gaps = [];
          let recommendations = [];

          try {
            const prompt = `
              Analyze this Candidate's Resume text against the Job Requirements.
              Evaluate skills match, experience match, project relevance.
              Strictly return a JSON object conforming to this schema:
              {
                "score": number (0 to 100),
                "positives": string[],
                "gaps": string[],
                "actionable_recommendations": string[],
                "breakdown": {
                  "skills_match": number (0 to 100),
                  "experience_match": number (0 to 100),
                  "project_relevance": number (0 to 100)
                }
              }
              Do NOT include markdown formatting wrappers like \`\`\`json. Only return the raw JSON object string.
              Job Title: ${job.title}
              Job Requirements / Description: ${job.description}
              Candidate Resume Text: ${resumeText}
            `;

            const evaluation = await callGemini(prompt, true);
            if (evaluation && typeof evaluation.score === 'number') {
              llmScoreContribution = Math.round(evaluation.score * 0.4);
              positives = evaluation.positives || [];
              gaps = evaluation.gaps || [];
              recommendations = evaluation.actionable_recommendations || [];
            }
          } catch (errLlm) {
            console.error("Gemini API score calculation failed, falling back to local heuristic analysis:", errLlm);
            const fallback = analyzeResumeDeterministic(resumeText, job.title, job.description);
            llmScoreContribution = Math.round(fallback.score * 0.4);
            positives = fallback.positives;
            gaps = fallback.gaps;
            recommendations = fallback.actionable_recommendations;
          }

          const finalScore = Math.min(100, Math.max(30, deterministicScore + similarityScore + llmScoreContribution));

          // Trigger Notification
          const notificationMsg = `Successfully analyzed your resume for "${job.title}". Hybrid Match score: ${finalScore}/100.`;
          dbConnection.query('INSERT INTO notifications (user_id, type, message) VALUES (?, "resume", ?)', [userId, notificationMsg]);

          res.json({
            score: finalScore,
            strengths: positives,
            weaknesses: [...gaps, ...recommendations.map(r => `Rec: ${r}`)],
            resumeFilename: resume.filename
          });
        }).catch(errPdf => {
          console.error(errPdf);
          res.json({
            score: 50,
            strengths: [],
            weaknesses: ["Could not extract text from this PDF type. Please ensure it contains searchable text."],
            resumeFilename: resume.filename
          });
        });
      } catch (errRead) {
        console.error(errRead);
        res.status(500).json({ error: 'Failed to read resume file.' });
      }
    });
  });
});

// POST /api/interviews - Post anonymous interview experience (with Gemini sanitization)
app.post('/api/interviews', protectRoute, async (req, res) => {
  const companyName = req.body.companyName || req.body.company;
  const { role, year, difficulty, rounds, topics } = req.body;
  if (!companyName || !role || !year || !difficulty || !rounds) {
    return res.status(400).json({ error: 'All fields are required.' });
  }

  let finalRounds = rounds;
  let finalTopics = topics || '';
  let finalDifficulty = difficulty;

  try {
    const prompt = `
      You are an interview experience sanitization assistant. You must analyze the following interview round descriptions:
      1. Scrub any NDA-violating verbatim questions (e.g. specific numbers, corporate-proprietary details) and describe them in high-level algorithmic terms (e.g. "Sliding Window", "Trie insertion").
      2. Identify the core topics (e.g. Array, Binary Search, Raft Consensus) as comma-separated tags.
      3. Rate the difficulty on a scale of 1-5 (where 1 is Easy, 5 is Hard).
      
      Strictly output a JSON object with this format:
      {
        "sanitizedRounds": [
          {
            "name": "round name",
            "details": "sanitized details"
          }
        ],
        "topics": "comma-separated-topics",
        "difficulty": 3
      }
      Do NOT include markdown formatting wrappers like \`\`\`json. Only return the raw JSON object string.
      Rounds: ${JSON.stringify(rounds)}
      Topics: ${topics || ''}
      Difficulty: ${difficulty}
    `;

    const sanitizedData = await callGemini(prompt, true);
    if (sanitizedData) {
      if (sanitizedData.sanitizedRounds) finalRounds = sanitizedData.sanitizedRounds;
      if (sanitizedData.topics) finalTopics = sanitizedData.topics;
      if (sanitizedData.difficulty) finalDifficulty = String(sanitizedData.difficulty);
    }
  } catch (errSanitize) {
    console.error("Gemini interview sanitization failed, using raw submission:", errSanitize);
  }

  const query = 'INSERT INTO company_interviews (company_name, role, year, difficulty, rounds, topics) VALUES (?, ?, ?, ?, ?, ?)';
  dbConnection.query(query, [companyName, role, year, finalDifficulty, JSON.stringify(finalRounds), finalTopics], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    
    // Notify user of success
    const notificationMsg = `Your interview experience for ${companyName} has been sanitized and published!`;
    dbConnection.query('INSERT INTO notifications (user_id, type, message) VALUES (?, "post", ?)', [req.userId, notificationMsg]);

    res.status(201).json({ message: 'Interview experience submitted successfully!', interviewId: results.insertId });
  });
});

// GET /api/interviews - Retrieve interview experiences with recency-decayed aggregation summary
app.get('/api/interviews', protectRoute, (req, res) => {
  const { company, role } = req.query;
  let query = 'SELECT * FROM company_interviews';
  const params = [];

  if (company || role) {
    query += ' WHERE';
    const filters = [];
    if (company) {
      filters.push(' company_name LIKE ?');
      params.push(`%${company}%`);
    }
    if (role) {
      filters.push(' role LIKE ?');
      params.push(`%${role}%`);
    }
    query += filters.join(' AND');
  }

  query += ' ORDER BY created_at DESC';

  dbConnection.query(query, params, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });

    const currentYear = new Date().getFullYear();
    const lambda = 0.5;

    let totalWeight = 0;
    let weightedDifficultySum = 0;
    const topicWeights = {};

    const parsedResults = results.map(row => {
      try {
        row.rounds = typeof row.rounds === 'string' ? JSON.parse(row.rounds) : row.rounds;
      } catch (e) {
        row.rounds = {};
      }

      // Calculate recency decay weights
      const submissionYear = Number(row.year) || currentYear;
      const age = Math.max(0, currentYear - submissionYear);
      const weight = Math.exp(-lambda * age);

      totalWeight += weight;
      const diffNum = Number(row.difficulty) || 3;
      weightedDifficultySum += diffNum * weight;

      const rowTopics = (row.topics || '').split(',').map(t => t.trim()).filter(Boolean);
      rowTopics.forEach(topic => {
        topicWeights[topic] = (topicWeights[topic] || 0) + weight;
      });

      return row;
    });

    const averageDifficulty = totalWeight > 0 ? Number((weightedDifficultySum / totalWeight).toFixed(2)) : 0;
    const sortedTopics = Object.entries(topicWeights)
      .map(([topic, weightedFrequency]) => ({ topic, weightedFrequency: Number(weightedFrequency.toFixed(2)) }))
      .sort((a, b) => b.weightedFrequency - a.weightedFrequency);

    res.json({
      interviews: parsedResults,
      aggregatedStats: {
        weightedDifficulty: averageDifficulty,
        topTopics: sortedTopics.slice(0, 10)
      }
    });
  });
});

// --- NEW NOTIFICATIONS ENDPOINTS ---

// GET /api/notifications - Get all notifications for current user
app.get('/api/notifications', protectRoute, (req, res) => {
  const userId = req.userId;
  const query = 'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50';
  dbConnection.query(query, [userId], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// PUT /api/notifications/read - Mark all notifications as read
app.put('/api/notifications/read', protectRoute, (req, res) => {
  const userId = req.userId;
  const query = 'UPDATE notifications SET is_read = 1 WHERE user_id = ?';
  dbConnection.query(query, [userId], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Notifications marked as read.' });
  });
});

// --- 6. Start the Server ---
app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});