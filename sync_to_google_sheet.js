const fs = require('fs');
const path = require('path');

const WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbwkfXp1qmZqANX7HccuoQUreLl_N1jha73jvetr9UI83y03Ia346g9q9-ncvQrayq3GPQ/exec';

async function pushData() {
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'extracted_policies.json'), 'utf8'));
  console.log(`Sending ${data.length} records to Google Sheet...`);

  try {
    const response = await fetch(WEB_APP_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data),
      redirect: 'follow'
    });

    const result = await response.json();
    console.log('Response from Google Sheet:', result);
  } catch (err) {
    console.error('Error sending data:', err.message);
  }
}

pushData();
