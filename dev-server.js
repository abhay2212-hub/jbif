const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;

const MIME_TYPES = {
    '.html': 'text/html',
    '.php': 'text/html', // Serve PHP files as HTML since they contain HTML markup in this project
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.webp': 'image/webp',
    '.avif': 'image/avif',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.eot': 'application/vnd.ms-fontobject',
    '.otf': 'font/otf'
};

const server = http.createServer((req, res) => {
    // Log request
    console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.url}`);

    // Resolve file path
    const urlObj = new URL(req.url, `http://${req.headers.host}`);
    let urlPath = decodeURIComponent(urlObj.pathname);
    let filePath = path.join(__dirname, urlPath);

    // Security check: ensure the request is inside the workspace
    if (!filePath.startsWith(__dirname)) {
        res.statusCode = 403;
        res.setHeader('Content-Type', 'text/plain');
        res.end('Forbidden');
        return;
    }

    function serveFile(targetPath) {
        const ext = path.extname(targetPath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';
        res.statusCode = 200;
        res.setHeader('Content-Type', contentType);
        
        const stream = fs.createReadStream(targetPath);
        stream.on('error', (streamErr) => {
            console.error(`Error reading file ${targetPath}:`, streamErr);
            if (!res.headersSent) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'text/plain');
                res.end('Internal Server Error');
            }
        });
        stream.pipe(res);
    }

    function checkAndServe() {
        fs.stat(filePath, (err, stats) => {
            if (!err && stats.isDirectory()) {
                // If it is a directory, check for index.php first, then index.html
                const indexPathPhp = path.join(filePath, 'index.php');
                const indexPathHtml = path.join(filePath, 'index.html');
                fs.stat(indexPathPhp, (errPhp, statsPhp) => {
                    if (!errPhp && statsPhp.isFile()) {
                        serveFile(indexPathPhp);
                    } else {
                        fs.stat(indexPathHtml, (errHtml, statsHtml) => {
                            if (!errHtml && statsHtml.isFile()) {
                                serveFile(indexPathHtml);
                            } else {
                                serve404();
                            }
                        });
                    }
                });
                return;
            }

            if (!err && stats.isFile()) {
                serveFile(filePath);
                return;
            }

            // If file is not found, check if it has no extension and check if file + .php or .html exists
            const ext = path.extname(filePath);
            if (!ext) {
                const phpPath = filePath + '.php';
                const htmlPath = filePath + '.html';
                fs.stat(phpPath, (errPhp, statsPhp) => {
                    if (!errPhp && statsPhp.isFile()) {
                        serveFile(phpPath);
                    } else {
                        fs.stat(htmlPath, (errHtml, statsHtml) => {
                            if (!errHtml && statsHtml.isFile()) {
                                serveFile(htmlPath);
                            } else {
                                serve404();
                            }
                        });
                    }
                });
            } else {
                serve404();
            }
        });
    }

    function serve404() {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'text/html');
        res.end('<h1>404 Not Found</h1><p>The requested URL was not found on this server.</p>');
    }

    checkAndServe();
});

server.listen(PORT, () => {
    console.log('\n==================================================');
    console.log(`🚀 Dev server running at: http://localhost:${PORT}`);
    console.log('   Press Ctrl+C to stop the server.');
    console.log('==================================================\n');
});
