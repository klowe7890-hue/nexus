// Simple Proxy Server - Deploy on Replit or Render
// Install dependencies: npm install express node-fetch cors

const express = require('express');
const fetch = require('node-fetch');
const cors = require('cors');
const app = express();

app.use(cors());
app.use(express.json());

// Serve static files (your HTML)
app.use(express.static('public'));

// Proxy endpoint
app.post('/api/proxy', async (req, res) => {
    const { url } = req.body;

    if (!url) {
        return res.status(400).json({ error: 'URL required' });
    }

    try {
        // Validate URL
        new URL(url);
    } catch (e) {
        return res.status(400).json({ error: 'Invalid URL' });
    }

    try {
        // Fetch the content
        const response = await fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            },
            timeout: 10000
        });

        const contentType = response.headers.get('content-type');
        
        // Handle different content types
        if (contentType && contentType.includes('text/html')) {
            let html = await response.text();
            
            // Rewrite URLs
            const urlObj = new URL(url);
            const baseHref = `${urlObj.protocol}//${urlObj.hostname}`;
            
            // Add base tag for relative URLs
            html = html.replace('</head>', `<base href="${baseHref}"></head>`);
            html = html.replace('</HEAD>', `<base href="${baseHref}"></HEAD>`);
            
            // Rewrite links to go through proxy
            html = html.replace(/href="(?!http|\/\/|#|javascript|data:)([^"]*)"/g, (match, path) => {
                return `href="javascript:void(0)" onclick="proxyNavigate('${baseHref}/${path}')"`;
            });
            
            // Disable external scripts for safety
            html = html.replace(/<script[^>]*src="(?!javascript:)[^"]*"[^>]*><\/script>/gi, '');
            
            // Add proxy navigation script
            html += `
            <script>
                function proxyNavigate(url) {
                    window.parent.postMessage({ type: 'navigate', url: url }, '*');
                }
            </script>
            `;
            
            res.send(html);
        } else if (contentType && contentType.includes('application/json')) {
            const json = await response.json();
            res.json(json);
        } else {
            const buffer = await response.buffer();
            res.set('Content-Type', contentType);
            res.send(buffer);
        }
    } catch (error) {
        console.error('Proxy error:', error);
        res.status(500).json({ 
            error: 'Failed to fetch content',
            message: error.message 
        });
    }
});

// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Proxy server running on port ${PORT}`);
});
