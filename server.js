const http = require('http');
const { execFile } = require('child_process');
const { URL } = require('url');

const PORT = process.env.PORT || 3000;

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { maxBuffer: 1024 * 1024 * 8 }, (err, stdout, stderr) => {
      if (stderr) console.error(stderr);
      if (err) return reject(err);
      resolve(stdout);
    });
  });
}

function extractUrl(output) {
  return output.split("\n").find(l => l.startsWith("http"));
}

async function getStream(id) {
  const url = `https://youtube.com/watch?v=${id}`;

  const variants = [
    ['--no-playlist','-f','bestaudio','--extractor-args','youtube:player_client=android,web_safari','-g',url],
    ['--force-ipv4','--no-playlist','-f','bestaudio','--extractor-args','youtube:player_client=android,web_safari','-g',url],
    ['--force-ipv4','--no-playlist','-f','bestaudio','--extractor-args','youtube:player_client=ios,tv_embedded','-g',url]
  ];

  for (let i = 0; i < variants.length; i++) {
    try {
      const out = await run('yt-dlp', variants[i]);
      const link = extractUrl(out);
      if (link) return link;
    } catch (e) {
      console.log("retry...", i);
    }
  }

  throw new Error("all attempts failed");
}

const server = http.createServer(async (req, res) => {
  const parsed = new URL(req.url, `http://${req.headers.host}`);

  if (parsed.pathname === "/") {
    res.end("Husan Backend Running 🎧");
    return;
  }

  if (parsed.pathname.startsWith("/stream/")) {
    const id = parsed.pathname.split("/")[2];

    try {
      const streamUrl = await getStream(id);
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ streamUrl }));
    } catch (e) {
      res.statusCode = 500;
      res.end(JSON.stringify({ error: "yt-dlp failed" }));
    }

    return;
  }

  res.statusCode = 404;
  res.end("Not found");
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("Server running on", PORT);
});