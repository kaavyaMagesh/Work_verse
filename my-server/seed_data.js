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

  console.log('Connected to database. Starting seed...');

  // 1. Update Bob's connections (user_id = 2) to accepted (status = 1)
  const updateConnections = `
    UPDATE connections 
    SET status = 1 
    WHERE (connection1_id = 2 OR connection2_id = 2)
  `;

  dbConnection.query(updateConnections, (err1) => {
    if (err1) console.error('Error updating connections:', err1);
    else console.log('Bob\'s connections updated to accepted (status = 1).');

    // 2. Insert experience for Teddy (user_id = 4) at "Innovate Solutions"
    // and Alice Smith (user_id = 1) at "Google"
    const insertExp = `
      INSERT INTO user_experience (user_id, title, company, location, start_date, end_date, description)
      VALUES 
        (4, 'SDE Intern', 'Innovate Solutions', 'New York, NY', '2024-01-01', NULL, 'Worked on React and Node.js features.'),
        (1, 'Software Engineer II', 'Google', 'Mountain View, CA', '2022-06-01', NULL, 'Infrastructure team.')
      ON DUPLICATE KEY UPDATE title=VALUES(title)
    `;

    dbConnection.query(insertExp, (err2) => {
      if (err2) console.error('Error seeding user experience:', err2);
      else console.log('User experience seeded successfully for connections.');

      // 3. Seed some company interviews so "Interview Intelligence" has reviews
      const insertInterviews = `
        INSERT INTO company_interviews (company_name, role, year, difficulty, rounds, topics)
        VALUES 
          ('Innovate Solutions', 'SDE Intern', 2026, 'Medium', 
           '{"OA": "DSA Arrays and HashMap (2 Questions)", "Round 1": "Linked List reversal & Tree BFS", "Round 2": "Basic API design using Express", "HR": "Behavioral & project walk-through"}',
           'React, SQL, Recursion'),
          ('Google', 'Software Engineer', 2026, 'Hard', 
           '{"OA": "Graph and Dynamic Programming (2 Questions)", "Round 1": "Dijkstra algorithm variation", "Round 2": "System Design: TinyURL scalability", "HR": "Googliness & Leadership principles"}',
           'Graphs, DP, System Design')
      `;

      dbConnection.query(insertInterviews, (err3) => {
        if (err3) console.error('Error seeding company interviews:', err3);
        else console.log('Company interviews seeded successfully.');
        
        dbConnection.end();
        console.log('Seeding finished.');
      });
    });
  });
});
