const mysql = require('mysql2');

const dbConnection = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: 'Aloha@1125',
  database: 'duplinkedin'
});

dbConnection.connect(err => {
  if (err) {
    console.error('Error connecting:', err);
    process.exit(1);
  }
  
  const query = `
    SELECT c.comment_id, c.comment_content, c.created_at, c.commenter_id, u.name
    FROM comments c
    JOIN users u ON c.commenter_id = u.user_id
    WHERE c.post_id = 1
    ORDER BY c.created_at ASC
  `;
  
  dbConnection.query(query, (err, results) => {
    if (err) {
      console.error('Query Error:', err);
    } else {
      console.log('Query Results:', results);
    }
    dbConnection.end();
  });
});
