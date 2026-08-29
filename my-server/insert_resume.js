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
  
  const query = "INSERT INTO resumes (user_id, resume_url, filename, is_default, created_at) VALUES (2, 'uploads/dummy-resume.pdf', 'dummy-resume.pdf', 1, NOW())";
  
  dbConnection.query(query, (err, results) => {
    if (err) {
      console.error('Error inserting resume:', err);
    } else {
      console.log('Resume inserted successfully for user 2:', results.insertId);
    }
    dbConnection.end();
  });
});
