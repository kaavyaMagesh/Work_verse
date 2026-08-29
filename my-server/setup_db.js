const mysql = require('mysql2');

const dbConnection = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: 'Aloha@1125',
  database: 'duplinkedin'
});

dbConnection.connect(err => {
  if (err) {
    console.error('Error connecting to database:', err);
    process.exit(1);
  }
  
  // 1. Add deadline column to jobs
  dbConnection.query('ALTER TABLE jobs ADD COLUMN deadline DATETIME DEFAULT NULL', (err) => {
    if (err) {
      if (err.code === 'ER_DUP_COLUMN_NAME') {
        console.log('deadline column already exists in jobs table.');
      } else {
        console.error('Error adding deadline column:', err);
      }
    } else {
      console.log('deadline column added to jobs table.');
    }
    
    // 2. Create comment_votes table
    const createCommentVotesQuery = `
      CREATE TABLE IF NOT EXISTS comment_votes (
        comment_id INT NOT NULL,
        user_id INT NOT NULL,
        vote TINYINT NOT NULL,
        PRIMARY KEY (comment_id, user_id),
        FOREIGN KEY (comment_id) REFERENCES comments(comment_id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
      )
    `;
    
    dbConnection.query(createCommentVotesQuery, (err2) => {
      if (err2) {
        console.error('Error creating comment_votes table:', err2);
      } else {
        console.log('comment_votes table setup successfully.');
      }
      dbConnection.end();
    });
  });
});
