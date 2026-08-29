async function test() {
  try {
    const loginRes = await fetch('http://localhost:3001/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'bob@example.com',
        password: '456'
      })
    });
    const loginData = await loginRes.json();
    const token = loginData.token;
    console.log('Login successful, token retrieved.');
    
    const commentsRes = await fetch('http://localhost:3001/api/posts/1/comments', {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
    console.log('Response status:', commentsRes.status);
    const commentsData = await commentsRes.json();
    console.log('Comments data:', commentsData);
  } catch (error) {
    console.error('Error:', error.message);
  }
}

test();
