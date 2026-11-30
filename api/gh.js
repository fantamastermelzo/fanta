// Funzione server di Vercel: pubblica i file del gioco su GitHub senza che il token stia nel browser.
// Variabili da impostare su Vercel (Settings -> Environment Variables):
//   GITHUB_TOKEN    token GitHub con permesso "repo" (o "Contents: read/write" sul repository)
//   ADMIN_PASSWORD  la password dell'admin
const crypto = require("crypto");
const REPO = "fantamastermelzo/fanta";
const BRANCH = "main";

function uguali(a, b){
  const x = Buffer.from(String(a||"")), y = Buffer.from(String(b||""));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const pw = req.headers["x-admin-password"];
  if(!process.env.ADMIN_PASSWORD || !process.env.GITHUB_TOKEN){
    return res.status(500).json({message:"Server non configurato: mancano ADMIN_PASSWORD o GITHUB_TOKEN su Vercel."});
  }
  if(!uguali(pw, process.env.ADMIN_PASSWORD)){
    await new Promise(r => setTimeout(r, 1200)); // rallenta i tentativi
    return res.status(401).json({message:"Password errata."});
  }
  if(req.query.check) return res.status(200).json({ok:true});

  const path = String(req.query.path || "");
  if(!/^[A-Za-z0-9_\-]+\.json$/.test(path)){
    return res.status(400).json({message:"File non consentito."});
  }
  const url = `https://api.github.com/repos/${REPO}/contents/${path}`;
  const headers = {
    "Authorization": `token ${process.env.GITHUB_TOKEN}`,
    "Accept": "application/vnd.github.v3+json",
    "User-Agent": "fantamelzo-admin"
  };
  try {
    if(req.method === "GET"){
      const r = await fetch(`${url}?ref=${BRANCH}`, {headers});
      return res.status(r.status).json(await r.json());
    }
    if(req.method === "PUT"){
      const b = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
      const body = { message: String(b.message || "Aggiornamento admin"), content: b.content, branch: BRANCH };
      if(b.sha) body.sha = b.sha;
      if(typeof body.content !== "string") return res.status(400).json({message:"Contenuto mancante."});
      const r = await fetch(url, {method:"PUT", headers:{...headers,"Content-Type":"application/json"}, body: JSON.stringify(body)});
      return res.status(r.status).json(await r.json());
    }
    return res.status(405).json({message:"Metodo non consentito."});
  } catch(e){
    return res.status(502).json({message:"Errore di collegamento a GitHub: "+e.message});
  }
};
