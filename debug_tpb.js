import axios from 'axios';
import https from 'https';

const agent = new https.Agent({
    rejectUnauthorized: false
});

async function test() {
    try {
        console.log("Fetching...");
        const response = await axios.get('https://thepiratebay10.org/search/ubuntu/1/99/0', {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            },
            httpsAgent: agent
        });
        console.log("Status:", response.status);
        console.log("Length:", response.data.length);
        console.log("Snippet:", response.data.substring(0, 500));

        // Simple regex check for table rows
        const match = response.data.match(/<tr/g);
        console.log("Table row count:", match ? match.length : 0);
    } catch (err) {
        console.error("Error:", err.message);
    }
}

test();
