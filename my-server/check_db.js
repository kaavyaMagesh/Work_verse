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
  
  // 1. Get Tables descriptions
  const tablesToDescribe = ['jobs'];
  let pending = tablesToDescribe.length;
  
  tablesToDescribe.forEach(tbl => {
    dbConnection.query(`DESCRIBE ${tbl}`, (err, columns) => {
      if (err) {
        console.error(`Error describing ${tbl}:`, err);
      } else {
        console.log(`--- SCHEMA FOR ${tbl} ---`);
        console.log(JSON.stringify(columns, null, 2));
      }
      pending--;
      if (pending === 0) {
        dbConnection.end();
      }
    });
  });
});
